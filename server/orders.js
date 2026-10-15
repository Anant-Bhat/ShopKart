import { Router } from 'express';
import mongoose from 'mongoose';
import { User, Product, Order, transitions } from './models.js';
import { check, shippingInfo } from './validation.js';
import { access } from './auth.js';

const router = Router();
const customer = access('customer');

async function readCart(user) {
  await user.populate('cart.product');
  return { version: user.__v, items: user.cart };
}

router.get('/cart', customer, async (req, res) => res.json(await readCart(req.user)));

router.put('/cart/:id', customer, async (req, res) => {
  const { quantity, version } = req.body;
  const user = req.user;
  check(user.__v === version, 409, 'Your cart changed. Review it and try again.');
  check(
    Number.isInteger(quantity) && quantity >= 0 && quantity <= 20,
    400,
    'Choose up to 20 units per item.',
  );
  const line = user.cart.find((x) => x.product.equals(req.params.id));
  if (!quantity) {
    if (line) user.cart.splice(user.cart.indexOf(line), 1);
  } else {
    const product = await Product.findOne({ _id: req.params.id, active: true });
    check(product && product.stock >= quantity, 409, 'Insufficient stock. Check your cart.');
    if (line) line.quantity = quantity;
    else {
      check(user.cart.length < 50, 400, 'The cart is limited to 50 different items.');
      user.cart.push({ product: product._id, quantity });
    }
  }
  await user.save();
  res.json(await readCart(user));
});

router.post('/orders', customer, async (req, res) => {
  const shipping = shippingInfo(req.body.shipping);
  const { version, quote } = req.body;
  const receipt = await mongoose.connection.transaction(async (session) => {
    // Re-read the cart inside the transaction on every retry.
    const buyer = await User.findById(req.user._id).session(session);
    check(
      buyer.cart.length && version === buyer.__v,
      409,
      'Cart changed or already checked out. Review your orders.',
    );
    const items = [];
    let total = 0;
    for (const line of buyer.cart) {
      const product = await Product.findOneAndUpdate(
        {
          _id: line.product,
          active: true,
          stock: { $gte: line.quantity },
        },
        { $inc: { stock: -line.quantity, __v: 1 } },
        { session, returnDocument: 'after' },
      );
      check(product, 409, 'An item is unavailable or short of stock. Review your cart.');
      // The client quote only detects changes. The database determines the amount.
      check(
        quote?.[product.id] === product.price,
        409,
        'A price changed. Please review the updated cart.',
      );
      total += product.price * line.quantity;
      items.push({
        product: product._id,
        name: product.name,
        image: product.image,
        price: product.price,
        quantity: line.quantity,
      });
    }
    const order = new Order({ customer: buyer._id, email: buyer.email, items, shipping, total });
    await order.save({ session });
    buyer.cart = [];
    await buyer.save({ session });
    return order;
  });
  res.status(201).json(receipt);
});

router.get('/orders', customer, async (req, res) => {
  res.json(await Order.find({ customer: req.user._id }).sort({ createdAt: -1 }));
});

router.get('/admin/orders', access('admin'), async (req, res) => {
  res.json(await Order.find().sort({ createdAt: -1 }));
});

router.patch('/admin/orders/:id', access('admin'), async (req, res) => {
  const { status } = req.body;
  const updated = await mongoose.connection.transaction(async (session) => {
    const order = await Order.findById(req.params.id).session(session);
    check(order, 404, 'Order not found.');
    check(
      transitions[order.status].includes(status),
      409,
      'Invalid status change. Refresh orders.',
    );
    if (status === 'Cancelled') {
      for (const item of order.items) {
        await Product.updateOne(
          { _id: item.product },
          { $inc: { stock: item.quantity, __v: 1 } },
          { session },
        );
      }
    }
    order.status = status;
    return order.save({ session });
  });
  res.json(updated);
});

export default router;
