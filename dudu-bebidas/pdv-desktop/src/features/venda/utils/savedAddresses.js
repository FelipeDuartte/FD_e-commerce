const digits = (s) => String(s ?? "").replace(/\D/g, "");
const plain = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

const MAX_RESULTS = 6;

/**
 * Endereços de entrega já usados (pedidos do site e entregas do PDV),
 * do mais recente pro mais antigo, sem repetir o mesmo endereço do mesmo
 * telefone. Entrada: orders.address cru, já ordenado por data.
 */
export function dedupeAddresses(rawAddresses) {
  const seen = new Set();
  const result = [];
  for (const a of rawAddresses) {
    if (!a?.street || a.isRetirada) continue;
    const key = [plain(a.street), plain(a.number), plain(a.complement), digits(a.phone)].join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      name: a.name ?? "",
      phone: a.phone ?? "",
      street: a.street ?? "",
      number: a.number ?? "",
      complement: a.complement ?? "",
      district: a.district ?? "",
    });
  }
  return result;
}

/** Busca por telefone (3+ dígitos), nome ou rua. */
export function searchAddresses(addresses, query) {
  const q = plain(query);
  if (q.length < 2) return [];
  const qDigits = digits(query);
  const byPhone = qDigits.length >= 3 && qDigits.length === q.replace(/[\s()+-]/g, "").length;

  return addresses
    .filter((a) =>
      byPhone
        ? digits(a.phone).includes(qDigits)
        : plain(a.name).includes(q) || plain(a.street).includes(q),
    )
    .slice(0, MAX_RESULTS);
}
