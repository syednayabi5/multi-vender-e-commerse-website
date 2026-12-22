import { categories, vendors, products } from './index.js';

// Reads public/my-products.csv and creates the products through YOUR API.
// Make the CSV with:  node scripts/make-csv.mjs

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let q = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else q = false;
      } else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  const clean = rows.filter((r) => r.some((c) => c.trim() !== ''));
  const head = (clean.shift() || []).map((h) => h.trim().toLowerCase());
  return clean.map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}

const imageUrl = (img) => (img ? '/products/' + img.split('/').map(encodeURIComponent).join('/') : undefined);

export async function importMyProducts({ defaultVendorId, updateExisting = false, log = () => {} }) {
  const res = await fetch(`/my-products.csv?t=${Date.now()}`, { cache: 'no-store' });
  const text = res.ok ? await res.text() : '';
  // Vite answers missing files with index.html, so check the content, not only the status.
  if (!text || text.trimStart().startsWith('<') || !/category/i.test(text.split('\n')[0])) {
    throw new Error('public/my-products.csv not found. Run  node scripts/make-csv.mjs  in the project folder first.');
  }
  const rows = parseCsv(text);
  if (!rows.length) throw new Error('my-products.csv has no product rows.');

  const [cats, vens, prods] = await Promise.all([categories.list(), vendors.list(), products.list()]);
  const catByName = new Map(cats.map((c) => [c.name.trim().toLowerCase(), c]));
  const venByName = new Map(vens.map((v) => [v.businessName.trim().toLowerCase(), v]));
  const result = { created: 0, updated: 0, skipped: 0, failed: 0 };

  for (const [i, r] of rows.entries()) {
    const where = `Row ${i + 2} (${r.name || 'no name'})`;
    if (!r.name) continue;
    try {
      const cat = catByName.get((r.category || '').toLowerCase());
      if (!cat) { log(`${where}: category "${r.category}" does not exist, skipped`); result.skipped++; continue; }

      let vendorId = defaultVendorId;
      if (r.vendor) {
        const v = venByName.get(r.vendor.toLowerCase());
        if (!v) { log(`${where}: vendor "${r.vendor}" not found, skipped`); result.skipped++; continue; }
        vendorId = v.id;
      }
      if (!vendorId) { log(`${where}: no vendor selected, skipped`); result.skipped++; continue; }

      const price = Number(r.price);
      if (!(price > 0)) { log(`${where}: PRICE missing, skipped`); result.skipped++; continue; }
      const stock = r.stock === '' ? 50 : Number(r.stock);
      if (!Number.isInteger(stock) || stock < 0) { log(`${where}: stock must be 0 or more, skipped`); result.skipped++; continue; }

      const body = {
        productName: r.name, description: r.description, price, stockQuantity: stock,
        vendorId: Number(vendorId), categoryId: cat.id, imageUrl: imageUrl(r.image),
      };
      const found = prods.find((p) => p.vendorId === body.vendorId && p.productName.trim().toLowerCase() === r.name.toLowerCase());

      if (found) {
        if (!updateExisting) { log(`${where}: already exists, skipped`); result.skipped++; continue; }
        await products.update(found.id, body);
        log(`Updated: ${r.name}`);
        result.updated++;
      } else {
        prods.push(await products.create(body));
        log(`Created: ${r.name}  [${cat.name}]`);
        result.created++;
      }
    } catch (e) {
      log(`${where}: ${e.message}`);
      result.failed++;
    }
  }
  return result;
}