import { useMemo, useState } from "react";
import { formatBRL } from "../../../../shared/utils/format";
import { Section, NoData, Segmented, SummaryGrid, fmtPct, fmtNum } from "../ReportBits";

const RANK_MEDALS = ["🥇", "🥈", "🥉"];
const rankMedal = (i) => RANK_MEDALS[i] ?? i + 1;

const PAGE = 15;

const SORTS = [
  { value: "quantity", label: "Mais vendidos" },
  { value: "revenue", label: "Mais faturado" },
];

const CLASS_NAME = { A: "essenciais", B: "intermediários", C: "pouca venda" };

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Uma linha por produto que sai avulso e em fardo: barra de quanto sai em
// fardo e o desconto por unidade que o fardo dá (vermelho se sair mais caro).
function PackRow({ row: r }) {
  const discountPct =
    r.unitPrice > 0 && r.packUnitPrice != null ? ((r.unitPrice - r.packUnitPrice) / r.unitPrice) * 100 : null;

  let verdict;
  if (discountPct == null) verdict = { tone: "muted", text: "Só saiu em fardo" };
  else if (discountPct >= 0.05) verdict = { tone: "good", text: `Fardo ${fmtPct(discountPct)} mais barato` };
  else if (discountPct <= -0.05) verdict = { tone: "bad", text: `Fardo ${fmtPct(-discountPct)} mais caro` };
  else verdict = { tone: "muted", text: "Mesmo preço" };

  return (
    <div className="rpt-stack-row">
      <div className="rpt-payment-row-top">
        <span className="rpt-payment-label" title={r.packNames}>{r.name}</span>
        <span className="rpt-stack-side">{fmtPct(r.packSharePct)} em fardo</span>
      </div>
      <div className="rpt-payment-bar-track">
        <div className="rpt-payment-bar-fill" style={{ width: `${r.packSharePct ?? 0}%` }} />
      </div>
      <div className="rpt-pack-prices">
        <div className="rpt-pack-price">
          <span>Avulsa</span>
          <strong>{r.unitPrice != null ? `${formatBRL(r.unitPrice)}/un` : "—"}</strong>
        </div>
        <div className="rpt-pack-price">
          <span>No fardo</span>
          <strong>{r.packUnitPrice != null ? `${formatBRL(r.packUnitPrice)}/un` : "—"}</strong>
        </div>
        <span className={`rpt-badge rpt-badge-${verdict.tone}`}>{verdict.text}</span>
      </div>
      <span className="rpt-stack-note">
        {plural(r.unitQty, "avulsa", "avulsas")} · {plural(r.packQty, "fardo", "fardos")} ({r.packUnits} un.)
      </span>
    </div>
  );
}

export default function ProductsTab({ data }) {
  const { byCategory, abc, packVsUnit } = data;
  const [sort, setSort] = useState("quantity");
  const [cls, setCls] = useState("todos");
  const [category, setCategory] = useState(null);
  const [showAll, setShowAll] = useState(false);

  // Posição no ranking não muda com o filtro: a medalha é do produto.
  const ranked = useMemo(() => {
    const sorted = [...abc.rows].sort((a, b) =>
      sort === "quantity" ? b.quantity - a.quantity || b.revenue - a.revenue : b.revenue - a.revenue,
    );
    return sorted.map((r, i) => ({ ...r, rank: i }));
  }, [abc.rows, sort]);

  const filtered = ranked.filter(
    (r) => (cls === "todos" || r.cls === cls) && (!category || r.category === category),
  );
  const visible = showAll ? filtered : filtered.slice(0, PAGE);

  const units = abc.rows.reduce((s, r) => s + r.quantity, 0);
  const topByQty = [...abc.rows].sort((a, b) => b.quantity - a.quantity)[0];
  const topCategory = byCategory[0];

  const classOptions = [
    { value: "todos", label: `Todos · ${abc.rows.length}` },
    ...abc.summary.map((s) => ({ value: s.cls, label: `${s.cls} · ${s.count} ${CLASS_NAME[s.cls]}` })),
  ];

  const changeClass = (value) => {
    setCls(value);
    setShowAll(false);
  };
  const showCategory = (name) => {
    setCategory(name);
    setShowAll(false);
  };

  return (
    <>
      <SummaryGrid
        cards={[
          { icon: "🏷️", value: abc.rows.length, label: "Produtos vendidos" },
          { icon: "📦", value: fmtNum(units, 0), label: "Unidades" },
          {
            icon: "🏅",
            value: topByQty?.name ?? "—",
            label: "Mais vendido",
            small: topByQty ? plural(topByQty.quantity, "unidade", "unidades") : null,
          },
          {
            icon: "🗂️",
            value: topCategory?.category ?? "—",
            label: "Categoria líder",
            small: topCategory ? `${fmtPct(topCategory.pct, 0)} do faturamento` : null,
          },
        ]}
      />

      <Section
        title="🏅 Ranking de produtos"
        actions={<Segmented options={SORTS} value={sort} onChange={setSort} />}
      >
        {!abc.rows.length ? (
          <NoData />
        ) : (
          <>
            <div className="rpt-ranking-filters">
              <Segmented options={classOptions} value={cls} onChange={changeClass} />
            </div>

            {category && (
              <div className="rpt-filter-bar">
                <span>
                  Mostrando só: <strong className="rpt-capitalize">🗂️ {category}</strong> ·{" "}
                  {plural(filtered.length, "produto", "produtos")}
                </span>
                <button type="button" className="rpt-action-btn rpt-action-btn-secondary" onClick={() => setCategory(null)}>
                  ✕ Limpar filtro
                </button>
              </div>
            )}

            {!filtered.length ? (
              <NoData>Nenhum produto com esse filtro.</NoData>
            ) : (
              <table className="rpt-table">
                <thead>
                  <tr><th>#</th><th>Produto</th><th>Classe</th><th>Qtd.</th><th>Faturado</th><th>% do total</th></tr>
                </thead>
                <tbody>
                  {visible.map((r) => (
                    <tr key={r.key}>
                      <td className="rpt-rank">{rankMedal(r.rank)}</td>
                      <td className="rpt-product-name">{r.name}</td>
                      <td><span className={`rpt-badge rpt-abc-badge-${r.cls}`}>{r.cls}</span></td>
                      <td className="rpt-qty">{r.quantity}</td>
                      <td className="rpt-revenue">{formatBRL(r.revenue)}</td>
                      <td className="rpt-qty">{fmtPct(r.pct, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {filtered.length > PAGE && (
              <div className="rpt-ranking-more">
                <button type="button" className="rpt-action-btn rpt-action-btn-secondary" onClick={() => setShowAll(!showAll)}>
                  {showAll ? "Mostrar menos ▴" : `Ver todos os ${filtered.length} ▾`}
                </button>
              </div>
            )}
          </>
        )}
      </Section>

      <div className="rpt-two-col">
        <Section title="🗂️ Vendas por categoria">
          {!byCategory.length ? (
            <NoData />
          ) : (
            <div className="rpt-payment-list">
              {byCategory.map((c) => (
                <div className="rpt-stack-row" key={c.category}>
                  <div className="rpt-payment-row-top">
                    <span className="rpt-payment-label rpt-capitalize">{c.category}</span>
                    <span className="rpt-payment-amount">{formatBRL(c.revenue)}</span>
                  </div>
                  <div className="rpt-payment-bar-track">
                    <div className="rpt-payment-bar-fill" style={{ width: `${c.pct}%` }} />
                  </div>
                  <div className="rpt-category-foot">
                    <span className="rpt-stack-note">{fmtPct(c.pct, 1)} do faturamento · {c.quantity} un.</span>
                    <button type="button" className="rpt-action-btn" onClick={() => showCategory(c.category)}>
                      Ver produtos →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section title="📦 Avulso × fardo: como o cliente compra">
          {!packVsUnit.length ? (
            <NoData>Nenhum produto com fardo vendido no período.</NoData>
          ) : (
            <div className="rpt-payment-list">
              {packVsUnit.map((r) => (
                <PackRow key={r.name} row={r} />
              ))}
            </div>
          )}
        </Section>
      </div>
    </>
  );
}
