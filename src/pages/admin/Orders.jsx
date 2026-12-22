import { useState } from 'react';
import { orders, payments, fulfillment, commissions, reconciliation } from '../../api/index.js';
import { Async, useAsync, useAction, PageHeader, Badge, Field, money, dt, Confirm } from '../../components/ui.jsx';
import { CommissionTable, ReconView } from '../../components/finance.jsx';

// The backend has no "list all orders" endpoint, so admins look up by order ID or by customer ID.
export default function AdminOrders() {
  const [mode, setMode] = useState('order');
  const [input, setInput] = useState('');
  const [query, setQuery] = useState(null);
  return (
    <>
      <PageHeader title="Order lookup" sub="Search by order ID, or list every order for a customer ID." />
      <form className="card row" onSubmit={(e) => { e.preventDefault(); setQuery({ mode, id: input.trim() }); }} style={{ marginBottom: '1rem' }}>
        <select style={{ width: 'auto' }} value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="order">Order ID</option><option value="customer">Customer ID</option>
        </select>
        <input style={{ maxWidth: 220 }} type="number" min="1" required value={input} onChange={(e) => setInput(e.target.value)} placeholder="ID" />
        <button className="btn primary">Search</button>
      </form>
      {query && (query.mode === 'order' ? <OrderView key={query.id} id={query.id} /> : <CustomerOrders key={query.id} id={query.id} onOpen={(id) => { setMode('order'); setInput(String(id)); setQuery({ mode: 'order', id: String(id) }); }} />)}
    </>
  );
}

function CustomerOrders({ id, onOpen }) {
  const state = useAsync(() => orders.byCustomer(id), [id]);
  return (
    <Async state={state} empty="This customer has no orders.">
      {(list) => (
        <div className="card flush table-wrap"><table>
          <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th><th>Placed</th><th /></tr></thead>
          <tbody>{list.map((o) => <tr key={o.id}><td><b>{o.orderNumber}</b></td><td>{o.customerName}</td><td>{money(o.totalAmount)}</td><td><Badge value={o.status} /></td><td className="small">{dt(o.createdAt)}</td><td className="right"><button className="btn sm" onClick={() => onOpen(o.id)}>Open</button></td></tr>)}</tbody>
        </table></div>
      )}
    </Async>
  );
}

function OrderView({ id }) {
  const state = useAsync(() => Promise.all([orders.get(id), payments.byOrder(id), fulfillment.orderShipments(id), commissions.byOrder(id)]), [id]);
  const [recon, setRecon] = useState(null);
  const run = useAction();
  const act = async (fn, msg) => { if (await run(fn, msg)) state.reload(); };
  const showRecon = async () => { const r = await run(() => reconciliation.order(id)); if (r) setRecon(r); };
  return (
    <Async state={state}>
      {([o, pays, ships, comms]) => (
        <div className="stack">
          <div className="card">
            <div className="row between">
              <div><h2 style={{ margin: 0 }}>{o.orderNumber}</h2><span className="muted small">{o.customerName} (ID {o.customerId}) · {dt(o.createdAt)}</span></div>
              <div className="row"><Badge value={o.status} />
                {['PENDING', 'CONFIRMED', 'PROCESSING'].includes(o.status) && <button className="btn danger sm" onClick={() => Confirm('Cancel this order?') && act(() => orders.cancel(o.id), 'Order cancelled')}>Cancel order</button>}
                <button className="btn sm" onClick={showRecon}>Reconcile</button>
              </div>
            </div>
            <div className="table-wrap"><table>
              <thead><tr><th>Item</th><th>Vendor</th><th>Price</th><th>Qty</th><th>Total</th></tr></thead>
              <tbody>{o.items.map((i) => <tr key={i.id}><td>{i.productName}</td><td>{i.vendorBusinessName}</td><td>{money(i.unitPrice)}</td><td>{i.quantity}</td><td>{money(i.lineTotal)}</td></tr>)}</tbody>
            </table></div>
            <div className="summary-line"><span>Subtotal</span><span>{money(o.subtotalAmount)}</span></div>
            {Number(o.discountAmount) > 0 && <div className="summary-line"><span>Discount {o.couponCode && `(${o.couponCode})`}</span><span>− {money(o.discountAmount)}</span></div>}
            <div className="summary-line total"><span>Total</span><span>{money(o.totalAmount)}</span></div>
          </div>
          <OrderTimeline order={o} payments={pays} shipments={ships} />
          {recon && <ReconView data={recon} />}
          <div className="card">
            <h2>Payments</h2>
            {!pays.length ? <span className="muted">None.</span> : <div className="table-wrap"><table>
              <thead><tr><th>ID</th><th>Reference</th><th>Method</th><th>Amount</th><th>Status</th><th>When</th></tr></thead>
              <tbody>{pays.map((p) => <tr key={p.paymentId}><td>{p.paymentId}</td><td>{p.transactionReference}</td><td>{p.paymentMethod}</td><td>{money(p.amount)}</td><td><Badge value={p.paymentStatus} /></td><td className="small">{dt(p.createdAt)}</td></tr>)}</tbody>
            </table></div>}
          </div>
          <div className="card">
            <h2>Shipments</h2>
            {!ships.length ? <span className="muted">None.</span> : ships.map((s) => (
              <div key={s.shipmentId} className="row between" style={{ padding: '.5rem 0', borderBottom: '1px solid var(--border)' }}>
                <div><b>{s.shipmentNumber}</b> · {s.vendorBusinessName}<div className="small muted">{s.items.map((i) => `${i.productName} ×${i.quantity}`).join(', ')}{s.trackingNumber && ` · ${s.carrierName} ${s.trackingNumber}`}</div></div>
                <div className="row"><Badge value={s.status} />
                  {s.status === 'SHIPPED' && <button className="btn primary sm" title="Normally triggered by the logistics provider" onClick={() => act(() => fulfillment.deliver(s.shipmentId), 'Marked delivered')}>Mark delivered</button>}
                </div>
              </div>
            ))}
          </div>
          <div className="card"><h2>Commission breakdown</h2><CommissionTable list={comms} /></div>
        </div>
      )}
    </Async>
  );
}
