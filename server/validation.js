import { categories } from './models.js';

export function check(ok, status, message) {
  if (!ok) throw Object.assign(new Error(message), { status });
}

export function field(value, label, max, min = 1) {
  check(
    typeof value === 'string' && value.trim().length >= min && value.trim().length <= max,
    400,
    label + ' must contain ' + min + '–' + max + ' characters.',
  );
  return value.trim();
}

export function credentials(body) {
  const email = field(body.email, 'Email', 254).toLowerCase();
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 400, 'Enter a valid email address.');
  const password = body.password;
  check(
    typeof password === 'string' && password.length >= 8 && Buffer.byteLength(password) <= 72,
    400,
    'Use a password of at least 8 characters and at most 72 bytes.',
  );
  return { email, password };
}

export function shippingInfo(input = {}) {
  const name = field(input?.name, 'Recipient name', 70, 2);
  const address = field(input.address, 'Street address', 200, 5);
  const city = field(input.city, 'City', 60, 2);
  const phone = field(input.phone, 'Phone', 10, 10);
  const pin = field(input.pin, 'PIN', 6, 6);
  check(
    /^[6-9]\d{9}$/.test(phone) && /^[1-9]\d{5}$/.test(pin),
    400,
    'Check your Indian mobile number and PIN code.',
  );
  return { name, address, city, phone, pin };
}

export function productInfo(body) {
  const { price, stock, category } = body;
  const image = field(body.image, 'Image', 1024);
  check(
    /^[0-8]$/.test(image) || (URL.canParse(image) && new URL(image).protocol === 'https:'),
    400,
    'Choose an included image or enter an HTTPS image URL.',
  );
  check(categories.includes(category), 400, 'Select a category.');
  check(
    Number.isInteger(price) && price >= 1 && price <= 10000000,
    400,
    'Enter a price in whole rupees from 1 to 10,000,000.',
  );
  check(
    Number.isInteger(stock) && stock >= 0 && stock <= 1000000,
    400,
    'Enter a whole stock count from 0 to 1,000,000.',
  );
  return {
    name: field(body.name, 'Name', 80),
    description: field(body.description, 'Description', 700),
    price,
    stock,
    category,
    image,
  };
}
