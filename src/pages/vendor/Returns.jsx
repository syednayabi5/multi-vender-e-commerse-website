import { returns } from '../../api/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Async, useAsync, useAction, PageHeader, Badge, money, dt, Confirm } from '../../components/ui.jsx';

export default function VendorReturns() {
  const { session } = useAuth();
  const v = session.id;
  const state = useAsync(() => returns.byVendor(v), [v]);
  const run = useAction();
  const act = async (fn, msg) => { if (await run(fn, msg)) state.reload(); };
  return (
    <>
      <PageHeader title="Return requests" sub="Approve or reject, then confirm once you receive the item. An admin then issues the refund." />
      <Async state={state} empty="No return requests.">
        {(list) => (
          <div className="card flush table-wrap">
            <table>
              <thead><tr><th>Return</th><th>Product</th><th>Customer</th><th>Qty</th><th>Refund</th><th>Status</th><th /></tr></thead>
              <tbody>
                {[...list].sort((a, b) => b.returnId - a.returnId).map((r) => (
                  <tr key={r.returnId}>
                    <td><b>{r.returnNumber}</b><div className="small muted">{r.orderNumber} · {dt(r.requestedAt)}</div></td>
                    <td>{r.productName}<div className="small"><b>{r.reason}</b></div><div className="small muted">{r.description}</div></td>
                    <td>{r.customerName}</td><td>{r.quantity}</td><td>{money(r.refundAmount)}</td>
                    <td><Badge value={r.status} /></td>
                    <td className="right">
                      <div className="row" style={{ justifyContent: 'flex-end' }}>
                        {r.status === 'REQUESTED' && (<>
                          <button className="btn primary sm" onClick={() => act(() => returns.approve(r.returnId, v), 'Return approved')}>Approve</button>
                          <button className="btn danger sm" onClick={() => Confirm('Reject this return?') && act(() => returns.reject(r.returnId, v), 'Return rejected')}>Reject</button>
                        </>)}
                        {r.status === 'APPROVED' && <button className="btn primary sm" onClick={() => act(() => returns.received(r.returnId, v), 'Marked as received')}>Item received</button>}
                      </div>
                    </td>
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
