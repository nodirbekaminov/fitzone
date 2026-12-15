import dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';
import mongoose from 'mongoose';
import MemberModel from '../schemas/Member.model';
import ProductModel from '../schemas/Product.model';
import { MemberType } from '../libs/enums/member.enum';
import { ProductStatus } from '../libs/enums/product.enum';

dotenv.config();
const MARKER = '[FITZONE CATALOG 2026]';
const APPLY = process.argv.includes('--apply');
function assert(condition: unknown, message: string): asserts condition { if (!condition) throw new Error(message); }
function arg(name: string): string {
  const index = process.argv.indexOf(name);
  assert(index >= 0 && process.argv[index + 1] && !process.argv[index + 1].startsWith('--'), `Required option: ${name}`);
  return process.argv[index + 1];
}
function load<T>(file: string): T { return JSON.parse(fs.readFileSync(file, 'utf8')); }
function localImage(image: string): void {
  assert(image.startsWith('uploads/members/catalog/') && !image.includes('..'), 'Invalid local member image');
  const data = fs.readFileSync(path.resolve(process.cwd(), image));
  assert(data.length >= 1000 && data[0] === 255 && data[1] === 216 && data[2] === 255, `Invalid JPEG: ${image}`);
}
interface MemberRefresh { oldNick: string; memberNick: string; memberPhone: string; memberImage: string; memberDesc: string; portraitGender: 'women' | 'men'; }
interface ProductRefresh { name: string; price: number; currency: string; sourceVariantId: number; sourceVariantTitle: string; }
async function run(): Promise<void> {
  const uri = process.env.MONGO_URL;
  assert(uri, 'MONGO_URL is required');
  const target = new URL(uri);
  assert(target.hostname === arg('--expected-host') && target.pathname.replace(/^\//, '') === 'Fitzone', 'Exact Fitzone target host/database required');
  const members = load<MemberRefresh[]>(arg('--members'));
  const products = load<ProductRefresh[]>(arg('--products'));
  const steve = load<{ memberNick: string; memberImage: string }>(arg('--steve'));
  const jack = load<{ memberNick: string; memberImage: string }>(arg('--jack'));
  assert(members.length === 30 && products.length === 70, 'Expected exactly 30 users and 70 products');
  assert(new Set(members.map(m => m.memberNick)).size === 30 && new Set(members.map(m => m.memberPhone)).size === 30 && new Set(products.map(p => p.name)).size === 70, 'Duplicate manifest entries');
  assert(members.filter(m => m.portraitGender === 'women').length === 15 && members.filter(m => m.portraitGender === 'men').length === 15, 'Explicit 15 women / 15 men portrait mapping required');
  for (const member of members) {
    assert(/^[A-Z][a-z]{1,11}$/.test(member.memberNick) && member.memberDesc.includes(MARKER), 'Expected short English first name and demo marker');
    localImage(member.memberImage);
  }
  assert(/^steve$/i.test(steve.memberNick), 'Steve manifest mismatch');
  localImage(steve.memberImage);
  assert(/^jack$/i.test(jack.memberNick), 'Jack manifest mismatch');
  localImage(jack.memberImage);
  assert(products.every(p => Number.isFinite(p.price) && p.price > 0 && Math.round(p.price * 100) / 100 === p.price && p.currency === 'USD' && p.sourceVariantId && p.sourceVariantTitle), 'USD variant prices with provenance required');
  await mongoose.connect(uri, {});
  try {
    const priorMembers = await MemberModel.collection.find({}).toArray();
    const priorProducts = await ProductModel.collection.find({}).toArray();
    const pairs = members.map(member => {
      const matches = priorMembers.filter(m => m.memberPhone === member.memberPhone);
      assert(matches.length === 1, `Expected one existing account for ${member.memberNick}`);
      const original = matches[0];
      assert(original.memberType === MemberType.USER && original.memberDesc?.includes(MARKER) && [member.oldNick, member.memberNick].includes(original.memberNick), `Original demo account mismatch: ${member.memberNick}`);
      assert(!priorMembers.some(m => String(m._id) !== String(original._id) && m.memberNick.toLowerCase() === member.memberNick.toLowerCase()), `English name already belongs to another account: ${member.memberNick}`);
      return { member, original };
    });
    const productPairs = products.map(product => {
      const matches = priorProducts.filter(p => p.productName === product.name && p.productDesc?.includes(MARKER) && p.productStatus === ProductStatus.PROCESS);
      assert(matches.length === 1, `Expected one existing catalog product: ${product.name}`);
      return { product, original: matches[0] };
    });
    const steves = priorMembers.filter(m => /^steve$/i.test(m.memberNick) && m.memberType === MemberType.USER);
    assert(steves.length === 1, 'Expected exactly one existing Steve account');
    const jacks = priorMembers.filter(m => /^jack$/i.test(m.memberNick) && m.memberType === MemberType.USER);
    assert(jacks.length === 1, 'Expected exactly one existing Jack account');
    console.info(JSON.stringify({ mode: APPLY ? 'apply' : 'dry-run', usersToRename: pairs.filter(p => p.original.memberNick !== p.member.memberNick).length, portraitsToRefresh: 32, pricesToRefresh: productPairs.filter(p => p.original.productPrice !== p.product.price).length, currency: 'USD', totalMembers: priorMembers.length, totalProducts: priorProducts.length }, null, 2));
    if (!APPLY) return;
    const backup = arg('--backup');
    fs.writeFileSync(backup, JSON.stringify({ format: 'fitzone-catalog-refresh-backup-v1', database: 'Fitzone', createdAt: new Date(), products: priorProducts, members: priorMembers }, null, 2), { mode: 0o600, flag: 'wx' });
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        for (const { member, original } of pairs) {
          const result = await MemberModel.updateOne({ _id: original._id, memberPhone: member.memberPhone, memberNick: original.memberNick, memberType: MemberType.USER }, { $set: { memberNick: member.memberNick, memberImage: member.memberImage, memberDesc: member.memberDesc } }, { session, runValidators: true });
          assert(result.matchedCount === 1, 'Account changed concurrently; transaction cancelled');
        }
        for (const { product, original } of productPairs) {
          const result = await ProductModel.updateOne({ _id: original._id, productName: product.name, productStatus: ProductStatus.PROCESS }, { $set: { productPrice: product.price } }, { session, runValidators: true });
          assert(result.matchedCount === 1, 'Product changed concurrently; transaction cancelled');
        }
        const result = await MemberModel.updateOne({ _id: steves[0]._id, memberNick: steves[0].memberNick }, { $set: { memberImage: steve.memberImage } }, { session, runValidators: true });
        assert(result.matchedCount === 1, 'Steve account changed concurrently; transaction cancelled');
        const jackResult = await MemberModel.updateOne({ _id: jacks[0]._id, memberNick: jacks[0].memberNick }, { $set: { memberImage: jack.memberImage } }, { session, runValidators: true });
        assert(jackResult.matchedCount === 1, 'Jack account changed concurrently; transaction cancelled');
      });
    } finally { await session.endSession(); }
    const afterMembers = await MemberModel.collection.find({}).toArray();
    const afterProducts = await ProductModel.collection.find({}).toArray();
    assert(afterMembers.length === priorMembers.length && afterProducts.length === priorProducts.length, 'Unexpected collection count change');
    for (const { member, original } of pairs) {
      const saved = afterMembers.find(m => String(m._id) === String(original._id));
      assert(saved?.memberNick === member.memberNick && saved.memberImage === member.memberImage && saved.memberPhone === original.memberPhone && saved.memberPassword === original.memberPassword && saved.memberPoints === original.memberPoints, 'Account identity/password/points preservation failed');
    }
    for (const { product, original } of productPairs) {
      const saved = afterProducts.find(p => String(p._id) === String(original._id));
      assert(saved?.productPrice === product.price, 'USD price verification failed');
    }
    const allowedMembers = new Set([...pairs.map(p => String(p.original._id)), String(steves[0]._id), String(jacks[0]._id)]);
    for (const original of priorMembers.filter(m => !allowedMembers.has(String(m._id)))) {
      const saved = afterMembers.find(m => String(m._id) === String(original._id));
      assert(JSON.stringify(saved) === JSON.stringify(original), 'Unrelated original member changed');
    }
    assert(afterMembers.find(m => String(m._id) === String(steves[0]._id))?.memberImage === steve.memberImage, 'Steve portrait verification failed');
    assert(afterMembers.find(m => String(m._id) === String(jacks[0]._id))?.memberImage === jack.memberImage, 'Jack portrait verification failed');
    console.info(JSON.stringify({ completed: true, renamedUsers: 30, refreshedPortraits: 32, usdProducts: 70, preservedMemberIdsPasswordsPhonesPoints: true, backup }, null, 2));
  } finally { await mongoose.disconnect(); }
}
run().catch(async (error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Catalog refresh failed');
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  process.exitCode = 1;
});
