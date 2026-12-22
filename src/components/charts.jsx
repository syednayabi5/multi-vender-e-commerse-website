import { useState, useEffect } from 'react';

// Zero-dependency charts (plain SVG + CSS). Styles live in index.css (the "addons" block).

export const COLORS = ['#4f46e5', '#f97316', '#16a34a', '#ec4899', '#0ea5e9', '#f59e0b', '#8b5cf6', '#14b8a6'];

export const STATUS_COLORS = {
  PENDING: '#f59e0b', IN_SETTLEMENT: '#0ea5e9', SETTLED: '#16a34a', REVERSED: '#ef4444',
  PROCESSING: '#f59e0b', PACKED: '#0ea5e9', SHIPPED: '#6366f1', DELIVERED: '#16a34a', CANCELLED: '#ef4444',
  REQUESTED: '#f59e0b', APPROVED: '#0ea5e9', REJECTED: '#ef4444', RECEIVED: '#6366f1', REFUNDED: '#16a34a',
};

export const compactMoney = (n) =>
  '₹' + new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(Number(n) || 0);

const nice = (s = '') => s.replace(/_/g, ' ').toLowerCase().replace(/(^|\s)\S/g, (m) => m.toUpperCase());

/* ---------- data helpers ---------- */
export const countBy = (list, keyFn) => {
  const m = new Map();
  list.forEach((x) => { const k = keyFn(x); m.set(k, (m.get(k) || 0) + 1); });
  return [...m].map(([label, value]) => ({ label, value }));
};

export const sumBy = (list, keyFn, valFn, top) => {
  const m = new Map();
  list.forEach((x) => { const k = keyFn(x); m.set(k, (m.get(k) || 0) + (Number(valFn(x)) || 0)); });
  const rows = [...m].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  return top ? rows.slice(0, top) : rows;
};

// status counts -> donut data with fixed colours (PACKED = blue, DELIVERED = green ...)
export const statusData = (list, field = 'status') =>
  countBy(list, (x) => x[field]).map((d) => ({ label: nice(d.label), value: d.value, color: STATUS_COLORS[d.label] }));

// totals per calendar day, last N days that have data, oldest first
export function groupByDay(list, dateFn, valFn, days = 7) {
  const m = new Map();
  list.forEach((x) => {
    const d = dateFn(x);
    if (!d) return;
    const key = String(d).slice(0, 10);
    m.set(key, (m.get(key) || 0) + (Number(valFn(x)) || 0));
  });
  return [...m].sort((a, b) => a[0].localeCompare(b[0])).slice(-days).map(([key, value]) => ({
    label: new Date(key + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    value,
  }));
}

/* ---------- components ---------- */
function useReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => { const t = setTimeout(() => setReady(true), 40); return () => clearTimeout(t); }, []);
  return ready;
}

const Empty = () => <div className="chart-empty muted small">No data yet</div>;

export function ChartCard({ title, sub, children }) {
  return (
    <div className="card chart">
      <div className="chart-head"><h2>{title}</h2>{sub && <span className="muted small">{sub}</span>}</div>
      {children}
    </div>
  );
}

// Horizontal bars. data: [{ label, value, color? }]
export function BarChart({ data, format = (v) => v }) {
  const ready = useReady();
  if (!data.length) return <Empty />;
  const max = Math.max(...data.map((d) => Number(d.value) || 0), 1);
  return (
    <div className="hbars">
      {data.map((d, i) => {
        const pct = ((Number(d.value) || 0) / max) * 100;
        return (
          <div className="hbar" key={`${d.label}-${i}`}>
            <div className="hbar-label" title={d.label}>{d.label}</div>
            <div className="hbar-track">
              <div className="hbar-fill" style={{ width: ready ? `${d.value > 0 ? Math.max(pct, 3) : 0}%` : '0%', background: d.color || COLORS[i % COLORS.length] }} />
            </div>
            <div className="hbar-val">{format(d.value)}</div>
          </div>
        );
      })}
    </div>
  );
}

// Donut with legend. data: [{ label, value, color? }]
export function Donut({ data, format = (v) => v, centerFormat, centerLabel = 'Total' }) {
  const ready = useReady();
  const items = data.map((d, i) => ({ ...d, value: Number(d.value) || 0, color: d.color || COLORS[i % COLORS.length] }));
  const total = items.reduce((s, d) => s + d.value, 0);
  if (!total) return <Empty />;
  let offset = 0;
  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 42 42" className="donut" role="img" aria-label={centerLabel}>
        <circle cx="21" cy="21" r="15.9155" fill="none" className="donut-bg" strokeWidth="5.5" />
        {items.map((d, i) => {
          const pct = (d.value / total) * 100;
          const shown = ready ? pct : 0;
          const el = (
            <circle key={i} cx="21" cy="21" r="15.9155" fill="none" stroke={d.color} strokeWidth="5.5"
              strokeDasharray={`${shown} ${100 - shown}`} strokeDashoffset={25 - offset} style={{ transition: 'stroke-dasharray .9s ease' }} />
          );
          offset += pct;
          return el;
        })}
        <text x="21" y="21.2" textAnchor="middle" className="donut-total">{(centerFormat || format)(total)}</text>
        <text x="21" y="26.4" textAnchor="middle" className="donut-sub">{centerLabel}</text>
      </svg>
      <ul className="legend">
        {items.map((d) => (
          <li key={d.label}><i style={{ background: d.color }} /><span>{d.label}</span><b>{format(d.value)}</b></li>
        ))}
      </ul>
    </div>
  );
}

// Vertical columns, good for "sales per day". data: [{ label, value }]
export function ColumnChart({ data, format = (v) => v }) {
  const ready = useReady();
  if (!data.length) return <Empty />;
  const max = Math.max(...data.map((d) => Number(d.value) || 0), 1);
  return (
    <div className="cols">
      {data.map((d, i) => (
        <div className="col" key={`${d.label}-${i}`}>
          <div className="col-val">{format(d.value)}</div>
          <div className="col-bar-wrap">
            <div className="col-bar" style={{ height: ready ? `${Math.max(((Number(d.value) || 0) / max) * 100, 2)}%` : '0%' }} />
          </div>
          <div className="col-label">{d.label}</div>
        </div>
      ))}
    </div>
  );
}