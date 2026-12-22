import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { customers, vendors } from '../api/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Input, useAction } from '../components/ui.jsx';

export function AddressFields({ form, setForm }) {
  const p = { form, setForm };
  return (
    <>
      <Input {...p} name="phone" label="Phone" placeholder="+919876543210" />
      <Input {...p} name="pincode" label="Pincode" placeholder="6 digits" maxLength={6} />
      <div className="span-all">
        <Input {...p} name="address" label="Address" />
      </div>
      <Input {...p} name="city" label="City" />
      <Input {...p} name="state" label="State" />
    </>
  );
}

export function Login() {
  const [role, setRole] = useState('customer');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const { login } = useAuth();
  const nav = useNavigate();
  const run = useAction();

  const submit = async (e) => {
    e.preventDefault();
    if (role === 'admin') {
      login({ role: 'admin', id: 0, name: 'Admin' });
      return nav('/admin');
    }
    setBusy(true);
    // The backend has no login endpoint yet, so we look the account up by email.
    const found = await run(async () => {
      const list = await (role === 'customer' ? customers.list() : vendors.list());
      const u = list.find((x) => x.email?.toLowerCase() === email.trim().toLowerCase());
      if (!u) throw new Error(`No ${role} found with that email.`);
      if (role === 'customer' && !u.active) throw new Error('This customer account is deactivated.');
      if (role === 'vendor' && u.status === 'BLOCKED') throw new Error('This vendor account is blocked.');
      return u;
    });
    setBusy(false);
    if (!found) return;
    login({ role, id: found.id, name: role === 'customer' ? found.fullName : found.businessName });
    nav(role === 'customer' ? '/' : '/vendor');
  };

  return (
    <div className="login-split">
      <aside className="login-side">
        <h2>{role === 'admin' ? 'Admin' : role === 'vendor' ? 'Seller Login' : 'Login'}</h2>
        <p>
          {role === 'customer' && 'Get access to your Orders, Wishlist and Recommendations'}
          {role === 'vendor' && 'Manage your products, shipments, returns and payouts'}
          {role === 'admin' && 'Manage categories, coupons, refunds and settlements'}
        </p>
        <div className="login-art">{role === 'customer' ? '🛍️' : role === 'vendor' ? '🏪' : '🛠️'}</div>
      </aside>
      <div className="login-main stack">
        <div className="tabs">
          {['customer', 'vendor', 'admin'].map((r) => (
            <button key={r} className={role === r ? 'active' : ''} onClick={() => setRole(r)} type="button">
              {r[0].toUpperCase() + r.slice(1)}
            </button>
          ))}
        </div>
        <form className="form" onSubmit={submit}>
          {role !== 'admin' ? (
            <label className="field">
              <span>Enter Email</span>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
              <small className="muted">No password yet. Your backend matches the email to an account.</small>
            </label>
          ) : (
            <div className="alert info">Admin access is open in this build. It needs a real login once you add Spring Security.</div>
          )}
          <button className="btn buy lg" disabled={busy}>
            {busy ? 'Signing in…' : role === 'admin' ? 'Enter admin panel' : 'Login'}
          </button>
        </form>
        <p className="small muted" style={{ marginTop: 'auto' }}>
          New to MarketSphere? <Link to="/register/customer">Create an account</Link> · <Link to="/register/vendor">Become a seller</Link>
          <br />Demo data loaded? Use <b>demo@customer.in</b>.
        </p>
      </div>
    </div>
  );
}

const EMPTY = { email: '', phone: '', address: '', city: '', state: '', pincode: '' };

export function RegisterCustomer() {
  const [form, setForm] = useState({ fullName: '', ...EMPTY });
  const { login } = useAuth();
  const nav = useNavigate();
  const run = useAction();
  const submit = async (e) => {
    e.preventDefault();
    const c = await run(() => customers.register(form), 'Account created');
    if (c) {
      login({ role: 'customer', id: c.id, name: c.fullName });
      nav('/');
    }
  };
  return (
    <div className="auth-wrap" style={{ maxWidth: 640 }}>
      <form className="card form two" onSubmit={submit}>
        <div className="span-all"><h1>Create your account</h1></div>
        <Input form={form} setForm={setForm} name="fullName" label="Full name" />
        <Input form={form} setForm={setForm} name="email" label="Email" type="email" />
        <AddressFields form={form} setForm={setForm} />
        <div className="span-all"><button className="btn buy lg block">Continue</button></div>
      </form>
    </div>
  );
}

export function RegisterVendor() {
  const [form, setForm] = useState({ businessName: '', ownerName: '', ...EMPTY });
  const { login } = useAuth();
  const nav = useNavigate();
  const run = useAction();
  const submit = async (e) => {
    e.preventDefault();
    const v = await run(() => vendors.register(form), 'Vendor registered');
    if (v) {
      login({ role: 'vendor', id: v.id, name: v.businessName });
      nav('/vendor');
    }
  };
  return (
    <div className="auth-wrap" style={{ maxWidth: 640 }}>
      <form className="card form two" onSubmit={submit}>
        <div className="span-all"><h1>Start selling on MarketSphere</h1></div>
        <Input form={form} setForm={setForm} name="businessName" label="Business name" />
        <Input form={form} setForm={setForm} name="ownerName" label="Owner name" />
        <div className="span-all"><Input form={form} setForm={setForm} name="email" label="Email" type="email" /></div>
        <AddressFields form={form} setForm={setForm} />
        <div className="span-all"><button className="btn buy lg block">Register as seller</button></div>
      </form>
    </div>
  );
}
