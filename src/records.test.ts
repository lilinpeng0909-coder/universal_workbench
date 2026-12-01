import { describe, expect, it } from "vitest";
import {
  parseMoney,
  shareAmount,
  parseBackup,
  validateEntry,
  validDate,
  allocate,
  roleAllocation,
  debtDirection,
  points,
  summarize,
  entriesForMonth,
  dateForMonth,
  type Entry,
} from "./records";
const entry: Entry = {
  id: "one",
  kind: "performance",
  totalCents: 100000,
  people: 3,
  amountCents: 33333,
  date: "2026-11-30",
  note: "",
  createdAt: "2026-11-30T00:00:00Z",
};
describe("主辅接待与门店调账", () => {
  it("按本人实际调账方向分类，已还不改变分类、金额或积分，备份保留状态", () => {
    for (const role of [0, 1, 2]) {
      const allocation = roleAllocation(3, role, "小王");
      const record = { ...entry, totalCents: 30000, amountCents: allocate(30000, 3, allocation).amountCents, allocation };
      expect(debtDirection(record)).toBe([undefined, "payable", "receivable"][role]);
      const repaid = { ...record, repaid: true };
      expect(debtDirection(repaid)).toBe(debtDirection(record));
      expect(summarize([repaid])).toEqual(summarize([record]));
      expect(parseBackup(JSON.stringify({ app: "yifen", version: 2, records: [repaid] }))).toEqual([repaid]);
      expect(() => validateEntry({ ...record, repaid: "true" })).toThrow();
    }
    expect(debtDirection(entry)).toBeUndefined();
    expect(debtDirection({ ...entry, kind: "reward" })).toBeUndefined();
    for (const people of [1, 2]) {
      const allocation = roleAllocation(people, 0);
      expect(debtDirection({ ...entry, people, allocation })).toBeUndefined();
    }
  });
  it("记录调账对方姓名，备份保留姓名且金额不变", () => {
    for (const role of [1, 2]) {
      const allocation = roleAllocation(3, role, " 小王 ");
      expect(allocation.names[role === 1 ? 2 : 1]).toBe("小王");
      expect(allocation.names[role]).toBe("我");
      const result = allocate(30000, 3, allocation);
      expect(result.amountCents).toBe(7500);
      expect(result.balance[role]).toBe(role === 1 ? -7500 : 7500);
      const record = { ...entry, totalCents: 30000, amountCents: 7500, allocation };
      expect(parseBackup(JSON.stringify({ app: "yifen", version: 2, records: [record] }))).toEqual([record]);
    }
    expect(() => allocate(30000, 3, roleAllocation(3, 1, "我"))).toThrow();
    expect(() => allocate(30000, 3, roleAllocation(3, 1, "王".repeat(41)))).toThrow();
  });
  it("简化角色默认独自全额、两人各半、三人按角色调账", () => {
    expect(allocate(30000, 1, roleAllocation(1, 0)).amountCents).toBe(30000);
    expect(allocate(30000, 2, roleAllocation(2, 0)).amountCents).toBe(15000);
    for (const role of [0, 1, 2]) {
      const allocation = roleAllocation(3, role);
      const result = allocate(30000, 3, allocation);
      expect(allocation.names[role]).toBe("我");
      expect(result.amountCents).toBe([15000, 7500, 7500][role]);
      expect(result.recorded[role]).toBe([15000, 15000, 0][role]);
      expect(result.balance[role]).toBe([0, -7500, 7500][role]);
      expect(validateEntry({ ...entry, totalCents: 30000, amountCents: result.amountCents, allocation }).allocation).toEqual(allocation);
    }
    expect(() => roleAllocation(4, 0)).toThrow();
    expect(() => roleAllocation(3, 3)).toThrow();
  });
  it("支持本人为 A、B、C，A/B 录入时 B 欠 C 75 元", () => {
    for (const self of [0, 1, 2]) {
      const result = allocate(30000, 3, { names: ["A", "B", "C"], self, unlisted: 2 });
      expect(result.actual).toEqual([15000, 7500, 7500]);
      expect(result.recorded).toEqual([15000, 15000, 0]);
      expect(result.amountCents).toBe([15000, 7500, 7500][self]);
      expect(result.balance).toEqual([0, -7500, 7500]);
      expect(result.transfers).toEqual([{ from: 1, to: 2, cents: 7500 }]);
    }
  });
  it("支持另外两种门店录入组合", () => {
    expect(allocate(30000, 3, { names: ["A", "B", "C"], self: 0, unlisted: 1 }).transfers).toEqual([{ from: 2, to: 1, cents: 7500 }]);
    expect(allocate(30000, 3, { names: ["A", "B", "C"], self: 0, unlisted: 0 }).transfers).toEqual([{ from: 1, to: 0, cents: 7500 }, { from: 2, to: 0, cents: 7500 }]);
    expect(allocate(30000, 1, { names: ["我"], self: 0, unlisted: -1 }).amountCents).toBe(30000);
    expect(allocate(30000, 2, { names: ["A", "B"], self: 1, unlisted: -1 }).amountCents).toBe(15000);
  });
  it("包括不足一分的情况，分配及调账始终守恒", () => {
    for (let cents = 1; cents <= 101; cents++) for (const unlisted of [0, 1, 2]) {
      const result = allocate(cents, 3, { names: ["A", "B", "C"], self: 2, unlisted });
      expect(result.actual.reduce((a, b) => a + b, 0)).toBe(cents);
      expect(result.recorded.reduce((a, b) => a + b, 0)).toBe(cents);
      const settled = [...result.recorded];
      for (const transfer of result.transfers) {
        settled[transfer.from]! -= transfer.cents;
        settled[transfer.to]! += transfer.cents;
      }
      expect(settled).toEqual(result.actual);
    }
  });
  it("拒绝无效人数、重复姓名和无效选择", () => {
    const allocation = { names: ["A", "B", "C"], self: 0, unlisted: 2 };
    for (const people of [0, 4, 1.5]) expect(() => allocate(30000, people, allocation)).toThrow();
    for (const patch of [{ self: 3 }, { unlisted: -1 }, { names: ["A", "A", "C"] }, { names: ["", "B", "C"] }])
      expect(() => allocate(30000, 3, { ...allocation, ...patch })).toThrow();
  });
  it("新备份保留分配信息并拒绝篡改，仍支持旧备份", () => {
    const updated = { ...entry, allocation: { names: ["A", "B", "C"], self: 1, unlisted: 2 }, amountCents: 25000 };
    const backup = (record: unknown) => JSON.stringify({ app: "yifen", version: 2, records: [record] });
    expect(parseBackup(backup(updated))).toEqual([updated]);
    expect(() => parseBackup(backup({ ...updated, amountCents: 33333 }))).toThrow();
    expect(() => parseBackup(backup({ ...updated, kind: "reward" }))).toThrow();
    expect(parseBackup(backup(entry))).toEqual([entry]);
  });
});
describe("金额和均分", () => {
  it("700 元业绩换算 1 积分，奖励单独累计且不参与积分", () => {
    expect(points(70000)).toBe("1.00");
    expect(points(69999)).toBe("1.00");
    expect(points(139999)).toBe("2.00");
    expect(points(140000)).toBe("2.00");
    expect(points(35000)).toBe("0.50");
    expect(points(7500)).toBe("0.11");
    expect(points(23333)).toBe("0.33");
    expect(points(0)).toBe("0.00");
    const result = summarize([
      { ...entry, amountCents: 35000 },
      { ...entry, amountCents: 35000 },
      { ...entry, kind: "reward", amountCents: 50000 },
    ]);
    expect(result).toEqual({ performanceCents: 70000, rewardCents: 50000 });
    expect(points(result.performanceCents)).toBe("1.00");
    expect(summarize([])).toEqual({ performanceCents: 0, rewardCents: 0 });
    expect(points(summarize([{ ...entry, amountCents: 23333 }, { ...entry, amountCents: 23333 }, { ...entry, amountCents: 23334 }]).performanceCents)).toBe("1.00");
  });
  it("业绩与奖励按年月独立汇总，零头不跨月结转", () => {
    const records: Entry[] = [
      { ...entry, date: "2026-11-30", amountCents: 69999 },
      { ...entry, date: "2026-11-01", kind: "reward", amountCents: 10000 },
      { ...entry, date: "2026-12-01", amountCents: 1 },
      { ...entry, date: "2026-12-31", kind: "reward", amountCents: 20000 },
      { ...entry, date: "2025-12-01", amountCents: 70000 },
    ];
    expect(summarize(entriesForMonth(records, "2026-11"))).toEqual({ performanceCents: 69999, rewardCents: 10000 });
    expect(summarize(entriesForMonth(records, "2026-12"))).toEqual({ performanceCents: 1, rewardCents: 20000 });
    expect(points(summarize(entriesForMonth(records, "2026-12")).performanceCents)).toBe("0.00");
    expect(entriesForMonth(records, "2027-01")).toEqual([]);
  });
  it("新增日期跟随所选月份，包括跨年和闰年", () => {
    expect(dateForMonth("2026-12", "2026-12-15")).toBe("2026-12-15");
    expect(dateForMonth("2026-11", "2026-12-31")).toBe("2026-11-01");
    expect(dateForMonth("2027-01", "2026-12-31")).toBe("2027-01-01");
    expect(dateForMonth("2024-02", "2026-12-31")).toBe("2024-02-01");
  });
  it("精确解析分并将每人金额四舍五入", () => {
    expect(parseMoney("10.01")).toBe(1001);
    expect(parseMoney("0.29")).toBe(29);
    expect(shareAmount(100000, 3)).toBe(33333);
    expect(shareAmount(100, 6)).toBe(17);
    expect(shareAmount(1, 2)).toBe(1);
    expect(shareAmount(1, 3)).toBe(0);
  });
  it("拒绝无效金额、人数和日期", () => {
    for (const value of ["0", "-1", "1.001", "NaN", "1e3", "1000000000"])
      expect(() => parseMoney(value)).toThrow();
    for (const people of [0, -1, 1.5, NaN, 10001])
      expect(() => shareAmount(100, people)).toThrow();
    expect(validDate("2026-02-30")).toBe(false);
    expect(validDate("2024-02-29")).toBe(true);
  });
});
describe("备份校验", () => {
  const backup = (records: unknown[]) =>
    JSON.stringify({ app: "yifen", version: 1, records });
  it("保留总额、人数和个人份额，奖励全额入账", () => {
    expect(parseBackup(backup([entry]))).toEqual([entry]);
    expect(
      validateEntry({
        ...entry,
        kind: "reward",
        people: 1,
        amountCents: 100000,
      }).amountCents,
    ).toBe(100000);
  });
  it("拒绝篡改金额、无效类型和重复记录", () => {
    expect(() =>
      parseBackup(backup([{ ...entry, amountCents: 100000 }])),
    ).toThrow();
    expect(() => parseBackup(backup([{ ...entry, kind: "other" }]))).toThrow();
    expect(() => parseBackup(backup([entry, entry]))).toThrow();
    expect(() => parseBackup("{}")).toThrow();
  });
});
