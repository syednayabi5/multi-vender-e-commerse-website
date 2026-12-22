import { categories, vendors, products, customers, coupons, commissions } from './index.js';

// Creates sample data through YOUR OWN API so the storefront isn't empty.
// Safe to click more than once: it skips anything that already exists.

const CATEGORIES = [
  ['Mobiles', 'Smartphones and accessories'], ['Laptops', 'Laptops and computer accessories'],
  ['Electronics', 'Audio, TVs and gadgets'], ['Fashion', 'Clothing, footwear and bags'],
  ['Home & Kitchen', 'Furniture, decor and cookware'], ['Books', 'Books and stationery'],
  ['Beauty', 'Beauty and personal care'], ['Sports', 'Sports and fitness'],
];

const VENDORS = [
  { businessName: 'TechNest Retail', ownerName: 'Aarav Mehta', email: 'technest@demo.in', phone: '9876500001', address: '12 Nehru Place', city: 'New Delhi', state: 'Delhi', pincode: '110019' },
  { businessName: 'StyleStreet Fashion', ownerName: 'Riya Kapoor', email: 'stylestreet@demo.in', phone: '9876500002', address: '45 Linking Road', city: 'Mumbai', state: 'Maharashtra', pincode: '400050' },
  { businessName: 'HomeCraft Living', ownerName: 'Suresh Nair', email: 'homecraft@demo.in', phone: '9876500003', address: '7 MG Road', city: 'Bengaluru', state: 'Karnataka', pincode: '560001' },
];

// [category, vendor index, name, description, price, stock]
const PRODUCTS = [
  ['Mobiles', 0, 'Nova X5 5G Smartphone (8GB/128GB)', '6.7" AMOLED display, 50MP camera, 5000mAh battery', 24999, 40],
  ['Mobiles', 0, 'Pulse Lite 4G Smartphone (4GB/64GB)', '6.5" HD+ display, 13MP camera, all-day battery', 8999, 80],
  ['Mobiles', 0, 'Fast Charge 65W Adapter', 'Compact GaN charger with USB-C cable', 1299, 150],
  ['Laptops', 0, 'AeroBook 14 Laptop (i5, 16GB, 512GB SSD)', 'Thin and light, 14" FHD display, backlit keyboard', 58990, 25],
  ['Laptops', 0, 'ProSlim 15 Laptop (Ryzen 5, 8GB, 512GB)', '15.6" FHD display, fast charging, Windows 11', 44990, 18],
  ['Laptops', 0, 'Wireless Optical Mouse', '2.4GHz wireless mouse with silent clicks', 599, 200],
  ['Electronics', 0, 'BassBoost Wireless Headphones', '40-hour battery, deep bass, built-in mic', 2499, 60],
  ['Electronics', 0, 'Smart Watch Active 2', '1.8" display, heart-rate and sleep tracking', 3999, 45],
  ['Electronics', 0, 'Portable Bluetooth Speaker', '12-hour playtime, water resistant', 1799, 70],
  ['Electronics', 0, 'Full HD Smart TV 43 inch', 'Android TV, built-in streaming apps, 20W sound', 26990, 12],
  ['Fashion', 1, "Men's Cotton Casual Shirt", 'Breathable cotton, regular fit, full sleeves', 899, 120],
  ['Fashion', 1, "Women's Printed Kurta", 'Soft rayon fabric with handblock print', 1099, 90],
  ['Fashion', 1, 'Running Sneakers', 'Lightweight mesh upper with cushioned sole', 2299, 75],
  ['Fashion', 1, 'Slim Fit Denim Jeans', 'Stretch denim, mid rise, five pockets', 1499, 100],
  ['Fashion', 1, 'Canvas Backpack 30L', 'Water-resistant, padded laptop compartment', 1199, 60],
  ['Home & Kitchen', 2, 'Non-stick Cookware Set (3 pcs)', 'Induction friendly, PFOA free coating', 1999, 50],
  ['Home & Kitchen', 2, 'Ergonomic Office Chair', 'Lumbar support, adjustable height and armrests', 7499, 20],
  ['Home & Kitchen', 2, 'LED Table Lamp', 'Touch dimmer with 3 colour modes', 699, 140],
  ['Books', 2, 'The Startup Playbook (Paperback)', 'Practical lessons for first-time founders', 399, 200],
  ['Books', 2, 'Learn Java the Easy Way', 'Beginner to Spring Boot, with exercises', 549, 150],
  ['Beauty', 1, 'Vitamin C Face Serum 30ml', 'Brightening serum for all skin types', 599, 110],
  ['Beauty', 1, 'Herbal Shampoo 500ml', 'Sulphate-free, with aloe vera and neem', 349, 160],
  ['Sports', 2, 'Yoga Mat 6mm', 'Anti-slip, extra cushioning, carry strap', 799, 90],
  ['Sports', 2, 'Cricket Bat (Kashmir Willow)', 'Full size, ready to play', 1599, 35],
];

const pad = (n) => String(n).padStart(2, '0');
const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;

export async function seedDemoData(log = () => {}) {
  const [cats, vens, prods, custs, cps] = await Promise.all([
    categories.list(), vendors.list(), products.list(), customers.list(), coupons.list(),
  ]);

  const catId = {};
  cats.forEach((c) => (catId[c.name] = c.id));
  for (const [name, description] of CATEGORIES) {
    if (catId[name]) continue;
    catId[name] = (await categories.create({ name, description })).id;
    log(`Category created: ${name}`);
  }

  const venId = [];
  for (const v of VENDORS) {
    let found = vens.find((x) => x.email?.toLowerCase() === v.email);
    if (!found) {
      found = await vendors.register(v);
      log(`Vendor created: ${v.businessName}`);
      try { await commissions.updateRate(found.id, { commissionRate: 10 }); } catch { /* optional */ }
    }
    venId.push(found.id);
  }

  let made = 0;
  for (const [cat, vi, productName, description, price, stockQuantity] of PRODUCTS) {
    if (prods.some((p) => p.productName === productName && p.vendorId === venId[vi])) continue;
    await products.create({ productName, description, price, stockQuantity, vendorId: venId[vi], categoryId: catId[cat] });
    made++;
  }
  log(`Products created: ${made}`);

  if (!custs.some((c) => c.email?.toLowerCase() === 'demo@customer.in')) {
    await customers.register({ fullName: 'Demo Customer', email: 'demo@customer.in', phone: '9876500099', address: '221 Park Street', city: 'Kolkata', state: 'West Bengal', pincode: '700016' });
    log('Customer created: demo@customer.in');
  }

  if (!cps.some((c) => c.code === 'WELCOME10')) {
    const created = await coupons.create({
      code: 'WELCOME10', description: '10% off on your order', discountType: 'PERCENTAGE', discountValue: 10,
      minimumOrderAmount: 500, maximumDiscountAmount: 300, perCustomerUsageLimit: 5,
      validFrom: fmt(new Date(Date.now() - 3600e3)), validUntil: fmt(new Date(Date.now() + 365 * 864e5)),
    });
    try { if (!created.active) await coupons.activate(created.couponId); } catch { /* already active */ }
    log('Coupon created: WELCOME10');
  }
  return true;
}
