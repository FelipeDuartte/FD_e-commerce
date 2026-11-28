import { describe, expect, it } from "vitest";
import { addProductLine, buildEditItems, estimateEditedTotal, linesFromSale } from "./editSale";

const SALE = {
  total: 12,
  discountAmount: 0,
  cardFeeAmount: 0,
  paymentMethod: "cash",
  orderItems: [{ id: "i1", name: "Heineken", price: 6, quantity: 2 }],
};
const BRAHMA = { id: "brahma", name: "Brahma", price: 8.5, promotion: false, old_price: null };

describe("editSale", () => {
  it("adiciona produto novo e soma quando adiciona de novo", () => {
    let lines = addProductLine(linesFromSale(SALE), BRAHMA);
    lines = addProductLine(lines, BRAHMA);
    expect(lines).toHaveLength(2);
    expect(lines[1]).toMatchObject({ orderItemId: null, productId: "brahma", quantity: 2, price: 8.5 });
  });

  it("produto novo usa o preço de balcão (sem a promoção do site)", () => {
    const lines = addProductLine([], { ...BRAHMA, price: 7, promotion: true, old_price: 8.5 });
    expect(lines[0].price).toBe(8.5);
  });

  it("total em dinheiro: soma simples", () => {
    const lines = addProductLine(linesFromSale(SALE), BRAHMA);
    expect(estimateEditedTotal(SALE, lines)).toBe(20.5);
  });

  it("desconto na mesma proporção", () => {
    const sale = { ...SALE, discountAmount: 1.2, total: 10.8 };
    const lines = linesFromSale(sale).map((l) => ({ ...l, quantity: 4 }));
    expect(estimateEditedTotal(sale, lines)).toBe(21.6);
  });

  it("crédito mantém a taxa (igual ao banco)", () => {
    const sale = {
      total: 8.78, discountAmount: 0, cardFeeAmount: 0.28, paymentMethod: "credit_card",
      orderItems: [{ id: "i2", name: "Brahma", price: 8.5, quantity: 1 }],
    };
    const lines = linesFromSale(sale).map((l) => ({ ...l, quantity: 2 }));
    expect(estimateEditedTotal(sale, lines)).toBe(17.56);
  });

  it("monta o corpo da chamada", () => {
    const lines = addProductLine(linesFromSale(SALE), BRAHMA);
    expect(buildEditItems(lines)).toEqual([
      { order_item_id: "i1", quantity: 2 },
      { product_id: "brahma", quantity: 1 },
    ]);
  });
});
