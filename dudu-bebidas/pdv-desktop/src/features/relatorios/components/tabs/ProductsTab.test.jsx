// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ProductsTab from "./ProductsTab";
import { aggregateAbc, aggregateByCategory } from "../../services/reportsInsights";

afterEach(cleanup);

// 20 produtos: 18 cervejas e 2 gelos; o faturamento cai de 200 a 10.
const products = Array.from({ length: 20 }, (_, i) => ({
  id: `p${i}`,
  name: `Produto ${i}`,
  category: i < 18 ? "cerveja" : "gelo",
}));
const lines = products.map((p, i) => ({ productId: p.id, name: p.name, quantity: i + 1, revenue: 200 - i * 10 }));
const data = {
  abc: aggregateAbc(lines, products),
  byCategory: aggregateByCategory(lines, products),
  packVsUnit: [],
};

const names = () =>
  within(screen.getByRole("table"))
    .getAllByRole("row")
    .slice(1)
    .map((r) => r.cells[1].textContent);

describe("ProductsTab — ranking de produtos", () => {
  it("mostra 15 e 'Ver todos' abre o resto", () => {
    render(<ProductsTab data={data} />);
    expect(names()).toHaveLength(15);
    fireEvent.click(screen.getByRole("button", { name: "Ver todos os 20 ▾" }));
    expect(names()).toHaveLength(20);
  });

  it("filtra pela classe", () => {
    render(<ProductsTab data={data} />);
    const a = data.abc.summary.find((s) => s.cls === "A");
    fireEvent.click(screen.getByText(`A · ${a.count} essenciais`));
    expect(names()).toHaveLength(a.count);
  });

  it("'Ver produtos' da categoria filtra o ranking e 'Limpar filtro' volta", () => {
    render(<ProductsTab data={data} />);
    const gelo = screen.getAllByText("gelo").find((e) => e.classList.contains("rpt-payment-label"));
    fireEvent.click(within(gelo.closest(".rpt-stack-row")).getByRole("button", { name: "Ver produtos →" }));
    expect(names().sort()).toEqual(["Produto 18", "Produto 19"]);
    fireEvent.click(screen.getByRole("button", { name: "✕ Limpar filtro" }));
    expect(names()).toHaveLength(15);
  });

  it("'Mais vendidos' ordena pela quantidade", () => {
    render(<ProductsTab data={data} />);
    expect(names()[0]).toBe("Produto 19");
    fireEvent.click(screen.getByText("Mais faturado"));
    expect(names()[0]).toBe("Produto 0");
  });
});

describe("ProductsTab — avulso × fardo", () => {
  const pack = (name, unitPrice, packUnitPrice, extra = {}) => ({
    name, unitQty: 50, packQty: 10, packUnits: 120, packSharePct: 70.6, unitPrice, packUnitPrice, packNames: "", ...extra,
  });

  it("já mostra se o fardo sai mais barato ou mais caro por unidade", () => {
    render(
      <ProductsTab
        data={{
          ...data,
          packVsUnit: [
            pack("Heineken", 5.5, 5),
            pack("Brahma", 5, 5.5),
            pack("Skol", null, 4, { unitQty: 0, packSharePct: 100 }),
          ],
        }}
      />,
    );
    expect(screen.getByText(/fardo 9% mais barato/i)).toBeTruthy();
    expect(screen.getByText(/fardo 10% mais caro/i)).toBeTruthy();
    expect(screen.getByText(/só saiu em fardo/i)).toBeTruthy();
    expect(screen.getAllByText(/50 avulsas · 10 fardos \(120 un\.\)/)).toHaveLength(2);
  });
});
