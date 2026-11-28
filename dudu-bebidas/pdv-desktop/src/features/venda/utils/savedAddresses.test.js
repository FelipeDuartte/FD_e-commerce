import { describe, expect, it } from "vitest";
import { dedupeAddresses, searchAddresses } from "./savedAddresses";

const RAW = [
  { name: "Maria Souza", phone: "(31) 99999-1234", street: "Rua das Flores", number: "10", district: "Centro" },
  { name: "Maria", phone: "31999991234", street: "rua das flores", number: "10" },
  { name: "João", phone: "31988887777", street: "Av. Brasil", number: "200", complement: "Apto 3" },
  { name: "Maria Souza", phone: "31999991234", isRetirada: true },
  {},
  { name: "José", phone: "", street: "Rua São João", number: "5" },
];

describe("dedupeAddresses", () => {
  it("tira retirada, vazio e repetido, mantendo o mais recente", () => {
    const list = dedupeAddresses(RAW);
    expect(list).toHaveLength(3);
    expect(list[0]).toEqual({
      name: "Maria Souza", phone: "(31) 99999-1234", street: "Rua das Flores", number: "10", complement: "", district: "Centro",
    });
  });
});

describe("searchAddresses", () => {
  const list = dedupeAddresses(RAW);
  it("por telefone, com ou sem máscara", () => {
    expect(searchAddresses(list, "99999")[0].name).toBe("Maria Souza");
    expect(searchAddresses(list, "(31) 98888")[0].name).toBe("João");
  });
  it("por nome ou rua, sem acento", () => {
    expect(searchAddresses(list, "joao")).toHaveLength(2);
    expect(searchAddresses(list, "brasil")[0].name).toBe("João");
  });
  it("busca curta não traz nada", () => {
    expect(searchAddresses(list, "m")).toEqual([]);
  });
});
