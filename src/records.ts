export type RecordKind = "performance" | "reward";
export interface Allocation {
  names: string[];
  self: number;
  unlisted: number;
}

export function roleAllocation(people: number, role: number, counterpartName = ""): Allocation {
  if (![1, 2, 3].includes(people) || ![0, 1, 2].includes(role))
    throw new Error("请选择 1～3 人及有效接待角色");
  const self = people === 3 ? role : 0;
  const names = (people === 3 ? ["主接待", "副接待", "第三人"] : ["我", "另一人"]).slice(0, people);
  names[self] = "我";
  if (people === 3 && self !== 0 && counterpartName.trim()) names[self === 1 ? 2 : 1] = counterpartName.trim();
  return { names, self, unlisted: people === 3 ? 2 : -1 };
}
export interface Entry {
  id: string;
  kind: RecordKind;
  totalCents: number;
  people: number;
  amountCents: number;
  date: string;
  note: string;
  createdAt: string;
  allocation?: Allocation;
  repaid?: boolean;
}

export function debtDirection(entry: Entry): "receivable" | "payable" | undefined {
  if (entry.kind !== "performance" || !entry.allocation) return;
  const balance = allocate(entry.totalCents, entry.people, entry.allocation).balance[entry.allocation.self]!;
  return balance > 0 ? "receivable" : balance < 0 ? "payable" : undefined;
}

export function allocate(totalCents: number, people: number, allocation: Allocation) {
  const { names, self, unlisted } = allocation;
  if (!Number.isSafeInteger(totalCents) || totalCents <= 0 || totalCents > 99999999999 ||
    !Number.isInteger(people) || people < 1 || people > 3 ||
    !Array.isArray(names) || names.length !== people ||
    names.some(n => typeof n !== "string" || !n.trim() || n.length > 40) ||
    new Set(names.map(n => n.trim())).size !== people ||
    !Number.isInteger(self) || self < 0 || self >= people ||
    !Number.isInteger(unlisted) || (people === 3 ? unlisted < 0 || unlisted > 2 : unlisted !== -1))
    throw new Error("请填写不同的接待人姓名，并选择本人和门店录入人员（支持 1～3 人）");
  const half = Math.ceil(totalCents / 2);
  const rest = totalCents - half;
  const actual = people === 1 ? [totalCents] : people === 2 ? [half, rest] : [half, Math.ceil(rest / 2), Math.floor(rest / 2)];
  const listed = names.map((_, i) => i).filter(i => i !== unlisted);
  const recorded = names.map(() => 0);
  listed.forEach((i, position) => { recorded[i] = people === 1 ? totalCents : position === 0 ? half : rest; });
  const balance = actual.map((amount, i) => amount - recorded[i]!);
  const remaining = [...balance];
  const transfers: { from: number; to: number; cents: number }[] = [];
  for (let to = 0; to < people; to++) {
    for (let from = 0; from < people && remaining[to]! > 0; from++) {
      const cents = Math.min(remaining[to]!, -remaining[from]!);
      if (cents > 0) {
        transfers.push({ from, to, cents });
        remaining[to]! -= cents;
        remaining[from]! += cents;
      }
    }
  }
  return { actual, recorded, balance, transfers, amountCents: actual[self]! };
}

export function parseMoney(value: string): number {
  if (!/^\d+(\.\d{1,2})?$/.test(value.trim()))
    throw new Error("请输入有效金额，最多保留两位小数");
  const [whole, decimal = ""] = value.trim().split(".");
  const cents = Number(whole) * 100 + Number(decimal.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > 99999999999)
    throw new Error("金额需大于 0 且不超过 999,999,999.99 元");
  return cents;
}

export function shareAmount(totalCents: number, people: number): number {
  if (
    !Number.isSafeInteger(totalCents) ||
    totalCents <= 0 ||
    !Number.isInteger(people) ||
    people < 1 ||
    people > 10000
  )
    throw new Error("参与人数需为 1 至 10,000 的整数");
  return Math.floor(totalCents / people + 0.5);
}

export function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(value + "T12:00:00Z");
  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value &&
    value >= "1900-01-01" &&
    value <= "9999-12-31"
  );
}

export function validateEntry(value: unknown): Entry {
  if (!value || typeof value !== "object")
    throw new Error("备份中的记录格式不正确");
  const e = value as Entry;
  if (
    typeof e.id !== "string" ||
    !e.id ||
    e.id.length > 100 ||
    !["performance", "reward"].includes(e.kind) ||
    !Number.isSafeInteger(e.totalCents) ||
    e.totalCents <= 0 ||
    e.totalCents > 99999999999 ||
    !validDate(e.date) ||
    typeof e.note !== "string" ||
    e.note.length > 200 ||
    typeof e.createdAt !== "string" ||
    !Number.isFinite(Date.parse(e.createdAt)) ||
    (e.kind === "reward" && e.people !== 1) ||
    (e.allocation !== undefined && e.kind !== "performance") ||
    (e.repaid !== undefined && typeof e.repaid !== "boolean") ||
    e.amountCents !== (e.allocation !== undefined ? allocate(e.totalCents, e.people, e.allocation).amountCents : shareAmount(e.totalCents, e.people))
  )
    throw new Error("备份中包含无效记录，未导入任何数据");
  return {
    id: e.id,
    kind: e.kind,
    totalCents: e.totalCents,
    people: e.people,
    amountCents: e.amountCents,
    date: e.date,
    note: e.note,
    createdAt: e.createdAt,
    ...(e.allocation !== undefined ? { allocation: { names: [...e.allocation.names], self: e.allocation.self, unlisted: e.allocation.unlisted } } : {}),
    ...(e.repaid !== undefined ? { repaid: e.repaid } : {}),
  };
}

export function parseBackup(raw: string): Entry[] {
  const data = JSON.parse(raw);
  if (
    data?.app !== "yifen" ||
    ![1, 2].includes(data.version) ||
    !Array.isArray(data.records) ||
    data.records.length > 100000
  )
    throw new Error("请选择工作台业绩模块导出的有效备份文件");
  if (data.version === 1 && data.records.some((e: Entry) => e?.allocation !== undefined))
    throw new Error("新分配规则需要版本 2 的备份");
  const entries = data.records.map(validateEntry);
  if (new Set(entries.map((e: Entry) => e.id)).size !== entries.length)
    throw new Error("备份包含重复记录，未导入任何数据");
  return entries;
}

export function summarize(entries: Entry[]) {
  const performanceCents = entries.filter(e => e.kind === "performance").reduce((sum, e) => sum + e.amountCents, 0);
  const rewardCents = entries.filter(e => e.kind === "reward").reduce((sum, e) => sum + e.amountCents, 0);
  return { performanceCents, rewardCents };
}

export function points(cents: number): string {
  return (cents / 70000).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function entriesForMonth(entries: Entry[], month: string): Entry[] {
  return entries.filter(e => e.date.startsWith(`${month}-`));
}

export function dateForMonth(month: string, today = localDate()): string {
  return today.startsWith(`${month}-`) ? today : `${month}-01`;
}

export function money(cents: number): string {
  return (cents / 100).toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
