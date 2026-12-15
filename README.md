# FitZone backend

Node.js, Express, TypeScript and MongoDB API with an EJS admin panel.

## Local setup

Use Node.js 20 or newer and a running MongoDB instance (local MongoDB or your own Atlas development database).

```sh
npm install
cp .env.example .env
```

Edit `.env` with your development MongoDB URL and two different random secrets. Keep `.env` out of Git. The example uses the separate `fitzone_dev` database and port `7007`.

```sh
npm run seed:dev -- --confirm-dev-seed
npm run start:dev
```

The API and admin panel are available at `http://localhost:7007` and `http://localhost:7007/admin`. Start the React frontend separately with `REACT_APP_API_URL=http://localhost:7007`.

## Demo catalog and accounts

The optional development seed creates 70 USD products (10 in each of seven categories) and 30 synthetic users with short English names. The JPEG files under `uploads/products/catalog/` and `uploads/members/catalog/` must be present. Records store local image paths; photo source URLs in the JSON manifests are provenance only.

Use a seeded username such as `Olivia`, `Emma`, `James` or `Leo` with password `FitZoneDemo!2026`. These credentials apply only to accounts created by this development seed. They do not reset passwords in the existing live demo database.

Seeding requires a database name containing a separate `dev` component, such as `fitzone_dev`, plus the explicit confirmation flag. Reruns preserve existing demo passwords, membership state, stock and points. Non-demo name or phone collisions stop the seed before writes. Use a fresh development database when trying this catalog for the first time.

Create the first administrator through `/admin/signup` using your own credentials and a profile image. Demo members have USER permissions and cannot sign in to the admin panel.

## Validation

```sh
npm run build
npm test
```

The test suite exercises mocked models without modifying your MongoDB data. `npm run build` checks and compiles TypeScript to `dist`; `npm start` starts the TypeScript server using the installed development tools.

## Membership test payments

Signed-in members can activate Starter ($29), Unlimited ($49) or Performance ($79) for 30 days using a clearly marked test payment. No card information or real money is processed. The plan persists for the member and appears under My Orders → Membership plans. Repeating the same active plan does not extend its expiry. Test memberships do not add product orders or revenue.

The scripts `seed-catalog.ts`, `refresh-catalog.ts` and `fix-order-currency.ts` are guarded, one-time corrections for the existing demo database. They are not part of fresh setup; use `seed:dev` instead. Do not change their target guards to run them against another database.

Uploads outside the bundled catalog directories are runtime user uploads and remain ignored by Git. Back up your own MongoDB database and runtime uploads separately when moving an existing installation.
