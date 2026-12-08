// Taxas reais da maquininha do balcão — fonte primária agora é
// store_config.credit_installment_fee_rate (ver
// hooks/useStoreCreditFeeRate.js), mesma coluna que o site lê. Isso aqui
// vira só fallback, pro caso raro do fetch falhar ou a coluna vir nula —
// não precisa mais atualizar aqui toda vez que a taxa da maquininha mudar,
// só no banco.
export const DEFAULT_INSTALLMENT_FEE_RATE = {
  1: 0.0326,
  2: 0.057,
  3: 0.0652,
  4: 0.0736,
  5: 0.0819,
  6: 0.0903,
  7: 0.0988,
  8: 0.1073,
};

export const MAX_INSTALLMENTS_PDV = 8;

export const roundCents = (v) => Math.round(v * 100) / 100;

// A maquininha tira a taxa do valor COBRADO — total ÷ (1 − taxa) faz sobrar
// exatamente o valor da venda pra loja (total × (1 + taxa) deixava menos).
// Mesma conta da edge function (_shared/orderFulfillment.ts) e da
// change_sale_payment (0062).
export function applyCreditCardFee(total, installments, rateTable = DEFAULT_INSTALLMENT_FEE_RATE) {
  const rate = Number(rateTable[installments] ?? 0);
  if (!(rate > 0 && rate < 1)) return roundCents(total);
  return roundCents(total / (1 - rate));
}
