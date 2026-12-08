// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../shared/supabase/Supabaseclient", () => ({
  getCurrentStore: () => ({ name: "Loja Teste", pickup_address: "Rua X, 1", phone: null, logo_url: null }),
}));
const { default: CustomerTransactionList } = await import("./CustomerTransactionList");
const { default: SaleReceipt } = await import("../../historico/components/SaleReceipt");

afterEach(cleanup);

const ORDER = {
  type: "compra",
  key: "o-1",
  orderId: "o1",
  orderNumber: 42,
  total: 20,
  discountAmount: 0,
  cardFeeAmount: 0,
  paymentMethod: "fiado",
  deliveryAddress: null,
  cancelled: false,
  createdAt: "2026-12-08T15:00:00Z",
  orderItems: [{ id: "i1", name: "Heineken", quantity: 2, price: 10, returnedQuantity: 0, deductedQuantity: 0 }],
};
const props = (over = {}) => ({
  ordersLoading: false,
  filteredTransactions: [ORDER],
  txFilter: "todas",
  setTxFilter: () => {},
  paidDebitIds: new Set(),
  cancellingId: null,
  onCancelSale: () => {},
  onReturnItem: () => {},
  onEditPayment: () => {},
  onDeletePayment: () => {},
  ...over,
});
const txt = () => document.body.textContent.replace(/ /g, " ");

describe("Imprimir pedido em aberto (aba Clientes)", () => {
  it("botão chama a impressão com o pedido e se está pago", () => {
    const onPrint = vi.fn();
    render(<CustomerTransactionList {...props({ onPrint, paidDebitIds: new Set(["o1"]) })} />);
    fireEvent.click(screen.getByLabelText("Imprimir pedido #42"));
    expect(onPrint).toHaveBeenCalledWith(ORDER, true);
  });

  it("pedido cancelado não tem botão", () => {
    render(<CustomerTransactionList {...props({ onPrint: () => {}, filteredTransactions: [{ ...ORDER, cancelled: true }] })} />);
    expect(screen.queryByLabelText("Imprimir pedido #42")).toBeNull();
  });

  it("notinha mostra cliente, itens, total e situação, sem frete fantasma", () => {
    render(<SaleReceipt sale={ORDER} customerName="João" statusNote="💰 EM ABERTO" />);
    const t = txt();
    expect(t).toContain("Pedido #42");
    expect(t).toContain("Cliente: João");
    expect(t).toContain("Heineken x2");
    expect(t).toContain("R$ 20,00");
    expect(t).toContain("💰 EM ABERTO");
    expect(t).not.toContain("Entrega");
  });
});
