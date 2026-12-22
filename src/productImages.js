// Left: product ka naam (jaisa website par dikhta hai)
// Right: photo ka rasta, public/products ke andar (folder ke naam ke saath)
const MAP = {
  // Mobiles
  'Nova X5 5G Smartphone (8GB/128GB)': 'Mobiles/samsung.jpeg',
  'Pulse Lite 4G Smartphone (4GB/64GB)': 'Mobiles/mobilePhone.png',
  'Fast Charge 65W Adapter': 'Electronics/adptor.png',

  // Laptops
  'AeroBook 14 Laptop (i5, 16GB, 512GB SSD)': 'Laptops/laptop.png',
  'ProSlim 15 Laptop (Ryzen 5, 8GB, 512GB)': 'Laptops/laptop2.png',
  'Wireless Optical Mouse': 'Electronics/mouse.png',

  // Electronics
  'BassBoost Wireless Headphones': 'Electronics/headPhone.png',
  'Smart Watch Active 2': 'Electronics/watch.png',
  'Portable Bluetooth Speaker': 'Electronics/speker.png',
  'Full HD Smart TV 43 inch': 'Electronics/smartTV.png',

  // Fashion
  "Men's Cotton Casual Shirt": 'Fashion/shirt.png',
  "Women's Printed Kurta": 'Fashion/ladiskurta.png',
  'Running Sneakers': 'Fashion/shoes.png',
  'Slim Fit Denim Jeans': 'Fashion/pantDenim.png',
  'Canvas Backpack 30L': 'Books/schooBag.png',

  // Home & Kitchen
  'Non-stick Cookware Set (3 pcs)': 'Home & Kitchen/Non-stick.png',
  'Ergonomic Office Chair': 'Laptops/officeChair.png',
  'LED Table Lamp': 'Electronics/lamp.png',

  // Naya product jodna ho to bas ek line aur likho:
  // 'Product Ka Naam': 'Category/photo-ka-naam.png',
};

const lookup = Object.fromEntries(Object.entries(MAP).map(([k, v]) => [k.trim().toLowerCase(), v]));

export const findLocalImage = (name = '') => {
  const file = lookup[name.trim().toLowerCase()];
  // har folder/file ka naam alag-alag encode hota hai, taaki "Home & Kitchen" jaisa naam bhi chale
  return file ? '/products/' + file.split('/').map(encodeURIComponent).join('/') : null;
};