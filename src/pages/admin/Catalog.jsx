import { useState } from 'react';
import { categories, products } from '../../api/index.js';
import { Async, useAsync, useAction, PageHeader, Badge, Modal, Input, Field, money, Confirm } from '../../components/ui.jsx';

export default function AdminCatalog() {
  const [tab, setTab] = useState('categories');
  return (
    <>
      <PageHeader title="Catalog" />
      <div className="tabs">
        <button className={tab === 'categories' ? 'active' : ''} onClick={() => setTab('categories')}>Categories</button>
        <button className={tab === 'products' ? 'active' : ''} onClick={() => setTab('products')}>All products</button>
      </div>
      {tab === 'categories' ? <Categories /> : <AllProducts />}
    </>
  );
}

function Categories() {
  const state = useAsync(() => categories.list());
  const [edit, setEdit] = useState(null); // {} for new
  const run = useAction();
  return (
    <>
      <div style={{ marginBottom: '1rem' }}><button className="btn primary" onClick={() => setEdit({})}>+ New category</button></div>
      <Async state={state} empty="No categories yet. Vendors need one before they can list products.">
        {(list) => (
          <div className="card flush table-wrap">
            <table>
              <thead><tr><th>ID</th><th>Name</th><th>Description</th><th>Status</th><th /></tr></thead>
              <tbody>{list.map((c) => (
                <tr key={c.id}>
                  <td>{c.id}</td><td><b>{c.name}</b></td><td className="small">{c.description}</td><td><Badge value={c.active ? 'ACTIVE' : 'BLOCKED'} /></td>
                  <td className="right"><div className="row" style={{ justifyContent: 'flex-end' }}>
                    <button className="btn sm" onClick={() => setEdit(c)}>Edit</button>
                    <button className="btn danger sm" onClick={async () => { if (Confirm(`Delete category "${c.name}"?`) && (await run(() => categories.remove(c.id), 'Category deleted'))) state.reload(); }}>Delete</button>
                  </div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Async>
      {edit && <CategoryForm cat={edit} onClose={() => setEdit(null)} onDone={state.reload} />}
    </>
  );
}

function CategoryForm({ cat, onClose, onDone }) {
  const [form, setForm] = useState({ name: cat.name || '', description: cat.description || '' });
  const run = useAction();
  const submit = async (e) => {
    e.preventDefault();
    const ok = await run(() => (cat.id ? categories.update(cat.id, form) : categories.create(form)), cat.id ? 'Category updated' : 'Category created');
    if (ok) { onDone(); onClose(); }
  };
  return (
    <Modal title={cat.id ? 'Edit category' : 'New category'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Input form={form} setForm={setForm} name="name" label="Name" required maxLength={100} />
        <Field label="Description"><textarea rows={3} maxLength={500} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
        <button className="btn primary block">Save</button>
      </form>
    </Modal>
  );
}

function AllProducts() {
  const state = useAsync(() => products.list());
  return (
    <Async state={state} empty="No products.">
      {(list) => (
        <div className="card flush table-wrap">
          <table>
            <thead><tr><th>ID</th><th>Product</th><th>Vendor</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th></tr></thead>
            <tbody>{list.map((p) => (
              <tr key={p.id}><td>{p.id}</td><td><b>{p.productName}</b></td><td>{p.vendorBusinessName}</td><td>{p.categoryName}</td><td>{money(p.price)}</td><td>{p.stockQuantity}</td><td><Badge value={p.active ? 'ACTIVE' : 'BLOCKED'} /></td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </Async>
  );
}
