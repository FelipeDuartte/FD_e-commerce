import { describe, expect, it } from "vitest";
import { getStoreStatus } from "./storeStatus";

// Versão estática (fallback sem banco): fecha segunda, domingo e feriado
const at = (day, hour = 12) => new Date(2026, 10, day, hour);

describe("getStoreStatus (fallback sem banco)", () => {
  it("fecha segunda e domingo", () => {
    expect(getStoreStatus(at(9)).reason).toBe("monday");
    expect(getStoreStatus(at(8)).reason).toBe("sunday");
  });

  it("fecha em feriado", () => {
    expect(getStoreStatus(at(20)).reason).toBe("holiday");
  });

  it("abre nos outros dias", () => {
    expect(getStoreStatus(at(11)).open).toBe(true);
  });
});
