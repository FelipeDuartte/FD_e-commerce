import { roundCents } from "../../venda/utils/creditFee";
import { getPdvPrice } from "../../venda/utils/pricing";

/** Linhas editáveis a partir da venda (itens que já estavam nela). */
export function linesFromSale(sale) {
  return (sale.orderItems ?? []).map((it) => ({
    key: it.id,
    orderItemId: it.id,
    productId: it.productId ?? null,
    name: it.name,
    price: Number(it.price),
    quantity: it.quantity,
  }));
}

/** Soma um produto: se já estiver como item novo, aumenta a quantidade. */
export function addProductLine(lines, product) {
  const existing = lines.find((l) => !l.orderItemId && l.productId === product.id);
  if (existing) {
    return lines.map((l) => (l === existing ? { ...l, quantity: l.quantity + 1 } : l));
  }
  return [
    ...lines,
    {
      key: `novo-${product.id}`,
      orderItemId: null,
      productId: product.id,
      name: product.name,
      price: Number(getPdvPrice(product)),
      quantity: 1,
    },
  ];
}

/**
 * Prévia do valor da venda sem a taxa do cartão — mesma conta do banco
 * (edit_balcao_sale): desconto na mesma proporção.
 */
export function estimateEditedBase(sale, lines) {
  const oldSubtotal = (sale.orderItems ?? []).reduce((s, it) => s + Number(it.price) * it.quantity, 0);
  const newSubtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  const oldDiscount = Number(sale.discountAmount ?? 0);
  const discount = Math.min(
    oldSubtotal > 0 ? roundCents((oldDiscount * newSubtotal) / oldSubtotal) : 0,
    newSubtotal,
  );
  return roundCents(newSubtotal - discount);
}

/** Prévia do total sem mexer no pagamento: crédito mantém a mesma taxa. */
export function estimateEditedTotal(sale, lines) {
  const base = estimateEditedBase(sale, lines);
  if (sale.paymentMethod !== "credit_card") return base;
  const fee = Number(sale.cardFeeAmount ?? 0);
  const oldBase = sale.total - fee;
  const rate = oldBase > 0 ? fee / oldBase : 0;
  return roundCents(base * (1 + rate));
}

/** Corpo da chamada edit_balcao_sale. */
export function buildEditItems(lines) {
  return lines.map((l) =>
    l.orderItemId
      ? { order_item_id: l.orderItemId, quantity: l.quantity }
      : { product_id: l.productId, quantity: l.quantity },
  );
}
