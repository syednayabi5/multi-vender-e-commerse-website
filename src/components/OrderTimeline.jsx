import { dt } from './ui.jsx';

// Order status in your backend moves by itself:
// PENDING -> CONFIRMED (payment ok) -> PROCESSING (first pack) -> SHIPPED (all shipped) -> DELIVERED
const FLOW = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'];
const newest = (list) => [...list].filter(Boolean).sort().slice(-1)[0];
const oldest = (list) => [...list].filter(Boolean).sort()[0];

export default function OrderTimeline({ order, payments = [], shipments = [] }) {
  if (order.status === 'CANCELLED') {
    return (
      <div className="card tl-cancelled">
        <span style={{ fontSize: '1.6rem' }}>❌</span>
        <div><b>This order was cancelled</b><div className="muted small">{dt(order.updatedAt || order.createdAt)}</div></div>
      </div>
    );
  }

  const idx = FLOW.indexOf(order.status);
  const paid = payments.filter((p) => p.paymentStatus === 'SUCCESS');
  const lastPayment = [...payments].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt))).slice(-1)[0];
  const payFailed = idx < 1 && lastPayment?.paymentStatus === 'FAILED';

  const total = shipments.length;
  const n = (statuses) => shipments.filter((s) => statuses.includes(s.status)).length;
  const packed = n(['PACKED', 'SHIPPED', 'DELIVERED']);
  const shipped = n(['SHIPPED', 'DELIVERED']);
  const delivered = n(['DELIVERED']);
  const of = (x) => `${x} of ${total} shipment${total > 1 ? 's' : ''}`;

  const steps = [
    { icon: '🧾', title: 'Order placed', done: true, note: dt(order.createdAt) },
    {
      icon: '💳', title: 'Payment confirmed', done: idx >= 1, warn: payFailed,
      note: paid.length ? dt(oldest(paid.map((p) => p.createdAt))) : payFailed ? 'Payment failed. Please pay again' : 'Waiting for payment',
    },
    { icon: '📦', title: 'Packed', done: idx >= 2, note: total ? `${of(packed)} packed` : 'Starts after payment' },
    {
      icon: '🚚', title: 'Shipped', done: idx >= 3,
      note: shipped ? `${of(shipped)} shipped${newest(shipments.map((s) => s.shippedAt)) ? ' · ' + dt(newest(shipments.map((s) => s.shippedAt))) : ''}` : 'Not shipped yet',
    },
    {
      icon: '🏠', title: 'Delivered', done: idx >= 4,
      note: delivered ? `${of(delivered)} delivered${newest(shipments.map((s) => s.deliveredAt)) ? ' · ' + dt(newest(shipments.map((s) => s.deliveredAt))) : ''}` : 'Not delivered yet',
    },
  ];

  const doneCount = steps.filter((s) => s.done).length;
  const current = steps.findIndex((s) => !s.done); // -1 when everything is done
  const fill = (Math.max(doneCount - 1, 0) / (steps.length - 1)) * 100;

  return (
    <div className="card tl">
      <div className="row between" style={{ marginBottom: '1.1rem' }}>
        <h2 style={{ margin: 0 }}>Order tracking</h2>
        {current === -1 && <span className="badge good">Delivered</span>}
      </div>
      <div className="tl-track">
        <div className="tl-line"><div className="tl-fill" style={{ width: `${fill}%` }} /></div>
        {steps.map((s, i) => (
          <div key={s.title} className={`tl-step ${s.done ? 'done' : ''} ${i === current ? 'current' : ''} ${s.warn ? 'warn' : ''}`}>
            <div className="tl-dot">{s.done ? '✓' : s.icon}</div>
            <div className="tl-text">
              <div className="tl-title">{s.title}</div>
              <div className="tl-note">{s.note}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}