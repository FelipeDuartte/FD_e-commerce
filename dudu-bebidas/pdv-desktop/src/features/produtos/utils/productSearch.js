// Nome, ID ou código de barras (EAN) — o leitor digita o código inteiro,
// mas dá pra buscar por um pedaço dele também.
export function matchesProductSearch(product, search) {
  const term = search.trim().toLowerCase();
  if (!term) return true;
  return (
    (product.name ?? "").toLowerCase().includes(term) ||
    String(product.id ?? "").toLowerCase().includes(term) ||
    (product.ean ?? "").toLowerCase().includes(term)
  );
}
