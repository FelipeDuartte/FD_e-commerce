import { describe, expect, it } from "vitest";
import { stockTarget } from "./stockTarget";

describe("stockTarget — compra/bonificação de fardo entra na unidade base", () => {
  it("produto comum: ele mesmo, 1 por 1", () => {
    expect(stockTarget({ id: "brahma-lata" })).toEqual({ productId: "brahma-lata", units: 1 });
  });
  it("fardo de 12: vai pra base, 12 unidades por fardo", () => {
    expect(stockTarget({ id: "brahma-fardo", pack_of_product_id: "brahma-lata", pack_units: 12 }))
      .toEqual({ productId: "brahma-lata", units: 12 });
  });
  it("fardo sem tamanho válido: fica nele mesmo", () => {
    expect(stockTarget({ id: "x", pack_of_product_id: "y", pack_units: null })).toEqual({ productId: "x", units: 1 });
  });
});
