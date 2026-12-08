import { describe, expect, it } from "vitest";
import { aggregateCashResult, buildCostResolver } from "./reportsInsights";
import { periodCutoff } from "./reportsAggregate";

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
