// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../shared/services/addressService", () => ({
  listSavedDeliveryAddresses: async () => [
    { name: "Maria", phone: "31999991234", street: "Rua A", number: "10", complement: "", district: "Centro" },
  ],
}));
const { default: EditSaleModal } = await import("./EditSaleModal");

afterEach(cleanup);

const SALE = {
  orderId: "o1",
  orderNumber: 7,
  total: 12,
  discountAmount: 0,
  cardFeeAmount: 0,
  paymentMethod: "cash",
  deliveryAddress: null,
  orderItems: [{ id: "i1", name: "Heineken", price: 6, quantity: 2 }],
};
const PRODUCTS = [
  { id: "brahma", name: "Brahma 600ml", price: 8.5, promotion: false, old_price: null, is_active: true, stock: 5 },
  { id: "zerado", name: "Brahma Zero", price: 7, is_active: true, stock: 0 },
];
const txt = () => document.body.textContent.replace(/ /g, " ");

describe("EditSaleModal", () => {
  it("muda quantidade, adiciona produto, vira entrega e salva", async () => {
    const onConfirm = vi.fn().mockResolvedValue();
    render(<EditSaleModal sale={SALE} products={PRODUCTS} onConfirm={onConfirm} onDismiss={() => {}} />);

    fireEvent.click(screen.getByLabelText("Mais Heineken"));
    fireEvent.change(screen.getByLabelText("Adicionar produto"), { target: { value: "brahma" } });
    expect(txt()).not.toContain("Brahma Zero");
    fireEvent.click(screen.getByText("Brahma 600ml"));
    expect(txt()).toContain("R$ 12,00 R$ 26,50");

    fireEvent.click(screen.getByText("🚚 Entrega"));
    fireEvent.change(screen.getByLabelText("Buscar endereço salvo"), { target: { value: "9999" } });
    fireEvent.click(await screen.findByText("Maria"));

    fireEvent.click(screen.getByText("Salvar"));
    await waitFor(() => expect(onConfirm).toHaveBeenCalled());
    expect(onConfirm.mock.calls[0][0]).toEqual({
      items: [
        { order_item_id: "i1", quantity: 3 },
        { product_id: "brahma", quantity: 1 },
      ],
      address: { name: "Maria", street: "Rua A", number: "10", complement: null, district: "Centro", phone: "31999991234" },
      payments: null,
      installments: null,
    });
  });

  it("não salva sem itens nem entrega sem número", async () => {
    const onConfirm = vi.fn();
    render(<EditSaleModal sale={SALE} products={PRODUCTS} onConfirm={onConfirm} onDismiss={() => {}} />);
    fireEvent.click(screen.getByText("🚚 Entrega"));
    fireEvent.click(screen.getByText("Salvar"));
    expect(txt()).toContain("Informe rua e número da entrega.");

    fireEvent.click(screen.getByText("🏪 Retirada"));
    fireEvent.click(screen.getByLabelText("Remover Heineken"));
    fireEvent.click(screen.getByText("Salvar"));
    expect(txt()).toContain("pelo menos um item");
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("troca pra crédito em 3x: total com a taxa e manda o pagamento", async () => {
    const onConfirm = vi.fn().mockResolvedValue();
    const rate = { 3: 0.1 };
    render(<EditSaleModal sale={SALE} products={PRODUCTS} installmentFeeRate={rate} onConfirm={onConfirm} onDismiss={() => {}} />);
    fireEvent.change(screen.getByLabelText("Forma de pagamento"), { target: { value: "credit_card" } });
    fireEvent.change(screen.getByLabelText("Parcelas"), { target: { value: "3" } });
    expect(txt()).toContain("R$ 13,33"); // 12 ÷ (1 − 0,10)
    fireEvent.click(screen.getByText("Salvar"));
    await waitFor(() => expect(onConfirm).toHaveBeenCalled());
    expect(onConfirm.mock.calls[0][0]).toMatchObject({ payments: [{ method: "credit_card" }], installments: 3 });
  });

  it("pagamento: um botão só, que alterna entre uma forma e dividido", () => {
    render(<EditSaleModal sale={SALE} products={PRODUCTS} onConfirm={vi.fn()} onDismiss={() => {}} />);
    expect(screen.queryByText("← Pagamento único")).toBeNull();
    fireEvent.click(screen.getByText("🔀 Dividido"));
    expect(screen.queryByText("🔀 Dividido")).toBeNull();
    fireEvent.click(screen.getByText("← Pagamento único"));
    expect(screen.getByText("🔀 Dividido")).toBeTruthy();
  });

  it("dividido: partes acompanham o total novo até o operador mexer", async () => {
    const onConfirm = vi.fn().mockResolvedValue();
    const sale = { ...SALE, paymentMethod: "misto", payments: [{ method: "cash", amount: 8 }, { method: "pix", amount: 4 }] };
    render(<EditSaleModal sale={sale} products={PRODUCTS} onConfirm={onConfirm} onDismiss={() => {}} />);
    fireEvent.click(screen.getByLabelText("Mais Heineken"));
    expect(screen.getByLabelText("Valor 1").value.replace(/\u00a0/g, " ")).toBe("R$ 12,00");
    expect(screen.getByLabelText("Valor 2").value.replace(/\u00a0/g, " ")).toBe("R$ 6,00");

    fireEvent.change(screen.getByLabelText("Valor 1"), { target: { value: "1000" } });
    expect(txt()).toContain("Falta alocar: R$ 2,00");
    fireEvent.click(screen.getByText("Salvar"));
    expect(txt()).toContain("A soma do pagamento precisa ser R$ 18,00.");

    fireEvent.change(screen.getByLabelText("Valor 2"), { target: { value: "800" } });
    fireEvent.click(screen.getByText("Salvar"));
    await waitFor(() => expect(onConfirm).toHaveBeenCalled());
    expect(onConfirm.mock.calls[0][0].payments).toEqual([
      { method: "cash", amount: 10 },
      { method: "pix", amount: 8 },
    ]);
  });

  it("mostra o erro do banco", async () => {
    const onConfirm = vi.fn().mockRejectedValue(new Error('Estoque insuficiente para "Heineken" (disponível: 0).'));
    render(<EditSaleModal sale={SALE} products={PRODUCTS} onConfirm={onConfirm} onDismiss={() => {}} />);
    fireEvent.click(screen.getByText("Salvar"));
    expect(await screen.findByText(/Estoque insuficiente/)).toBeTruthy();
  });
});
