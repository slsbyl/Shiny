import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import User from '../models/userModel.js';
import Product from '../models/productModel.js';
import Order, { ORDER_STATUSES } from '../models/orderModel.js';
import Settings from '../models/settingsModel.js';
import { EGYPT_GOVERNORATES } from '../constants/governorates.js';

const assetsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'demo-assets');
const photo = (name) => `data:image/jpeg;base64,${fs.readFileSync(path.join(assetsDir, `${name}.jpg`)).toString('base64')}`;

const PRODUCTS = [
  { name: 'Blush Satin Mini Dress', cost: 410, price: 890, category: 'Dresses', file: 'blush-satin-mini-dress', colors: ['#ECAFB7'], new: true, best: true, sold: 42, stock: 14 },
  { name: 'Ruffle Strap Top', cost: 230, price: 550, category: 'Tops', file: 'ruffle-strap-top', colors: ['#FFFFFF'], new: true, sold: 18, stock: 20 },
  { name: 'Leopard Midi Skirt', cost: 340, price: 750, compareAtPrice: 950, category: 'Skirts', file: 'leopard-midi-skirt', colors: ['#C98A93'], new: true, best: true, sold: 35, stock: 9 },
  { name: 'Classic Shirt', cost: 290, price: 650, category: 'Tops', file: 'classic-shirt', colors: ['#FFFFFF', '#F5D5D8'], new: true, sold: 12, stock: 25 },
  { name: 'Satin Midi Dress', cost: 520, price: 1050, compareAtPrice: 1290, category: 'Dresses', file: 'satin-midi-dress', colors: ['#ECAFB7'], new: true, best: true, sold: 51, stock: 6 },
  { name: 'Ribbed Crop Top', price: 480, category: 'Tops', file: 'ribbed-crop-top', colors: ['#FFFFFF'], new: true, sold: 27, stock: 4 },
];

/** Fills an EMPTY database with demo content. Refuses to run on a database that already has users. */
export async function seedDemoData() {
  if (await User.estimatedDocumentCount()) throw new Error('Refusing to seed: this database already has data.');

  await User.create([
    { name: 'Shiny Owner', email: 'owner@shiny.local', password: 'ShinyOwner#2026', role: 'owner', emailVerified: true },
    { name: 'Sara Ahmed', email: 'sara@shiny.local', password: 'ShinyCustomer#2026', role: 'customer', emailVerified: true, marketingEmails: true },
  ]);

  const products = await Product.create(
    PRODUCTS.map((item, index) => ({
      // Stagger timestamps so "newest first" lists them in catalogue order.
      createdAt: new Date(Date.now() - index * 60_000),
      name: item.name,
      price: item.price,
      compareAtPrice: item.compareAtPrice,
      costPrice: item.cost,
      category: item.category,
      description: `${item.name} — a timeless, modest piece cut for comfort and made to shine. Soft drape, flattering fit.`,
      image: photo(item.file),
      images: [photo(item.file)],
      sizes: ['S', 'M', 'L', 'XL'],
      colors: item.colors,
      stock: item.stock,
      soldCount: item.sold,
      isNewArrival: Boolean(item.new),
      isBestSeller: Boolean(item.best),
    })),
  );

  await Settings.create({
    type: 'shipping',
    rates: Object.fromEntries(EGYPT_GOVERNORATES.map((gov, i) => [gov, i < 3 ? 60 : 85])),
  });

  const sara = await User.findOne({ email: 'sara@shiny.local' });
  await Order.create(sampleOrders(products, sara._id));
}

/**
 * About three months of believable orders, so the analytics have something to show.
 * Deterministic (a fixed pseudo-random sequence), so every demo start looks the same.
 */
function sampleOrders(products, saraId) {
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const pick = (list) => list[Math.floor(random() * list.length)];
  const NAMES = ['Sara Ahmed', 'Mariam Ali', 'Nour Hassan', 'Hana Mostafa', 'Laila Samir', 'Yasmin Adel', 'Farida Tarek', 'Salma Khaled'];
  const GOVS = ['القاهرة', 'القاهرة', 'الجيزة', 'الجيزة', 'الإسكندرية', 'الدقهلية', 'الشرقية', 'المنوفية'];
  const DELIVERED = [ORDER_STATUSES.delivered, ORDER_STATUSES.delivered, ORDER_STATUSES.delivered, ORDER_STATUSES.shipped, ORDER_STATUSES.cancelled];

  const orders = [];
  for (let daysAgo = 88; daysAgo >= 0; daysAgo -= 1) {
    const count = Math.floor(random() * (daysAgo < 30 ? 3.4 : 2.4));
    for (let n = 0; n < count; n += 1) {
      const lines = 1 + Math.floor(random() * 2);
      const items = [];
      for (let l = 0; l < lines; l += 1) {
        const product = pick(products);
        if (items.some((item) => String(item.productId) === String(product._id))) continue;
        items.push({
          productId: product._id,
          productName: product.name,
          size: pick(product.sizes),
          color: pick(product.colors),
          quantity: random() < 0.8 ? 1 : 2,
          price: product.price,
          unitCost: product.costPrice,
        });
      }
      const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
      const governorate = pick(GOVS);
      const shippingFee = subtotal >= 1000 ? 0 : EGYPT_GOVERNORATES.indexOf(governorate) < 3 ? 60 : 85;
      const createdAt = new Date(Date.now() - daysAgo * 86_400_000 - Math.floor(random() * 10) * 3_600_000);
      const customerName = pick(NAMES);
      const status =
        daysAgo > 6 ? pick(DELIVERED) : daysAgo > 2 ? pick([ORDER_STATUSES.shipped, ORDER_STATUSES.processing]) : pick([ORDER_STATUSES.pending, ORDER_STATUSES.processing]);
      orders.push({
        user: customerName === 'Sara Ahmed' ? saraId : undefined,
        customerName,
        email: `${customerName.split(' ')[0].toLowerCase()}@example.com`,
        phone: '+20 111 222 3333',
        address: '12 Nile Street',
        governorate,
        items,
        subtotal,
        shippingFee,
        totalAmount: subtotal + shippingFee,
        status,
        createdAt,
        updatedAt: createdAt,
      });
    }
  }
  return orders;
}
