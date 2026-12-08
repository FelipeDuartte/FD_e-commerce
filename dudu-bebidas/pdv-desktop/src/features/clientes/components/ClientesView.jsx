import { useState } from "react";
import { useCustomerDetail } from "../hooks/useCustomerDetail";
import { createPdvSale } from "../../../shared/services/salesService";
import {
  settleFiadoStock, updateFiadoPayment, deleteFiadoPayment,
  returnFiadoItem, registerProductReturn, redeemProductCredit,
} from "../services/fiadoService";
import CustomerProductCredits from "./CustomerProductCredits";
import ReturnItemModal from "./ReturnItemModal";
import ProductReturnModal from "./ProductReturnModal";
import RedeemCreditModal from "./RedeemCreditModal";
import EditPaymentModal from "./EditPaymentModal";
import DeletePaymentModal from "./DeletePaymentModal";
import CustomerListPanel from "./CustomerListPanel";
import CustomerEditForm from "./CustomerEditForm";
import CustomerDetailHeader from "./CustomerDetailHeader";
import CustomerTransactionList from "./CustomerTransactionList";
import PayDebtModal from "./PayDebtModal";
import NewFiadoOrderModal from "./NewFiadoOrderModal";
import DeleteCustomerModal from "./DeleteCustomerModal";
import SaleReceipt from "../../historico/components/SaleReceipt";

export default function ClientesView({
  customers, customersLoading, customersError, payDebt, createCustomer,
  updateCustomer, setCustomerActive, deleteCustomer,
  currentSessionId, cancellingId, cancelError, onCancelSale, reloadProducts, reloadCustomers,
}) {
  const [selectedId, setSelectedId] = useState(null);
  const [creatingCustomer, setCreatingCustomer] = useState(false);
  const [editing, setEditing] = useState(false);

  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payError, setPayError] = useState("");

  const [newOrderModalOpen, setNewOrderModalOpen] = useState(false);

  const [editingPayment, setEditingPayment] = useState(null);
  const [paymentToDelete, setPaymentToDelete] = useState(null);
  const [deletingPayment, setDeletingPayment] = useState(false);
  const [deletePaymentError, setDeletePaymentError] = useState("");

  const [itemToReturn, setItemToReturn] = useState(null);
  const [productReturnOpen, setProductReturnOpen] = useState(false);
  const [creditToRedeem, setCreditToRedeem] = useState(null);
  const [printing, setPrinting] = useState(null);

  // Mesmo jeito do Histórico: monta a notinha escondida e chama a impressão.
  const handlePrint = (order, paid) => {
    setPrinting({ order, customerName: selected?.name ?? null, paid });
    setTimeout(() => window.print(), 60);
  };
  const [creditNotice, setCreditNotice] = useState("");

  const [togglingActive, setTogglingActive] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  // Deriva do array atualizado em vez de guardar o objeto — assim o saldo
  // exibido sempre reflete o último pagamento, sem precisar sincronizar.
  const selected = customers.find((c) => c.id === selectedId) ?? null;

  const detail = useCustomerDetail(selectedId, selected);

  const selectCustomer = (id) => {
    setSelectedId(id);
    setEditing(false);
  };

  const handleCustomerCreated = (customer) => {
    selectCustomer(customer.id);
    setCreatingCustomer(false);
  };

  const handleSaveEdit = async (fields) => {
    await updateCustomer(selected.id, fields);
    setEditing(false);
  };

  const handlePay = async ({ amount, paymentMethod }) => {
    setPayError("");
    try {
      await payDebt({ customerId: selected.id, amount, paymentMethod });
      detail.reload();
      setPayModalOpen(false);
    } catch (e) {
      setPayError(e.message);
      throw e;
    }
  };

  const handleNewOrder = async ({ cartItems, discountAmount }) => {
    await createPdvSale({
      cartItems,
      cashSessionId: currentSessionId,
      paymentMethod: "fiado",
      pdvCustomerId: selected.id,
      discountAmount,
      // Não baixa estoque na hora — só quando o pagamento cobrir esse
      // pedido (ver settle_fiado_stock). Chama aqui também (não só depois
      // de um pagamento) pro caso do cliente já ter crédito suficiente
      // sobrando pra cobrir esse pedido novo na mesma hora.
      deferStockUntilPaid: true,
    });
    await settleFiadoStock(selected.id);
    detail.reload();
    reloadProducts();
    setNewOrderModalOpen(false);
  };

  const refreshAfterPaymentChange = () => {
    reloadCustomers();
    detail.reload();
    reloadProducts();
  };

  const showCreditNotice = (message) => {
    setCreditNotice(message);
    setTimeout(() => setCreditNotice(""), 4000);
  };

  const handleReturnItem = async (quantity) => {
    const { order, item } = itemToReturn;
    const result = await returnFiadoItem({ orderId: order.orderId, orderItemId: item.id, quantity });
    setItemToReturn(null);
    refreshAfterPaymentChange();
    showCreditNotice(
      result.mode === "abatido"
        ? `↩️ ${quantity} un. de ${item.name} devolvida(s) — abatido da dívida.`
        : `🎁 ${quantity} un. de ${item.name} viraram crédito do cliente.`,
    );
  };

  const handleProductReturn = async ({ productId, quantity }) => {
    await registerProductReturn({ customerId: selected.id, productId, quantity });
    setProductReturnOpen(false);
    refreshAfterPaymentChange();
    showCreditNotice(`🎁 Devolução registrada — ${quantity} un. em crédito.`);
  };

  const handleRedeemCredit = async (quantity) => {
    await redeemProductCredit({ customerId: selected.id, productId: creditToRedeem.productId, quantity });
    const name = creditToRedeem.productName;
    setCreditToRedeem(null);
    refreshAfterPaymentChange();
    showCreditNotice(`🎁 Cliente retirou ${quantity} un. de ${name}.`);
  };

  const handleEditPayment = async ({ amount, paymentMethod }) => {
    await updateFiadoPayment({ paymentId: editingPayment.id, amount, paymentMethod });
    setEditingPayment(null);
    refreshAfterPaymentChange();
  };

  const handleDeletePayment = async () => {
    setDeletingPayment(true);
    setDeletePaymentError("");
    try {
      await deleteFiadoPayment(paymentToDelete.id);
      setPaymentToDelete(null);
      refreshAfterPaymentChange();
    } catch (e) {
      setDeletePaymentError(e.message);
    }
    setDeletingPayment(false);
  };

  const handleToggleActive = async () => {
    setTogglingActive(true);
    setStatusError("");
    try {
      await setCustomerActive(selected.id, !selected.isActive);
    } catch (e) {
      setStatusError(e.message);
    }
    setTogglingActive(false);
  };

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteCustomer(selected.id);
      setDeleteModalOpen(false);
      setSelectedId(null);
    } catch (e) {
      setDeleteError(e.message);
    }
    setDeleting(false);
  };

  return (
    <div className="pdv-fiado-view">
      <CustomerListPanel
        customers={customers}
        customersLoading={customersLoading}
        customersError={customersError}
        selectedId={selectedId}
        onSelect={selectCustomer}
        creatingCustomer={creatingCustomer}
        onToggleCreating={() => setCreatingCustomer((v) => !v)}
        createCustomer={createCustomer}
        onCustomerCreated={handleCustomerCreated}
      />

      <div className="pdv-fiado-detail">
        {!selected ? (
          <div className="pdv-clientes-empty-detail">
            <span className="pdv-clientes-empty-icon">👤</span>
            <p className="pdv-clientes-empty-title">Nenhum cliente selecionado</p>
            <p className="pdv-clientes-empty-desc">
              Escolha um cliente na lista ao lado pra ver o perfil completo — saldo, histórico de
              compras e pagamentos.
            </p>
          </div>
        ) : editing ? (
          <CustomerEditForm customer={selected} onSave={handleSaveEdit} onCancel={() => setEditing(false)} />
        ) : (
          <>
            <CustomerDetailHeader
              customer={selected}
              ordersLoading={detail.ordersLoading}
              ordersCount={detail.orders.filter((o) => !o.cancelled).length}
              onEdit={() => setEditing(true)}
              onPay={() => setPayModalOpen(true)}
              onNewOrder={() => setNewOrderModalOpen(true)}
              onToggleActive={handleToggleActive}
              togglingActive={togglingActive}
              onRequestDelete={() => setDeleteModalOpen(true)}
              payError={payError}
              statusError={statusError}
            />

            {creditNotice && <div className="adm-store-success">{creditNotice}</div>}

            <CustomerProductCredits
              credits={detail.productCredits}
              loading={detail.ordersLoading}
              onRedeem={setCreditToRedeem}
              onRegisterReturn={() => setProductReturnOpen(true)}
            />

            <CustomerTransactionList
              ordersLoading={detail.ordersLoading}
              filteredTransactions={detail.filteredTransactions}
              txFilter={detail.txFilter}
              setTxFilter={detail.setTxFilter}
              paidDebitIds={detail.paidDebitIds}
              cancellingId={cancellingId}
              cancelError={cancelError}
              onCancelSale={onCancelSale}
              onReturnItem={(order, item) => setItemToReturn({ order, item })}
              onEditPayment={setEditingPayment}
              onDeletePayment={(payment) => {
                setDeletePaymentError("");
                setPaymentToDelete(payment);
              }}
              onPrint={handlePrint}
            />
          </>
        )}
      </div>

      <SaleReceipt
        sale={printing?.order}
        customerName={printing?.customerName}
        statusNote={printing ? (printing.paid ? "✅ PAGO" : "💰 EM ABERTO") : null}
      />

      {payModalOpen && selected && (
        <PayDebtModal customer={selected} onConfirm={handlePay} onDismiss={() => setPayModalOpen(false)} />
      )}

      {itemToReturn && selected && (
        <ReturnItemModal
          customer={selected}
          item={itemToReturn.item}
          onConfirm={handleReturnItem}
          onDismiss={() => setItemToReturn(null)}
        />
      )}

      {productReturnOpen && selected && (
        <ProductReturnModal
          customer={selected}
          onConfirm={handleProductReturn}
          onDismiss={() => setProductReturnOpen(false)}
        />
      )}

      {creditToRedeem && (
        <RedeemCreditModal
          credit={creditToRedeem}
          onConfirm={handleRedeemCredit}
          onDismiss={() => setCreditToRedeem(null)}
        />
      )}

      {editingPayment && (
        <EditPaymentModal
          payment={editingPayment}
          onConfirm={handleEditPayment}
          onDismiss={() => setEditingPayment(null)}
        />
      )}

      {paymentToDelete && (
        <DeletePaymentModal
          payment={paymentToDelete}
          deleting={deletingPayment}
          deleteError={deletePaymentError}
          onConfirm={handleDeletePayment}
          onDismiss={() => setPaymentToDelete(null)}
        />
      )}

      {newOrderModalOpen && selected && (
        <NewFiadoOrderModal customer={selected} onConfirm={handleNewOrder} onDismiss={() => setNewOrderModalOpen(false)} />
      )}

      {deleteModalOpen && selected && (
        <DeleteCustomerModal
          customer={selected}
          deleting={deleting}
          deleteError={deleteError}
          onConfirm={handleDelete}
          onDismiss={() => setDeleteModalOpen(false)}
        />
      )}
    </div>
  );
}
