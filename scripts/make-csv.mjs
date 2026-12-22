// Run from the project root:   node scripts/make-csv.mjs
//
// Scans  public/products/<Category>/<photo>  and writes  public/my-products.csv
// Open that CSV in Excel / VS Code, fill price + description (+ stock, vendor), save it,
// then use Admin -> Dashboard -> "Import my products".
// Running it again is safe: rows already in the CSV are kept, only NEW photos are added.

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('public', 'products');
const OUT = path.resolve('public', 'my-products.csv');
const EXT = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const HEADER = ['category', 'vendor', 'name', 'description', 'price', 'stock', 'image'];

const esc = (v = '') => (/[",\n\r]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

// Minimal CSV reader (handles quotes, commas and line breaks inside quotes).
function parseCsv(text) {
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
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

// "officeChair.png" -> "Office Chair",  "women-s_kurta.jpg" -> "Women S Kurta"
const niceName = (file) =>
  path.parse(file).name
    .replace(/[-_]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(^|\s)\S/g, (m) => m.toUpperCase());

if (!fs.existsSync(ROOT)) {
  console.log(`Folder not found: ${ROOT}`);
  console.log('Create it first, with one sub-folder per category, e.g. public/products/Mobiles');
  process.exit(1);
}

// keep what the user already filled in
let existing = [];
if (fs.existsSync(OUT)) {
  const rows = parseCsv(fs.readFileSync(OUT, 'utf8'));
  const head = (rows.shift() || HEADER).map((h) => h.trim().toLowerCase());
  existing = rows.map((r) => Object.fromEntries(HEADER.map((h) => [h, (r[head.indexOf(h)] ?? '').trim()])));
}
const known = new Set(existing.map((r) => r.image));

let added = 0;
const perCategory = {};
const folders = fs.readdirSync(ROOT, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
for (const dir of folders) {
  const files = fs.readdirSync(path.join(ROOT, dir)).filter((f) => EXT.has(path.extname(f).toLowerCase())).sort();
  for (const file of files) {
    const image = `${dir}/${file}`;
    if (known.has(image)) continue;
    existing.push({ category: dir, vendor: '', name: niceName(file), description: '', price: '', stock: '50', image });
    perCategory[dir] = (perCategory[dir] || 0) + 1;
    added++;
  }
}

const lines = [HEADER.join(','), ...existing.map((r) => HEADER.map((h) => esc(r[h])).join(','))];
fs.writeFileSync(OUT, '\uFEFF' + lines.join('\r\n') + '\r\n', 'utf8'); // BOM so Excel reads UTF-8 correctly

console.log(`Folders found : ${folders.length ? folders.join(', ') : '(none, add sub-folders inside public/products)'}`);
console.log(`New photos    : ${added}` + (added ? '  ' + JSON.stringify(perCategory) : ''));
console.log(`Total rows    : ${existing.length}`);
console.log(`Written to    : ${OUT}`);
console.log('Next: open the CSV, fill PRICE (required), description, stock, then import from Admin -> Dashboard.');