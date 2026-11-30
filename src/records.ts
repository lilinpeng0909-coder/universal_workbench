export type RecordKind = "performance" | "reward";
export interface Entry {
  id: string;
  kind: RecordKind;
  totalCents: number;
  people: number;
  amountCents: number;
  date: string;
  note: string;
  createdAt: string;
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
    e.amountCents !== shareAmount(e.totalCents, e.people)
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
  };
}

export function parseBackup(raw: string): Entry[] {
  const data = JSON.parse(raw);
  if (
    data?.app !== "yifen" ||
    data.version !== 1 ||
    !Array.isArray(data.records) ||
    data.records.length > 100000
  )
    throw new Error("请选择「一份」导出的有效备份文件");
  const entries = data.records.map(validateEntry);
  if (new Set(entries.map((e: Entry) => e.id)).size !== entries.length)
    throw new Error("备份包含重复记录，未导入任何数据");
  return entries;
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
