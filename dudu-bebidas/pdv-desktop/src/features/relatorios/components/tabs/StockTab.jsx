import { useMemo, useState } from "react";
import { formatBRL } from "../../../../shared/utils/format";
import { forecastStock, findIdleProducts, FORECAST_WINDOW_DAYS } from "../../services/reportsInsights";
import { Section, NoData, Segmented, SummaryGrid, fmtNum } from "../ReportBits";
import { shoppingListText } from "../../services/shoppingList";

const COVER_OPTIONS = [
  { value: 7, label: "1 semana" },
  { value: 14, label: "2 semanas" },
  { value: 30, label: "1 mês" },
];
const IDLE_OPTIONS = [
  { value: 30, label: "30 dias" },
  { value: 60, label: "60 dias" },
  { value: 90, label: "90 dias" },
];
const TONE = { acabou: "bad", critico: "bad", atencao: "warn", ok: "good" };

// Etiqueta "Acaba": Acabou / hoje / em N dias, na cor da situação.
function endsLabel(f) {
  if (f.status === "acabou") return "Acabou";
  if (!Number.isFinite(f.daysLeft)) return "—";
  if (f.daysLeft < 1) return "Hoje";
  const days = Math.floor(f.daysLeft);
  return `em ${days} dia${days === 1 ? "" : "s"}`;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // WebView sem permissão de clipboard: cai no jeito antigo.
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand?.("copy") ?? false;
    area.remove();
    return ok;
  }
}

// Estoque é uma foto de agora e a média de venda usa sempre os últimos 30
// dias de todos os canais — por isso essa aba ignora os filtros do topo.
export default function StockTab({ allLines, products }) {
  const [coverDays, setCoverDays] = useState(14);
  const [idleDays, setIdleDays] = useState(30);
  const [scope, setScope] = useState("atencao");
  const [copied, setCopied] = useState(null);

  const forecast = useMemo(() => forecastStock(allLines, products, coverDays), [allLines, products, coverDays]);
  const idle = useMemo(() => findIdleProducts(allLines, products, idleDays), [allLines, products, idleDays]);

  const attention = forecast.filter((f) => f.status !== "ok");
  const visible = scope === "atencao" ? attention : forecast;
  const toBuy = forecast.filter((f) => f.toBuy > 0);
  const idleCapital = idle.reduce((s, p) => s + (p.capital ?? 0), 0);
  const coverLabel = COVER_OPTIONS.find((o) => o.value === coverDays)?.label ?? `${coverDays} dias`;

  const handleCopy = async () => {
    const ok = await copyText(shoppingListText(toBuy, coverLabel));
    setCopied(ok ? "ok" : "erro");
    setTimeout(() => setCopied(null), 2500);
  };

  return (
    <>
      <p className="rpt-tab-note">📌 Estoque de agora · média de venda dos últimos {FORECAST_WINDOW_DAYS} dias</p>

      <SummaryGrid
        cards={[
          {
            icon: "🔴",
            value: forecast.filter((f) => f.status === "acabou").length,
            label: "Acabaram",
            tone: forecast.some((f) => f.status === "acabou") ? "bad" : null,
          },
          { icon: "🟠", value: forecast.filter((f) => f.status === "critico" || f.status === "atencao").length, label: "Acabam em até 7 dias" },
          { icon: "🛒", value: toBuy.length, label: "Itens pra comprar", small: `pra ${coverLabel}` },
          { icon: "🧊", value: formatBRL(idleCapital), label: "Dinheiro parado", small: `sem venda há ${idleDays} dias` },
        ]}
      />

      <Section
        title="🛒 Lista de compras"
        actions={
          <div className="rpt-section-actions">
            <span className="rpt-actions-label">Comprar pra:</span>
            <Segmented options={COVER_OPTIONS} value={coverDays} onChange={setCoverDays} />
          </div>
        }
      >
        <div className="rpt-list-toolbar">
          <Segmented
            options={[
              { value: "atencao", label: `Precisa de atenção · ${attention.length}` },
              { value: "todos", label: `Todos · ${forecast.length}` },
            ]}
            value={scope}
            onChange={setScope}
          />
          <button type="button" className="rpt-action-btn" onClick={handleCopy} disabled={!toBuy.length}>
            {copied === "ok" ? "✓ Copiado" : copied === "erro" ? "Não deu pra copiar" : "📋 Copiar lista"}
          </button>
        </div>

        {!visible.length ? (
          <NoData>{scope === "atencao" ? "Nenhum produto acabando nos próximos 7 dias. 👍" : "Sem vendas nos últimos 30 dias."}</NoData>
        ) : (
          <div className="rpt-table-scroll">
            <table className="rpt-table">
              <thead>
                <tr><th>Produto</th><th>Estoque</th><th>Vende/dia</th><th>Acaba</th><th>Comprar</th></tr>
              </thead>
              <tbody>
                {visible.map((f) => (
                  <tr key={f.id}>
                    <td className="rpt-product-name">{f.name}</td>
                    <td className="rpt-qty">{f.stock}</td>
                    <td className="rpt-qty">{fmtNum(f.avgDaily)}</td>
                    <td><span className={`rpt-badge rpt-badge-${TONE[f.status]}`}>{endsLabel(f)}</span></td>
                    <td className="rpt-buy">
                      {f.toBuy > 0 ? (
                        <>
                          <strong>{f.toBuy} un.</strong>
                          {f.packSuggestion && (
                            <small className="rpt-cell-sub">
                              ≈ {f.packSuggestion.packs} × {f.packSuggestion.name}
                            </small>
                          )}
                        </>
                      ) : (
                        <span className="rpt-stack-note">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section
        title="🧊 Produtos parados"
        actions={
          <div className="rpt-section-actions">
            <span className="rpt-actions-label">Sem venda há:</span>
            <Segmented options={IDLE_OPTIONS} value={idleDays} onChange={setIdleDays} />
          </div>
        }
      >
        {!idle.length ? (
          <NoData>Nenhum produto parado. 👍</NoData>
        ) : (
          <div className="rpt-table-scroll">
            <table className="rpt-table">
              <thead>
                <tr><th>Produto</th><th>Estoque</th><th>Última venda</th><th>Dinheiro parado</th></tr>
              </thead>
              <tbody>
                {idle.map((p) => (
                  <tr key={p.id}>
                    <td className="rpt-product-name">{p.name}</td>
                    <td className="rpt-qty">{p.stock}</td>
                    <td className="rpt-qty">{p.lastSaleAt ? `há ${p.daysIdle} dias` : "nenhuma em 12 meses"}</td>
                    <td className="rpt-revenue">{p.capital != null ? formatBRL(p.capital) : "sem custo"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </>
  );
}
