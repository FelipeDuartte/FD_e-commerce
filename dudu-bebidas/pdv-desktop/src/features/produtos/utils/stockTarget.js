// Fardo não tem estoque próprio: sync_pack_stock recalcula ele a partir da
// unidade base (estoque da base ÷ pack_units). Compra/bonificação de fardo
// entra na base — 5 fardos de 12 = 60 unidades — senão o banco somava no
// fardo e o sync desfazia na hora.
export function stockTarget(product) {
  const units = Number(product.pack_units);
  if (product.pack_of_product_id && units > 0) {
    return { productId: product.pack_of_product_id, units };
  }
  return { productId: product.id, units: 1 };
}
