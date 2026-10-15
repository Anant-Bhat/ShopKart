import express from 'express';
import cookieParser from 'cookie-parser';
import { auth, access } from './auth.js';
import { Product, categories, transitions } from './models.js';
import { productInfo, check } from './validation.js';
import orders from './orders.js';

export function api(secret) {
  const router = express.Router();
  router.use(express.json({ limit: '24kb' }), cookieParser());
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method !== 'GET') {
      check(req.get('X-ShopKart') === '1', 403, 'Missing application header.');
      req.body ??= {};
    }
    next();
  });
  router.get('/products', async (req, res) => {
    const products = await Product.find({ active: true }).sort({ _id: 1 }).lean();
    res.json({ products, categories, transitions });
  });

  router.use(auth(secret));
  const admin = access('admin');
  router.post('/admin/products', admin, async (req, res) => {
    res.status(201).json(await Product.create(productInfo(req.body)));
  });

  async function currentProduct(req) {
    const product = await Product.findOne({ _id: req.params.id, active: true });
    check(product, 404, 'Product not found.');
    check(
      product.__v === req.body.version,
      409,
      'Inventory changed. Reopen this item to see current stock.',
    );
    return product;
  }

  router.put('/admin/products/:id', admin, async (req, res) => {
    const product = await currentProduct(req);
    Object.assign(product, productInfo(req.body));
    res.json(await product.save());
  });
  router.delete('/admin/products/:id', admin, async (req, res) => {
    // Keep the reference for past orders and unavailable cart items.
    const product = await currentProduct(req);
    product.active = false;
    await product.save();
    res.sendStatus(204);
  });
  router.use(orders);
  router.use((req, res) => res.status(404).json({ message: 'Route not found.' }));
  router.use((err, req, res, next) => {
    if (err.code === 11000)
      return res.status(409).json({ message: 'This email is already registered.' });
    if (err.name === 'VersionError')
      return res.status(409).json({ message: 'Data changed. Refresh and retry.' });
    if (
      err.name === 'CastError' ||
      err.name === 'ValidationError' ||
      err.type === 'entity.parse.failed'
    )
      return res.status(400).json({ message: 'Check the submitted data.' });
    if (err.status >= 400 && err.status < 500)
      return res.status(err.status).json({ message: err.message });
    console.error(err.name, err.code);
    res.status(500).json({ message: 'Could not complete the request. Check the server terminal.' });
  });
  return router;
}
