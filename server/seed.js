import { Product, User, Order } from './models.js';
import bcrypt from 'bcryptjs';

const samples = [
  [
    'Aero Wireless Headphones',
    'Audio',
    3499,
    14,
    'Over-ear Bluetooth headphones in tangerine with soft cushions, an adjustable headband and up to 35 hours of playback.',
  ],
  [
    'Trail Daypack',
    'Bags',
    1899,
    8,
    'A 20 L sage canvas backpack for class or the commute. Includes a padded 14-inch laptop sleeve, side pockets and an easy-access front zip.',
  ],
  [
    'Focus Mini Camera',
    'Electronics',
    25999,
    4,
    'A compact mirrorless camera with a 24 MP sensor, manual controls and a 35 mm prime lens for everyday street photography.',
  ],
  [
    'Flow Insulated Bottle',
    'Lifestyle',
    799,
    21,
    'A 750 ml double-wall steel bottle in cobalt blue. A screw-top lid with a carrying loop makes it easy to take on the go.',
  ],
  [
    'Orbit Smartwatch',
    'Electronics',
    2999,
    7,
    'Track daily movement and workouts on a bright touch display with a comfortable ivory silicone band.',
  ],
  [
    'Type 68 Keyboard',
    'Electronics',
    3699,
    13,
    'A compact USB-C mechanical keyboard with tactile switches, warm white keycaps and a citrus accent key.',
  ],
  [
    'Echo Mini Speaker',
    'Audio',
    1499,
    3,
    'Palm-sized Bluetooth speaker with a woven charcoal shell, carrying strap and up to 12 hours of playback.',
  ],
  [
    'Halo Table Lamp',
    'Lifestyle',
    1299,
    10,
    'A rechargeable butter-yellow reading light with a dome shade and three brightness settings for your bedside or desk.',
  ],
  [
    'Loop Tech Pouch',
    'Bags',
    649,
    16,
    'A soft lavender organizer with a wraparound zipper and inner pockets for your cables, earbuds and charger.',
  ],
];

export async function seed(email, password) {
  await Promise.all([Product.init(), User.init(), Order.init()]);
  if (!(await Product.exists({}))) {
    await Product.insertMany(
      samples.map(([name, category, price, stock, description], i) => ({
        name,
        category,
        price,
        stock,
        description,
        image: String(i),
        featured: i === 0,
      })),
    );
  }
  const account = await User.findOne({ email });
  if (account && account.role !== 'admin')
    throw new Error('Choose another ADMIN_EMAIL. This email belongs to a customer.');
  if (!account) {
    await User.create({
      email,
      name: 'Store admin',
      role: 'admin',
      password: await bcrypt.hash(password, 12),
    });
  }
}
