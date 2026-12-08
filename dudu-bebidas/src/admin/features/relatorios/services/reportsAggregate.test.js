import { describe, expect, it } from "vitest";
import { filterByPeriod, periodStart } from "./reportsAggregate";

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

describe("periodStart (admin) — meses do calendário contando o atual", () => {
  it("'Este mês' começa no dia 1, mesmo no dia 31", () => {
    expect(ymd(periodStart(1, new Date("2026-12-30T12:00:00")))).toBe("2026-12-01");
    expect(ymd(periodStart(1, new Date("2026-12-31T12:00:00")))).toBe("2026-12-01");
  });
  it("3 meses no dia 31 não pula mês", () => {
    expect(ymd(periodStart(3, new Date("2026-05-31T12:00:00")))).toBe("2026-03-01");
  });
  it("filtra pela data de início", () => {
    const orders = [{ created_at: "2026-11-30T23:00:00" }, { created_at: "2026-12-01T08:00:00" }];
    expect(filterByPeriod(orders, 1, new Date("2026-12-31T12:00:00"))).toEqual([orders[1]]);
  });
});
