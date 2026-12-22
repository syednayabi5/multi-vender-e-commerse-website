import { useState } from 'react';
import { returns, refunds } from '../../api/index.js';
import { Async, useAsync, useAction, PageHeader, Badge, Modal, Field, money, dt } from '../../components/ui.jsx';

// No "list all returns" endpoint exists, so look up by return, vendor, customer or payment.
export default function AdminReturns() {
  const [mode, setMode] = useState('vendor');
  const [input, setInput] = useState('');
  const [query, setQuery] = useState(null);
  return (
    <>
      <PageHeader title="Returns & refunds" sub="Refunds are issued after the vendor confirms the item was received." />
      <form className="card row" onSubmit={(e) => { e.preventDefault(); setQuery({ mode, id: input.trim() }); }} style={{ marginBottom: '1rem' }}>
        <select style={{ width: 'auto' }} value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="vendor">Vendor ID</option><option value="customer">Customer ID</option>
          <option value="return">Return ID</option><option value="payment">Payment ID (refunds)</option>
        </select>
        <input style={{ maxWidth: 220 }} type="number" min="1" required value={input} onChange={(e) => setInput(e.target.value)} placeholder="ID" />
        <button className="btn primary">Search</button>
      </form>
      {query && (query.mode === 'payment' ? <PaymentRefunds key={query.id} id={query.id} /> : <ReturnList key={query.mode + query.id} query={query} />)}
    </>
  );
}

function ReturnList({ query }) {
  const state = useAsync(async () => {
    if (query.mode === 'return') return [await returns.get(query.id)];
    return query.mode === 'vendor' ? returns.byVendor(query.id) : returns.byCustomer(query.id);
  }, [query.mode, query.id]);
  const [target, setTarget] = useState(null);
  const [history, setHistory] = useState(null);
  return (
    <>
      <Async state={state} empty="No returns found.">
        {(list) => (
          <div className="card flush table-wrap"><table>
            <thead><tr><th>Return</th><th>Product</th><th>Customer / vendor</th><th>Refund</th><th>Status</th><th /></tr></thead>
            <tbody>{[...list].sort((a, b) => b.returnId - a.returnId).map((r) => (
              <tr key={r.returnId}>
                <td><b>{r.returnNumber}</b><div className="small muted">ID {r.returnId} · {dt(r.requestedAt)}</div></td>
                <td>{r.productName} × {r.quantity}<div className="small muted">{r.reason}</div></td>
                <td>{r.customerName}<div className="small muted">{r.vendorBusinessName}</div></td>
                <td>{money(r.refundAmount)}</td><td><Badge value={r.status} /></td>
                <td className="right"><div className="row" style={{ justifyContent: 'flex-end' }}>
                  <button className="btn sm" onClick={() => setHistory(r)}>Refunds</button>
                  {r.status === 'RECEIVED' && <button className="btn primary sm" onClick={() => setTarget(r)}>Issue refund</button>}
                </div></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Async>
      {target && <RefundModal ret={target} onClose={() => setTarget(null)} onDone={state.reload} />}
      {history && <HistoryModal ret={history} onClose={() => setHistory(null)} />}
    </>
  );
}

function RefundTable({ list }) {
  if (!list.length) return <div className="empty">No refunds.</div>;
  return (
    <div className="table-wrap"><table>
      <thead><tr><th>Refund</th><th>Return</th><th>Payment</th><th>Amount</th><th>Status</th><th>Processed</th></tr></thead>
      <tbody>{list.map((r) => (
        <tr key={r.refundId}>
          <td><b>{r.refundNumber}</b></td><td>{r.returnNumber}</td><td className="small">{r.paymentTransactionReference}</td><td>{money(r.amount)}</td>
          <td><Badge value={r.status} />{r.failureReason && <div className="small muted">{r.failureReason}</div>}</td><td className="small">{dt(r.processedAt)}</td>
        </tr>
      ))}</tbody>
    </table></div>
  );
}

function HistoryModal({ ret, onClose }) {
  const state = useAsync(() => refunds.byReturn(ret.returnId));
  return <Modal wide title={`Refunds for ${ret.returnNumber}`} onClose={onClose}><Async state={state}>{(l) => <RefundTable list={l} />}</Async></Modal>;
}

function PaymentRefunds({ id }) {
  const state = useAsync(() => refunds.byPayment(id), [id]);
  return <Async state={state}>{(l) => <div className="card"><RefundTable list={l} /></div>}</Async>;
}

function RefundModal({ ret, onClose, onDone }) {
  const [success, setSuccess] = useState(true);
  const [reason, setReason] = useState('');
  const run = useAction();
  const submit = async (e) => {
    e.preventDefault();
    const r = await run(() => refunds.simulate(ret.returnId, { simulateSuccess: success, failureReason: success ? undefined : reason || undefined }));
    if (r) { onDone(); onClose(); }
  };
  return (
    <Modal title={`Refund ${ret.returnNumber}`} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <div className="alert info">Refund amount: <b>{money(ret.refundAmount)}</b> to {ret.customerName}</div>
        <Field label="Simulated gateway result">
          <select value={String(success)} onChange={(e) => setSuccess(e.target.value === 'true')}>
            <option value="true">Refund succeeds</option><option value="false">Refund fails</option>
          </select>
        </Field>
        {!success && <Field label="Failure reason"><input maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Bank rejected the transfer" /></Field>}
        <button className="btn primary block">Process refund</button>
      </form>
    </Modal>
  );
}
