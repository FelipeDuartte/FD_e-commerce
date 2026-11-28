import { useMemo, useState } from "react";
import { formatBRL } from "../../../shared/utils/format";
import { SPLIT_PAYMENT_METHODS } from "../../../shared/constants";
import SavedAddressPicker from "../../venda/components/SavedAddressPicker";
import {
  applyCreditCardFee,
  MAX_INSTALLMENTS_PDV,
  roundCents,
} from "../../venda/utils/creditFee";
import {
  addProductLine,
  buildEditItems,
  estimateEditedBase,
  estimateEditedTotal,
  linesFromSale,
} from "../utils/editSale";

const EMPTY_ADDRESS = { name: "", street: "", number: "", complement: "", district: "", phone: "" };
const MAX_SEARCH_RESULTS = 8;
const INSTALLMENT_OPTIONS = Array.from({ length: MAX_INSTALLMENTS_PDV }, (_, i) => i + 1);

function toForm(address) {
  if (!address) return EMPTY_ADDRESS;
  const form = { ...EMPTY_ADDRESS };
  for (const key of Object.keys(EMPTY_ADDRESS)) form[key] = address[key] ?? "";
  return form;
}

// Venda inteira num lugar só: itens, entrega e pagamento. Salva tudo de uma
// vez (edit_balcao_sale) — se algo não fechar, nada muda.
export default function EditSaleModal({ sale, products = [], installmentFeeRate, onConfirm, onDismiss }) {
  const [lines, setLines] = useState(() => linesFromSale(sale));
  const [search, setSearch] = useState("");
  const [isDelivery, setIsDelivery] = useState(!!sale.deliveryAddress);
  const [address, setAddress] = useState(() => toForm(sale.deliveryAddress));

  // Pagamento: só vai pro banco se o operador mexer (payDirty). Sem mexer,
  // o banco mantém a forma e ajusta o valor sozinho.
  const startsSplit = sale.paymentMethod === "misto" && sale.payments?.length >= 2;
  const [payDirty, setPayDirty] = useState(false);
  const [split, setSplit] = useState(startsSplit);
  const [method, setMethod] = useState(startsSplit ? "cash" : sale.paymentMethod);
  const [installments, setInstallments] = useState(sale.installments ?? 1);
  const [payLines, setPayLines] = useState([]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const results = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return [];
    return products
      .filter((p) => p.is_active && p.stock > 0)
      .filter(
        (p) =>
          p.name.toLowerCase().includes(term) ||
          p.id.toLowerCase().includes(term) ||
          (p.ean ?? "").toLowerCase() === term,
      )
      .slice(0, MAX_SEARCH_RESULTS);
  }, [products, search]);

  const base = estimateEditedBase(sale, lines);

  // Enquanto o operador não mexe no dividido, as partes acompanham o total
  // novo na mesma proporção (mesma regra do banco).
  const shownPayLines = useMemo(() => {
    if (payDirty) return payLines;
    if (!startsSplit) {
      return [
        { method: "cash", amount: "" },
        { method: "pix", amount: "" },
      ];
    }
    const oldBase = sale.total - (sale.cardFeeAmount ?? 0);
    const scaled = sale.payments.map((p) => ({
      method: p.method,
      amount: oldBase > 0 ? roundCents((Number(p.amount) * base) / oldBase) : 0,
    }));
    const diff = roundCents(base - scaled.reduce((s, p) => s + p.amount, 0));
    if (scaled.length) scaled[0].amount = roundCents(scaled[0].amount + diff);
    return scaled.map((p) => ({ ...p, amount: String(p.amount) }));
  }, [payDirty, payLines, startsSplit, sale, base]);

  const remaining = roundCents(base - shownPayLines.reduce((s, l) => s + (Number(l.amount) || 0), 0));

  const newTotal = !payDirty
    ? estimateEditedTotal(sale, lines)
    : !split && method === "credit_card"
      ? applyCreditCardFee(base, installments, installmentFeeRate)
      : base;

  const touchPayment = () => {
    if (!payDirty) {
      setPayLines(shownPayLines);
      setPayDirty(true);
    }
  };
  const updatePayLine = (i, field, value) => {
    const current = payDirty ? payLines : shownPayLines;
    touchPayment();
    setPayLines(current.map((l, j) => (j === i ? { ...l, [field]: value } : l)));
  };
  const setPayLinesList = (next) => {
    touchPayment();
    setPayLines(next);
  };

  const setQty = (key, qty) =>
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, quantity: Math.max(1, qty) } : l)));
  const removeLine = (key) => setLines((prev) => prev.filter((l) => l.key !== key));
  const addProduct = (product) => {
    setLines((prev) => addProductLine(prev, product));
    setSearch("");
  };
  const setField = (field, value) => setAddress((prev) => ({ ...prev, [field]: value }));

  const handleConfirm = async () => {
    if (lines.length === 0) {
      setError("A venda precisa ter pelo menos um item. Para tirar tudo, cancele a venda.");
      return;
    }
    if (isDelivery && (!address.street.trim() || !address.number.trim())) {
      setError("Informe rua e número da entrega.");
      return;
    }
    if (payDirty && split) {
      if (payLines.length < 2 || payLines.some((l) => !(Number(l.amount) > 0))) {
        setError("Informe pelo menos 2 formas, cada uma com valor maior que zero.");
        return;
      }
      if (Math.abs(remaining) >= 0.01) {
        setError(`A soma do pagamento precisa ser ${formatBRL(base)}.`);
        return;
      }
    }
    setSaving(true);
    setError("");
    try {
      await onConfirm({
        items: buildEditItems(lines),
        address: isDelivery
          ? {
              name: address.name.trim() || null,
              street: address.street.trim(),
              number: address.number.trim(),
              complement: address.complement.trim() || null,
              district: address.district.trim() || null,
              phone: address.phone.trim() || null,
            }
          : {},
        payments: !payDirty
          ? null
          : split
            ? payLines.map((l) => ({ method: l.method, amount: Number(l.amount) }))
            : [{ method }],
        installments: payDirty && !split && method === "credit_card" ? installments : null,
      });
    } catch (e) {
      setError(e.message);
      setSaving(false);
    }
  };

  return (
    <>
      <div className="adm-modal-overlay" onClick={() => !saving && onDismiss()} />
      <div className="adm-modal pdv-edit-sale-modal" role="dialog" aria-modal="true">
        <h2 className="pdv-edit-sale-title">Editar venda #{sale.orderNumber}</h2>

        {error && <div className="adm-modal-error">⚠️ {error}</div>}

        <section className="pdv-edit-sale-section">
          <h3>Itens</h3>
          <div className="pdv-edit-sale-items">
            {lines.map((l) => (
              <div key={l.key} className="pdv-edit-sale-line">
                <span className="pdv-edit-sale-name">
                  {l.name}
                  <small>{formatBRL(l.price)} cada</small>
                </span>
                <div className="pdv-edit-sale-qty">
                  <button type="button" onClick={() => setQty(l.key, l.quantity - 1)} disabled={l.quantity <= 1} aria-label={`Menos ${l.name}`}>
                    −
                  </button>
                  <span>{l.quantity}</span>
                  <button type="button" onClick={() => setQty(l.key, l.quantity + 1)} aria-label={`Mais ${l.name}`}>
                    +
                  </button>
                </div>
                <strong>{formatBRL(l.price * l.quantity)}</strong>
                <button type="button" className="pdv-edit-sale-remove" title="Remover item" aria-label={`Remover ${l.name}`} onClick={() => removeLine(l.key)}>
                  ✕
                </button>
              </div>
            ))}
          </div>
          <div className="pdv-address-search">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="➕ Adicionar produto (nome ou código)"
              aria-label="Adicionar produto"
            />
            {results.length > 0 && (
              <ul className="pdv-address-results">
                {results.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => addProduct(p)}>
                      <strong>{p.name}</strong>
                      <small>Estoque: {p.stock}</small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="pdv-edit-sale-section">
          <h3>Entrega</h3>
          <div className="pdv-delivery-toggle-row">
            <button
              type="button"
              className={`pdv-delivery-toggle-btn ${!isDelivery ? "active" : ""}`}
              onClick={() => setIsDelivery(false)}
            >
              🏪 Retirada
            </button>
            <button
              type="button"
              className={`pdv-delivery-toggle-btn ${isDelivery ? "active" : ""}`}
              onClick={() => setIsDelivery(true)}
            >
              🚚 Entrega
            </button>
          </div>

          {isDelivery && (
            <div className="pdv-delivery-fields">
              <SavedAddressPicker onSelect={(a) => setAddress(toForm(a))} />
              <div className="adm-form-field">
                <label>Nome</label>
                <input value={address.name} onChange={(e) => setField("name", e.target.value)} />
              </div>
              <div className="adm-form-row">
                <div className="adm-form-field">
                  <label>Endereço</label>
                  <input value={address.street} onChange={(e) => setField("street", e.target.value)} placeholder="Rua, avenida..." />
                </div>
                <div className="adm-form-field">
                  <label>Número</label>
                  <input value={address.number} onChange={(e) => setField("number", e.target.value)} />
                </div>
              </div>
              <div className="adm-form-row">
                <div className="adm-form-field">
                  <label>Bairro</label>
                  <input value={address.district} onChange={(e) => setField("district", e.target.value)} placeholder="Opcional" />
                </div>
                <div className="adm-form-field">
                  <label>Complemento</label>
                  <input value={address.complement} onChange={(e) => setField("complement", e.target.value)} placeholder="Opcional" />
                </div>
              </div>
              <div className="adm-form-field">
                <label>Telefone</label>
                <input value={address.phone} onChange={(e) => setField("phone", e.target.value)} placeholder="Opcional" />
              </div>
            </div>
          )}
        </section>

        <section className="pdv-edit-sale-section">
          <h3>Pagamento</h3>
          <div className="pdv-delivery-toggle-row">
            <button
              type="button"
              className={`pdv-delivery-toggle-btn ${!split ? "active" : ""}`}
              onClick={() => { touchPayment(); setSplit(false); }}
            >
              Uma forma
            </button>
            <button
              type="button"
              className={`pdv-delivery-toggle-btn ${split ? "active" : ""}`}
              onClick={() => { touchPayment(); setSplit(true); }}
            >
              🔀 Dividido
            </button>
          </div>

          {!split ? (
            <div className="pdv-edit-sale-pay-row">
              <select
                className="pdv-split-select"
                value={method}
                onChange={(e) => { touchPayment(); setMethod(e.target.value); }}
                aria-label="Forma de pagamento"
              >
                {SPLIT_PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.icon} {m.label}
                  </option>
                ))}
              </select>
              {method === "credit_card" && (
                <select
                  className="pdv-split-select"
                  value={installments}
                  onChange={(e) => { touchPayment(); setInstallments(Number(e.target.value)); }}
                  aria-label="Parcelas"
                >
                  {INSTALLMENT_OPTIONS.map((n) => (
                    <option key={n} value={n}>
                      {n}x — {formatBRL(applyCreditCardFee(base, n, installmentFeeRate))}
                    </option>
                  ))}
                </select>
              )}
            </div>
          ) : (
            <div className="pdv-split-payments">
              {shownPayLines.map((line, i) => (
                <div className="pdv-split-line" key={i}>
                  <select
                    className="pdv-split-select"
                    value={line.method}
                    onChange={(e) => updatePayLine(i, "method", e.target.value)}
                    aria-label={`Forma ${i + 1}`}
                  >
                    {SPLIT_PAYMENT_METHODS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.icon} {m.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="pdv-split-amount"
                    placeholder="Valor (R$)"
                    value={line.amount}
                    onChange={(e) => updatePayLine(i, "amount", e.target.value)}
                    aria-label={`Valor ${i + 1}`}
                  />
                  <button
                    type="button"
                    className="pdv-edit-sale-remove"
                    title="Remover forma"
                    onClick={() => setPayLinesList(shownPayLines.filter((_, j) => j !== i))}
                    disabled={shownPayLines.length <= 2}
                  >
                    ✕
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="pdv-split-add-btn"
                onClick={() => setPayLinesList([...shownPayLines, { method: "cash", amount: "" }])}
              >
                + Adicionar forma
              </button>
              <div className={`pdv-split-remaining ${Math.abs(remaining) < 0.01 ? "pdv-split-ok" : ""}`}>
                {remaining > 0.004
                  ? `Falta alocar: ${formatBRL(remaining)}`
                  : remaining < -0.004
                    ? `Excedeu em: ${formatBRL(Math.abs(remaining))}`
                    : "✓ Valores batem com o total"}
              </div>
            </div>
          )}
        </section>

        <footer className="pdv-edit-sale-footer">
          <div className="pdv-edit-sale-total">
            <span>Total</span>
            {Math.abs(newTotal - sale.total) >= 0.005 ? (
              <strong>
                <s>{formatBRL(sale.total)}</s> {formatBRL(newTotal)}
              </strong>
            ) : (
              <strong>{formatBRL(sale.total)}</strong>
            )}
          </div>
          <div className="pdv-edit-sale-actions">
            <button className="adm-btn-back" onClick={onDismiss} disabled={saving}>
              Cancelar
            </button>
            <button className="adm-btn-new-product" onClick={handleConfirm} disabled={saving}>
              {saving ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </footer>
      </div>
    </>
  );
}
