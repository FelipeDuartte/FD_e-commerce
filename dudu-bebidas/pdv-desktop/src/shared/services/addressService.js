import { supabase } from "../supabase/Supabaseclient";
import { AdminServiceError } from "./AdminServiceError";
import { dedupeAddresses } from "../../features/venda/utils/savedAddresses";

const LOOKBACK_ORDERS = 500;

// Endereços já usados em entregas (site + PDV) — pra preencher a venda
// com entrega sem digitar tudo de novo.
export async function listSavedDeliveryAddresses() {
  const { data, error } = await supabase
    .from("orders")
    .select("address")
    .not("address->>street", "is", null)
    .order("created_at", { ascending: false })
    .limit(LOOKBACK_ORDERS);

  if (error) {
    throw new AdminServiceError("Não foi possível carregar os endereços.", error);
  }
  return dedupeAddresses((data ?? []).map((o) => o.address));
}
