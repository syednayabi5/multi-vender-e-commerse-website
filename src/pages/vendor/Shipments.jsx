import { useState } from 'react';
import { fulfillment } from '../../api/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Async, useAsync, useAction, PageHeader, Badge, Modal, Input, money, dt } from '../../components/ui.jsx';

export default function VendorShipments() {
  const { session } = useAuth();
  const state = useAsync(() => fulfillment.vendorShipments(session.id), [session.id]);
  const [dispatching, setDispatching] = useState(null);
  const [filter, setFilter] = useState('ALL');
  const run = useAction();
  const pack = async (s) => { if (await run(() => fulfillment.pack(session.id, s.shipmentId), 'Marked as packed')) state.reload(); };

  return (
    <>
      <PageHeader title="Shipments" sub="Pack each shipment, then dispatch it with carrier and tracking details." />
      <div className="row" style={{ marginBottom: '1rem' }}>
        {['ALL', 'PROCESSING', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map((f) => (
          <button key={f} className={`chip ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>{f}</button>
        ))}
      </div>
      <Async state={state} empty="No shipments yet. They appear after a customer's payment succeeds.">
        {(list) => (
          <div className="stack">
            {[...list].filter((s) => filter === 'ALL' || s.status === filter).sort((a, b) => b.shipmentId - a.shipmentId).map((s) => (
              <div key={s.shipmentId} className="card">
                <div className="row between">
                  <div><b>{s.shipmentNumber}</b> <span className="muted small">· Order {s.orderNumber} · {dt(s.createdAt)}</span></div>
                  <Badge value={s.status} />
                </div>
                <div className="table-wrap"><table>
                  <tbody>{s.items.map((i) => <tr key={i.id}><td>{i.productName}</td><td>× {i.quantity}</td><td className="right">{money(i.lineTotal)}</td></tr>)}</tbody>
                </table></div>
                {s.trackingNumber && <div className="small">{s.carrierName} · Tracking <b>{s.trackingNumber}</b> · Shipped {dt(s.shippedAt)}</div>}
                {s.deliveredAt && <div className="small muted">Delivered {dt(s.deliveredAt)}</div>}
                <div className="row" style={{ marginTop: '.5rem' }}>
                  {s.status === 'PROCESSING' && <button className="btn primary sm" onClick={() => pack(s)}>Mark as packed</button>}
                  {s.status === 'PACKED' && <button className="btn primary sm" onClick={() => setDispatching(s)}>Dispatch…</button>}
                </div>
              </div>
            ))}
          </div>
        )}
      </Async>
      {dispatching && <Dispatch shipment={dispatching} vendorId={session.id} onClose={() => setDispatching(null)} onDone={state.reload} />}
    </>
  );
}

function Dispatch({ shipment, vendorId, onClose, onDone }) {
  const [form, setForm] = useState({ carrierName: '', trackingNumber: '' });
  const run = useAction();
  const submit = async (e) => {
    e.preventDefault();
    if (await run(() => fulfillment.dispatch(vendorId, shipment.shipmentId, form), 'Shipment dispatched')) { onDone(); onClose(); }
  };
  return (
    <Modal title={`Dispatch ${shipment.shipmentNumber}`} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Input form={form} setForm={setForm} name="carrierName" label="Carrier" placeholder="e.g. Delhivery" required maxLength={100} />
        <Input form={form} setForm={setForm} name="trackingNumber" label="Tracking number" required maxLength={120} />
        <button className="btn primary block">Dispatch</button>
      </form>
    </Modal>
  );
}
