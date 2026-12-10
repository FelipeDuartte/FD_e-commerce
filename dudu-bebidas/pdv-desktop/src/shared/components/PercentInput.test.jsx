// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import PercentInput from "./PercentInput";

afterEach(cleanup);

function Harness({ onValue }) {
  const [v, setV] = useState("");
  return (
    <PercentInput
      aria-label="desconto"
      value={v}
      onChange={(e) => {
        setV(e.target.value);
        onValue?.(e.target.value);
      }}
    />
  );
}
const input = () => screen.getByLabelText("desconto");
const type = (text) => fireEvent.change(input(), { target: { value: text } });

describe("PercentInput", () => {
  it("digita e já aparece com %", () => {
    const onValue = vi.fn();
    render(<Harness onValue={onValue} />);
    type("1");
    expect(input().value).toBe("1%");
    type("10%");
    expect(input().value).toBe("10%");
    expect(onValue).toHaveBeenLastCalledWith("10");
  });

  it("vírgula pra decimal, no máximo 2 casas", () => {
    const onValue = vi.fn();
    render(<Harness onValue={onValue} />);
    type("12");
    type("12,%");
    expect(input().value).toBe("12,%");
    type("12,5%");
    expect(input().value).toBe("12,5%");
    expect(onValue).toHaveBeenLastCalledWith("12.5");
    type("12,555%");
    expect(input().value).toBe("12,55%");
  });

  it("não passa de 100%", () => {
    render(<Harness />);
    type("150");
    expect(input().value).toBe("100%");
  });

  it("backspace no fim apaga o último dígito, não só o %", () => {
    render(<Harness />);
    type("15");
    type("15"); // o % foi apagado
    expect(input().value).toBe("1%");
    type("");
    expect(input().value).toBe("");
  });

  it("selecionar tudo e digitar troca o valor", () => {
    render(<Harness />);
    type("10");
    type("5");
    expect(input().value).toBe("5%");
  });
});
