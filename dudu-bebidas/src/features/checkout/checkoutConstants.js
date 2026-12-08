import { PAYMENT_METHODS } from "../../shared/utils/paymentMethods";

const buildOptions = (values) =>
  values.map((value) => ({
    value,
    icon: PAYMENT_METHODS[value].icon,
    name: PAYMENT_METHODS[value].label,
  }));

// Pago só quando o pedido chega (dinheiro/maquininha na mão, ou Pix
// informal mostrado ao entregador) — nenhuma dessas opções ativa cobrança
// automática nem tela de "aguardando confirmação".
export const deliveryPaymentOptions = buildOptions(["credit_card", "debit_card", "pix_entrega", "cash"]);

// Pagamento online (InfinitePay: Pix ou cartão) é montado no Checkout.jsx,
// só quando a loja configurou — ver useOnlinePaymentConfig.

// Pagamento é feito na entrega (maquininha do entregador) — isso só define
// em quantas vezes o cliente PRETENDE parcelar, pra facilitar quem vai
// levar a máquina certa. Ajuste o máximo aqui se seu maquininha permitir mais.
// Dono da loja pediu pra credito aceitar só à vista (1x) por enquanto —
// se um dia quiser voltar a parcelar, é só subir esse número de novo (o
// resto do código já lida com qualquer valor, inclusive o seletor de
// parcelas mais abaixo, que só aparece quando MAX_INSTALLMENTS > 1).
export const MAX_INSTALLMENTS = 1;
export const INSTALLMENT_OPTIONS = Array.from({ length: MAX_INSTALLMENTS }, (_, i) => i + 1);

// Taxas reais da maquininha (crédito) — fonte primária agora é
// store_config.credit_installment_fee_rate (lido em Checkout.jsx via
// useStoreHoursData e passado adiante). Isso aqui é só o fallback, pro
// caso raro de vir nulo antes do config carregar — não precisa mais
// atualizar aqui toda vez que a taxa da maquininha mudar, só no banco.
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

export const roundCents = (v) => Math.round(v * 100) / 100;

export function applyCreditCardFee(baseTotal, payment, installments, rateTable = DEFAULT_INSTALLMENT_FEE_RATE) {
  if (payment !== "credit_card") return baseTotal;
  // Taxa sai do valor cobrado: total ÷ (1 − taxa) deixa a base inteira pra loja.
  const rate = Number(rateTable[installments] ?? 0);
  if (!(rate > 0 && rate < 1)) return roundCents(baseTotal);
  return roundCents(baseTotal / (1 - rate));
}

export const INITIAL_ADDRESS = {
  name: "",
  phone: "",
  street: "",
  number: "",
  district: "",
  complement: "",
  city: "",
  state: "",
};
