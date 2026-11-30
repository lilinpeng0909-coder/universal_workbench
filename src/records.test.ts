import { describe, expect, it } from "vitest";
import {
  parseMoney,
  shareAmount,
  parseBackup,
  validateEntry,
  validDate,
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
describe("金额和均分", () => {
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
