import { useState } from 'react';
import { commissions, settlements, reconciliation } from '../../api/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Async, useAsync, useAction, PageHeader, Stat, money } from '../../components/ui.jsx';
import { CommissionTable, SettlementTable, ReconView } from '../../components/finance.jsx';

export default function VendorFinance() {
  const { session } = useAuth();
  const v = session.id;
  const [tab, setTab] = useState('commissions');
  const sum = useAsync(() => commissions.summary(v), [v]);
  const comm = useAsync(() => commissions.byVendor(v), [v]);
  const sett = useAsync(() => settlements.byVendor(v), [v]);
  const recon = useAsync(() => (tab === 'recon' ? reconciliation.vendor(v) : null), [v, tab]);
  const run = useAction();

  const request = async () => {
    if (await run(() => settlements.request(v), 'Settlement requested')) { sett.reload(); sum.reload(); comm.reload(); }
  };

  return (
    <>
      <PageHeader title="Earnings & payouts">
        <button className="btn primary" onClick={request}>Request settlement</button>
      </PageHeader>
      <Async state={sum}>
        {(s) => (
          <div className="grid cols-4" style={{ marginBottom: '1rem' }}>
            <Stat label="Available to request" value={money(s.pendingVendorPayoutAmount)} />
            <Stat label="In settlement" value={money(s.inSettlementVendorPayoutAmount)} />
            <Stat label="Paid out" value={money(s.settledVendorPayoutAmount)} />
            <Stat label="Reversed" value={money(s.reversedCommissionAmount)} />
          </div>
        )}
      </Async>
      <div className="tabs">
        {[['commissions', 'Commissions'], ['settlements', 'Settlements'], ['recon', 'Reconciliation']].map(([k, l]) => (
          <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {tab === 'commissions' && <Async state={comm}>{(l) => <CommissionTable list={l} />}</Async>}
      {tab === 'settlements' && <Async state={sett}>{(l) => <SettlementTable list={l} onChange={() => { sett.reload(); sum.reload(); comm.reload(); }} />}</Async>}
      {tab === 'recon' && <Async state={recon}>{(d) => d && <ReconView data={d} />}</Async>}
    </>
  );
}
