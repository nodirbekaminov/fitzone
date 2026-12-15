const path = require('node:path');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const root = path.resolve(__dirname, '..');
require(path.join(root, 'node_modules/ts-node')).register({ project: path.join(root, 'tsconfig.json') });
process.env.SECRET_TOKEN = 'fitzone-isolated-unit-test-secret';
const mongoose = require(path.join(root, 'node_modules/mongoose'));
const bcrypt = require(path.join(root, 'node_modules/bcryptjs'));
const load = file => require(path.join(root, 'src', file)).default;
const Member = load('schemas/Member.model');
const Product = load('schemas/Product.model');
const Order = load('schemas/Order.model');
const OrderItem = load('schemas/OrderItem.model');
const MembershipService = load('models/Membership.service');
const MemberService = load('models/Member.service');
const OrderService = load('models/Order.service');
const AdminService = load('models/Admin.service');
const AuthService = load('models/Auth.service');
const membershipController = load('controllers/membership.controller');
const adminController = load('controllers/admin.controller');
const id = () => new mongoose.Types.ObjectId();
const actor = () => ({ _id: id(), memberType: 'USER', memberStatus: 'ACTIVE' });
const query = value => ({ select() { return this; }, lean() { return this; }, exec: async () => typeof value === 'function' ? value() : value });
const response = () => ({ code: 0, body: null, location: '', status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; }, redirect(location) { this.location = location; } });

test('membership uses canonical plans, isolates members, and handles concurrent/repeated clicks', async t => {
  const a = actor(), b = actor();
  const rows = new Map([[String(a._id), { ...a }], [String(b._id), { ...b }]]);
  let writes = 0;
  t.mock.method(Member, 'findOne', filter => query(() => {
    const row = rows.get(String(filter._id));
    assert.equal(filter.memberType, 'USER');
    assert.equal(filter.memberStatus, 'ACTIVE');
    return row ? structuredClone(row) : null;
  }));
  t.mock.method(Member, 'findOneAndUpdate', (filter, update, options) => query(() => {
    const row = rows.get(String(filter._id));
    if (!row) return null;
    const previous = filter['memberMembership.paymentReference'];
    if (previous ? row.memberMembership?.paymentReference !== previous : row.memberMembership != null) return null;
    assert.equal(options.runValidators, true);
    writes += 1;
    row.memberMembership = structuredClone(update.$set.memberMembership);
    return structuredClone(row);
  }));
  const service = new MembershipService();
  assert.equal(await service.getMembership(a), null);
  const results = await Promise.all(Array.from({ length: 8 }, () => service.activateTestMembership(a, 'unlimited')));
  assert.equal(writes, 1);
  assert.equal(new Set(results.map(m => m.paymentReference)).size, 1);
  const membership = results[0];
  assert.equal(membership.price, 49);
  assert.equal(membership.planName, 'Unlimited');
  assert.equal(membership.currency, 'USD');
  assert.equal(membership.paymentMethod, 'TEST');
  assert.equal(membership.expiresAt - membership.startedAt, 30 * 24 * 60 * 60 * 1000);
  assert.deepEqual(await service.activateTestMembership(a, 'unlimited'), membership);
  assert.equal(await service.getMembership(b), null);
  assert.equal((await service.activateTestMembership(b, 'performance')).price, 79);
  rows.get(String(a._id)).memberMembership.expiresAt = new Date(Date.now() - 1);
  assert.equal(await service.getMembership(a), null);
  assert.notEqual((await service.activateTestMembership(a, 'unlimited')).paymentReference, membership.paymentReference);
  assert.equal((await service.activateTestMembership(a, 'starter')).price, 29);
  for (const invalid of [undefined, null, {}, 49, '__proto__', 'missing']) {
    await assert.rejects(() => service.activateTestMembership(a, invalid), e => e.code === 400);
  }
});

test('membership requires authentication and stays hidden from public member queries/signup', async t => {
  const projection = Member.find({});
  projection._applyPaths();
  assert.equal(projection.projection().memberMembership, 0);
  assert.equal(projection.projection().memberPassword, 0);
  for (const handler of ['getMembership', 'activateTestMembership']) {
    const res = response();
    await membershipController[handler]({ body: { planId: 'unlimited' } }, res);
    assert.equal(res.code, 401);
  }
  let saved;
  t.mock.method(Member, 'create', async input => { saved = input; return { memberPassword: '', toJSON: () => input }; });
  await new MemberService().signup({ memberNick: 'Unit', memberPhone: 'unit', memberPassword: 'test-only', memberMembership: { planId: 'unlimited' }, 'memberMembership.planId': 'performance' });
  assert.equal(Object.keys(saved).some(k => k.startsWith('memberMembership')), false);
  assert.equal(saved.memberType, 'USER');
});

test('checkout ignores stale client prices and rejects invalid/duplicate stock quantities', async t => {
  const productId = id(), member = actor();
  let price = 64.99, available = true, savedOrder, savedItems, writes = 0;
  t.mock.method(Product, 'find', filter => { assert.equal(filter.productStatus, 'PROCESS'); return query(() => available ? [{ _id: productId, productPrice: price, productLeftCount: 3 }] : []); });
  t.mock.method(Order, 'create', async input => { writes += 1; savedOrder = input; return { ...input, _id: id() }; });
  t.mock.method(OrderItem, 'insertMany', async input => { savedItems = input; return input; });
  const service = new OrderService();
  const item = { productId, itemPrice: 845000, itemQuantity: 1 };
  await service.createOrder(member, [item]);
  assert.equal(savedItems[0].itemPrice, 64.99);
  assert.equal(savedOrder.orderTotal, 69.99);
  assert.equal(savedOrder.orderDelivery, 5);
  for (const quantity of [0, -1, 1.5]) await assert.rejects(() => service.createOrder(member, [{ ...item, itemQuantity: quantity }]), e => e.code === 400);
  await assert.rejects(() => service.createOrder(member, [{ ...item, itemQuantity: 2 }, { ...item, itemQuantity: 2 }]), e => e.code === 400);
  assert.equal(writes, 1);
  available = false;
  await assert.rejects(() => service.createOrder(member, [item]), e => e.code === 400);
  available = true;
  price = 49.99;
  await service.createOrder(member, [{ ...item, itemQuantity: 2 }]);
  assert.equal(savedOrder.orderTotal, 104.98);
  price = 50;
  await service.createOrder(member, [{ ...item, itemQuantity: 2 }]);
  assert.equal(savedOrder.orderTotal, 100);
  assert.equal(savedOrder.orderDelivery, 0);
  await assert.rejects(() => service.createOrder({ ...member, memberType: 'ADMIN' }, [item]), e => e.code === 403);
});

test('order updates enforce ownership, allowed transitions, and exactly one points award', async t => {
  const member = actor(), orderId = id();
  let row = { _id: orderId, memberId: member._id, orderStatus: 'PAUSE' }, points = 0, writes = 0;
  t.mock.method(Order, 'findOne', filter => query(() => String(filter.memberId) === String(row.memberId) ? { ...row } : null));
  t.mock.method(Order, 'findOneAndUpdate', (filter, update, options) => query(() => {
    assert.equal(options.runValidators, true);
    if (filter.orderStatus !== row.orderStatus) return null;
    row.orderStatus = update.orderStatus;
    writes += 1;
    return { ...row };
  }));
  t.mock.method(MemberService.prototype, 'addUserPoint', async (_member, point) => { points += point; });
  const service = new OrderService(), input = { orderId: String(orderId), orderStatus: 'PROCESS' };
  await Promise.all(Array.from({ length: 5 }, () => service.updateOrder(member, input)));
  assert.equal(points, 1);
  assert.equal(writes, 1);
  await assert.rejects(() => service.updateOrder(actor(), input), e => e.code === 404);
  for (const status of ['PAUSE', 'DELETE', 'INVALID']) await assert.rejects(() => service.updateOrder(member, { ...input, orderStatus: status }), e => e.code === 400);
  await service.updateOrder(member, { ...input, orderStatus: 'FINISH' });
  await assert.rejects(() => service.updateOrder(member, input), e => e.code === 400);
  assert.equal((await service.updateOrder(member, { ...input, orderStatus: 'FINISH' })).orderStatus, 'FINISH');
  await assert.rejects(() => service.updateOrder(member, { orderId: 'bad', orderStatus: 'PROCESS' }), e => e.code === 400);
  row = { ...row, orderStatus: 'PAUSE' };
  await service.updateOrder(member, { ...input, orderStatus: 'DELETE' });
  await assert.rejects(() => service.updateOrder(member, input), e => e.code === 400);
  assert.equal(points, 1);
});

test('dashboard shares use total orders and revenue includes only finished orders', async t => {
  let empty = false;
  t.mock.method(Member, 'countDocuments', filter => { assert.equal(filter.memberType, 'USER'); assert.deepEqual(filter.memberStatus, { $ne: 'DELETE' }); return query(37); });
  t.mock.method(Product, 'countDocuments', filter => { assert.deepEqual(filter.productStatus, { $ne: 'DELETE' }); return query(70); });
  t.mock.method(Order, 'countDocuments', filter => { assert.deepEqual(filter.orderStatus, { $ne: 'DELETE' }); return query(() => empty ? 0 : 4); });
  t.mock.method(Order, 'aggregate', pipeline => query(() => {
    if (pipeline[1].$group._id === '$orderStatus') return empty ? [] : [{ _id: 'PAUSE', count: 1 }, { _id: 'PROCESS', count: 1 }, { _id: 'FINISH', count: 2 }];
    assert.equal(pipeline[0].$match.orderStatus, 'FINISH');
    return empty ? [] : [{ totalRevenue: 237.96 }];
  }));
  const service = new AdminService();
  let stats = await service.getDashboardStats();
  assert.deepEqual(stats.orderStatusBreakdown.map(s => s.percent), [25, 25, 50]);
  assert.equal(stats.totalRevenue, 237.96);
  empty = true;
  stats = await service.getDashboardStats();
  assert.deepEqual(stats.orderStatusBreakdown.map(s => s.percent), [0, 0, 0]);
  assert.equal(stats.totalRevenue, 0);
});

test('JWT authentication rechecks the current active identity and hides private fields', async t => {
  t.mock.method(console, 'error', () => {});
  const member = actor();
  let current = { ...member, memberNick: 'Updated' };
  t.mock.method(Member, 'findOne', filter => { assert.equal(filter.memberStatus, 'ACTIVE'); assert.deepEqual(filter.memberType.$in, ['USER', 'ADMIN']); return query(() => current); });
  const service = new AuthService();
  const token = await service.createToken({ ...member, memberNick: 'Old', memberPassword: 'must-not-leak' });
  assert.equal(require(path.join(root, 'node_modules/jsonwebtoken')).decode(token).memberPassword, undefined);
  assert.equal((await service.checkAuth(token)).memberNick, 'Updated');
  current = null;
  await assert.rejects(() => service.checkAuth(token), e => e.code === 401);
  await assert.rejects(() => service.checkAuth('invalid-token'), e => e.code === 401);
});

test('admin login requires an active ADMIN and stale USER sessions cannot view admin statistics', async t => {
  t.mock.method(console, 'log', () => {});
  let found = false;
  const admin = { _id: id(), memberType: 'ADMIN', memberStatus: 'ACTIVE', memberPassword: bcrypt.hashSync('test-only', 4) };
  t.mock.method(Member, 'findOne', filter => { assert.equal(filter.memberType, 'ADMIN'); assert.equal(filter.memberStatus, 'ACTIVE'); return query(() => found ? admin : null); });
  t.mock.method(Member, 'findById', () => query(admin));
  const service = new MemberService();
  await assert.rejects(() => service.processLogin({ memberNick: 'Unit', memberPassword: 'test-only' }), e => e.code === 404);
  found = true;
  assert.equal((await service.processLogin({ memberNick: 'Unit', memberPassword: 'test-only' })).memberType, 'ADMIN');
  t.mock.method(AdminService.prototype, 'getDashboardStats', () => { throw new Error('Must not fetch stats for USER session'); });
  const res = response();
  await adminController.goHome({ session: { member: actor() } }, res);
  assert.equal(res.location, '/admin/login');
});
