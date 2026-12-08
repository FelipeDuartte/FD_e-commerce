import { describe, expect, it } from "vitest";
import { applyCreditCardFee, DEFAULT_INSTALLMENT_FEE_RATE } from "./creditFee";

describe("applyCreditCardFee (PDV)", () => {
  it("1x usa a taxa da maquininha", () => {
    expect(applyCreditCardFee(100, 1)).toBe(103.37);
  });
  it("parcelado usa a taxa da parcela", () => {
    expect(applyCreditCardFee(100, 3)).toBe(106.97);
  });
  it("tabela da loja tem prioridade", () => {
    expect(applyCreditCardFee(200, 1, { 1: 0.05 })).toBe(210.53);
  });
  it("depois da maquininha tirar a taxa do valor cobrado, sobra a venda inteira", () => {
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const charged = applyCreditCardFee(100, n);
      const rate = DEFAULT_INSTALLMENT_FEE_RATE[n];
      expect(charged * (1 - rate)).toBeGreaterThanOrEqual(99.995);
    }
    expect(applyCreditCardFee(100, 8)).toBe(112.02);
  });
  it("sem taxa (parcela fora da tabela) não muda o total", () => {
    expect(applyCreditCardFee(100, 12)).toBe(100);
  });
  it("mesmo resultado do site para o mesmo total", async () => {
    const site = await import("../../../../../src/features/checkout/checkoutConstants");
    expect(applyCreditCardFee(87.4, 1)).toBe(site.applyCreditCardFee(87.4, "credit_card", 1));
  });
});
