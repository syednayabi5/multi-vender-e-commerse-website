import { useState } from 'react';
import { settlements } from '../api/index.js';
import { Badge, Modal, KV, Empty, money, dt, useAction } from './ui.jsx';

export function CommissionTable({ list }) {
  if (!list.length) return <Empty text="No commission records yet." />;
  return (
    <div className="card flush table-wrap">
      <table>
        <thead><tr><th>Order</th><th>Product</th><th>Gross</th><th>Discount</th><th>Net sale</th><th>Rate</th><th>Commission</th><th>Vendor payable</th><th>Status</th></tr></thead>
        <tbody>
          {[...list].sort((a, b) => b.commissionId - a.commissionId).map((c) => (
            <tr key={c.commissionId}>
              <td>{c.orderNumber}</td><td>{c.productName}</td>
              <td>{money(c.itemGrossAmount)}</td><td>{money(c.allocatedDiscountAmount)}</td><td>{money(c.netSaleAmount)}</td>
              <td>{c.commissionRate}%</td><td>{money(c.commissionAmount)}</td><td><b>{money(c.vendorPayableAmount)}</b></td>
              <td><Badge value={c.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Settlements table. Pass admin to show approve / simulate-payout controls.
export function SettlementTable({ list, admin, onChange }) {
  const [detail, setDetail] = useState(null);
  const run = useAction();
  const act = async (fn, msg) => { if (await run(fn, msg)) onChange?.(); };
  if (!list.length) return <Empty text="No settlements yet." />;
  return (
    <>
      <div className="card flush table-wrap">
        <table>
          <thead><tr><th>Settlement</th>{admin && <th>Vendor</th>}<th>Amount</th><th>Items</th><th>Status</th><th>Requested</th><th /></tr></thead>
          <tbody>
            {[...list].sort((a, b) => b.id - a.id).map((s) => (
              <tr key={s.id}>
                <td><b>{s.settlementNumber}</b>{s.payoutReference && <div className="small muted">Ref {s.payoutReference}</div>}{s.failureReason && <div className="small" style={{ color: 'var(--bad)' }}>{s.failureReason}</div>}</td>
                {admin && <td>{s.vendorBusinessName}</td>}
                <td>{money(s.totalAmount)}</td><td>{s.itemCount}</td><td><Badge value={s.status} /></td>
                <td className="small">{dt(s.requestedAt)}</td>
                <td className="right">
                  <div className="row" style={{ justifyContent: 'flex-end' }}>
                    <button className="btn sm" onClick={() => setDetail(s)}>Details</button>
                    {admin && s.status === 'REQUESTED' && <button className="btn primary sm" onClick={() => act(() => settlements.approve(s.id), 'Settlement approved')}>Approve</button>}
                    {admin && ['APPROVED', 'PROCESSING'].includes(s.status) && (<>
                      <button className="btn primary sm" onClick={() => act(() => settlements.simulate(s.id, true), 'Payout succeeded')}>Simulate success</button>
                      <button className="btn danger sm" onClick={() => act(() => settlements.simulate(s.id, false), 'Payout marked failed')}>Simulate failure</button>
                    </>)}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {detail && (
        <Modal wide title={detail.settlementNumber} onClose={() => setDetail(null)}>
          <div className="row" style={{ marginBottom: '.75rem' }}><Badge value={detail.status} /><span className="muted small">Approved {dt(detail.approvedAt)} · Processed {dt(detail.processedAt)}</span></div>
          <div className="table-wrap"><table>
            <thead><tr><th>Type</th><th>Ref</th><th>Commission</th><th>Vendor payable</th><th>Amount</th><th>Status</th></tr></thead>
            <tbody>{(detail.items || []).map((i) => (
              <tr key={i.id}>
                <td>{i.itemType?.replace(/_/g, ' ')}</td>
                <td className="small">{i.commissionId ? `Commission #${i.commissionId}` : `Adjustment #${i.adjustmentId}`}</td>
                <td>{money(i.commissionAmount)}</td><td>{money(i.vendorPayableAmount)}</td><td>{money(i.amount)}</td>
                <td><Badge value={i.commissionStatus || i.adjustmentStatus} /></td>
              </tr>
            ))}</tbody>
          </table></div>
          <div className="summary-line total"><span>Total payout</span><span>{money(detail.totalAmount)}</span></div>
        </Modal>
      )}
    </>
  );
}

// Financial reconciliation result.
export function ReconView({ data }) {
  const diffs = Object.entries(data).filter(([k, v]) => /difference/i.test(k) && Number(v) !== 0);
  return (
    <div className="card stack">
      <div className="row between">
        <div><h2 style={{ margin: 0 }}>{data.scope} reconciliation: {data.referenceNumber || `#${data.referenceId}`}</h2></div>
        <Badge value={data.status} />
      </div>
      {diffs.length > 0 && <div className="alert error">Non-zero differences: {diffs.map(([k, v]) => `${k} (${money(v)})`).join(', ')}</div>}
      <KV data={data} skip={['scope', 'referenceId', 'referenceNumber', 'status']} />
    </div>
  );
}
