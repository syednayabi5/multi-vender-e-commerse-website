import { useState } from 'react';
import { vendors, commissions, settlements, reconciliation } from '../../api/index.js';
import { Async, useAsync, useAction, PageHeader, Stat, Field, Badge, money } from '../../components/ui.jsx';
import { CommissionTable, SettlementTable, ReconView } from '../../components/finance.jsx';

export default function AdminFinance() {
  const vlist = useAsync(() => vendors.list());
  const [vendorId, setVendorId] = useState('');
  const [tab, setTab] = useState('settlements');
  return (
    <>
      <PageHeader title="Finance" sub="Commission rates, vendor payouts and reconciliation" />
      <Async state={vlist} empty="No vendors registered yet.">
        {(list) => (
          <>
            <div className="card row" style={{ marginBottom: '1rem' }}>
              <label className="field" style={{ minWidth: 260 }}><span>Vendor</span>
                <select value={vendorId} onChange={(e) => setVendorId(e.target.value)}>
                  <option value="">Select a vendor…</option>
                  {list.map((v) => <option key={v.id} value={v.id}>{v.businessName} (#{v.id})</option>)}
                </select>
              </label>
              <div className="tabs" style={{ border: 0, margin: 0 }}>
                {[['settlements', 'Settlements'], ['commissions', 'Commissions'], ['rate', 'Commission rate'], ['recon', 'Reconciliation']].map(([k, l]) => (
                  <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{l}</button>
                ))}
              </div>
            </div>
            {vendorId ? <VendorPanel key={vendorId + tab} vendorId={Number(vendorId)} tab={tab} /> : <div className="empty">Choose a vendor to continue.</div>}
            <SettlementLookup />
          </>
        )}
      </Async>
    </>
  );
}

function VendorPanel({ vendorId, tab }) {
  const sum = useAsync(() => commissions.summary(vendorId), [vendorId]);
  const sett = useAsync(() => (tab === 'settlements' ? settlements.byVendor(vendorId) : null), [vendorId, tab]);
  const comm = useAsync(() => (tab === 'commissions' ? commissions.byVendor(vendorId) : null), [vendorId, tab]);
  const recon = useAsync(() => (tab === 'recon' ? reconciliation.vendor(vendorId) : null), [vendorId, tab]);
  return (
    <div className="stack">
      <Async state={sum}>{(s) => (
        <div className="grid cols-4">
          <Stat label="Total sales" value={money(s.totalSalesAmount)} />
          <Stat label="Marketplace commission" value={money(s.marketplaceCommissionEarned)} />
          <Stat label="Pending vendor payout" value={money(s.pendingVendorPayoutAmount)} />
          <Stat label="Settled" value={money(s.settledVendorPayoutAmount)} />
        </div>
      )}</Async>
      {tab === 'settlements' && <Async state={sett}>{(l) => l && <SettlementTable admin list={l} onChange={() => { sett.reload(); sum.reload(); }} />}</Async>}
      {tab === 'commissions' && <Async state={comm}>{(l) => l && <CommissionTable list={l} />}</Async>}
      {tab === 'rate' && <RateForm vendorId={vendorId} />}
      {tab === 'recon' && <Async state={recon}>{(d) => d && <ReconView data={d} />}</Async>}
    </div>
  );
}

function RateForm({ vendorId }) {
  const [rate, setRate] = useState('');
  const [saved, setSaved] = useState(null);
  const run = useAction();
  const submit = async (e) => {
    e.preventDefault();
    const r = await run(() => commissions.updateRate(vendorId, { commissionRate: Number(rate) }), 'Commission rate updated');
    if (r) setSaved(r);
  };
  return (
    <form className="card form" style={{ maxWidth: 420 }} onSubmit={submit}>
      <h2>Set commission rate</h2>
      <Field label="Rate (%)" hint="0 to 100. Applies to new sales; existing commission records keep their original rate.">
        <input type="number" min="0" max="100" step="0.01" required value={rate} onChange={(e) => setRate(e.target.value)} />
      </Field>
      <button className="btn primary">Update rate</button>
      {saved && <div className="alert good">{saved.vendorBusinessName} is now at {saved.commissionRate}%.</div>}
    </form>
  );
}

function SettlementLookup() {
  const [id, setId] = useState('');
  const [q, setQ] = useState(null);
  return (
    <div className="card stack" style={{ marginTop: '1.5rem' }}>
      <h2 style={{ margin: 0 }}>Reconcile a settlement</h2>
      <form className="row" onSubmit={(e) => { e.preventDefault(); setQ(id); }}>
        <input style={{ maxWidth: 200 }} type="number" min="1" required placeholder="Settlement ID" value={id} onChange={(e) => setId(e.target.value)} />
        <button className="btn">Reconcile</button>
      </form>
      {q && <SettlementRecon key={q} id={q} />}
    </div>
  );
}

function SettlementRecon({ id }) {
  const state = useAsync(() => reconciliation.settlement(id), [id]);
  return <Async state={state}>{(d) => <ReconView data={d} />}</Async>;
}
