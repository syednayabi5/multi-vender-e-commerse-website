import { useState } from 'react';
import { customers, vendors } from '../../api/index.js';
import { Async, useAsync, useAction, PageHeader, Badge, Modal, Input, dt, Confirm } from '../../components/ui.jsx';
import { AddressFields } from '../Auth.jsx';

export default function AdminPeople() {
  const [tab, setTab] = useState('customers');
  return (
    <>
      <PageHeader title="Customers & vendors" />
      <div className="tabs">
        <button className={tab === 'customers' ? 'active' : ''} onClick={() => setTab('customers')}>Customers</button>
        <button className={tab === 'vendors' ? 'active' : ''} onClick={() => setTab('vendors')}>Vendors</button>
      </div>
      {tab === 'customers' ? <Customers /> : <Vendors />}
    </>
  );
}

function Customers() {
  const state = useAsync(() => customers.list());
  const run = useAction();
  return (
    <Async state={state} empty="No customers.">
      {(list) => (
        <div className="card flush table-wrap">
          <table>
            <thead><tr><th>ID</th><th>Name</th><th>Contact</th><th>Location</th><th>Joined</th><th>Status</th><th /></tr></thead>
            <tbody>{list.map((c) => (
              <tr key={c.id}>
                <td>{c.id}</td><td><b>{c.fullName}</b></td>
                <td>{c.email}<div className="small muted">{c.phone}</div></td>
                <td>{c.city}, {c.state}</td><td className="small">{dt(c.createdAt)}</td>
                <td><Badge value={c.active ? 'ACTIVE' : 'BLOCKED'} /></td>
                <td className="right">{c.active && <button className="btn danger sm" onClick={async () => { if (Confirm(`Deactivate ${c.fullName}?`) && (await run(() => customers.deactivate(c.id), 'Customer deactivated'))) state.reload(); }}>Deactivate</button>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </Async>
  );
}

function Vendors() {
  const state = useAsync(() => vendors.list());
  const [edit, setEdit] = useState(null);
  const run = useAction();
  return (
    <>
      <Async state={state} empty="No vendors.">
        {(list) => (
          <div className="card flush table-wrap">
            <table>
              <thead><tr><th>ID</th><th>Business</th><th>Owner / contact</th><th>Location</th><th>Status</th><th /></tr></thead>
              <tbody>{list.map((v) => (
                <tr key={v.id}>
                  <td>{v.id}</td><td><b>{v.businessName}</b></td>
                  <td>{v.ownerName}<div className="small muted">{v.email} · {v.phone}</div></td>
                  <td>{v.city}, {v.state}</td><td><Badge value={v.status} /></td>
                  <td className="right"><div className="row" style={{ justifyContent: 'flex-end' }}>
                    <button className="btn sm" onClick={() => setEdit(v)}>Edit</button>
                    <button className="btn danger sm" onClick={async () => { if (Confirm(`Delete vendor ${v.businessName}?`) && (await run(() => vendors.remove(v.id), 'Vendor deleted'))) state.reload(); }}>Delete</button>
                  </div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Async>
      {edit && <EditVendor vendor={edit} onClose={() => setEdit(null)} onDone={state.reload} />}
    </>
  );
}

function EditVendor({ vendor, onClose, onDone }) {
  const [form, setForm] = useState({ ...vendor });
  const run = useAction();
  const submit = async (e) => {
    e.preventDefault();
    if (await run(() => vendors.update(vendor.id, form), 'Vendor updated')) { onDone(); onClose(); }
  };
  return (
    <Modal wide title={`Edit ${vendor.businessName}`} onClose={onClose}>
      <form className="form two" onSubmit={submit}>
        <Input form={form} setForm={setForm} name="businessName" label="Business name" />
        <Input form={form} setForm={setForm} name="ownerName" label="Owner name" />
        <div className="span-all"><Input form={form} setForm={setForm} name="email" label="Email" type="email" /></div>
        <AddressFields form={form} setForm={setForm} />
        <div className="span-all"><button className="btn primary block">Save</button></div>
      </form>
    </Modal>
  );
}
