import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { orders, payments, fulfillment, returns, reviews } from '../api/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Async, useAsync, useAction, PageHeader, Badge, Modal, Field, money, dt, Confirm } from '../components/ui.jsx';
import OrderTimeline from '../components/OrderTimeline.jsx';
export function OrdersPage() {
  const { session } = useAuth();
  const state = useAsync(() => orders.byCustomer(session.id), [session.id]);
  return (
    <>
      <PageHeader title="My orders" />
      <Async state={state} empty="You haven't placed any orders yet.">
        {(list) => (
          <div className="card flush table-wrap">
            <table>
              <thead><tr><th>Order</th><th>Placed</th><th>Items</th><th>Total</th><th>Status</th><th /></tr></thead>
              <tbody>
                {[...list].sort((a, b) => b.id - a.id).map((o) => (
                  <tr key={o.id}>
                    <td><b>{o.orderNumber}</b></td>
                    <td className="small">{dt(o.createdAt)}</td>
                    <td>{o.items.reduce((n, i) => n + i.quantity, 0)}</td>
                    <td>{money(o.totalAmount)}</td>
                    <td><Badge value={o.status} /></td>
                    <td className="right"><Link className="btn sm" to={`/orders/${o.id}`}>View</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Async>
    </>
  );
}

export function PayModal({ order, onClose, onDone }) {
  const [method, setMethod] = useState('UPI');
  const [success, setSuccess] = useState(true);
  const [busy, setBusy] = useState(false);
  const run = useAction();
  const pay = async () => {
    setBusy(true);
    const p = await run(() => payments.simulate(order.id, { paymentMethod: method, simulateSuccess: success }));
    setBusy(false);
    if (p) {
      // Payment is simulated; a FAILED result is a valid outcome, not an HTTP error.
      onDone(p);
      onClose();
    }
  };
  return (
    <Modal title={`Pay for ${order.orderNumber}`} onClose={onClose}>
      <div className="form">
        <div className="alert info">Amount due: <b>{money(order.totalAmount)}</b></div>
        <Field label="Payment method">
          <select value={method} onChange={(e) => setMethod(e.target.value)}>
            {['UPI', 'CARD', 'NET_BANKING', 'WALLET'].map((m) => <option key={m} value={m}>{m.replace('_', ' ')}</option>)}
          </select>
        </Field>
        <Field label="Simulated gateway result" hint="Test mode: choose what the fake gateway should return.">
          <select value={String(success)} onChange={(e) => setSuccess(e.target.value === 'true')}>
            <option value="true">Payment succeeds</option>
            <option value="false">Payment fails</option>
          </select>
        </Field>
        <button className="btn primary block" disabled={busy} onClick={pay}>{busy ? 'Processing…' : `Pay ${money(order.totalAmount)}`}</button>
      </div>
    </Modal>
  );
}

function ReturnModal({ order, item, onClose, onDone }) {
  const { session } = useAuth();
  const [form, setForm] = useState({ quantity: 1, reason: '', description: '' });
  const run = useAction();
  const submit = async (e) => {
    e.preventDefault();
    const r = await run(() => returns.request(session.id, order.id, item.id, { ...form, quantity: Number(form.quantity) }), 'Return requested');
    if (r) { onDone(); onClose(); }
  };
  return (
    <Modal title={`Return: ${item.productName}`} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Field label={`Quantity (purchased: ${item.quantity})`}>
          <input type="number" min="1" max={item.quantity} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
        </Field>
        <Field label="Reason"><input required maxLength={200} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="e.g. Damaged on arrival" /></Field>
        <Field label="Details (optional)"><textarea rows={3} maxLength={1000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
        <button className="btn primary block">Submit return request</button>
      </form>
    </Modal>
  );
}

export function ReviewModal({ productId, productName, existing, onClose, onDone }) {
  const { session } = useAuth();
  const [form, setForm] = useState({ rating: existing?.rating || 5, comment: existing?.comment || '' });
  const run = useAction();
  const submit = async (e) => {
    e.preventDefault();
    const body = { rating: Number(form.rating), comment: form.comment };
    const r = await run(
      () => (existing ? reviews.update(existing.id, session.id, body) : reviews.create(session.id, productId, body)),
      existing ? 'Review updated' : 'Review submitted'
    );
    if (r) { onDone(); onClose(); }
  };
  return (
    <Modal title={`${existing ? 'Edit review' : 'Review'}: ${productName}`} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Field label="Rating">
          <select value={form.rating} onChange={(e) => setForm({ ...form, rating: e.target.value })}>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)} ({n})</option>)}
          </select>
        </Field>
        <Field label="Comment"><textarea rows={4} maxLength={1000} value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} /></Field>
        <button className="btn primary block">{existing ? 'Save changes' : 'Submit review'}</button>
      </form>
    </Modal>
  );
}

export function OrderDetail() {
  const { id } = useParams();
  const [sp, setSp] = useSearchParams();
  const state = useAsync(() => Promise.all([orders.get(id), payments.byOrder(id), fulfillment.orderShipments(id)]), [id]);
  const [modal, setModal] = useState(null); // { type, item }
  const run = useAction();

  return (
    <Async state={state}>
      {([o, pays, ships]) => {
        const paid = pays.some((p) => p.paymentStatus === 'SUCCESS');
        const canPay = o.status === 'PENDING' && !paid;
        const canCancel = ['PENDING', 'CONFIRMED', 'PROCESSING'].includes(o.status);
        const delivered = o.status === 'DELIVERED';
        // Opened automatically right after checkout (?pay=1)
        const showPay = (modal?.type === 'pay') || (sp.get('pay') && canPay && !modal);
        const closeModal = () => { setModal(null); if (sp.get('pay')) setSp({}, { replace: true }); };
        return (
          <div className="stack">
            <Link to="/orders" className="small">← All orders</Link>
            <PageHeader title={o.orderNumber} sub={`Placed ${dt(o.createdAt)}`}>
              <Badge value={o.status} />
              {canPay && <button className="btn primary" onClick={() => setModal({ type: 'pay' })}>Pay now</button>}
              {canCancel && <button className="btn danger" onClick={async () => { if (Confirm('Cancel this order?') && (await run(() => orders.cancel(o.id), 'Order cancelled'))) state.reload(); }}>Cancel order</button>}
            </PageHeader>
            <OrderTimeline order={o} payments={pays} shipments={ships} />
            <div className="grid" style={{ gridTemplateColumns: 'minmax(0,2fr) minmax(260px,1fr)' }}>
              <div className="card flush table-wrap">
                <table>
                  <thead><tr><th>Item</th><th>Vendor</th><th>Price</th><th>Qty</th><th>Total</th><th /></tr></thead>
                  <tbody>
                    {o.items.map((i) => (
                      <tr key={i.id}>
                        <td><Link to={`/products/${i.productId}`}><b>{i.productName}</b></Link></td>
                        <td className="small">{i.vendorBusinessName}</td>
                        <td>{money(i.unitPrice)}</td><td>{i.quantity}</td><td>{money(i.lineTotal)}</td>
                        <td className="right">
                          {delivered && (
                            <div className="row" style={{ justifyContent: 'flex-end' }}>
                              <button className="btn sm" onClick={() => setModal({ type: 'review', item: i })}>Review</button>
                              <button className="btn sm" onClick={() => setModal({ type: 'return', item: i })}>Return</button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="card">
                <h2>Summary</h2>
                <div className="summary-line"><span>Subtotal</span><span>{money(o.subtotalAmount ?? o.totalAmount)}</span></div>
                {Number(o.discountAmount) > 0 && <div className="summary-line" style={{ color: 'var(--good)' }}><span>Discount {o.couponCode && `(${o.couponCode})`}</span><span>− {money(o.discountAmount)}</span></div>}
                <div className="summary-line total"><span>Total</span><span>{money(o.totalAmount)}</span></div>
              </div>
            </div>

            <div className="card">
              <h2>Payments</h2>
              {pays.length === 0 ? <div className="muted">No payment attempts yet.</div> : (
                <div className="table-wrap"><table>
                  <thead><tr><th>Reference</th><th>Method</th><th>Amount</th><th>Status</th><th>When</th></tr></thead>
                  <tbody>{pays.map((p) => (
                    <tr key={p.paymentId}><td>{p.transactionReference}</td><td>{p.paymentMethod?.replace('_', ' ')}</td><td>{money(p.amount)}</td><td><Badge value={p.paymentStatus} /></td><td className="small">{dt(p.createdAt)}</td></tr>
                  ))}</tbody>
                </table></div>
              )}
            </div>

            <div className="card">
              <h2>Shipments</h2>
              {ships.length === 0 ? <div className="muted">Shipments are created once payment succeeds.</div> : ships.map((s) => (
                <div key={s.shipmentId} style={{ padding: '.75rem 0', borderBottom: '1px solid var(--border)' }}>
                  <div className="row between"><b>{s.shipmentNumber}</b><Badge value={s.status} /></div>
                  <div className="small muted">Vendor: {s.vendorBusinessName} · {s.items.map((i) => `${i.productName} ×${i.quantity}`).join(', ')}</div>
                  {s.trackingNumber && <div className="small">{s.carrierName} · Tracking: <b>{s.trackingNumber}</b></div>}
                  <div className="small muted">{s.shippedAt && `Shipped ${dt(s.shippedAt)}`} {s.deliveredAt && `· Delivered ${dt(s.deliveredAt)}`}</div>
                </div>
              ))}
            </div>

            {showPay && <PayModal order={o} onClose={closeModal} onDone={() => state.reload()} />}
            {modal?.type === 'return' && <ReturnModal order={o} item={modal.item} onClose={closeModal} onDone={() => state.reload()} />}
            {modal?.type === 'review' && <ReviewModal productId={modal.item.productId} productName={modal.item.productName} onClose={closeModal} onDone={() => {}} />}
          </div>
        );
      }}
    </Async>
  );
}
