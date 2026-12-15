import dotenv from 'dotenv';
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

const memberNames = [
  'Amina Karimova', 'Jasur Rakhimov', 'Malika Tursunova', 'Azizbek Ismoilov',
  'Madina Yusupova', 'Bekzod Abdullayev', 'Shahnoza Akbarova', 'Sardor Ergashev',
  'Dilnoza Sobirova', 'Kamron Aliyev', 'Sevara Qodirova', 'Bobur Mirzayev',
  'Nilufar Usmonova', 'Oybek Xasanov', 'Zarina Fayziyeva', 'Temur Nazarov',
  'Gulnoza Rahimova', 'Diyorbek Saidov', 'Mohira Oripova', 'Anvar Jo‘rayev',
  'Laylo Xolmatova', 'Farrux To‘xtayev', 'Shahzod Mamatqulov', 'Nodira Gʻaniyeva',
  'Umidjon Sattorov', 'Feruza Iskandarova', 'Akmaljon Eshonqulov', 'Maftuna Yo‘ldosheva',
  'Rustam Qobilov', 'Zuhra Sharipova',
];

// Demo portraits are deterministic URLs from Random User's public portrait set.
const demoMembers = memberNames.map((memberNick, index) => {
  const portraitNumber = index < 15 ? index + 1 : index - 14;
  const portraitGender = index < 15 ? 'women' : 'men';
  const phoneSuffix = String(index + 1).padStart(4, '0');
  const memberNickSlug = memberNick
    .toLowerCase()
    .replace(/[ʻʼ‘’']/g, '')
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.|\.$/g, '');

  return {
    memberNick: memberNickSlug,
    memberPhone: `+9980000${phoneSuffix}`,
    memberAddress: ['Tashkent', 'Samarkand', 'Bukhara', 'Fergana', 'Namangan'][index % 5],
    memberDesc: `${DEMO_MARKER} Synthetic demo account for local development. Display name: ${memberNick}.`,
    memberImage: `https://randomuser.me/api/portraits/${portraitGender}/${portraitNumber}.jpg`,
    memberPoints: (index * 17) % 251,
  };
});

const photo = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1000&q=85`;

// These Unsplash images are public photos shown on their Unsplash pages as free
// under the Unsplash License. Direct CDN URLs keep this seed self-contained.
const productPhotoSets: Record<string, string[]> = {
  equipment: [
    photo('photo-1775993703558-e7afab02b7bd'), // Dumbbell rack in a gym
    photo('flagged/photo-1564751960840-09e77c620391'), // Free gym workout image
    photo('photo-1704223523381-bb976da90793'), // Gym training photo
  ],
  nutrition: [
    photo('photo-1700911806226-05e1f2058390'), // Supplement bottle photo
    photo('photo-1704650311190-7eeb9c4f6e11'), // Protein and nutrition product
    photo('photo-1774935989990-5b46f7ad7f3e'), // Protein powder and scoop
  ],
  protein: [
    photo('photo-1774793476310-fd7d843184c5'), // Whey protein and shaker
    photo('photo-1704650311190-7eeb9c4f6e11'), // Whey protein container
    photo('photo-1693996045346-d0a9b9470909'), // Protein jar and scoop
  ],
  drinks: [
    photo('photo-1679224102107-4b3c7201de72'), // Water bottle close-up
    photo('photo-1700506844206-ec2f9e2a65cd'), // Water bottle product photo
    photo('photo-1679224102107-4b3c7201de72'),
  ],
  assorted: [
    photo('photo-1775993703558-e7afab02b7bd'),
    photo('photo-1679224102107-4b3c7201de72'),
    photo('photo-1700911806226-05e1f2058390'),
  ],
};

type ProductSeed = {
  name: string;
  collection: ProductCollection;
  price: number;
  stock: number;
  description: string;
  photoSet: keyof typeof productPhotoSets;
};

const productGroups: Array<{
  photoSet: ProductSeed['photoSet'];
  collection: ProductCollection;
  items: Array<[string, number, number, string]>;
}> = [
  {
    photoSet: 'equipment',
    collection: ProductCollection.EQUIPMENT,
    items: [
      ['Hex Dumbbell Pair 5 kg', 450000, 18, 'Durable rubber-coated pair for controlled strength sessions.'],
      ['Hex Dumbbell Pair 10 kg', 820000, 14, 'Balanced pair with a textured grip for home or studio training.'],
      ['Adjustable Kettlebell 12 kg', 690000, 9, 'Compact kettlebell for swings, squats, and conditioning.'],
      ['Olympic Barbell 20 kg', 2450000, 5, 'Olympic-size steel bar for compound lifts and rack training.'],
      ['Bumper Plate Pair 10 kg', 1150000, 8, 'Floor-friendly bumper plates for progressive barbell work.'],
      ['Adjustable Weight Bench', 1890000, 6, 'Multi-angle padded bench for presses, rows, and accessories.'],
      ['Resistance Band Set', 285000, 25, 'Five resistance levels for warm-ups, mobility, and strength work.'],
      ['Treadmill Runner 2.0', 12800000, 2, 'Foldable cardio treadmill with speed and incline controls.'],
      ['Indoor Cycling Bike', 8750000, 3, 'Quiet magnetic resistance bike for low-impact conditioning.'],
      ['Cable Jump Rope', 145000, 32, 'Adjustable speed rope with comfortable, fast-spinning handles.'],
    ],
  },
  {
    photoSet: 'nutrition',
    collection: ProductCollection.SUPPLEMENT,
    items: [
      ['Energy Bar Cocoa Almond', 28000, 80, 'Portable oat and almond snack for an active day.'],
      ['Protein Oat Bar Berry', 32000, 65, 'Berry-flavored oat bar for a convenient post-training snack.'],
      ['Electrolyte Tablets Citrus', 95000, 35, 'Dissolvable citrus tablets for workout hydration.'],
      ['Creatine Monohydrate 300 g', 215000, 24, 'Unflavored creatine monohydrate powder for daily use.'],
      ['Pre-Workout Citrus 250 g', 245000, 18, 'Citrus-flavored pre-training blend; follow package directions.'],
      ['Oat Energy Bites 6 Pack', 54000, 40, 'Ready-to-go oat bites with dates and seeds.'],
      ['Peanut Butter Fitness 500 g', 78000, 28, 'Smooth peanut butter for breakfast and snack recipes.'],
      ['Vitamin C 1000 mg', 68000, 42, 'Daily vitamin C supplement in an easy-to-store bottle.'],
      ['Magnesium Complex 60 Caps', 119000, 26, 'Magnesium supplement in a compact 60-capsule bottle.'],
      ['Omega-3 Softgels 60 Count', 139000, 20, 'Fish-oil softgels packaged for everyday convenience.'],
    ],
  },
  {
    photoSet: 'protein',
    collection: ProductCollection.PROTEIN,
    items: [
      ['Whey Protein Vanilla 900 g', 489000, 16, 'Vanilla whey powder with a scoop for simple shake preparation.'],
      ['Whey Protein Chocolate 900 g', 499000, 15, 'Chocolate whey powder for post-workout shakes.'],
      ['Whey Protein Strawberry 900 g', 505000, 12, 'Strawberry-flavored whey in a resealable tub.'],
      ['Whey Isolate Natural 750 g', 615000, 10, 'Unflavored whey isolate for mixing into shakes or recipes.'],
      ['Plant Protein Chocolate 700 g', 465000, 11, 'Plant-based protein blend with a chocolate flavor.'],
      ['Plant Protein Vanilla 700 g', 465000, 10, 'Plant-based vanilla protein powder for smoothies.'],
      ['Casein Protein Vanilla 900 g', 530000, 7, 'Slow-mixing vanilla casein powder for flexible meal planning.'],
      ['Protein Blend Cookies 1 kg', 559000, 8, 'Cookies-and-cream protein blend in a large resealable tub.'],
      ['Clear Whey Lemon 500 g', 425000, 13, 'Light lemon-flavored whey drink powder.'],
      ['Ready Protein Shake 330 ml', 39000, 48, 'Single-serve ready-to-drink protein shake.'],
    ],
  },
  {
    photoSet: 'drinks',
    collection: ProductCollection.OTHER,
    items: [
      ['Reusable Sport Bottle 750 ml', 89000, 45, 'Leak-resistant reusable training bottle with a wide mouth.'],
      ['Stainless Steel Bottle 600 ml', 185000, 22, 'Insulated steel bottle for cold drinks during training.'],
      ['Gym Shaker Bottle 700 ml', 69000, 40, 'Mixing bottle with a secure lid and removable shaker insert.'],
      ['Electrolyte Drink Orange 500 ml', 22000, 60, 'Ready-to-drink orange electrolyte beverage.'],
      ['Electrolyte Drink Berry 500 ml', 22000, 54, 'Berry hydration drink for training and everyday activity.'],
      ['Mineral Water 1 L', 9000, 100, 'Still mineral water in a portable one-liter bottle.'],
      ['Mineral Water 500 ml', 5000, 120, 'Convenient single-serve still mineral water.'],
      ['Sports Drink Lemon 500 ml', 18000, 70, 'Lemon-flavored sports beverage in a ready-to-drink bottle.'],
      ['Sports Drink Tropical 500 ml', 18000, 64, 'Tropical-flavored sports beverage for on-the-go hydration.'],
      ['Insulated Shaker 600 ml', 229000, 14, 'Double-wall shaker bottle designed to keep drinks cool.'],
    ],
  },
  {
    photoSet: 'assorted',
    collection: ProductCollection.ACCESSORY,
    items: [
      ['Training Gloves Pro', 125000, 20, 'Padded training gloves with adjustable wrist closures.'],
      ['Lifting Straps Cotton Pair', 65000, 30, 'Cotton lifting straps to support a secure bar grip.'],
      ['Knee Sleeves Pair Medium', 185000, 14, 'Stretch knee sleeves for warmth and comfortable movement.'],
      ['Wrist Wraps Pair', 92000, 21, 'Adjustable wrist wraps for supported strength training.'],
      ['Yoga Mat 6 mm', 245000, 18, 'Textured, non-slip mat for floor exercise and stretching.'],
      ['Foam Roller 45 cm', 175000, 15, 'Firm foam roller for warm-up and post-session mobility.'],
      ['Gym Towel Microfiber', 55000, 44, 'Quick-dry microfiber towel for workouts and travel.'],
      ['Training T-Shirt Black M', 195000, 12, 'Breathable short-sleeve training shirt in size medium.'],
      ['Sports Socks 3 Pack', 79000, 32, 'Three pairs of cushioned socks for active wear.'],
      ['Gym Bag 30 L', 395000, 9, 'Compact training duffel with separate shoe compartment.'],
    ],
  },
];

const demoProducts: ProductSeed[] = productGroups.flatMap((group) =>
  group.items.map(([name, price, stock, description]) => ({
    name: `Demo: ${name}`,
    collection: group.collection,
    price,
    stock,
    description: `${DEMO_MARKER} ${description}`,
    photoSet: group.photoSet,
  }))
);

if (demoMembers.length !== 30 || demoProducts.length !== 50) {
  throw new Error('The FitZone demo seed must contain exactly 30 users and 50 products.');
}

function assertDevDatabase(uri: string): void {
  let databaseName: string;
  try {
    databaseName = new URL(uri).pathname.replace(/^\//, '').split('/')[0];
  } catch {
    throw new Error('MONGO_URL must be a valid MongoDB connection URI.');
  }

  if (!databaseName || !/(^|[-_])dev($|[-_])/i.test(databaseName)) {
    throw new Error(
      `Refusing to seed database "${databaseName || '(not specified)'}". Use a database name ending in "_dev" (for example fitzone_dev).`
    );
  }
}

async function ensureNoDemoCollisions(): Promise<void> {
  const memberNicks = demoMembers.map(({ memberNick }) => memberNick);
  const memberPhones = demoMembers.map(({ memberPhone }) => memberPhone);
  const existingMembers = await MemberModel.find({
    $or: [
      { memberNick: { $in: memberNicks } },
      { memberPhone: { $in: memberPhones } },
    ],
  })
    .select('memberNick memberPhone memberDesc memberType')
    .lean()
    .exec();

  const unexpectedMember = existingMembers.find((member) => {
    const expected = demoMembers.find(
      (candidate) => candidate.memberNick === member.memberNick
    );
    return (
      !expected ||
      member.memberType !== MemberType.USER ||
      !member.memberDesc?.includes(DEMO_MARKER) ||
      expected.memberPhone !== member.memberPhone
    );
  });
  if (unexpectedMember)
    throw new Error(
      `A demo username or phone is already used by a non-demo member (${unexpectedMember.memberNick}). No data was changed.`
    );

  const productNames = demoProducts.map(({ name }) => name);
  const existingProducts = await ProductModel.find({
    productName: { $in: productNames },
  })
    .select('productName productDesc')
    .lean()
    .exec();
  const unexpectedProduct = existingProducts.find(
    (product) => !product.productDesc?.includes(DEMO_MARKER)
  );
  if (unexpectedProduct)
    throw new Error(
      `A demo product name is already used by non-demo data (${unexpectedProduct.productName}). No data was changed.`
    );
}

async function seed(): Promise<void> {
  if (!process.argv.includes(CONFIRM_FLAG)) {
    throw new Error(
      `Seeding is opt-in. Run "npm run seed:dev -- ${CONFIRM_FLAG}" only against a development database.`
    );
  }

  const mongoUrl = process.env.MONGO_URL;
  if (!mongoUrl) throw new Error('MONGO_URL is required.');
  assertDevDatabase(mongoUrl);

  await mongoose.connect(mongoUrl, {});
  try {
    await ensureNoDemoCollisions();

    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
    await MemberModel.bulkWrite(
      demoMembers.map((member) => ({
        updateOne: {
          filter: { memberNick: member.memberNick },
          update: {
            $set: {
              ...member,
              memberType: MemberType.USER,
              memberStatus: MemberStatus.ACTIVE,
              memberPassword: passwordHash,
            },
          },
          upsert: true,
        },
      }))
    );

    await ProductModel.bulkWrite(
      demoProducts.map((product, index) => ({
        updateOne: {
          filter: { productName: product.name },
          update: {
            $set: {
              productStatus: ProductStatus.PROCESS,
              productCollection: product.collection,
              productName: product.name,
              productPrice: product.price,
              productLeftCount: product.stock,
              productSize: ProductSize.MEDIUM,
              productVolume: 1,
              productDesc: product.description,
              productImages: [
                productPhotoSets[product.photoSet][index % productPhotoSets[product.photoSet].length],
              ],
              productViews: 0,
            },
          },
          upsert: true,
        },
      }))
    );

    console.info(
      `Seeded ${demoMembers.length} demo users and ${demoProducts.length} demo products in ${mongoose.connection.name}.`
    );
  } finally {
    await mongoose.disconnect();
  }
}

seed().catch(async (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Development seed failed: ${message}`);
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  process.exitCode = 1;
});
