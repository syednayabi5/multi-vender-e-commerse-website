import { useState } from 'react';
import { coupons, couponUsages } from '../../api/index.js';
import { Async, useAsync, useAction, PageHeader, Badge, Modal, Input, Field, money, dt, toLocalDateTime, fromLocalDateTime } from '../../components/ui.jsx';

export default function AdminCoupons() {
  const state = useAsync(() => coupons.list());
  const [edit, setEdit] = useState(null);
  const [usage, setUsage] = useState(null);
  const run = useAction();
  const toggle = async (c) => {
    if (await run(() => (c.active ? coupons.deactivate(c.couponId) : coupons.activate(c.couponId)), c.active ? 'Coupon deactivated' : 'Coupon activated')) state.reload();
  };
  return (
    <>
      <PageHeader title="Coupons"><button className="btn primary" onClick={() => setEdit({})}>+ New coupon</button></PageHeader>
      <Async state={state} empty="No coupons yet.">
        {(list) => (
          <div className="card flush table-wrap">
            <table>
              <thead><tr><th>Code</th><th>Discount</th><th>Rules</th><th>Valid</th><th>Used</th><th>Status</th><th /></tr></thead>
              <tbody>{list.map((c) => (
                <tr key={c.couponId}>
                  <td><b>{c.code}</b><div className="small muted">{c.description}</div></td>
                  <td>{c.discountType === 'PERCENTAGE' ? `${c.discountValue}%` : money(c.discountValue)}{c.maximumDiscountAmount && <div className="small muted">max {money(c.maximumDiscountAmount)}</div>}</td>
                  <td className="small">Min {money(c.minimumOrderAmount)}<br />{c.perCustomerUsageLimit}× / customer</td>
                  <td className="small">{dt(c.validFrom)}<br />→ {dt(c.validUntil)}</td>
                  <td>{c.usageCount}{c.usageLimit ? ` / ${c.usageLimit}` : ''}</td>
                  <td><Badge value={c.active ? 'ACTIVE' : 'BLOCKED'} /></td>
                  <td className="right"><div className="row" style={{ justifyContent: 'flex-end' }}>
                    <button className="btn sm" onClick={() => setUsage(c)}>Usage</button>
                    <button className="btn sm" onClick={() => setEdit(c)}>Edit</button>
                    <button className="btn sm" onClick={() => toggle(c)}>{c.active ? 'Deactivate' : 'Activate'}</button>
                  </div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Async>
      {edit && <CouponForm coupon={edit} onClose={() => setEdit(null)} onDone={state.reload} />}
      {usage && <UsageModal coupon={usage} onClose={() => setUsage(null)} />}
    </>
  );
}

function CouponForm({ coupon, onClose, onDone }) {
  const editing = !!coupon.couponId;
  const [form, setForm] = useState({
    code: coupon.code || '', description: coupon.description || '', discountType: coupon.discountType || 'PERCENTAGE',
    discountValue: coupon.discountValue ?? '', minimumOrderAmount: coupon.minimumOrderAmount ?? 0,
    maximumDiscountAmount: coupon.maximumDiscountAmount ?? '', validFrom: fromLocalDateTime(coupon.validFrom),
    validUntil: fromLocalDateTime(coupon.validUntil), usageLimit: coupon.usageLimit ?? '', perCustomerUsageLimit: coupon.perCustomerUsageLimit ?? 1,
  });
  const run = useAction();
  const num = (v) => (v === '' || v === null ? null : Number(v));
  const submit = async (e) => {
    e.preventDefault();
    const body = {
      ...form, discountValue: num(form.discountValue), minimumOrderAmount: num(form.minimumOrderAmount) ?? 0,
      maximumDiscountAmount: num(form.maximumDiscountAmount), usageLimit: num(form.usageLimit),
      perCustomerUsageLimit: num(form.perCustomerUsageLimit) ?? 1,
      validFrom: toLocalDateTime(form.validFrom), validUntil: toLocalDateTime(form.validUntil),
    };
    const ok = await run(() => (editing ? coupons.update(coupon.couponId, body) : coupons.create(body)), editing ? 'Coupon updated' : 'Coupon created');
    if (ok) { onDone(); onClose(); }
  };
  const p = { form, setForm };
  return (
    <Modal wide title={editing ? `Edit ${coupon.code}` : 'New coupon'} onClose={onClose}>
      <form className="form two" onSubmit={submit}>
        <Input {...p} name="code" label="Code" required maxLength={50} />
        <Field label="Discount type">
          <select value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })}>
            <option value="PERCENTAGE">Percentage</option><option value="FIXED_AMOUNT">Fixed amount</option>
          </select>
        </Field>
        <div className="span-all"><Input {...p} name="description" label="Description" maxLength={500} /></div>
        <Input {...p} name="discountValue" label={form.discountType === 'PERCENTAGE' ? 'Discount (%)' : 'Discount (₹)'} type="number" min="0.01" step="0.01" required />
        <Input {...p} name="maximumDiscountAmount" label="Maximum discount (₹)" type="number" min="0.01" step="0.01" hint="Optional cap" />
        <Input {...p} name="minimumOrderAmount" label="Minimum order (₹)" type="number" min="0" step="0.01" required />
        <Input {...p} name="perCustomerUsageLimit" label="Uses per customer" type="number" min="1" required />
        <Input {...p} name="validFrom" label="Valid from" type="datetime-local" required />
        <Input {...p} name="validUntil" label="Valid until" type="datetime-local" required />
        <Input {...p} name="usageLimit" label="Total usage limit" type="number" min="1" hint="Leave blank for unlimited" />
        <div className="span-all"><button className="btn primary block">{editing ? 'Save changes' : 'Create coupon'}</button></div>
      </form>
    </Modal>
  );
}

function UsageModal({ coupon, onClose }) {
  const state = useAsync(() => Promise.all([couponUsages.byCoupon(coupon.couponId), couponUsages.totalCount(coupon.couponId)]));
  return (
    <Modal wide title={`Usage: ${coupon.code}`} onClose={onClose}>
      <Async state={state}>
        {([list, total]) => (
          <>
            <p className="muted">Total redemptions: <b>{total}</b></p>
            {!list.length ? <div className="empty">Not used yet.</div> : (
              <div className="table-wrap"><table>
                <thead><tr><th>Customer</th><th>Order</th><th>Discount</th><th>When</th></tr></thead>
                <tbody>{list.map((u) => <tr key={u.usageId}><td>{u.customerName}</td><td>{u.orderNumber}</td><td>{money(u.discountAmount)}</td><td className="small">{dt(u.usedAt)}</td></tr>)}</tbody>
              </table></div>
            )}
          </>
        )}
      </Async>
    </Modal>
  );
}
