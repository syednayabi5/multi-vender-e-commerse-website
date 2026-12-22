import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useAsync, useAction, Spinner, ProductArt, money, dt, Confirm } from '../components/ui.jsx';
import { cart as cartApi, coupons, orders, products } from '../api/index.js';
export default function CartPage() {
  const { session } = useAuth();
  const { cart, loaded, setCart, refresh } = useCart();
  const active = useAsync(() => coupons.active());
  const prods = useAsync(() => products.list());
  const img = (id) => prods.data?.find((p) => p.id === id)?.imageUrl;
  const [code, setCode] = useState('');
  const [applied, setApplied] = useState(null); // { coupon, discount }
  const [busy, setBusy] = useState(false);
  const run = useAction();
  const nav = useNavigate();

  const items = cart?.items || [];
  const total = Number(cart?.totalAmount || 0);
  const qtyTotal = items.reduce((n, i) => n + i.quantity, 0);
  const discount = applied?.discount || 0;

  const change = async (fn, msg) => {
    const res = await run(fn, msg);
    if (res) {
      setApplied(null); // totals changed; re-validate coupon
      res === true ? refresh() : setCart(res);
    }
  };

  const applyCoupon = async () => {
    const coupon = (active.data || []).find((c) => c.code.toLowerCase() === code.trim().toLowerCase());
    if (!coupon) return run(() => Promise.reject(new Error('That coupon code is not available.')));
    const d = await run(() => coupons.calculateDiscount(coupon.couponId, total), `Coupon ${coupon.code} applied`);
    if (d !== false) setApplied({ coupon, discount: Number(d) });
  };

  const checkout = async () => {
    setBusy(true);
    const order = await run(() => orders.checkout(session.id, applied?.coupon.code), 'Order placed');
    setBusy(false);
    if (order) {
      refresh();
      nav(`/orders/${order.id}?pay=1`);
    }
  };

  if (!loaded) return <Spinner />;
  if (!items.length) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '3rem 1rem' }}>
        <div style={{ fontSize: '4rem' }}>🛒</div>
        <h2>Your cart is empty!</h2>
        <p className="muted">Add items to it now.</p>
        <Link className="btn primary" to="/">Shop now</Link>
      </div>
    );
  }

  return (
    <div className="cart-layout">
      <div className="card flush">
        <div className="panel-title row between">
          <span>My Cart ({qtyTotal})</span>
          <button className="link small" onClick={() => Confirm('Remove everything from your cart?') && change(() => cartApi.clear(session.id), 'Cart cleared')}>Remove all</button>
        </div>
        {items.map((i) => (
          <div key={i.cartItemId} className="cart-item">
            <Link to={`/products/${i.productId}`}><ProductArt name={i.productName} image={img(i.productId)} /></Link>
            <div style={{ flex: 1 }}>
              <Link to={`/products/${i.productId}`}><b>{i.productName}</b></Link>
              <div className="price" style={{ margin: '.3rem 0' }}>{money(i.subtotal)} <span className="muted small" style={{ fontWeight: 400 }}>({money(i.unitPrice)} each)</span></div>
              <div className="row">
                <div className="qty">
                  <button disabled={i.quantity <= 1} onClick={() => change(() => cartApi.update(session.id, i.cartItemId, { quantity: i.quantity - 1 }))}>−</button>
                  <span>{i.quantity}</span>
                  <button onClick={() => change(() => cartApi.update(session.id, i.cartItemId, { quantity: i.quantity + 1 }))}>+</button>
                </div>
                <button className="link" onClick={() => change(async () => { await cartApi.remove(session.id, i.cartItemId); return true; }, 'Item removed')}>REMOVE</button>
              </div>
            </div>
          </div>
        ))}
        <div className="place-bar">
          <button className="btn buy lg" disabled={busy} onClick={checkout}>{busy ? 'Placing order…' : 'Place order'}</button>
        </div>
      </div>

      <div className="stack">
        <div className="card flush">
          <div className="panel-title">Price details</div>
          <div style={{ padding: '1rem' }}>
            <div className="summary-line"><span>Price ({qtyTotal} item{qtyTotal > 1 ? 's' : ''})</span><span>{money(total)}</span></div>
            {applied && <div className="summary-line" style={{ color: 'var(--good)' }}><span>Coupon ({applied.coupon.code})</span><span>− {money(discount)}</span></div>}
            <div className="summary-line total"><span>Total Amount</span><span>{money(total - discount)}</span></div>
            {applied && <div className="small muted">Estimate only. The final discount is calculated at checkout.</div>}
          </div>
        </div>

        <div className="card">
          <label className="field"><span>Have a coupon?</span>
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Enter coupon code" />
              <button className="btn primary" onClick={applyCoupon} disabled={!code.trim()}>Apply</button>
            </div>
          </label>
          {applied && <button className="link small" onClick={() => { setApplied(null); setCode(''); }}>Remove coupon</button>}
          {active.data?.length > 0 && (
            <div className="small muted" style={{ marginTop: '.6rem' }}>
              Available:{' '}
              {active.data.map((c) => (
                <button key={c.couponId} className="chip" style={{ margin: '0 .25rem .25rem 0' }} onClick={() => setCode(c.code)} title={`${c.description || ''} (valid until ${dt(c.validUntil)})`}>{c.code}</button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
