// Categorias de conta a pagar. Antes era texto livre — cada um escrevia de
// um jeito ("Despesa fixa", "DESPESA FIXA ", "despesas fixas") e o relatório
// mostrava a mesma categoria várias vezes. Agora o cadastro é uma lista, e
// o texto antigo que já está gravado é lido pela mesma regra (não mexe no
// banco).
export const BILL_CATEGORIES = ["DESPESAS FIXA", "DESPESAS VARIAVEL", "CUSTO VARIAVEL", "CUSTO FIXO"];

const plain = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/**
 * Categoria como deve aparecer: uma das 4 da lista quando o texto for uma
 * delas escrita de outro jeito; senão o próprio texto, limpo e em
 * maiúsculas (categoria antiga diferente). null quando vazio.
 */
export function normalizeBillCategory(text) {
  const p = plain(text);
  if (!p) return null;
  const despesa = /\bdespesas?\b/.test(p);
  const custo = /\bcustos?\b/.test(p);
  const fixa = /\bfix[oa]s?\b/.test(p);
  const variavel = /\bvariave(l|is)\b/.test(p);
  if (despesa && fixa && !variavel) return "DESPESAS FIXA";
  if (despesa && variavel && !fixa) return "DESPESAS VARIAVEL";
  if (custo && variavel && !fixa) return "CUSTO VARIAVEL";
  if (custo && fixa && !variavel) return "CUSTO FIXO";
  return String(text).replace(/\s+/g, " ").trim().toUpperCase();
}
