import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { findLocalImage } from '../productImages.js';
/* ---------- formatters ---------- */
export const money = (n) =>
  n === null || n === undefined || n === ''
    ? '—'
    : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(Number(n));

export const dt = (v) => (v ? new Date(v).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

// <input type="datetime-local"> gives "YYYY-MM-DDTHH:mm"; Spring's LocalDateTime wants seconds.
export const toLocalDateTime = (v) => (v && v.length === 16 ? `${v}:00` : v);
export const fromLocalDateTime = (v) => (v ? v.slice(0, 16) : '');

/* ---------- data hook ---------- */
export function useAsync(fn, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    Promise.resolve()
      .then(fn)
      .then((data) => alive && setState({ data, loading: false, error: null }))
      .catch((error) => alive && setState({ data: null, loading: false, error }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}

/* ---------- toasts ---------- */
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, type = 'success') => {
    const id = Math.random();
    setItems((i) => [...i, { id, message, type }]);
    setTimeout(() => setItems((i) => i.filter((x) => x.id !== id)), 4000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts">
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// Runs an async action, toasts success / error, returns true on success.
export function useAction() {
  const toast = useToast();
  return useCallback(
    async (fn, successMsg) => {
      try {
        const r = await fn();
        if (successMsg) toast(successMsg);
        return r === undefined || r === null ? true : r;
      } catch (e) {
        toast(e.message, 'error');
        return false;
      }
    },
    [toast]
  );
}

/* ---------- small components ---------- */
export const Spinner = () => <div className="spinner" aria-label="Loading" />;

export function Async({ state, children, empty }) {
  if (state.loading) return <Spinner />;
  if (state.error)
    return (
      <div className="alert error">
        {state.error.message}{' '}
        <button className="link" onClick={state.reload}>
          Retry
        </button>
      </div>
    );
  if (empty && Array.isArray(state.data) && state.data.length === 0) return <Empty text={empty} />;
  return children(state.data);
}

export const Empty = ({ text = 'Nothing here yet.' }) => <div className="empty">{text}</div>;

const GOOD = ['SUCCESS', 'ACTIVE', 'DELIVERED', 'SETTLED', 'RECOVERED', 'APPROVED', 'CONFIRMED', 'BALANCED', 'OK'];
const WARN = ['PENDING', 'REQUESTED', 'PROCESSING', 'PACKED', 'IN_SETTLEMENT'];
const BAD = ['FAILED', 'CANCELLED', 'REJECTED', 'BLOCKED', 'REVERSED', 'MISMATCH'];
export function Badge({ value }) {
  if (value === undefined || value === null) return null;
  const v = String(value).toUpperCase();
  const cls = GOOD.includes(v) ? 'good' : WARN.includes(v) ? 'warn' : BAD.includes(v) ? 'bad' : 'info';
  return <span className={`badge ${cls}`}>{String(value).replace(/_/g, ' ')}</span>;
}

export const PageHeader = ({ title, sub, children }) => (
  <div className="page-header">
    <div>
      <h1>{title}</h1>
      {sub && <p className="muted">{sub}</p>}
    </div>
    <div className="row">{children}</div>
  </div>
);

export const Stat = ({ label, value, hint }) => (
  <div className="card stat">
    <div className="muted small">{label}</div>
    <div className="stat-value">{value}</div>
    {hint && <div className="muted small">{hint}</div>}
  </div>
);

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className={`modal ${wide ? 'wide' : ''}`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const Field = ({ label, hint, children }) => (
  <label className="field">
    <span>{label}</span>
    {children}
    {hint && <small className="muted">{hint}</small>}
  </label>
);

// Controlled input helper: <Input form={form} setForm={setForm} name="email" />
export function Input({ form, setForm, name, label, hint, type = 'text', ...rest }) {
  return (
    <Field label={label} hint={hint}>
      <input
        type={type}
        value={form[name] ?? ''}
        onChange={(e) => setForm({ ...form, [name]: e.target.value })}
        {...rest}
      />
    </Field>
  );
}

export function Stars({ value = 0 }) {
  const v = Math.round(Number(value) || 0);
  return (
    <span className="stars" title={`${Number(value || 0).toFixed(1)} / 5`}>
      {'★'.repeat(v)}
      <span className="dim">{'★'.repeat(5 - v)}</span>
    </span>
  );
}

export const Confirm = (msg) => window.confirm(msg);

// Key/value grid for objects (used by reconciliation etc).
export function KV({ data, skip = [] }) {
  const label = (k) => k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
  return (
    <div className="kv">
      {Object.entries(data)
        .filter(([k]) => !skip.includes(k))
        .map(([k, v]) => (
          <div key={k} className="kv-row">
            <span className="muted">{label(k)}</span>
            <b>
              {typeof v === 'number' && /amount|difference/i.test(k)
                ? money(v)
                : typeof v === 'boolean'
                ? String(v)
                : v ?? '—'}
            </b>
          </div>
        ))}
    </div>
  );
}

/* ---------- product visuals (your backend has no image field, so we generate art) ---------- */
const EMOJI = [
  [/phone|mobile|iphone|android/i, '📱'], [/laptop|computer|notebook/i, '💻'], [/headphone|earphone|earbud|headset|audio|speaker|music/i, '🎧'],
  [/watch/i, '⌚'], [/\btv\b|television/i, '📺'], [/camera/i, '📷'], [/shoe|sneaker|footwear/i, '👟'],
  [/shirt|kurta|jean|denim|cloth|fashion|wear|dress/i, '👕'], [/bag|backpack/i, '🎒'], [/book|paperback|stationery/i, '📚'],
  [/toy|game/i, '🧸'], [/chair|furniture|sofa/i, '🪑'], [/lamp|light/i, '💡'], [/home|kitchen|cookware|decor/i, '🍳'],
  [/beauty|serum|shampoo|cosmetic|makeup|care/i, '💄'], [/grocery|food|snack/i, '🛒'], [/yoga|sport|fitness|gym/i, '🧘'],
  [/cricket|bat|ball/i, '🏏'], [/mouse|charger|adapter|electronic|gadget/i, '🔌'],
];
export const emojiFor = (t = '') => (EMOJI.find(([re]) => re.test(t)) || [])[1] || '🛍️';
const PALETTES = [['#e0ecff', '#c7dcff'], ['#ffe9d6', '#ffd3b0'], ['#e3f8ea', '#c4efd3'], ['#f6e6ff', '#e6c8fb'], ['#fff6d6', '#ffe9a1'], ['#ffe3e8', '#ffc8d3']];
const hash = (s = '') => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export const slug = (s = '') => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');


export function ProductArt({ name = '', category = '', image, big }) {
  const auto = name ? ['jpg', 'jpeg', 'png'].map((e) => `/products/${slug(name)}.${e}`) : [];
  const sources = [image, findLocalImage(name), ...auto].filter(Boolean);
  const [step, setStep] = useState(0);
  useEffect(() => setStep(0), [image, name]);
  const src = sources[step];

  if (src) {
    return (
      <div className={`art ${big ? 'big' : ''}`} style={{ background: '#fff' }}>
        <img src={src} alt={name} onError={() => setStep(step + 1)} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
      </div>
    );
  }
  const [a, b] = PALETTES[hash(name) % PALETTES.length];
  return (
    <div className={`art ${big ? 'big' : ''}`} style={{ background: `linear-gradient(135deg, ${a}, ${b})` }}>
      <span>{emojiFor(`${name} ${category}`)}</span>
    </div>
  );
}

export function RatingChip({ value, count }) {
  if (!count) return null;
  const v = Number(value || 0);
  return <span className={`rchip ${v >= 3.5 ? 'g' : v >= 2 ? 'o' : 'r'}`}>{v.toFixed(1)} ★</span>;
}

export function ImagePicker({ value, onChange }) {
  const pick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, 500 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      onChange(c.toDataURL('image/jpeg', 0.8));
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };
  return (
    <Field label="Product image" hint="Choose a photo from your computer, or paste a link.">
      <input type="file" accept="image/*" onChange={pick} />
      <input placeholder="…or paste image URL (https://...)" value={value?.startsWith('data:') ? '' : value || ''} onChange={(e) => onChange(e.target.value)} />
      {value && <img src={value} alt="preview" style={{ height: 90, objectFit: 'contain', marginTop: 6 }} />}
    </Field>
  );
}