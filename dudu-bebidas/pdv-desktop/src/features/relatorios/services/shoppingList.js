export function buyLabel(f) {
  const pack = f.packSuggestion ? ` (${f.packSuggestion.packs} × ${f.packSuggestion.name})` : "";
  return `${f.toBuy} un.${pack}`;
}

/** Texto pra colar no WhatsApp do fornecedor. */
export function shoppingListText(items, coverLabel, today = new Date()) {
  const date = today.toLocaleDateString("pt-BR");
  return [`Lista de compras — ${date} (pra ${coverLabel})`, ...items.map((f) => `• ${f.name}: ${buyLabel(f)}`)].join("\n");
}
