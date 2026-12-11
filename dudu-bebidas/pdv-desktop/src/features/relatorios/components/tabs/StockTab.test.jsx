// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import StockTab from "./StockTab";

afterEach(cleanup);

const DAY = 86_400_000;
const products = [
  { id: "a", name: "Heineken", stock: 0 },
  { id: "b", name: "Brahma", stock: 4 },
  { id: "c", name: "Coca", stock: 500 },
];
// 30 vendas de cada nos últimos dias → 1 por dia
const allLines = ["a", "b", "c"].flatMap((id) =>
  Array.from({ length: 30 }, (_, i) => ({ productId: id, quantity: 1, createdAt: new Date(Date.now() - (i + 1) * DAY / 2).toISOString() })),
);

describe("StockTab — lista de compras", () => {
  it("começa só com o que precisa de atenção e 'Todos' mostra o resto", () => {
    render(<StockTab allLines={allLines} products={products} />);
    expect(screen.getByText("Acabou")).toBeTruthy();
    expect(screen.getByText("em 4 dias")).toBeTruthy();
    expect(screen.queryByText("Coca")).toBeNull();
    fireEvent.click(screen.getByText(/^Todos · /));
    expect(screen.getByText("Coca")).toBeTruthy();
  });

  it("copia a lista de compras", async () => {
    const writeText = vi.fn().mockResolvedValue();
    Object.assign(navigator, { clipboard: { writeText } });
    render(<StockTab allLines={allLines} products={products} />);
    fireEvent.click(screen.getByRole("button", { name: "📋 Copiar lista" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "✓ Copiado" })).toBeTruthy());
    expect(writeText.mock.calls[0][0]).toMatch(/• Heineken: 14 un\./);
  });
});
