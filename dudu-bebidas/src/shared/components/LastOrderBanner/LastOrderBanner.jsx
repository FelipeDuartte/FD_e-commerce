import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { supabase, getCurrentStoreId } from "../../supabase/Supabaseclient";
import "./LastOrderBanner.css";

// Limite de segurança: mesmo sem o pedido ser finalizado, o aviso some
// depois disso. Normalmente ele some antes, quando o pedido termina.
const VISIBLE_HOURS = 3;
const CHECK_INTERVAL_MS = 60_000;
const FINISHED = ["delivered", "rejected", "cancelled"];

// Páginas onde não faz sentido mostrar o aviso (já está lá, ou está no
// meio de outra tarefa).
const HIDDEN_ON = ["/confirmacao", "/checkout", "/admin"];

const doneKey = (id) => `lastOrderDone:${id}`;
const minimizedKey = (id) => `lastOrderMinimized:${id}`;

function storageGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key, value) {
  try {
    if (value) localStorage.setItem(key, "1");
    else localStorage.removeItem(key);
  } catch {
    // navegador sem storage: só não lembra o estado
  }
}

function readLastOrder() {
  try {
    const saved = storageGet("lastOrder");
    if (!saved) return null;

    const order = JSON.parse(saved);
    if (!order?.orderId || !order?.savedAt) return null;

    const hoursPassed = (Date.now() - new Date(order.savedAt).getTime()) / 36e5;
    if (hoursPassed >= VISIBLE_HOURS) return null;

    if (storageGet(doneKey(order.orderId))) return null;

    return order;
  } catch {
    return null;
  }
}

export default function LastOrderBanner() {
  const location = useLocation();
  const navigate = useNavigate();
  const [order, setOrder] = useState(readLastOrder);
  const [minimized, setMinimized] = useState(
    () => !!(order && storageGet(minimizedKey(order.orderId))),
  );

  // Reconfere sempre que o usuário navega (ex: acabou de finalizar uma
  // compra em outra aba, ou voltou pro site depois de um tempo).
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = readLastOrder();
      setOrder(next);
      setMinimized(!!(next && storageGet(minimizedKey(next.orderId))));
    }, 0);
    return () => clearTimeout(timer);
  }, [location.pathname]);

  // Pedido entregue, rejeitado ou cancelado → o aviso some de vez.
  const orderId = order?.orderId;
  useEffect(() => {
    if (!orderId) return;
    let cancelled = false;

    const check = async () => {
      const { data } = await supabase.rpc("get_order_status", {
        p_order_id: orderId,
        p_store_id: getCurrentStoreId(),
      });
      if (cancelled || !data?.success) return;
      if (FINISHED.includes(data.status)) {
        storageSet(doneKey(orderId), true);
        setOrder(null);
      }
    };

    check().catch(() => {});
    const id = setInterval(() => check().catch(() => {}), CHECK_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [orderId]);

  if (!order || HIDDEN_ON.includes(location.pathname)) return null;

  const shortId = order.orderNumber ? String(order.orderNumber) : order.orderId.slice(-8).toUpperCase();

  const toggle = (value) => {
    storageSet(minimizedKey(order.orderId), value);
    setMinimized(value);
  };

  if (minimized) {
    return (
      <button
        className="lob-mini"
        onClick={() => toggle(false)}
        aria-label={`Mostrar pedido #${shortId}`}
        title={`Pedido #${shortId}`}
      >
        📦
        <span className="lob-mini-dot" />
      </button>
    );
  }

  return (
    <div className="lob-banner">
      <button
        className="lob-main"
        onClick={() => navigate("/confirmacao")}
        aria-label={`Acompanhar pedido #${shortId}`}
      >
        <span className="lob-icon">📦</span>
        <span className="lob-text">
          Você tem um pedido em andamento
          <span className="lob-subtext">#{shortId} · toque para acompanhar</span>
        </span>
      </button>
      <button className="lob-close" onClick={() => toggle(true)} aria-label="Minimizar" title="Minimizar">
        ▾
      </button>
    </div>
  );
}
