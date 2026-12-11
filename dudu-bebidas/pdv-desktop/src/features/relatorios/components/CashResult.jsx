import { useState } from "react";
import { formatBRL } from "../../../shared/utils/format";

// Caixa do período (loja inteira) numa linha: entrou − contas pagas =
// sobrou. Contas por categoria e bonificações abrem num botão.
export default function CashResult({ cash }) {
  const [open, setOpen] = useState(false);
  const hasDetails = cash.billsByCategory.length > 0 || cash.bonusUnits > 0;

  return (
    <div className="rpt-cash">
      <div className="rpt-cash-equation">
        <div className="rpt-cash-term">
          <span>Entrou</span>
          <strong>{formatBRL(cash.received)}</strong>
        </div>
        <span className="rpt-cash-op">−</span>
        <div className="rpt-cash-term">
          <span>Contas pagas</span>
          <strong>{formatBRL(cash.paid)}</strong>
        </div>
        <span className="rpt-cash-op">=</span>
        <div className={`rpt-cash-term rpt-cash-total ${cash.balance < 0 ? "rpt-cash-negative" : ""}`}>
          <span>Sobrou</span>
          <strong>{formatBRL(cash.balance)}</strong>
        </div>
      </div>

      {hasDetails && (
        <button
          type="button"
          className="rpt-action-btn rpt-action-btn-secondary"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
        >
          {open ? "Esconder contas por categoria ▴" : "Ver contas por categoria ▾"}
        </button>
      )}

      {open && (
        <div className="rpt-result-breakdown">
          {cash.billsByCategory.map((b) => (
            <div key={b.category} className="rpt-result-row rpt-result-sub">
              <span>{b.category}</span><span>{formatBRL(b.amount)}</span>
            </div>
          ))}
          {cash.bonusUnits > 0 && (
            <p className="rpt-result-note">
              🎁 Bonificações recebidas: {cash.bonusUnits} un. — vale {formatBRL(cash.bonusValueBalcao)} no balcão ·{" "}
              {formatBRL(cash.bonusValueSite)} no site.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
