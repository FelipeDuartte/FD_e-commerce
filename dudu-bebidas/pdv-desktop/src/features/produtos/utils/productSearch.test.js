import { describe, expect, it } from "vitest";
import { matchesProductSearch } from "./productSearch";

const heineken = { id: "heineken-lata", name: "Heineken Lata 350ml", ean: "7896045505630" };

describe("matchesProductSearch — busca da aba Produtos", () => {
  it("por nome, sem diferenciar maiúscula", () => {
    expect(matchesProductSearch(heineken, "heineken")).toBe(true);
  });
  it("pelo código de barras inteiro (leitor)", () => {
    expect(matchesProductSearch(heineken, "7896045505630")).toBe(true);
  });
  it("por um pedaço do código de barras", () => {
    expect(matchesProductSearch(heineken, "5505630")).toBe(true);
  });
  it("pelo ID", () => {
    expect(matchesProductSearch(heineken, "heineken-lata")).toBe(true);
  });
  it("produto sem código de barras não quebra", () => {
    expect(matchesProductSearch({ id: "x", name: "Gelo" }, "789")).toBe(false);
  });
  it("busca vazia mostra tudo", () => {
    expect(matchesProductSearch(heineken, "  ")).toBe(true);
  });
});
