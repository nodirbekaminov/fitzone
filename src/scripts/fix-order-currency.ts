import dotenv from 'dotenv';
import * as fs from 'fs';
import mongoose from 'mongoose';
import OrderModel from '../schemas/Order.model';
import OrderItemModel from '../schemas/OrderItem.model';
import ProductModel from '../schemas/Product.model';
dotenv.config();
function assert(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }
function arg(key: string): string { const i = process.argv.indexOf(key); assert(i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--'), `Required option: ${key}`); return process.argv[i + 1]; }
interface Price { name: string; price: number; currency?: string; }
const ORDER = '6b2129890ea1d951f8cfdac5';
const SNAPSHOTS: Record<string, number> = { '6b2129890ea1d951f8cfdac7': 780000, '6b2129890ea1d951f8cfdac8': 845000, '6b2129890ea1d951f8cfdac9': 520000, '6b2129890ea1d951f8cfdaca': 650000 };
const cents = (value: number) => Math.round(value * 100);
async function run(): Promise<void> {
  const uri = process.env.MONGO_URL; assert(uri, 'MONGO_URL required');
  const target = new URL(uri); assert(target.hostname === arg('--expected-host') && target.pathname.replace(/^\//, '') === 'Fitzone', 'Exact Fitzone target required');
  const oldPrices: Price[] = JSON.parse(fs.readFileSync(arg('--old-products'), 'utf8'));
  const usdPrices: Price[] = JSON.parse(fs.readFileSync(arg('--products'), 'utf8'));
  assert(oldPrices.length === 70 && usdPrices.length === 70 && usdPrices.every(p => p.currency === 'USD'), 'Original70 catalog and revised70USD source manifests required');
  await mongoose.connect(uri, {});
  try {
    const orders = await OrderModel.collection.find({}).toArray();
    const items = await OrderItemModel.collection.find({}).toArray();
    const order = orders.find(o => String(o._id) === ORDER); assert(order && order.orderStatus === 'FINISH', 'Known finished order missing/status changed');
    const affected = items.filter(i => String(i.orderId) === ORDER); assert(affected.length === 4 && affected.every(i => SNAPSHOTS[String(i._id)] && i.itemQuantity === 1), 'Known four snapshot identities/quantities changed');
    const productIds = affected.map(i => i.productId);
    const products = await ProductModel.collection.find({ _id: { $in: productIds } }).toArray();
    const plan = affected.map(item => {
      const product = products.find(p => String(p._id) === String(item.productId));
      assert(product && product.productDesc?.includes('[FITZONE CATALOG 2026]'), 'Item product is not requested catalog data');
      const old = oldPrices.find(p => p.name === product.productName);
      const usd = usdPrices.find(p => p.name === product.productName);
      assert(old && usd && old.price === SNAPSHOTS[String(item._id)] && product.productPrice === usd.price, 'Exact old snapshot/source USD/current product mismatch');
      assert(item.itemPrice === old.price || item.itemPrice === usd.price, 'Unexpected historical price; refusing conversion');
      return { item, usd: usd.price, productName: product.productName };
    });
    const subtotalCents = plan.reduce((sum, entry) => sum + cents(entry.usd) * entry.item.itemQuantity, 0);
    const deliveryCents = subtotalCents < 10000 ? 500 : 0;
    const total = (subtotalCents + deliveryCents) / 100;
    const alreadyApplied = plan.every(p => p.item.itemPrice === p.usd);
    assert(alreadyApplied ? cents(order.orderTotal) === cents(total) && cents(order.orderDelivery) === deliveryCents : plan.every(p => p.item.itemPrice === SNAPSHOTS[String(p.item._id)]) && order.orderTotal === 2795000 && order.orderDelivery === 0, 'Mixed or unexpected order state; refusing conversion');
    const revenue = orders.filter(o => o.orderStatus === 'FINISH').reduce((sum, o) => sum + (String(o._id) === ORDER ? cents(total) : cents(o.orderTotal)), 0) / 100;
    console.info(JSON.stringify({ mode: process.argv.includes('--apply') ? 'apply' : 'dry-run', alreadyApplied, order: ORDER, oldTotal: order.orderTotal, usdTotal: total, delivery: deliveryCents / 100, resultingRevenue: revenue, items: plan.map(p => ({ product: p.productName, oldPrice: p.item.itemPrice, usdPrice: p.usd })) }, null, 2));
    if (!process.argv.includes('--apply') || alreadyApplied) return;
    fs.writeFileSync(arg('--backup'), JSON.stringify({ format: 'fitzone-exact-order-currency-backup-v1', database: 'Fitzone', createdAt: new Date(), orders, orderItems: items }, null, 2), { mode: 0o600, flag: 'wx' });
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        for (const p of plan) {
          const result = await OrderItemModel.updateOne({ _id: p.item._id, orderId: order._id, productId: p.item.productId, itemQuantity: 1, itemPrice: SNAPSHOTS[String(p.item._id)] }, { $set: { itemPrice: p.usd } }, { session, runValidators: true });
          assert(result.matchedCount === 1, 'Item changed concurrently');
        }
        const result = await OrderModel.updateOne({ _id: order._id, orderStatus: 'FINISH', orderTotal: 2795000, orderDelivery: 0 }, { $set: { orderTotal: total, orderDelivery: deliveryCents / 100 } }, { session, runValidators: true });
        assert(result.matchedCount === 1, 'Order changed concurrently');
      });
    } finally { await session.endSession(); }
    const afterOrders = await OrderModel.collection.find({}).toArray();
    const afterItems = await OrderItemModel.collection.find({}).toArray();
    assert(afterOrders.length === orders.length && afterItems.length === items.length, 'Order/item counts changed');
    for (const original of orders.filter(o => String(o._id) !== ORDER)) assert(JSON.stringify(afterOrders.find(o => String(o._id) === String(original._id))) === JSON.stringify(original), 'Unrelated order changed');
    for (const original of items.filter(i => String(i.orderId) !== ORDER)) assert(JSON.stringify(afterItems.find(i => String(i._id) === String(original._id))) === JSON.stringify(original), 'Unrelated snapshot changed');
    assert(afterOrders.find(o => String(o._id) === ORDER)?.orderTotal === total && plan.every(p => afterItems.find(i => String(i._id) === String(p.item._id))?.itemPrice === p.usd), 'Saved USD verification failed');
    console.info(JSON.stringify({ completed: true, affectedOrders: 1, affectedItems: 4, usdTotal: total, totalRevenue: revenue, preservedOtherOrdersAndItems: true }, null, 2));
  } finally { await mongoose.disconnect(); }
}
run().catch(async (e: unknown) => { console.error(e instanceof Error ? e.message : 'Order currency correction failed'); if (mongoose.connection.readyState !== 0) await mongoose.disconnect(); process.exitCode = 1; });
