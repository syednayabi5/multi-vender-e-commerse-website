import { useState } from 'react';
import { products, categories } from '../../api/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Async, useAsync, useAction, PageHeader, Badge, Modal, Input, Field, ImagePicker, emojiFor, money } from '../../components/ui.jsx';

export default function VendorProducts() {
  const { session } = useAuth();
  const state = useAsync(() => Promise.all([products.list(), categories.list()]));
  // null = modal closed, {} = new product, product object = editing that product
  const [open, setOpen] = useState(null);

  return (
    <>
      <PageHeader title="My products" sub="Add new products or edit price, stock and image of your existing ones.">
        <button className="btn primary" onClick={() => setOpen({})}>+ New product</button>
      </PageHeader>
      <Async state={state}>
        {([all, cats]) => {
          const mine = all.filter((p) => p.vendorId === session.id);
          return (
            <>
              {!mine.length ? <div className="empty">You haven't listed anything yet.</div> : (
                <div className="card flush table-wrap">
                  <table>
                    <thead>
                      <tr><th /><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th /></tr>
                    </thead>
                    <tbody>{mine.map((p) => (
                      <tr key={p.id}>
                        <td style={{ width: 70 }}>
                          {p.imageUrl ? (
                            <img src={p.imageUrl} alt="" style={{ width: 56, height: 56, objectFit: 'contain' }} />
                          ) : (
                            <div style={{ width: 56, height: 56, display: 'grid', placeItems: 'center', background: 'var(--bg)', borderRadius: 4, fontSize: '1.6rem' }}>
                              {emojiFor(`${p.productName} ${p.categoryName}`)}
                            </div>
                          )}
                        </td>
                        <td><b>{p.productName}</b><div className="small muted">{p.description}</div></td>
                        <td>{p.categoryName}</td>
                        <td>{money(p.price)}</td>
                        <td>{p.stockQuantity <= 0 ? <span className="badge bad">0</span> : p.stockQuantity}</td>
                        <td><Badge value={p.active ? 'ACTIVE' : 'BLOCKED'} /></td>
                        <td className="right"><button className="btn sm" onClick={() => setOpen(p)}>Edit</button></td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              )}
              {open && (
                <ProductForm
                  product={open}
                  cats={cats.filter((c) => c.active)}
                  vendorId={session.id}
                  onClose={() => setOpen(null)}
                  onDone={state.reload}
                />
              )}
            </>
          );
        }}
      </Async>
    </>
  );
}

// Used for both creating (product = {}) and editing (product = existing product).
function ProductForm({ product, cats, vendorId, onClose, onDone }) {
  const editing = !!product.id;
  const [form, setForm] = useState({
    productName: product.productName || '',
    description: product.description || '',
    price: product.price ?? '',
    stockQuantity: product.stockQuantity ?? '',
    imageUrl: product.imageUrl || '',
    categoryId: product.categoryId || cats[0]?.id || '',
  });
  const run = useAction();

  const submit = async (e) => {
    e.preventDefault();
    const body = {
      ...form,
      vendorId,
      price: Number(form.price),
      stockQuantity: Number(form.stockQuantity),
      categoryId: Number(form.categoryId),
    };
    const ok = await run(
      () => (editing ? products.update(product.id, body) : products.create(body)),
      editing ? 'Product updated' : 'Product created'
    );
    if (ok) { onDone(); onClose(); }
  };

  return (
    <Modal title={editing ? 'Edit product' : 'New product'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Input form={form} setForm={setForm} name="productName" label="Product name" required maxLength={150} />
        <Field label="Description">
          <textarea rows={3} maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <ImagePicker value={form.imageUrl} onChange={(v) => setForm({ ...form, imageUrl: v })} />
        <div className="form two">
          <Input form={form} setForm={setForm} name="price" label="Price (₹)" type="number" min="0.01" step="0.01" required />
          <Input form={form} setForm={setForm} name="stockQuantity" label="Stock" type="number" min="0" required />
        </div>
        <Field label="Category" hint={!cats.length ? 'No categories exist yet. Ask an admin to create one.' : undefined}>
          <select required value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <button className="btn primary block" disabled={!cats.length}>{editing ? 'Save changes' : 'Create product'}</button>
      </form>
    </Modal>
  );
}