import { describe, expect, it } from "vitest";
import { aggregateRevenueSeries } from "./reportsAggregate";

const now = new Date(2026, 11, 10, 15, 0); // 10/12/2026
const row = (y, m, d, total, extra = {}) => ({ created_at: new Date(y, m, d, 12).toISOString(), total, card_fee_amount: 0, ...extra });

describe("aggregateRevenueSeries — gráfico acompanha o período", () => {
  it("'Este mês': uma barra por dia, do dia 1 até hoje", () => {
    const s = aggregateRevenueSeries([row(2026, 11, 3, 50), row(2026, 11, 3, 25)], { unit: "months", amount: 1 }, now);
    expect(s.granularity).toBe("day");
    expect(s.buckets).toHaveLength(10);
    expect(s.buckets[2]).toMatchObject({ label: "03/12", revenue: 75, count: 2 });
  });

  it("dias: janela corrida, cruzando o mês", () => {
    const s = aggregateRevenueSeries([], { unit: "days", amount: 30 }, now);
    expect(s.granularity).toBe("day");
    expect(s.buckets[0].label).toBe("10/11");
    expect(s.buckets.at(-1).label).toBe("10/12");
  });

  it("3 meses: uma barra por mês, sem taxa da maquininha e sem contar recebimento de fiado como venda", () => {
    const rows = [
      row(2026, 9, 5, 100),
      row(2026, 11, 1, 110, { card_fee_amount: 10 }),
      row(2026, 11, 2, 40, { isReceipt: true }),
    ];
    const s = aggregateRevenueSeries(rows, { unit: "months", amount: 3 }, now);
    expect(s.granularity).toBe("month");
    expect(s.buckets.map((b) => b.revenue)).toEqual([100, 0, 140]);
    expect(s.buckets.at(-1).count).toBe(1);
  });
});
