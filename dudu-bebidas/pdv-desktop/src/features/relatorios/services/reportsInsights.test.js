import { describe, expect, it } from "vitest";
import { aggregateCashResult, buildCostResolver, buildSaleLines } from "./reportsInsights";
import { aggregateTopProducts, periodCutoff } from "./reportsAggregate";

const today = new Date().toISOString().slice(0, 10);
const bill = (category, amount) => ({ category, amount, amount_paid: amount, paid_at: today });

describe("aggregateCashResult — contas por categoria", () => {
  it("junta a mesma categoria escrita de jeitos diferentes", () => {
    // Igual ao relatório da loja: DESPESA FIXA e DESPESA VARIAVEIS apareciam 2x
    const bills = [
      bill("CUSTO VARIAVEIS", 56922.41),
      bill("DESPESA FIXA", 18101.76),
      bill("DESPESA VARIAVEIS", 1200.99),
      bill("Despesa variaveis ", 110.89),
      bill("despesa  fixa", 5.9),
      bill("", 10),
    ];
    const r = aggregateCashResult([], bills, [], { unit: "months", amount: 1 });
    expect(r.billsByCategory).toEqual([
      { category: "CUSTO VARIAVEL", amount: 56922.41 },
      { category: "DESPESAS FIXA", amount: 18107.66 },
      { category: "DESPESAS VARIAVEL", amount: 1311.88 },
      { category: "Sem categoria", amount: 10 },
    ]);
  });
});

describe("periodCutoff — meses do calendário contando o atual", () => {
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const months = (amount, now) => ymd(periodCutoff({ unit: "months", amount }, new Date(now)));

  it("'Este mês' começa no dia 1 do mês atual, qualquer que seja o dia", () => {
    expect(months(1, "2026-12-30T12:00:00")).toBe("2026-12-01");
    expect(months(1, "2026-12-31T12:00:00")).toBe("2026-12-01");
    expect(months(1, "2026-03-30T12:00:00")).toBe("2026-03-01");
  });
  it("3 meses = este + os 2 anteriores, sem pular mês no dia 29–31", () => {
    expect(months(3, "2026-12-31T12:00:00")).toBe("2026-10-01");
    expect(months(3, "2026-05-31T12:00:00")).toBe("2026-03-01");
    expect(months(3, "2026-01-15T12:00:00")).toBe("2025-11-01");
  });
  it("dias: janela corrida desde a meia-noite", () => {
    expect(ymd(periodCutoff({ unit: "days", amount: 30 }, new Date("2026-12-31T12:00:00")))).toBe("2026-12-01");
  });
});

describe("buildCostResolver — custo do fardo", () => {
  const products = [
    { id: "lata", cost_price: 3.5 },
    { id: "fardo", cost_price: 30, pack_of_product_id: "lata", pack_units: 12 },
  ];
  const compra = (product_id, unit_cost, created_at) => ({ reason: "compra", product_id, unit_cost, created_at });

  it("usa a compra da unidade base × tamanho do fardo, mesmo com compra antiga no fardo", () => {
    const costAt = buildCostResolver(products, [
      compra("fardo", 30, "2026-01-01T10:00:00Z"),
      compra("lata", 3, "2026-02-01T10:00:00Z"),
    ]);
    expect(costAt("fardo", "2026-03-01T10:00:00Z")).toBe(36);
  });
  it("sem compra da base antes da venda: usa a do fardo", () => {
    const costAt = buildCostResolver([{ id: "lata", cost_price: null }, products[1]], [compra("fardo", 30, "2026-01-01T10:00:00Z")]);
    expect(costAt("fardo", "2026-03-01T10:00:00Z")).toBe(30);
  });
});

describe("aggregateCashResult — conta paga em mais de uma vez", () => {
  it("cada baixa entra no período da própria data", () => {
    const now = new Date();
    const ym = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 10);
    const payments = [
      { category: "CUSTO FIXO", amount: 500, paid_at: `${ym(lastMonth)}-10` },
      { category: "CUSTO FIXO", amount: 500, paid_at: `${ym(now)}-01` },
    ];
    expect(aggregateCashResult([], payments, [], { unit: "months", amount: 1 }).paid).toBe(500);
    expect(aggregateCashResult([], payments, [], { unit: "months", amount: 2 }).paid).toBe(1000);
  });
});

describe("aggregateCashResult — bonificação nos dois preços", () => {
  it("vale pelo preço do balcão e pelo do site", () => {
    const products = [{ id: "lata", price: 4, old_price: 5, promotion: true }];
    const entries = [{ reason: "bonificacao", product_id: "lata", quantity: 10, created_at: new Date().toISOString() }];
    const r = aggregateCashResult([], [], entries, { unit: "months", amount: 1 }, products);
    expect(r.bonusUnits).toBe(10);
    expect(r.bonusValueBalcao).toBe(50);
    expect(r.bonusValueSite).toBe(40);
  });
});

describe("item devolvido (fiado) sai da venda", () => {
  const orders = [{ id: "o1", created_at: "2026-12-01T10:00:00Z", discount_amount: 0, channel: "balcao" }];
  const items = [
    { order_id: "o1", product_id: "a", name: "A", price: 10, quantity: 3, returned_quantity: 1 },
    { order_id: "o1", product_id: "b", name: "B", price: 5, quantity: 2, returned_quantity: 2 },
  ];

  it("margem conta só o que ficou com o cliente", () => {
    const lines = buildSaleLines(orders, items, () => 6);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ productId: "a", quantity: 2, revenue: 20, cost: 12 });
  });
  it("mais vendidos também", () => {
    expect(aggregateTopProducts(items)).toEqual([{ name: "A", quantity: 2, revenue: 20 }]);
  });
});
