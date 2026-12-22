import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { customers, returns, refunds, reviews, couponUsages, coupons } from '../api/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Async, useAsync, useAction, PageHeader, Badge, Stars, Input, money, dt, Confirm } from '../components/ui.jsx';
import { AddressFields } from './Auth.jsx';
import { ReviewModal } from './Orders.jsx';

export function ProfilePage() {
  const { session, login, logout } = useAuth();
  const state = useAsync(() => customers.get(session.id), [session.id]);
  const [form, setForm] = useState(null);
  const run = useAction();
  const nav = useNavigate();
  useEffect(() => { if (state.data) setForm(state.data); }, [state.data]);

  const save = async (e) => {
    e.preventDefault();
    const c = await run(() => customers.update(session.id, form), 'Profile updated');
    if (c) { login({ ...session, name: c.fullName }); state.reload(); }
  };
  const deactivate = async () => {
    if (!Confirm('Deactivate your account? You will be signed out.')) return;
    if (await run(() => customers.deactivate(session.id), 'Account deactivated')) { logout(); nav('/'); }
  };
  return (
    <>
      <PageHeader title="My profile" />
      <Async state={state}>
        {() => form && (
          <form className="card form two" onSubmit={save} style={{ maxWidth: 720 }}>
            <Input form={form} setForm={setForm} name="fullName" label="Full name" />
            <Input form={form} setForm={setForm} name="email" label="Email" type="email" />
            <AddressFields form={form} setForm={setForm} />
            <div className="span-all row between">
              <button className="btn primary">Save changes</button>
              <button type="button" className="btn danger" onClick={deactivate}>Deactivate account</button>
            </div>
          </form>
        )}
      </Async>
    </>
  );
}

function RefundList({ returnId }) {
  const state = useAsync(() => refunds.byReturn(returnId), [returnId]);
  return (
    <Async state={state}>
      {(list) => !list.length ? <span className="small muted">No refund yet.</span> : list.map((r) => (
        <div key={r.refundId} className="small">
          {r.refundNumber}: {money(r.amount)} <Badge value={r.status} /> {r.failureReason && <span className="muted">({r.failureReason})</span>}
        </div>
      ))}
    </Async>
  );
}

export function MyReturns() {
  const { session } = useAuth();
  const state = useAsync(() => returns.byCustomer(session.id), [session.id]);
  return (
    <>
      <PageHeader title="My returns" sub="Request a return from a delivered order's detail page." />
      <Async state={state} empty="No return requests yet.">
        {(list) => (
          <div className="card flush table-wrap">
            <table>
              <thead><tr><th>Return</th><th>Product</th><th>Order</th><th>Qty</th><th>Refund</th><th>Status</th><th>Refund status</th></tr></thead>
              <tbody>
                {[...list].sort((a, b) => b.returnId - a.returnId).map((r) => (
                  <tr key={r.returnId}>
                    <td><b>{r.returnNumber}</b><div className="small muted">{dt(r.requestedAt)}</div></td>
                    <td>{r.productName}<div className="small muted">{r.reason}</div></td>
                    <td><Link to={`/orders/${r.orderId}`}>{r.orderNumber}</Link></td>
                    <td>{r.quantity}</td><td>{money(r.refundAmount)}</td>
                    <td><Badge value={r.status} /></td>
                    <td><RefundList returnId={r.returnId} /></td>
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

export function MyReviews() {
  const { session } = useAuth();
  const state = useAsync(() => reviews.byCustomer(session.id), [session.id]);
  const [editing, setEditing] = useState(null);
  const run = useAction();
  return (
    <>
      <PageHeader title="My reviews" />
      <Async state={state} empty="You haven't reviewed anything yet. Review items from a delivered order.">
        {(list) => (
          <div className="stack">
            {list.map((r) => (
              <div key={r.id} className="card">
                <div className="row between">
                  <Link to={`/products/${r.productId}`}><b>{r.productName}</b></Link>
                  <span className="small muted">{dt(r.updatedAt || r.createdAt)} · {r.orderNumber}</span>
                </div>
                <Stars value={r.rating} />
                <p>{r.comment}</p>
                <div className="row">
                  <button className="btn sm" onClick={() => setEditing(r)}>Edit</button>
                  <button className="btn sm danger" onClick={async () => { if (Confirm('Delete this review?') && (await run(() => reviews.remove(r.id, session.id), 'Review deleted'))) state.reload(); }}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Async>
      {editing && <ReviewModal existing={editing} productId={editing.productId} productName={editing.productName} onClose={() => setEditing(null)} onDone={state.reload} />}
    </>
  );
}

export function MyCoupons() {
  const { session } = useAuth();
  const state = useAsync(() => Promise.all([coupons.active(), couponUsages.byCustomer(session.id)]), [session.id]);
  return (
    <>
      <PageHeader title="Coupons" />
      <Async state={state}>
        {([active, used]) => (
          <div className="stack">
            <div className="card">
              <h2>Available now</h2>
              {!active.length ? <div className="muted">No active coupons.</div> : (
                <div className="grid cols-3">
                  {active.map((c) => (
                    <div key={c.couponId} className="card" style={{ borderStyle: 'dashed' }}>
                      <b style={{ fontSize: '1.1rem' }}>{c.code}</b>
                      <div>{c.discountType === 'PERCENTAGE' ? `${c.discountValue}% off` : `${money(c.discountValue)} off`}{c.maximumDiscountAmount ? ` (up to ${money(c.maximumDiscountAmount)})` : ''}</div>
                      <div className="small muted">{c.description}</div>
                      <div className="small muted">Min order {money(c.minimumOrderAmount)} · {c.perCustomerUsageLimit}× per customer</div>
                      <div className="small muted">Valid until {dt(c.validUntil)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="card">
              <h2>Your usage history</h2>
              {!used.length ? <div className="muted">You haven't used any coupons.</div> : (
                <div className="table-wrap"><table>
                  <thead><tr><th>Coupon</th><th>Order</th><th>Saved</th><th>Used</th></tr></thead>
                  <tbody>{used.map((u) => <tr key={u.usageId}><td><b>{u.couponCode}</b></td><td><Link to={`/orders/${u.orderId}`}>{u.orderNumber}</Link></td><td>{money(u.discountAmount)}</td><td className="small">{dt(u.usedAt)}</td></tr>)}</tbody>
                </table></div>
              )}
            </div>
          </div>
        )}
      </Async>
    </>
  );
}
