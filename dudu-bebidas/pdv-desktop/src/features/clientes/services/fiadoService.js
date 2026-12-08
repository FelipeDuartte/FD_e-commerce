import { supabase, getCurrentStoreId } from "../../../shared/supabase/Supabaseclient";
import { AdminServiceError } from "../../../shared/services/AdminServiceError";

async function getCurrentUserId() {
  const { data } = await supabase.auth.getUser();
  return data?.user?.id ?? null;
}

// pdv_customer_balances já soma vendas 'fiado' não canceladas menos
// pagamentos recebidos (ver migration 0012) — não recalcula nada aqui.
export async function listPdvCustomerBalances() {
  const { data, error } = await supabase
    .from("pdv_customer_balances")
    .select("customer_id, name, phone, email, address, is_active, balance, total_paid, total_fiado, last_order_at")
    .order("name");

  if (error) {
    throw new AdminServiceError("Não foi possível carregar os clientes.", error);
  }
  return (data ?? []).map((c) => ({
    id: c.customer_id,
    name: c.name,
    phone: c.phone,
    email: c.email,
    address: c.address,
    isActive: c.is_active,
    balance: Number(c.balance),
    totalPaid: Number(c.total_paid),
    totalFiado: Number(c.total_fiado),
    lastOrderAt: c.last_order_at,
  }));
}

export async function createPdvCustomer({ name, phone, email, address }) {
  const { data, error } = await supabase
    .from("pdv_customers")
    .insert({
      store_id: getCurrentStoreId(),
      name: String(name).trim(),
      phone: phone ? String(phone).trim() || null : null,
      email: email ? String(email).trim() || null : null,
      address: address ? String(address).trim() || null : null,
    })
    .select("id, name, phone, email, address")
    .single();

  if (error) {
    throw new AdminServiceError("Não foi possível cadastrar o cliente.", error);
  }
  return {
    id: data.id, name: data.name, phone: data.phone, email: data.email, address: data.address,
    isActive: true, balance: 0, totalPaid: 0, totalFiado: 0, lastOrderAt: null, productCreditUnits: 0,
  };
}

export async function updatePdvCustomer(customerId, { name, phone, email, address }) {
  const { error } = await supabase
    .from("pdv_customers")
    .update({
      name: String(name).trim(),
      phone: phone ? String(phone).trim() || null : null,
      email: email ? String(email).trim() || null : null,
      address: address ? String(address).trim() || null : null,
    })
    .eq("id", customerId);

  if (error) {
    throw new AdminServiceError("Não foi possível atualizar o cliente.", error);
  }
}

// Desativar é reversível (esconde do seletor de cliente na venda, mas
// mantém todo o histórico) — diferente de excluir, que é permanente.
export async function setPdvCustomerActive(customerId, isActive) {
  const { error } = await supabase
    .from("pdv_customers")
    .update({ is_active: isActive })
    .eq("id", customerId);

  if (error) {
    throw new AdminServiceError("Não foi possível atualizar o cliente.", error);
  }
}

// Só funciona se o cliente não tiver nenhuma venda/pagamento — a FK em
// orders.pdv_customer_id e pdv_customer_payments.customer_id garante isso
// no banco (23503 = foreign_key_violation), não precisa checar antes.
export async function deletePdvCustomer(customerId) {
  const { error } = await supabase
    .from("pdv_customers")
    .delete()
    .eq("id", customerId);

  if (error) {
    if (error.code === "23503") {
      throw new AdminServiceError("Esse cliente tem vendas ou pagamentos registrados — desative em vez de excluir.");
    }
    throw new AdminServiceError("Não foi possível excluir o cliente.", error);
  }
}

// cashSessionId opcional — só entra na conferência do caixa (close_cash_session)
// se recebido em dinheiro com um caixa aberto no momento.
export async function registerFiadoPayment({ customerId, amount, paymentMethod, cashSessionId }) {
  const userId = await getCurrentUserId();
  const { error } = await supabase.from("pdv_customer_payments").insert({
    store_id: getCurrentStoreId(),
    customer_id: customerId,
    amount,
    payment_method: paymentMethod,
    cash_session_id: cashSessionId ?? null,
    received_by: userId,
  });

  if (error) {
    // P0001 = mensagem do próprio banco (ex: "valor maior que a dívida") —
    // já é pra mostrar ao operador como está.
    if (error.code === "P0001") throw new AdminServiceError(error.message, error);
    throw new AdminServiceError("Não foi possível registrar o pagamento.", error);
  }

  // Pedidos fiado criados com baixa de estoque adiada (ver
  // NewFiadoOrderModal) só baixam estoque de verdade quando o pagamento
  // cobre esse pedido específico — roda a cada pagamento pra pegar
  // qualquer pedido que acabou de "quitar" na ordem FIFO.
  await settleFiadoStock(customerId);
}

// Baixa o estoque dos pedidos fiado que acabaram de ficar cobertos pelo
// total pago até agora (FIFO, mesmo cálculo do selo "Pago" no front) — não
// falha a operação principal (pagamento/pedido) se der erro, só loga; o
// pior caso é o estoque ficar pendente até a próxima chamada reprocessar.
export async function settleFiadoStock(customerId) {
  const { data, error } = await supabase.rpc("settle_fiado_stock", {
    p_store_id: getCurrentStoreId(),
    p_customer_id: customerId,
  });
  if (error || !data?.success) {
    console.error("[fiadoService] Não foi possível acertar o estoque fiado:", error ?? data?.error);
  }
}

export async function updateFiadoPayment({ paymentId, amount, paymentMethod }) {
  const { data, error } = await supabase.rpc("update_fiado_payment", {
    p_store_id: getCurrentStoreId(),
    p_payment_id: paymentId,
    p_amount: amount,
    p_payment_method: paymentMethod,
  });
  if (error) {
    throw new AdminServiceError("Não foi possível editar o pagamento.", error);
  }
  if (!data?.success) {
    throw new AdminServiceError(data?.error || "Não foi possível editar o pagamento.");
  }
}

export async function deleteFiadoPayment(paymentId) {
  const { data, error } = await supabase.rpc("delete_fiado_payment", {
    p_store_id: getCurrentStoreId(),
    p_payment_id: paymentId,
  });
  if (error) {
    throw new AdminServiceError("Não foi possível apagar o pagamento.", error);
  }
  if (!data?.success) {
    throw new AdminServiceError(data?.error || "Não foi possível apagar o pagamento.");
  }
}

export async function listCustomerPayments(customerId) {
  const { data, error } = await supabase
    .from("pdv_customer_payments")
    .select("id, amount, payment_method, created_at")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new AdminServiceError("Não foi possível carregar os pagamentos.", error);
  }
  return (data ?? []).map((p) => ({
    id: p.id,
    amount: Number(p.amount),
    method: p.payment_method,
    createdAt: p.created_at,
  }));
}

// Não dá mais pra criar lançamento livre (substituído pelo pedido com
// produtos de verdade, ver NewFiadoOrderModal) — listCustomerCharges
// continua existindo só pra mostrar lançamentos antigos já registrados.
export async function listCustomerCharges(customerId) {
  const { data, error } = await supabase
    .from("pdv_customer_charges")
    .select("id, amount, description, created_at")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new AdminServiceError("Não foi possível carregar os pedidos em aberto.", error);
  }
  return (data ?? []).map((c) => ({
    id: c.id,
    amount: Number(c.amount),
    description: c.description,
    createdAt: c.created_at,
  }));
}

export async function listFiadoOrders(customerId) {
  const { data, error } = await supabase
    .from("orders")
    .select("id, order_number, total, discount_amount, card_fee_amount, address, status, created_at, cash_session_id, order_items(id, product_id, name, quantity, price, returned_quantity, deducted_quantity)")
    .eq("pdv_customer_id", customerId)
    .eq("payment_method", "fiado")
    .order("created_at", { ascending: false });

  if (error) {
    throw new AdminServiceError("Não foi possível carregar as vendas fiado do cliente.", error);
  }
  return (data ?? []).map((o) => {
    const items = o.order_items ?? [];
    return {
      orderId: o.id,
      orderNumber: o.order_number,
      total: o.total,
      // Usados na notinha impressa (ver SaleReceipt).
      discountAmount: Number(o.discount_amount ?? 0),
      cardFeeAmount: Number(o.card_fee_amount ?? 0),
      paymentMethod: "fiado",
      deliveryAddress: o.address?.street ? o.address : null,
      cancelled: o.status === "cancelled",
      createdAt: o.created_at,
      cashSessionId: o.cash_session_id,
      itemsLabel: items
        .map((it) => (it.quantity === 0 ? `${it.name} (devolvido)` : it.quantity > 1 ? `${it.name} x${it.quantity}` : it.name))
        .join(", "),
      // Pedido em que tudo foi devolvido (abatido da dívida) — fica como
      // "cancelled" no banco (fora do faturamento), mas aparece "Devolvido".
      fullyReturned: o.status === "cancelled" && items.length > 0 && items.every((it) => it.quantity === 0),
      // Item a item com id — usado pra mostrar cada produto inteiro (sem
      // cortar) e devolver parte de um item (ver returnFiadoItem).
      orderItems: items.map((it) => ({
        id: it.id,
        productId: it.product_id,
        name: it.name,
        quantity: it.quantity,
        price: Number(it.price),
        returnedQuantity: it.returned_quantity ?? 0,
        deductedQuantity: it.deducted_quantity ?? 0,
      })),
    };
  });
}

// ── Crédito de produto (ver migration 0043) ──────────────────────────────
// Crédito é do PRODUTO, não dinheiro: cliente devolve 1 caixa já paga e
// fica com direito a retirar 1 caixa depois, mesmo que o preço mude.

async function callCreditRpc(name, params, fallbackMessage) {
  const { data, error } = await supabase.rpc(name, { p_store_id: getCurrentStoreId(), ...params });
  if (error) throw new AdminServiceError(fallbackMessage, error);
  if (!data?.success) throw new AdminServiceError(data?.error || fallbackMessage);
  return data;
}

// Devolve parte de um item de pedido em aberto. O banco decide: se o
// cliente ainda deve esse valor, abate da dívida (mode "abatido"); se já
// pagou, vira crédito do produto (mode "credito").
export function returnFiadoItem({ orderId, orderItemId, quantity }) {
  return callCreditRpc(
    "return_fiado_item",
    { p_order_id: orderId, p_order_item_id: orderItemId, p_quantity: quantity },
    "Não foi possível registrar a devolução.",
  );
}

// Devolução de produto comprado fora do fiado (já pago) — sempre crédito.
export function registerProductReturn({ customerId, productId, quantity }) {
  return callCreditRpc(
    "register_product_return",
    { p_customer_id: customerId, p_product_id: productId, p_quantity: quantity },
    "Não foi possível registrar a devolução.",
  );
}

export function redeemProductCredit({ customerId, productId, quantity }) {
  return callCreditRpc(
    "redeem_product_credit",
    { p_customer_id: customerId, p_product_id: productId, p_quantity: quantity },
    "Não foi possível retirar o crédito.",
  );
}

export async function listProductCredits(customerId) {
  const { data, error } = await supabase
    .from("pdv_customer_product_credit_balances")
    .select("product_id, product_name, quantity")
    .eq("customer_id", customerId)
    .order("product_name");
  if (error) throw new AdminServiceError("Não foi possível carregar os créditos do cliente.", error);
  return (data ?? []).map((c) => ({ productId: c.product_id, productName: c.product_name, quantity: c.quantity }));
}

export async function listProductCreditMoves(customerId) {
  const { data, error } = await supabase
    .from("pdv_customer_product_credits")
    .select("id, product_name, quantity, reason, created_at")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });
  if (error) throw new AdminServiceError("Não foi possível carregar o histórico de créditos.", error);
  return (data ?? []).map((m) => ({
    id: m.id,
    productName: m.product_name,
    quantity: m.quantity,
    reason: m.reason,
    createdAt: m.created_at,
  }));
}

// Total de unidades em crédito por cliente — usado no filtro "Com crédito".
export async function listProductCreditTotals() {
  const { data, error } = await supabase
    .from("pdv_customer_product_credit_balances")
    .select("customer_id, quantity");
  if (error) throw new AdminServiceError("Não foi possível carregar os créditos.", error);
  const totals = new Map();
  for (const c of data ?? []) totals.set(c.customer_id, (totals.get(c.customer_id) ?? 0) + c.quantity);
  return totals;
}
