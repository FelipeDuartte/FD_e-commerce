import { describe, expect, it } from "vitest";
import { shoppingListText } from "./shoppingList";

describe("shoppingListText — lista pra colar no WhatsApp", () => {
  it("uma linha por produto, com a sugestão em fardo quando tem", () => {
    const text = shoppingListText(
      [
        { name: "Heineken lata", toBuy: 115, packSuggestion: { packs: 10, name: "Pack Heineken (12)" } },
        { name: "Coca-Cola 2L", toBuy: 7, packSuggestion: null },
      ],
      "2 semanas",
      new Date(2026, 11, 10),
    );
    expect(text).toBe(
      "Lista de compras — 10/12/2026 (pra 2 semanas)\n" +
        "• Heineken lata: 115 un. (10 × Pack Heineken (12))\n" +
        "• Coca-Cola 2L: 7 un.",
    );
  });
});
