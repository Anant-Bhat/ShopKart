import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const id = Schema.Types.ObjectId;
const options = { timestamps: true, optimisticConcurrency: true };

export const categories = ['Audio', 'Bags', 'Electronics', 'Lifestyle'];
export const transitions = {
  Placed: ['Packed', 'Cancelled'],
  Packed: ['Shipped', 'Cancelled'],
  Shipped: ['Delivered'],
  Delivered: [],
  Cancelled: [],
};

const productSchema = new Schema(
  {
    name: { type: String, required: true, maxlength: 80 },
    description: { type: String, required: true, maxlength: 700 },
    category: { type: String, enum: categories, required: true },
    price: { type: Number, min: 1, max: 10000000, required: true }, // whole INR
    stock: { type: Number, min: 0, required: true },
    image: { type: String, required: true },
    active: { type: Boolean, default: true },
    featured: { type: Boolean, default: false },
  },
  options,
);
productSchema.index({ active: 1, category: 1, price: 1 });

const cartLine = new Schema(
  {
    product: { type: id, ref: 'Product', required: true },
    quantity: { type: Number, min: 1, max: 20, required: true },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
    cart: [cartLine],
  },
  options,
);

const orderSchema = new Schema(
  {
    customer: { type: id, ref: 'User', required: true },
    email: String,
    shipping: { name: String, phone: String, address: String, city: String, pin: String },
    // Snapshot prices and names so later catalogue edits never change receipts.
    items: [
      new Schema(
        {
          product: id,
          name: String,
          image: String,
          price: Number,
          quantity: Number,
        },
        { _id: false },
      ),
    ],
    total: { type: Number, required: true },
    status: { type: String, enum: Object.keys(transitions), default: 'Placed' },
  },
  options,
);
orderSchema.index({ customer: 1, createdAt: -1 });
export const User = model('User', userSchema);
export const Product = model('Product', productSchema);
export const Order = model('Order', orderSchema);
