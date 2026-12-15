import dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import * as bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import MemberModel from '../schemas/Member.model';
import ProductModel from '../schemas/Product.model';
import { ProductCollection, ProductSize, ProductStatus } from '../libs/enums/product.enum';
import { MemberStatus, MemberType } from '../libs/enums/member.enum';

dotenv.config();
const MARKER = '[FITZONE CATALOG 2026]';
const LEGACY_MARKER = '[FITZONE DEMO SEED]';
const APPLY = process.argv.includes('--apply');
function arg(name: string): string {
  const index = process.argv.indexOf(name);
  if (index < 0 || !process.argv[index + 1] || process.argv[index + 1].startsWith('--')) {
    throw new Error(`Required option: ${name}`);
  }
  return process.argv[index + 1];
}
function load<T>(file: string): T { return JSON.parse(fs.readFileSync(file, 'utf8')); }
function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
function localImage(image: string, kind: 'products' | 'members'): void {
  assert(typeof image === 'string' && image.startsWith(`uploads/${kind}/catalog/`) && !image.includes('..'), `Invalid local ${kind} image path`);
  const full = path.resolve(process.cwd(), image);
  const data = fs.readFileSync(full);
  assert(data.length >= 1000 && data[0] === 255 && data[1] === 216 && data[2] === 255, `Image must be a nonempty local JPEG: ${image}`);
}
interface CatalogProduct { name: string; collection: string; price: number; stock: number; description: string; image: string; }
interface CatalogMember { memberNick: string; memberPhone: string; memberAddress: string; memberDesc: string; memberImage: string; memberPoints: number; }
interface ReplaceProduct { _id: string; productName: string; }

async function run(): Promise<void> {
  const uri = process.env.MONGO_URL;
  assert(uri, 'MONGO_URL is required');
  const target = new URL(uri);
  assert(target.hostname === arg('--expected-host'), 'MongoDB host does not match the explicitly supplied target');
  assert(target.pathname.replace(/^\//, '') === 'Fitzone', 'This targeted seed is restricted to the Fitzone database');
  const products = load<CatalogProduct[]>(arg('--products'));
  const members = load<CatalogMember[]>(arg('--members'));
  const steve = load<{ memberNick: string; memberImage: string }>(arg('--steve'));
  const replace = load<ReplaceProduct[]>(arg('--replace-products'));
  assert(products.length === 70 && members.length === 30, 'Expected exactly 70 products and 30 users');
  assert(new Set(products.map(p => p.name)).size === 70, 'Duplicate product names');
  assert(new Set(members.map(m => m.memberNick)).size === 30 && new Set(members.map(m => m.memberPhone)).size === 30, 'Duplicate member nicknames or phones');
  for (const category of Object.values(ProductCollection)) {
    assert(products.filter(p => p.collection === category).length === 10, `Expected ten products in ${category}`);
  }
  assert(replace.length === 3 && new Set(replace.map(p => p._id)).size === 3, 'Exactly three distinct legacy product IDs must be supplied');
  assert(['CardioFix', 'Gantel', 'Sport Casal Man'].every(name => replace.some(p => p.productName === name)), 'Unexpected legacy product names');
  for (const item of replace) assert(mongoose.isValidObjectId(item._id), 'Invalid legacy product ID');
  for (const item of products) {
    localImage(item.image, 'products');
    assert(item.price > 0 && Number.isInteger(item.stock) && item.stock > 0, 'Invalid product price or stock');
    await new ProductModel({ productName: item.name, productCollection: item.collection, productPrice: item.price, productLeftCount: item.stock, productDesc: `${MARKER} ${item.description}`, productImages: [item.image], productSize: ProductSize.MEDIUM, productVolume: 1, productStatus: ProductStatus.PROCESS }).validate();
  }
  for (const item of members) {
    localImage(item.memberImage, 'members');
    assert(item.memberDesc.includes(MARKER), 'Demo user marker missing');
    await new MemberModel({ ...item, memberPassword: 'validation-only', memberType: MemberType.USER, memberStatus: MemberStatus.ACTIVE }).validate();
  }
  assert(steve.memberNick.toLowerCase() === 'steve', 'Steve manifest mismatch');
  localImage(steve.memberImage, 'members');

  await mongoose.connect(uri, {});
  try {
    assert(mongoose.connection.name === 'Fitzone', 'Connected database mismatch');
    const priorProducts = await ProductModel.collection.find({}).toArray();
    const priorMembers = await MemberModel.collection.find({}).toArray();
    for (const item of replace) {
      const existing = priorProducts.find(p => String(p._id) === item._id);
      assert(existing && existing.productName === item.productName, `Legacy product ID/name mismatch: ${item.productName}`);
    }
    for (const item of products) {
      const existing = priorProducts.find(p => p.productName === item.name);
      assert(!existing || existing.productDesc?.includes(MARKER), `Existing non-catalog product collision: ${item.name}`);
    }
    for (const item of members) {
      const collisions = priorMembers.filter(m => m.memberNick === item.memberNick || m.memberPhone === item.memberPhone);
      assert(collisions.every(m => m.memberNick === item.memberNick && m.memberPhone === item.memberPhone && m.memberType === MemberType.USER && m.memberDesc?.includes(MARKER)), `Existing member collision: ${item.memberNick}`);
    }
    const steves = priorMembers.filter(m => /^steve$/i.test(m.memberNick));
    assert(steves.length === 1 && steves[0].memberType === MemberType.USER, 'Expected exactly one existing USER named Steve');
    const legacyIds = priorProducts.filter(p => replace.some(r => r._id === String(p._id)) || p.productDesc?.includes(LEGACY_MARKER)).map(p => p._id);
    const newUsers = members.filter(item => !priorMembers.some(m => m.memberNick === item.memberNick)).length;
    console.info(JSON.stringify({ mode: APPLY ? 'apply' : 'dry-run', database: mongoose.connection.name, catalogProducts: products.length, usersToCreate: newUsers, existingCatalogUsers: 30 - newUsers, archiveProducts: legacyIds.length, steve: String(steves[0]._id), groups: Object.fromEntries(Object.values(ProductCollection).map(category => [category, products.filter(p => p.collection === category).length])) }, null, 2));
    if (!APPLY) return;

    const backup = arg('--backup');
    fs.writeFileSync(backup, JSON.stringify({ format: 'fitzone-catalog-backup-v1', createdAt: new Date(), database: 'Fitzone', products: priorProducts, members: priorMembers }, null, 2), { flag: 'wx', mode: 0o600 });
    const hashes = await Promise.all(members.map(() => bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10)));
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await ProductModel.updateMany({ _id: { $in: legacyIds } }, { $set: { productStatus: ProductStatus.DELETE } }, { session });
        for (const item of products) {
          await ProductModel.updateOne({ productName: item.name }, { $set: { productStatus: ProductStatus.PROCESS, productCollection: item.collection, productName: item.name, productPrice: item.price, productLeftCount: item.stock, productSize: ProductSize.MEDIUM, productVolume: 1, productDesc: `${MARKER} ${item.description}`, productImages: [item.image] }, $setOnInsert: { productViews: 0 } }, { session, upsert: true, runValidators: true });
        }
        for (const [index, item] of members.entries()) {
          await MemberModel.updateOne({ memberNick: item.memberNick }, { $setOnInsert: { memberNick: item.memberNick, memberPhone: item.memberPhone, memberAddress: item.memberAddress, memberDesc: item.memberDesc, memberImage: item.memberImage, memberPoints: item.memberPoints, memberType: MemberType.USER, memberStatus: MemberStatus.ACTIVE, memberPassword: hashes[index] } }, { session, upsert: true, runValidators: true });
        }
        await MemberModel.updateOne({ _id: steves[0]._id }, { $set: { memberImage: steve.memberImage } }, { session, runValidators: true });
      });
    } finally { await session.endSession(); }
    const savedProducts = await ProductModel.find({ productName: { $in: products.map(p => p.name) }, productStatus: ProductStatus.PROCESS }).lean().exec();
    const savedMembers = await MemberModel.find({ memberNick: { $in: members.map(m => m.memberNick) }, memberType: MemberType.USER }).lean().exec();
    assert(savedProducts.length === 70 && savedMembers.length === 30, 'Saved catalog/user counts mismatch');
    assert(await ProductModel.countDocuments({ _id: { $in: legacyIds }, productStatus: { $ne: ProductStatus.DELETE } }) === 0, 'Legacy archive verification failed');
    const savedSteve = await MemberModel.findById(steves[0]._id).lean().exec();
    assert(savedSteve?.memberImage === steve.memberImage, 'Steve photo verification failed');
    console.info(JSON.stringify({ completed: true, products: savedProducts.length, users: savedMembers.length, createdUsers: newUsers, backup, steveImage: savedSteve.memberImage }, null, 2));
  } finally { await mongoose.disconnect(); }
}
run().catch(async (error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Catalog seed failed');
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  process.exitCode = 1;
});
