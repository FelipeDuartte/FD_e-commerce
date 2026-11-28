// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
vi.mock("../../supabase/Supabaseclient", () => ({
  supabase: { rpc: (...a) => rpc(...a) },
  getCurrentStoreId: () => "loja-1",
}));
const { default: LastOrderBanner } = await import("./LastOrderBanner");

const save = (hoursAgo = 0) =>
  localStorage.setItem(
    "lastOrder",
    JSON.stringify({ orderId: "o1", orderNumber: 42, savedAt: new Date(Date.now() - hoursAgo * 36e5).toISOString() }),
  );

const mount = async () => {
  render(
    <MemoryRouter initialEntries={["/"]}>
      <LastOrderBanner />
    </MemoryRouter>,
  );
  await act(async () => {});
};

beforeEach(() => {
  localStorage.clear();
  rpc.mockReset();
  rpc.mockResolvedValue({ data: { success: true, status: "preparing" } });
});
afterEach(cleanup);

describe("LastOrderBanner", () => {
  it("aparece com o pedido em andamento", async () => {
    save();
    await mount();
    expect(screen.getByLabelText("Acompanhar pedido #42")).toBeTruthy();
  });

  it("some depois de 3h", async () => {
    save(3.1);
    await mount();
    expect(screen.queryByLabelText("Acompanhar pedido #42")).toBeNull();
  });

  it.each(["delivered", "rejected", "cancelled"])("some quando o pedido fica %s", async (status) => {
    save();
    rpc.mockResolvedValue({ data: { success: true, status } });
    await mount();
    expect(screen.queryByLabelText("Acompanhar pedido #42")).toBeNull();
    expect(localStorage.getItem("lastOrderDone:o1")).toBe("1");
  });

  it("minimiza e expande, e lembra minimizado", async () => {
    save();
    await mount();
    fireEvent.click(screen.getByLabelText("Minimizar"));
    expect(screen.queryByLabelText("Acompanhar pedido #42")).toBeNull();
    expect(screen.getByLabelText("Mostrar pedido #42")).toBeTruthy();

    cleanup();
    await mount();
    expect(screen.getByLabelText("Mostrar pedido #42")).toBeTruthy();

    fireEvent.click(screen.getByLabelText("Mostrar pedido #42"));
    expect(screen.getByLabelText("Acompanhar pedido #42")).toBeTruthy();
  });
});
