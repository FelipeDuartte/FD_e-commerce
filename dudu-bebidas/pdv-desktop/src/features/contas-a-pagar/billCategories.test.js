import { describe, expect, it } from "vitest";
import { BILL_CATEGORIES, normalizeBillCategory } from "./billCategories";

describe("normalizeBillCategory", () => {
  it.each([
    ["Despesa fixa", "DESPESAS FIXA"],
    ["  DESPESA   FIXA ", "DESPESAS FIXA"],
    ["despesas fixas", "DESPESAS FIXA"],
    ["Despesa variável", "DESPESAS VARIAVEL"],
    ["DESPESA VARIAVEIS", "DESPESAS VARIAVEL"],
    ["despesas variaveis ", "DESPESAS VARIAVEL"],
    ["CUSTO VARIAVEIS", "CUSTO VARIAVEL"],
    ["Custos variáveis", "CUSTO VARIAVEL"],
    ["custo fixo", "CUSTO FIXO"],
  ])("%j → %s", (input, expected) => {
    expect(normalizeBillCategory(input)).toBe(expected);
  });

  it("as 4 da lista ficam iguais", () => {
    for (const c of BILL_CATEGORIES) expect(normalizeBillCategory(c)).toBe(c);
  });

  it("categoria antiga diferente: mantém o texto, limpo", () => {
    expect(normalizeBillCategory("  Consórcio  casa ")).toBe("CONSÓRCIO CASA");
  });

  it("vazio = sem categoria", () => {
    expect(normalizeBillCategory("")).toBeNull();
    expect(normalizeBillCategory(null)).toBeNull();
    expect(normalizeBillCategory("   ")).toBeNull();
  });
});
