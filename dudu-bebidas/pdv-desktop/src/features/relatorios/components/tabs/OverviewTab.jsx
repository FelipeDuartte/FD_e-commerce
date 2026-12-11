import { formatBRL } from "../../../../shared/utils/format";
import RevenueChart from "../RevenueChart";
import PaymentBreakdownCard from "../PaymentBreakdownCard";
import PeakHeatmap from "../PeakHeatmap";
import CashResult from "../CashResult";
import { Section, SummaryGrid, NoData } from "../ReportBits";

export default function OverviewTab({ data, channel }) {
  const { summary, revenueSeries, paymentBreakdown, channelSplit, cardFees, discounts, peak, cash } = data;
  const salesLabel = { balcao: "Vendas", online: "Pedidos" }[channel] ?? "Vendas e pedidos";

  return (
    <>
      <SummaryGrid
        cards={[
          {
            icon: "💰",
            value: formatBRL(summary.totalRevenue),
            label: "Faturamento",
            small:
              channel === "geral"
                ? `Balcão ${formatBRL(channelSplit.balcao)} · Site ${formatBRL(channelSplit.online)}`
                : null,
          },
          {
            icon: "🏦",
            value: formatBRL(cash.balance),
            label: "Sobrou no caixa",
            tone: cash.balance < 0 ? "bad" : null,
            small: "loja inteira",
          },
          { icon: "🧾", value: summary.totalOrders, label: salesLabel },
          { icon: "🎯", value: formatBRL(summary.avgTicket), label: "Ticket médio" },
        ]}
      />

      <p className="rpt-overview-extras">
        <span>🏷️ Descontos dados <strong>{formatBRL(discounts)}</strong></span>
        <span>💳 Taxa da maquininha <strong>{formatBRL(cardFees)}</strong></span>
      </p>

      <Section title={revenueSeries.granularity === "day" ? "📈 Faturamento por dia" : "📈 Faturamento por mês"}>
        {revenueSeries.buckets.every((b) => b.revenue === 0) ? (
          <NoData>Nenhuma venda no período selecionado.</NoData>
        ) : (
          <div className="rpt-chart-wrap">
            <RevenueChart buckets={revenueSeries.buckets} />
          </div>
        )}
      </Section>

      <Section title="🏦 Caixa do período · loja inteira">
        <CashResult cash={cash} />
      </Section>

      <div className="rpt-two-col">
        <Section title="💳 Por forma de pagamento">
          <PaymentBreakdownCard breakdown={paymentBreakdown} />
        </Section>
        <Section
          title="🕒 Horários de pico"
          hint="Quanto mais forte a cor, mais vendas naquele dia e horário — ajuda a montar a escala e saber quando gelar mais."
        >
          <PeakHeatmap peak={peak} />
        </Section>
      </div>
    </>
  );
}
