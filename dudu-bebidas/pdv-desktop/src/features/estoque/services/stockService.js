import { supabase, getCurrentStoreId } from "../../../shared/supabase/Supabaseclient";
import { PAGE_SIZE } from "../../../shared/constants";
import { AdminServiceError } from "../../../shared/services/AdminServiceError";

const REASON_LABEL = {
  venda: "Venda",
  cancelamento: "Cancelamento",
  ajuste_manual: "Ajuste manual",
  compra: "Compra",
  bonificacao: "Bonificação",
  devolucao: "Devolução de cliente",
  retirada_credito: "Retirada de crédito",
};

// Só venda/cancelamento têm um pedido ligado (orders) pra saber se foi
// PDV ou Online — ajuste manual e compra não têm order_id, então "Online"
// apareceria errado pra elas se caíssem nesse cálculo.
const SALE_REASONS = new Set(["venda", "cancelamento"]);

// Produtos da loja cujo código de barras (EAN) contém o termo — o leitor
// digita o código inteiro, mas um pedaço também acha.
async function findProductIdsByEan(term) {
  if (!/\d{3,}/.test(term)) return [];
  const { data, error } = await supabase
    .from("products")
    .select("id")
    .eq("store_id", getCurrentStoreId())
    .ilike("ean", `%${term}%`)
    .limit(50);
  if (error) {
    throw new AdminServiceError("Não foi possível buscar pelo código de barras.", error);
  }
  return (data ?? []).map((p) => p.id);
}

export async function listStockMovements({ page = 0, reason = "todos", search = "" } = {}) {
  const from = page * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let query = supabase
    .from("stock_movements")
    .select("id, product_id, product_name, quantity, reason, bonus_value, created_at, orders(channel)", { count: "exact" })
    .order("created_at", { ascending: false });

  if (reason !== "todos") query = query.eq("reason", reason);
  // Vírgula e parênteses quebram o filtro "or" do PostgREST.
  const trimmedSearch = search.trim().replace(/[,()]/g, " ").trim();
  if (trimmedSearch) {
    const ids = await findProductIdsByEan(trimmedSearch);
    const byName = `product_name.ilike.%${trimmedSearch}%`;
    query = ids.length
      ? query.or(`${byName},product_id.in.(${ids.map((id) => `"${id}"`).join(",")})`)
      : query.ilike("product_name", `%${trimmedSearch}%`);
  }

  const { data, error, count } = await query.range(from, to);

  if (error) {
    throw new AdminServiceError("Não foi possível carregar o histórico de estoque.", error);
  }

  const movements = (data ?? []).map((m) => {
    let origin = REASON_LABEL[m.reason] ?? m.reason;
    if (SALE_REASONS.has(m.reason)) {
      origin = m.orders?.channel === "balcao" ? "PDV" : "Online";
    }
    return {
      id: m.id,
      productId: m.product_id,
      productName: m.product_name,
      quantity: m.quantity,
      reason: m.reason,
      bonusValue: m.bonus_value != null ? Number(m.bonus_value) : null,
      origin,
      createdAt: m.created_at,
    };
  });

  return {
    movements,
    count: count ?? 0,
    hasMore: movements.length === PAGE_SIZE,
  };
}

// Desfaz uma compra OU bonificação registrada errada (produto errado,
// quantidade errada etc.) — só funciona pra entrada MAIS RECENTE de um
// produto, validado no próprio banco (ver migrations 0034 e 0037). Devolve
// estoque (e custo, só no caso de compra) pro estado de antes dela.
export async function undoProductPurchase(movementId) {
  const { data, error } = await supabase.rpc("undo_last_product_purchase", {
    p_store_id: getCurrentStoreId(),
    p_movement_id: movementId,
  });

  if (error) {
    throw new AdminServiceError("Não foi possível desfazer a compra.", error);
  }
  if (!data?.success) {
    throw new AdminServiceError(data?.error || "Não foi possível desfazer a compra.");
  }
  return data;
}
