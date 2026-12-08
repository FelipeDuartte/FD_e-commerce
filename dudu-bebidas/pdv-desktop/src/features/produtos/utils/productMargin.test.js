import { describe, expect, it } from "vitest";
import { currentCost, productMargin } from "./productMargin";

const byId = (...ps) => new Map(ps.map((p) => [p.id, p]));

describe("productMargin — margem da aba Produtos", () => {
  it("usa o preço de tabela do balcão, não a promoção do site", () => {
    // tabela 10, site em promoção a 8, custo 6 → no balcão a margem é 40%
    const p = { id: "a", price: 8, old_price: 10, promotion: true, cost_price: 6 };
    expect(productMargin(p, byId(p))).toEqual({ price: 10, cost: 6, profit: 4, pct: 40 });
  });
  it("sem promoção usa o preço normal", () => {
    const p = { id: "a", price: 10, old_price: null, promotion: false, cost_price: 7.5 };
    expect(productMargin(p, byId(p)).pct).toBe(25);
  });
  it("sem custo: sem margem", () => {
    const p = { id: "a", price: 10, cost_price: null };
    expect(productMargin(p, byId(p))).toMatchObject({ profit: null, pct: null });
  });
  it("fardo: custo da unidade base × tamanho do fardo", () => {
    const base = { id: "lata", price: 5, cost_price: 3 };
    const fardo = { id: "fardo", price: 50, cost_price: 30, pack_of_product_id: "lata", pack_units: 12 };
    expect(currentCost(fardo, byId(base, fardo))).toBe(36);
    expect(productMargin(fardo, byId(base, fardo)).profit).toBe(14);
  });
  it("fardo cuja base não tem custo: usa o do próprio fardo", () => {
    const base = { id: "lata", price: 5, cost_price: null };
    const fardo = { id: "fardo", price: 50, cost_price: 30, pack_of_product_id: "lata", pack_units: 12 };
    expect(currentCost(fardo, byId(base, fardo))).toBe(30);
  });
});
