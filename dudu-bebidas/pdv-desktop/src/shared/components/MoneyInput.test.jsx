// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import MoneyInput from "./MoneyInput";

afterEach(cleanup);

function Harness({ initial = "", onValue }) {
  const [v, setV] = useState(initial);
  return (
    <MoneyInput
      name="amount"
      aria-label="valor"
      value={v}
      onChange={(e) => {
        setV(e.target.value);
        onValue?.(e.target);
      }}
    />
  );
}
const input = () => screen.getByLabelText("valor");
const shown = () => input().value.replace(/ /g, " ");
const type = (text) => fireEvent.change(input(), { target: { value: text } });

describe("MoneyInput", () => {
  it("digitar entra pela direita e aparece em R$", () => {
    const onValue = vi.fn();
    render(<Harness onValue={onValue} />);
    type("1");
    expect(shown()).toBe("R$ 0,01");
    type("R$ 0,015");
    expect(shown()).toBe("R$ 0,15");
    type("R$ 0,1500");
    expect(shown()).toBe("R$ 15,00");
    expect(onValue).toHaveBeenLastCalledWith(expect.objectContaining({ name: "amount", value: "15.00" }));
  });

  it("milhar com ponto", () => {
    render(<Harness />);
    type("123456789");
    expect(shown()).toBe("R$ 1.234.567,89");
  });

  it("apagar tudo deixa vazio", () => {
    const onValue = vi.fn();
    render(<Harness initial="15.00" onValue={onValue} />);
    expect(shown()).toBe("R$ 15,00");
    type("");
    expect(shown()).toBe("");
    expect(onValue).toHaveBeenLastCalledWith(expect.objectContaining({ value: "" }));
  });

  it("valor que já vem do banco como número", () => {
    render(<MoneyInput aria-label="valor" value={7.5} onChange={() => {}} />);
    expect(shown()).toBe("R$ 7,50");
  });

  it("zero digitado vale zero (abrir caixa sem troco)", () => {
    const onValue = vi.fn();
    render(<Harness onValue={onValue} />);
    type("0");
    expect(onValue).toHaveBeenLastCalledWith(expect.objectContaining({ value: "0.00" }));
    expect(shown()).toBe("R$ 0,00");
  });
});
