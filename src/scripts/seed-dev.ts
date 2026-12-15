import dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';
import * as bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { MemberStatus, MemberType } from '../libs/enums/member.enum';
import {
  ProductCollection,
  ProductSize,
  ProductStatus,
} from '../libs/enums/product.enum';
import MemberModel from '../schemas/Member.model';
import ProductModel from '../schemas/Product.model';

dotenv.config();

const CONFIRM_FLAG = '--confirm-dev-seed';
const DEMO_MARKER = '[FITZONE DEMO SEED]';
const DEMO_PASSWORD = 'FitZoneDemo!2026';
const projectRoot = path.resolve(__dirname, '../..');

interface CatalogProduct {
  name: string;
  collection: ProductCollection;
  price: number;
  stock: number;
  description: string;
  image: string;
  currency: string;
}

interface CatalogMember {
  memberNick: string;
  memberPhone: string;
  memberAddress: string;
  memberImage: string;
  memberPoints: number;
  portraitGender: 'women' | 'men';
}

function assert(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}

function loadCatalog<T>(filename: string): T[] {
  const value = JSON.parse(
    fs.readFileSync(path.join(__dirname, 'catalog', filename), 'utf8')
  );
  assert(Array.isArray(value), `Invalid catalog: ${filename}`);
  return value as T[];
}

function validateImage(image: string, kind: 'products' | 'members'): void {
  assert(
    typeof image === 'string' &&
      image.startsWith(`uploads/${kind}/catalog/`) &&
      !image.includes('..') &&
      !image.includes('\\'),
    `Expected a local catalog image for ${kind}`
  );
  const data = fs.readFileSync(path.join(projectRoot, image));
  assert(
    data.length >= 1000 &&
      data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff,
    `Missing or invalid JPEG: ${image}`
  );
}

function assertDevDatabase(uri: string): void {
  let databaseName: string;
  try {
    databaseName = new URL(uri).pathname.replace(/^\//, '').split('/')[0];
  } catch {
    throw new Error('MONGO_URL must be a valid MongoDB connection URI.');
  }
  assert(
    Boolean(databaseName) && /(^|[-_])dev($|[-_])/i.test(databaseName),
    `Refusing to seed database "${databaseName || '(not specified)'}". Use a development database such as fitzone_dev.`
  );
}

async function seed(): Promise<void> {
  assert(
    process.argv.includes(CONFIRM_FLAG),
    `Seeding is opt-in. Run "npm run seed:dev -- ${CONFIRM_FLAG}" only against a development database.`
  );
  const mongoUrl = process.env.MONGO_URL;
  assert(mongoUrl, 'MONGO_URL is required.');
  assertDevDatabase(mongoUrl);

  const products = loadCatalog<CatalogProduct>('products.json');
  const members = loadCatalog<CatalogMember>('members.json');
  assert(products.length === 70 && members.length === 30,
    'Expected exactly 70 products and 30 demo users.');
  assert(new Set(products.map((item) => item.name)).size === 70,
    'Duplicate product names in catalog.');
  assert(new Set(members.map((item) => item.memberNick)).size === 30 &&
    new Set(members.map((item) => item.memberPhone)).size === 30,
    'Duplicate member names or phones in catalog.');
  for (const collection of Object.values(ProductCollection)) {
    assert(products.filter((item) => item.collection === collection).length === 10,
      `Expected ten products in ${collection}.`);
  }
  assert(['women', 'men'].every((gender) =>
    members.filter((item) => item.portraitGender === gender).length === 15),
  'Explicit portrait mapping must contain 15 women and 15 men.');

  const demoProducts = products.map((item) => {
    assert(item.currency === 'USD' && Number.isFinite(item.price) &&
      item.price > 0 && Number.isInteger(item.stock) && item.stock > 0,
    `Invalid USD price or stock: ${item.name}`);
    validateImage(item.image, 'products');
    return {
      productName: item.name,
      productCollection: item.collection,
      productPrice: item.price,
      productLeftCount: item.stock,
      productSize: ProductSize.MEDIUM,
      productVolume: 1,
      productDesc: `${DEMO_MARKER} ${item.description}`,
      productImages: [item.image],
      productViews: 0,
      productStatus: ProductStatus.PROCESS,
    };
  });
  const demoMembers = members.map((item) => {
    assert(/^[A-Z][a-z]{1,11}$/.test(item.memberNick),
      'Expected a short English first name.');
    validateImage(item.memberImage, 'members');
    return {
      memberNick: item.memberNick,
      memberPhone: item.memberPhone,
      memberAddress: item.memberAddress,
      memberDesc: `${DEMO_MARKER} Synthetic local demo account.`,
      memberImage: item.memberImage,
      memberPoints: item.memberPoints,
      memberType: MemberType.USER,
      memberStatus: MemberStatus.ACTIVE,
    };
  });

  // Validate every record before connecting or writing any data.
  await Promise.all(demoProducts.map((item) => new ProductModel(item).validate()));
  await Promise.all(demoMembers.map((item) =>
    new MemberModel({ ...item, memberPassword: 'validation-only' }).validate()));

  await mongoose.connect(mongoUrl, {});
  try {
    const existingMembers = await MemberModel.find({
      $or: [
        { memberNick: { $in: demoMembers.map((item) => item.memberNick) } },
        { memberPhone: { $in: demoMembers.map((item) => item.memberPhone) } },
      ],
    }).select('memberNick memberPhone memberDesc memberType').lean().exec();
    assert(existingMembers.every((existing) => demoMembers.some((item) =>
      item.memberNick === existing.memberNick &&
      item.memberPhone === existing.memberPhone &&
      existing.memberType === MemberType.USER &&
      existing.memberDesc?.includes(DEMO_MARKER))),
    'A demo name or phone belongs to non-demo data. No data was changed.');

    const existingProducts = await ProductModel.find({
      productName: { $in: demoProducts.map((item) => item.productName) },
    }).select('productName productDesc productSize productVolume').lean().exec();
    assert(existingProducts.every((item) =>
      item.productDesc?.includes(DEMO_MARKER) &&
      item.productSize === ProductSize.MEDIUM && item.productVolume === 1),
    'A catalog name belongs to non-demo data. No data was changed.');

    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
    const insertedAt = new Date();
    // Insert-only updates make reruns resumable without resetting account state,
    // passwords, memberships, product stock, views, or historical order snapshots.
    await MemberModel.bulkWrite(demoMembers.map((item) => ({
      updateOne: {
        filter: { memberNick: item.memberNick },
        update: {
          $setOnInsert: {
            ...item,
            memberPassword: passwordHash,
            createdAt: insertedAt,
            updatedAt: insertedAt,
          },
        },
        upsert: true,
        timestamps: false,
      },
    })));
    await ProductModel.bulkWrite(demoProducts.map((item) => ({
      updateOne: {
        filter: { productName: item.productName },
        update: {
          $setOnInsert: { ...item, createdAt: insertedAt, updatedAt: insertedAt },
        },
        upsert: true,
        timestamps: false,
      },
    })));
    console.info(`Seeded 30 demo users and 70 USD products in ${mongoose.connection.name}.`);
  } finally {
    await mongoose.disconnect();
  }
}

seed().catch(async (error: unknown) => {
  console.error(`Development seed failed: ${error instanceof Error ? error.message : String(error)}`);
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  process.exitCode = 1;
});
