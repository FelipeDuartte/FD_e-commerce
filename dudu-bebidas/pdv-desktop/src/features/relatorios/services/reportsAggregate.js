// ── Aggregation helpers (pure, safe to unit-test) ─────────────────────────────

// Taxa da maquininha (crédito parcelado) não é faturamento de produto — é só
// repasse de custo. Todo cálculo de "quanto vendi"/"quanto o cliente gastou"
// usa isso em vez de order.total puro. aggregatePaymentBreakdown é a exceção
// de propósito (ali o que importa é quanto dinheiro entrou por forma, taxa
// incluída — não é métrica de faturamento).
export function netRevenue(order) {
  return (order.total ?? 0) - (order.card_fee_amount ?? 0);
}

const pad2 = (n) => String(n).padStart(2, "0");
const dayKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const monthKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;

/**
 * Faturamento do período em barras: por dia nos períodos curtos (dias ou
 * "Este mês"), por mês nos longos. Uma barra por dia/mês do período, mesmo
 * sem venda. count não conta recebimento de fiado (não é venda nova).
 */
export function aggregateRevenueSeries(rows, period, now = new Date()) {
  const start = periodCutoff(period, now);
  const daily = period.unit === "days" || period.amount === 1;
  const keyOf = daily ? dayKey : monthKey;
  const buckets = new Map();

  const cursor = new Date(start.getFullYear(), start.getMonth(), daily ? start.getDate() : 1);
  while (cursor <= now) {
    buckets.set(keyOf(cursor), {
      key: keyOf(cursor),
      label: daily
        ? `${pad2(cursor.getDate())}/${pad2(cursor.getMonth() + 1)}`
        : cursor.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }),
      revenue: 0,
      count: 0,
    });
    if (daily) cursor.setDate(cursor.getDate() + 1);
    else cursor.setMonth(cursor.getMonth() + 1);
  }

  for (const row of rows) {
    const bucket = buckets.get(keyOf(new Date(row.created_at)));
    if (!bucket) continue;
    bucket.revenue += netRevenue(row);
    if (!row.isReceipt) bucket.count += 1;
  }

  return { granularity: daily ? "day" : "month", buckets: [...buckets.values()] };
}

/**
 * Returns top N customers sorted by total spent.
 * Customers are identified by phone; orders without phone fall back to name.
 */
export function aggregateTopCustomers(orders, limit = 10) {
  const map = {};
  for (const order of orders) {
    const addr = order.address ?? {};
    const phone = addr.phone?.trim();
    const name = addr.name?.trim();

    if (!phone && !name) continue;

    const key = phone || name;
    const displayName =
      name && phone ? `${name} — ${phone}` : name || phone;

    if (!map[key]) {
      map[key] = { displayName, total: 0, count: 0 };
    }
    map[key].total += netRevenue(order);
    map[key].count += 1;
  }

  return Object.values(map)
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}

/**
 * Início do período — { unit: "days", amount: N } é uma janela corrida
 * (ex: "última semana" = hoje - 7 dias); { unit: "months", amount: N } são
 * N meses do calendário contando o atual: 1 = este mês, 3 = este + os 2
 * anteriores.
 */
export function periodCutoff(period, now = new Date()) {
  if (period.unit === "days") {
    const cutoff = new Date(now);
    cutoff.setDate(cutoff.getDate() - period.amount);
    cutoff.setHours(0, 0, 0, 0);
    return cutoff;
  }
  // new Date(ano, mês, 1) direto: setMonth num dia 29–31 pulava de mês.
  return new Date(now.getFullYear(), now.getMonth() - (period.amount - 1), 1);
}

export function filterByPeriod(orders, period) {
  const cutoff = periodCutoff(period);
  return orders.filter((o) => new Date(o.created_at) >= cutoff);
}

/**
 * Summarises an array of orders into { totalRevenue, totalOrders, avgTicket }.
 */
export function summariseOrders(orders) {
  const totalRevenue = orders.reduce((s, o) => s + netRevenue(o), 0);
  // Recebimento de fiado é dinheiro que entrou, não uma venda — fica fora
  // da contagem de pedidos e do ticket médio.
  const realOrders = orders.filter((o) => !o.isReceipt);
  const totalOrders = realOrders.length;
  const avgTicket = totalOrders > 0 ? realOrders.reduce((s, o) => s + netRevenue(o), 0) / totalOrders : 0;
  return { totalRevenue, totalOrders, avgTicket };
}

/**
 * Quebra o faturamento por forma de pagamento — ciente de venda dividida
 * ("misto"): pedido normal soma o próprio total no bucket do seu
 * payment_method; pedido misto é explodido pelas linhas de order_payments
 * (a parte em dinheiro cai em "cash", a parte no cartão em "credit_card"
 * etc — mesma lógica de close_cash_session, só que por período em vez de
 * por sessão de caixa). Venda fiado não entra aqui (ainda não foi recebida);
 * o pagamento do cliente entra pela forma com que ele pagou.
 */
export function aggregatePaymentBreakdown(orders, payments) {
  const paymentsByOrder = {};
  for (const p of payments) {
    (paymentsByOrder[p.order_id] ??= []).push(p);
  }

  const map = {};
  for (const order of orders) {
    if (order.payment_method === "misto") {
      const lines = paymentsByOrder[order.id] ?? [];
      for (const line of lines) {
        map[line.method] = (map[line.method] ?? 0) + Number(line.amount ?? 0);
      }
    } else {
      const method = order.payment_method ?? "outro";
      map[method] = (map[method] ?? 0) + (order.total ?? 0);
    }
  }

  const total = Object.values(map).reduce((s, v) => s + v, 0);
  return Object.entries(map)
    .map(([method, amount]) => ({
      method,
      amount,
      pct: total > 0 ? (amount / total) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

/** Soma faturamento por canal (site vs balcão) — só relevante no recorte combinado. */
export function aggregateChannelSplit(orders) {
  const result = { online: 0, balcao: 0 };
  for (const order of orders) {
    if (order.channel === "balcao") result.balcao += netRevenue(order);
    else result.online += netRevenue(order);
  }
  return result;
}
