import { useMemo, useState } from "react";
import { formatBRL } from "../../../../shared/utils/format";
import { Section, NoData, Segmented, SummaryGrid, MarginBadge, fmtPct } from "../ReportBits";
import { LOW_MARGIN_PCT } from "../../services/reportsInsights";

const SORTS = [
  { value: "profit", label: "Mais lucro" },
  { value: "margin", label: "Menor margem" },
  { value: "revenue", label: "Mais faturado" },
];

const VIEWS = [
  { value: "produtos", label: "🏷️ Por produto" },
  { value: "categorias", label: "🗂️ Por categoria" },
];

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Itens do quadro "Precisa de atenção" — cada um filtra a tabela de produtos.
const ISSUES = {
  below: {
    tone: "bad",
    icon: "🚨",
    text: (n) => `${plural(n, "produto vendido", "produtos vendidos")} abaixo do custo`,
    filter: "Abaixo do custo",
  },
  low: {
    tone: "warn",
    icon: "🟠",
    text: (n) => `${plural(n, "produto", "produtos")} com margem abaixo de ${LOW_MARGIN_PCT}%`,
    filter: `Margem abaixo de ${LOW_MARGIN_PCT}%`,
  },
  missing: {
    tone: "muted",
    icon: "❔",
    text: (n) => `${plural(n, "produto", "produtos")} sem custo cadastrado`,
    filter: "Sem custo cadastrado",
  },
};

const rowKey = (r) => r.productId ?? r.name;

function sortRows(rows, sort) {
  const copy = [...rows];
  if (sort === "margin") return copy.sort((a, b) => (a.marginPct ?? Infinity) - (b.marginPct ?? Infinity));
  if (sort === "revenue") return copy.sort((a, b) => b.revenue - a.revenue);
  return copy.sort((a, b) => (b.profit ?? -Infinity) - (a.profit ?? -Infinity));
}

// "Balcão R$ X · Site R$ Y" embaixo do card, só em Site + Balcão.
function byOrigin(byChannel, pick) {
  if (!byChannel) return null;
  return `Balcão ${pick(byChannel.balcao)} · Site ${pick(byChannel.online)}`;
}

export default function MarginsTab({ data }) {
  const { margins, marginsByChannel } = data;
  const [view, setView] = useState("produtos");
  const [sort, setSort] = useState("profit");
  const [issue, setIssue] = useState(null);
  const [category, setCategory] = useState(null);

  const issueKeys = useMemo(
    () => ({
      below: new Set(margins.belowCost.map(rowKey)),
      low: new Set(margins.lowMargin.map(rowKey)),
      missing: new Set(margins.missingCost.map(rowKey)),
    }),
    [margins],
  );

  const rows = useMemo(() => {
    let list = margins.rows;
    if (issue) list = list.filter((r) => issueKeys[issue].has(rowKey(r)));
    if (category) list = list.filter((r) => r.category === category);
    return sortRows(list, sort);
  }, [margins.rows, issue, issueKeys, category, sort]);

  const counts = { below: margins.belowCost.length, low: margins.lowMargin.length, missing: margins.missingCost.length };
  const issuesToShow = Object.keys(ISSUES).filter((k) => counts[k] > 0);

  const showIssue = (key) => {
    setIssue(key);
    setCategory(null);
    setView("produtos");
  };
  const showCategory = (name) => {
    setCategory(name);
    setIssue(null);
    setView("produtos");
  };
  const clearFilter = () => {
    setIssue(null);
    setCategory(null);
  };

  const filterLabel = issue ? `${ISSUES[issue].icon} ${ISSUES[issue].filter}` : category ? `🗂️ ${category}` : null;

  return (
    <>
      <SummaryGrid
        cards={[
          {
            icon: "💰",
            value: formatBRL(margins.totals.revenue),
            label: "Vendido",
            small:
              byOrigin(marginsByChannel, (t) => formatBRL(t.revenue)) ??
              (margins.noCostRevenue > 0 ? `+ ${formatBRL(margins.noCostRevenue)} sem custo` : null),
          },
          {
            icon: "📦",
            value: formatBRL(margins.totals.cost),
            label: "Custo dos produtos",
            small: byOrigin(marginsByChannel, (t) => formatBRL(t.cost)),
          },
          {
            icon: "💹",
            value: formatBRL(margins.totals.profit),
            label: "Lucro bruto",
            tone: margins.totals.profit < 0 ? "bad" : null,
            small: byOrigin(marginsByChannel, (t) => formatBRL(t.profit)),
          },
          {
            icon: "📊",
            value: fmtPct(margins.totals.marginPct, 1),
            label: "Margem",
            small: byOrigin(marginsByChannel, (t) => fmtPct(t.marginPct, 1)),
          },
        ]}
      />

      {issuesToShow.length > 0 && (
        <div className="rpt-attention">
          <strong className="rpt-attention-title">⚠️ Precisa de atenção</strong>
          {issuesToShow.map((key) => {
            const { tone, icon, text } = ISSUES[key];
            const active = issue === key;
            return (
              <div key={key} className={`rpt-attention-row rpt-attention-${tone} ${active ? "active" : ""}`}>
                <span>
                  {icon} {text(counts[key])}
                </span>
                {active ? (
                  <button type="button" className="rpt-action-btn rpt-action-btn-secondary" onClick={clearFilter}>
                    Ver todos
                  </button>
                ) : (
                  <button type="button" className="rpt-action-btn" onClick={() => showIssue(key)}>
                    Ver quais →
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Segmented options={VIEWS} value={view} onChange={setView} />

      {view === "produtos" && (
        <Section
          title="🏷️ Margem por produto"
          hint="Custo de cada venda = o da última compra antes dela."
          actions={<Segmented options={SORTS} value={sort} onChange={setSort} />}
        >
          {filterLabel && (
            <div className="rpt-filter-bar">
              <span>
                Mostrando só: <strong className="rpt-capitalize">{filterLabel}</strong> · {plural(rows.length, "produto", "produtos")}
              </span>
              <button type="button" className="rpt-action-btn rpt-action-btn-secondary" onClick={clearFilter}>
                ✕ Limpar filtro
              </button>
            </div>
          )}
          {!rows.length ? (
            <NoData />
          ) : (
            <div className="rpt-table-scroll">
              <table className="rpt-table">
                <thead>
                  <tr><th>Produto</th><th>Qtd.</th><th>Vendido</th><th>Custo</th><th>Lucro</th><th>Margem</th></tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={rowKey(r)}>
                      <td className="rpt-product-name">{r.name}</td>
                      <td className="rpt-qty">{r.quantity}</td>
                      <td className="rpt-revenue">{formatBRL(r.revenue)}</td>
                      <td className="rpt-qty">{r.missingCost ? "—" : formatBRL(r.cost)}</td>
                      <td className="rpt-revenue">{r.profit == null ? "—" : formatBRL(r.profit)}</td>
                      <td><MarginBadge pct={r.marginPct} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      )}

      {view === "categorias" && (
        <Section title="🗂️ Margem por categoria">
          {!margins.byCategory.length ? (
            <NoData />
          ) : (
            <table className="rpt-table">
              <thead>
                <tr><th>Categoria</th><th>Vendido</th><th>Custo</th><th>Lucro</th><th>Margem</th><th /></tr>
              </thead>
              <tbody>
                {margins.byCategory.map((c) => (
                  <tr key={c.category}>
                    <td className="rpt-product-name rpt-capitalize">{c.category}</td>
                    <td className="rpt-revenue">{formatBRL(c.revenue)}</td>
                    <td className="rpt-qty">{formatBRL(c.cost)}</td>
                    <td className="rpt-revenue">{formatBRL(c.profit)}</td>
                    <td><MarginBadge pct={c.marginPct} /></td>
                    <td className="rpt-td-action">
                      <button type="button" className="rpt-action-btn" onClick={() => showCategory(c.category)}>
                        Ver produtos →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>
      )}
    </>
  );
}
