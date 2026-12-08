import { getPdvPrice } from "../../venda/utils/pricing";

/**
 * Custo atual do produto. Fardo = custo da unidade base × pack_units (a
 * compra de fardo entra na base); sem custo na base, usa o do próprio fardo.
 */
export function currentCost(product, productsById) {
  const units = Number(product.pack_units);
  if (product.pack_of_product_id && units > 0) {
    const base = productsById.get(product.pack_of_product_id);
    if (base?.cost_price != null) return Number(base.cost_price) * units;
  }
  return product.cost_price != null ? Number(product.cost_price) : null;
}

/**
 * Margem sobre o preço de tabela do balcão — a promoção do site não entra
 * (mesma regra do getPdvPrice). null quando não tem custo ou preço.
 */
export function productMargin(product, productsById) {
  const price = Number(getPdvPrice(product));
  const cost = currentCost(product, productsById);
  if (cost == null || !(price > 0)) return { price, cost, profit: null, pct: null };
  const profit = price - cost;
  return { price, cost, profit, pct: (profit / price) * 100 };
}
