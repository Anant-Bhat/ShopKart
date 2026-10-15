import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import express from 'express';
import { api } from '../server/api.js';
import { connect, disconnect } from '../server/database.js';
import { seed } from '../server/seed.js';
import { Product, User, Order } from '../server/models.js';

let directory, server, url, admin, alice, bob;
const shipping = {
  name: 'Test Buyer',
  phone: '9000000000',
  address: 'Demo street',
  city: 'Bengaluru',
  pin: '560001',
};
const password = 'OnlyA.Test123';
const item = {
  name: 'Test headphones',
  description: 'Demo product',
  category: 'Audio',
  image: '0',
  price: 200,
  stock: 1,
};

async function call(method, path, token, body, expected = 200) {
  const res = await fetch(url + path, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-ShopKart': '1', Cookie: token || '' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = res.status === 204 ? null : await res.json();
  if (expected) assert.equal(res.status, expected, path + ': ' + JSON.stringify(data));
  return { data, status: res.status, cookie: res.headers.get('set-cookie')?.split(';')[0] };
}

before(
  async () => {
    directory = await mkdtemp(join(tmpdir(), 'shopkart-check-'));
    await connect(null, directory, 27180); // never use the user's database
    await seed('admin@example.org', password);
    server = express()
      .use('/api', api('local-test-signing-secret-only-for-tests'))
      .listen(0, '127.0.0.1');
    await once(server, 'listening');
    url = 'http://127.0.0.1:' + server.address().port + '/api';
  },
  { timeout: 300000 },
);

after(async () => {
  server?.close();
  await disconnect();
  if (directory) await rm(directory, { recursive: true, force: true });
});

test('Registration, password hashing and role checks', async () => {
  const account = { email: 'alice@example.org', password, name: 'Alice', role: 'admin' };
  const result = await call('POST', '/auth/register', null, account, 201);
  alice = result.cookie;
  assert.equal(result.data.role, 'customer');
  assert.equal(result.data.password, undefined);
  const stored = await User.findOne({ email: account.email }).select('+password');
  assert.match(stored.password, /^\$2/);
  await call('POST', '/auth/register', null, account, 409);
  await call('POST', '/auth/login', null, { ...account, password: 'wrongPassword' }, 401);
  bob = (await call('POST', '/auth/register', null, { ...account, email: 'bob@example.org' }, 201))
    .cookie;
  admin = (await call('POST', '/auth/login', null, { email: 'admin@example.org', password }))
    .cookie;
  await call('GET', '/cart', null, null, 401);
  await call('GET', '/cart', admin, null, 403);
  await call('GET', '/admin/orders', alice, null, 403);
  await call('POST', '/admin/products', alice, item, 403);
  await call('GET', '/orders', alice + 'broken', null, 401);
});

test('Admin CRUD, invalid stock and conflicting edits', async () => {
  await call('POST', '/admin/products', admin, { ...item, stock: -1 }, 400);
  const { data: p } = await call('POST', '/admin/products', admin, item, 201);
  const path = '/admin/products/' + p._id;
  const edit = { ...item, stock: 3, version: p.__v };
  const { data: updated } = await call('PUT', path, admin, edit);
  assert.equal(updated.stock, 3);
  await call('PUT', path, admin, edit, 409);
  await call('DELETE', path, admin, { version: updated.__v }, 204);
  const {
    data: { products },
  } = await call('GET', '/products');
  assert.equal(products.length, 9);
  assert.ok(products.every((x) => x._id !== p._id));
});

async function change(token, id, quantity, expected = 200) {
  const {
    data: { version },
  } = await call('GET', '/cart', token);
  return (await call('PUT', '/cart/' + id, token, { quantity, version }, expected)).data;
}

test('Multi-item stock shortage and changed quotes roll back the entire checkout', async () => {
  const a = await Product.create({ ...item, stock: 3 });
  const b = await Product.create(item);
  await change(alice, a.id, 4, 409);
  await change(alice, a.id, 1);
  await change(alice, a.id, 2);
  const cart = await change(alice, b.id, 1);
  const body = { shipping, version: cart.version, quote: { [a.id]: 200, [b.id]: 1 } };
  await call('POST', '/orders', alice, body, 409);
  assert.equal((await Product.findById(a.id)).stock, 3);
  body.quote[b.id] = 200;
  await Product.updateOne({ _id: b.id }, { stock: 0 });
  await call('POST', '/orders', alice, body, 409);
  assert.equal((await Product.findById(a.id)).stock, 3);
  assert.equal(await Order.countDocuments(), 0);
  await change(alice, a.id, 0);
  await change(alice, b.id, 0);
});

test('Only one checkout can buy the last unit, and cancellation restores it once', async () => {
  const p = await Product.create(item);
  const buy = async (token) => {
    const cart = await change(token, p.id, 1);
    return call(
      'POST',
      '/orders',
      token,
      { shipping, version: cart.version, quote: { [p.id]: 200 }, total: 1 },
      null,
    );
  };
  const results = await Promise.all([buy(alice), buy(bob)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  const order = results.find((r) => r.status === 201).data;
  const [winner, loser] = results[0].status === 201 ? [alice, bob] : [bob, alice];
  assert.equal(order.total, 200);
  assert.equal((await Product.findById(p.id)).stock, 0);
  assert.equal((await call('GET', '/cart', winner)).data.items.length, 0);
  assert.equal((await call('GET', '/cart', loser)).data.items.length, 1);
  assert.equal((await call('GET', '/orders', loser)).data.length, 0);
  assert.equal((await call('GET', '/admin/orders', admin)).data.length, 1);
  const path = '/admin/orders/' + order._id;
  await call('PATCH', path, winner, { status: 'Packed' }, 403);
  await call('PATCH', path, admin, { status: 'Delivered' }, 409);
  await call('PATCH', path, admin, { status: 'Packed' });
  await call('PATCH', path, admin, { status: 'Cancelled' });
  await call('PATCH', path, admin, { status: 'Cancelled' }, 409);
  assert.equal((await Product.findById(p.id)).stock, 1);
  await change(loser, p.id, 0);
});

test('Duplicate submission, delivery workflow and archived order snapshots', async () => {
  const p = await Product.create({ ...item, stock: 5 });
  const cart = await change(bob, p.id, 2);
  const body = { shipping, version: cart.version, quote: { [p.id]: 200 } };
  const { data: order } = await call('POST', '/orders', bob, body, 201);
  await call('POST', '/orders', bob, body, 409);
  assert.equal((await Product.findById(p.id)).stock, 3);
  await Product.updateOne({ _id: p.id }, { price: 350, active: false });
  for (const status of ['Packed', 'Shipped', 'Delivered']) {
    const { data } = await call('PATCH', '/admin/orders/' + order._id, admin, { status });
    assert.equal(data.status, status);
    assert.equal(data.total, 400);
    assert.equal(data.items[0].price, 200);
  }
  await call('PATCH', '/admin/orders/' + order._id, admin, { status: 'Cancelled' }, 409);
  await call('POST', '/auth/logout', bob, {}, 204);
});
