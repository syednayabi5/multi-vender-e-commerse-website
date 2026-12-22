import { useState } from 'react';
import { Link } from 'react-router-dom';
import { customers, vendors, products, categories, coupons, commissions } from '../../api/index.js';
import { seedDemoData } from '../../api/seed.js';
import { importMyProducts } from '../../api/importCsv.js';
import { Async, useAsync, PageHeader, Stat, Field, money } from '../../components/ui.jsx';
import { ChartCard, BarChart, Donut, ColumnChart, compactMoney, countBy, sumBy, groupByDay } from '../../components/charts.jsx';

function DemoData({ onDone }) {
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState([]);
  const [err, setErr] = useState(null);
  const [done, setDone] = useState(false);
  const go = async () => {
    setBusy(true); setErr(null); setLines([]); setDone(false);
    try {
      await seedDemoData((m) => setLines((l) => [...l, m]));
      setDone(true);
      onDone();
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  };
  return (
    <div className="card" style={{ marginTop: '1rem' }}>
      <h2>Demo data</h2>
      <p className="muted small">
        Creates 8 categories, 3 vendors, sample products, a <b>WELCOME10</b> coupon and a demo customer
        (<b>demo@customer.in</b>) using your own API. Safe to click again; existing items are skipped.
      </p>
      <button className="btn primary" disabled={busy} onClick={go}>{busy ? 'Loading demo data…' : 'Load demo data'}</button>
      {lines.length > 0 && <pre className="small" style={{ background: 'var(--bg)', padding: '.75rem', borderRadius: 6, marginTop: '.75rem' }}>{lines.join('\n')}</pre>}
      {err && <div className="alert error" style={{ marginTop: '.75rem' }}>{err}</div>}
      {done && <div className="alert good" style={{ marginTop: '.75rem' }}>Done. Sign out, then sign in as a customer with demo@customer.in to see the storefront.</div>}
    </div>
  );
}

// Bulk-create products from public/my-products.csv (made by: node scripts/make-csv.mjs)
function ImportProducts({ vendorList, onDone }) {
  const [vendorId, setVendorId] = useState(vendorList[0]?.id || '');
  const [update, setUpdate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState([]);
  const [err, setErr] = useState(null);
  const [summary, setSummary] = useState(null);

  const go = async () => {
    setBusy(true); setErr(null); setLines([]); setSummary(null);
    try {
      const r = await importMyProducts({ defaultVendorId: Number(vendorId), updateExisting: update, log: (m) => setLines((l) => [...l, m]) });
      setSummary(r);
      onDone();
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  };

  return (
    <div className="card" style={{ marginTop: '1rem' }}>
      <h2>Import my products (from CSV + photos)</h2>
      <p className="muted small">
        Reads <b>public/my-products.csv</b> and creates each product with its category, price, details and photo.
        Rows with an empty <b>vendor</b> column go to the vendor selected below.
      </p>
      <div className="form two">
        <Field label="Default vendor">
          <select value={vendorId} onChange={(e) => setVendorId(e.target.value)}>
            {vendorList.map((v) => <option key={v.id} value={v.id}>{v.businessName}</option>)}
          </select>
        </Field>
        <label className="check" style={{ alignSelf: 'end', paddingBottom: '.5rem' }}>
          <input type="checkbox" checked={update} onChange={(e) => setUpdate(e.target.checked)} />
          Also update products that already exist (price, stock, photo)
        </label>
      </div>
      <button className="btn primary" style={{ marginTop: '.75rem' }} disabled={busy || !vendorList.length} onClick={go}>
        {busy ? 'Importing…' : 'Import my products'}
      </button>
      {!vendorList.length && <div className="small muted" style={{ marginTop: '.5rem' }}>Create at least one vendor first.</div>}
      {lines.length > 0 && <pre className="small" style={{ background: 'var(--bg)', padding: '.75rem', borderRadius: 6, marginTop: '.75rem', maxHeight: 260, overflow: 'auto' }}>{lines.join('\n')}</pre>}
      {err && <div className="alert error" style={{ marginTop: '.75rem' }}>{err}</div>}
      {summary && (
        <div className="alert good" style={{ marginTop: '.75rem' }}>
          Created {summary.created} · Updated {summary.updated} · Skipped {summary.skipped} · Failed {summary.failed}
        </div>
      )}
    </div>
  );
}


// ---- charts built from catalog data (no extra requests) ----
function CatalogCharts({ prods, cats, vendorList }) {
  const byCat = cats.map((c) => ({ label: c.name, value: prods.filter((p) => p.categoryId === c.id).length }));
  const valueByCat = cats.map((c) => ({
    label: c.name,
    value: prods.filter((p) => p.categoryId === c.id).reduce((s, p) => s + Number(p.price) * p.stockQuantity, 0),
  })).sort((a, b) => b.value - a.value);
  const out = prods.filter((p) => p.stockQuantity <= 0).length;
  const low = prods.filter((p) => p.stockQuantity > 0 && p.stockQuantity <= 5).length;
  const byVendor = vendorList.map((v) => ({ label: v.businessName, value: prods.filter((p) => p.vendorId === v.id).length }));
  return (
    <div className="charts">
      <ChartCard title="Products per category"><BarChart data={byCat} /></ChartCard>
      <ChartCard title="Stock health" sub="All products">
        <Donut
          centerLabel="Products"
          data={[
            { label: 'In stock', value: prods.length - out - low, color: '#16a34a' },
            { label: 'Low (5 or less)', value: low, color: '#f59e0b' },
            { label: 'Out of stock', value: out, color: '#ef4444' },
          ]}
        />
      </ChartCard>
      <ChartCard title="Inventory value" sub="Price × stock, by category"><BarChart data={valueByCat} format={compactMoney} /></ChartCard>
      <ChartCard title="Products per seller"><BarChart data={byVendor} /></ChartCard>
    </div>
  );
}

// ---- charts built from each vendor's commission data (2 requests per vendor) ----
function FinanceCharts({ vendorList }) {
  const state = useAsync(
    () => Promise.all(vendorList.map(async (v) => {
      const [summary, comms] = await Promise.all([
        commissions.summary(v.id).catch(() => null),
        commissions.byVendor(v.id).catch(() => []),
      ]);
      return { vendor: v, summary, comms };
    })),
    [vendorList.map((v) => v.id).join(',')]
  );
  return (
    <Async state={state}>
      {(rows) => {
        const sum = (k) => rows.reduce((s, r) => s + Number(r.summary?.[k] || 0), 0);
        const all = rows.flatMap((r) => r.comms).filter((c) => c.status !== 'REVERSED');
        return (
          <>
            <div className="grid cols-4" style={{ marginTop: '1.1rem' }}>
              <Stat label="Total sales" value={money(sum('totalSalesAmount'))} hint="All sellers" />
              <Stat label="Marketplace commission" value={money(sum('marketplaceCommissionEarned'))} hint="Your platform revenue" />
              <Stat label="Pending vendor payouts" value={money(sum('pendingVendorPayoutAmount'))} />
              <Stat label="Paid to vendors" value={money(sum('settledVendorPayoutAmount'))} />
            </div>
            <div className="charts">
              <ChartCard title="Sales over time" sub="All sellers, net per day">
                <ColumnChart data={groupByDay(all, (c) => c.createdAt, (c) => c.netSaleAmount, 7)} format={compactMoney} />
              </ChartCard>
              <ChartCard title="Sales by seller">
                <BarChart data={rows.map((r) => ({ label: r.vendor.businessName, value: Number(r.summary?.totalSalesAmount || 0) })).sort((a, b) => b.value - a.value)} format={compactMoney} />
              </ChartCard>
              <ChartCard title="Payout status" sub="Money owed to sellers">
                <Donut
                  format={money} centerFormat={compactMoney} centerLabel="Payouts"
                  data={[
                    { label: 'Pending', value: sum('pendingVendorPayoutAmount'), color: '#f59e0b' },
                    { label: 'In settlement', value: sum('inSettlementVendorPayoutAmount'), color: '#0ea5e9' },
                    { label: 'Paid out', value: sum('settledVendorPayoutAmount'), color: '#16a34a' },
                    { label: 'Reversed', value: sum('reversedCommissionAmount'), color: '#ef4444' },
                  ]}
                />
              </ChartCard>
              <ChartCard title="Top selling products" sub="By net sales">
                <BarChart data={sumBy(all, (c) => c.productName, (c) => c.netSaleAmount, 6)} format={compactMoney} />
              </ChartCard>
            </div>
          </>
        );
      }}
    </Async>
  );
}

export default function AdminDashboard() {
  const state = useAsync(() => Promise.all([customers.list(), vendors.list(), products.list(), categories.list(), coupons.list()]));
  return (
    <>
      <PageHeader title="Admin dashboard" sub="Marketplace overview" />
      <Async state={state}>
        {([c, v, p, cat, cp]) => (
          <>
            <div className="grid cols-4">
              <Stat label="Customers" value={c.length} hint={`${c.filter((x) => x.active).length} active`} />
              <Stat label="Vendors" value={v.length} hint={`${v.filter((x) => x.status === 'ACTIVE').length} active · ${v.filter((x) => x.status === 'BLOCKED').length} blocked`} />
              <Stat label="Products" value={p.length} hint={`${p.filter((x) => x.stockQuantity <= 0).length} out of stock`} />
              <Stat label="Categories" value={cat.length} />
              <Stat label="Coupons" value={cp.length} hint={`${cp.filter((x) => x.active).length} active`} />
            </div>
            <CatalogCharts prods={p} cats={cat} vendorList={v} />
            <FinanceCharts vendorList={v} />
            <ImportProducts vendorList={v} onDone={state.reload} />
            <DemoData onDone={state.reload} />
            <div className="card" style={{ marginTop: '1rem' }}>
              <h2>Quick actions</h2>
              <div className="row">
                <Link className="btn" to="/admin/finance">Approve settlements</Link>
                <Link className="btn" to="/admin/returns">Process refunds</Link>
                <Link className="btn" to="/admin/orders">Look up an order</Link>
                <Link className="btn" to="/admin/coupons">Manage coupons</Link>
              </div>
            </div>
          </>
        )}
      </Async>
    </>
  );
}