// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import MarginsTab from "./MarginsTab";
import { aggregateMargins } from "../../services/reportsInsights";

afterEach(cleanup);

const products = [
  { id: "a", name: "Cerveja A", category: "cerveja" },
  { id: "b", name: "Cerveja B", category: "cerveja" },
  { id: "c", name: "Gelo", category: "gelo" },
  { id: "d", name: "Carvão", category: "outros" },
];
const line = (productId, revenue, cost) => ({ productId, name: productId, quantity: 1, revenue, cost, channel: "balcao" });
const margins = aggregateMargins(
  [line("a", 10, 6), line("b", 10, 12), line("c", 10, 9), line("d", 10, null)],
  products,
);
const data = { margins, marginsByChannel: null };

const productNames = () =>
  within(screen.getByRole("table"))
    .getAllByRole("row")
    .slice(1)
    .map((r) => r.cells[0].textContent);

describe("MarginsTab", () => {
  it("mostra os 4 números no topo", () => {
    const { container } = render(<MarginsTab data={data} />);
    const labels = [...container.querySelectorAll(".rpt-summary-label")].map((e) => e.textContent);
    expect(labels).toEqual(["Vendido", "Custo dos produtos", "Lucro bruto", "Margem"]);
  });

  it("atenção: 'Ver quais' filtra a tabela; 'Limpar filtro' volta tudo", () => {
    render(<MarginsTab data={data} />);
    expect(screen.getByText(/1 produto vendido abaixo do custo/)).toBeTruthy();
    const [belowBtn] = screen.getAllByRole("button", { name: "Ver quais →" });
    fireEvent.click(belowBtn);
    expect(productNames()).toEqual(["Cerveja B"]);
    fireEvent.click(screen.getByRole("button", { name: "✕ Limpar filtro" }));
    expect(productNames()).toHaveLength(4);
  });

  it("categoria: botão 'Ver produtos' abre os produtos dela", () => {
    render(<MarginsTab data={data} />);
    fireEvent.click(screen.getByText("🗂️ Por categoria"));
    const row = screen.getByText("cerveja").closest("tr");
    fireEvent.click(within(row).getByRole("button", { name: "Ver produtos →" }));
    expect(productNames().sort()).toEqual(["Cerveja A", "Cerveja B"]);
  });
});
