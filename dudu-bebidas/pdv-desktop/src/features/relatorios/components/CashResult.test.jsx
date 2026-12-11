// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import CashResult from "./CashResult";

afterEach(cleanup);

const cash = { received: 1000, paid: 300, balance: 700, billsByCategory: [{ category: "CUSTO FIXO", amount: 300 }], bonusUnits: 0 };

describe("CashResult", () => {
  it("mostra a conta numa linha e as categorias só ao clicar", () => {
    render(<CashResult cash={cash} />);
    expect(screen.getByText("Sobrou")).toBeTruthy();
    expect(screen.queryByText("CUSTO FIXO")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ver contas por categoria ▾" }));
    expect(screen.getByText("CUSTO FIXO")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Esconder contas por categoria ▴" }));
    expect(screen.queryByText("CUSTO FIXO")).toBeNull();
  });
});
