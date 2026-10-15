import React, { useEffect, useRef, useState } from 'react';
import { X, Package, Minus, Plus, Trash2, ShoppingBag, ArrowRight, Check } from 'lucide-react';

export const money = (n) => '₹' + n.toLocaleString('en-IN');
export const total = (items) => items.reduce((sum, x) => sum + x.quantity * x.product.price, 0);
export const orderCode = (order) => '#' + order._id.slice(-8).toUpperCase();
const localImages = [
  'Headphones',
  'Backpack',
  'Camera',
  'Bottle',
  'Watch',
  'Keyboard',
  'Speaker',
  'Lamp',
  'Pouch',
];

export function Photo({ image, name }) {
  const [failed, setFailed] = useState('');
  if (/^[0-8]$/.test(image)) {
    // The local sprite sheet has three rows and three columns.
    const position = (image % 3) * 50 + '% ' + Math.floor(image / 3) * 50 + '%';
    return (
      <span
        role="img"
        aria-label={name}
        className="photo"
        style={{ backgroundPosition: position }}
      />
    );
  }
  return failed === image ? (
    <Package />
  ) : (
    <img
      className="photo external"
      alt={name}
      src={image}
      referrerPolicy="no-referrer"
      onError={() => setFailed(image)}
    />
  );
}

export function Dialog({ title, close, children, error, wide }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      el.close();
      document.body.style.overflow = old;
    };
  }, []);
  return (
    <dialog
      className={wide ? 'wide' : ''}
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialogInner">
        <div className="row spread dialogHead">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        {children}
      </div>
    </dialog>
  );
}

export function AuthForm({ register, change, submit }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      {register && (
        <label>
          Full name
          <input required name="name" minLength={2} maxLength={60} autoComplete="name" />
        </label>
      )}
      <label>
        Email address
        <input required name="email" type="email" autoComplete="email" />
      </label>
      <label>
        Password
        <input
          required
          name="password"
          type="password"
          minLength={8}
          maxLength={72}
          placeholder="At least 8 characters"
          autoComplete={register ? 'new-password' : 'current-password'}
        />
      </label>
      <button className="primary">
        {register ? 'Create account' : 'Sign in'}
        <ArrowRight />
      </button>
      <div className="center">
        {register ? 'Already a customer?' : 'New to ShopKart?'}{' '}
        <button type="button" className="link" onClick={change}>
          {register ? 'Sign in' : 'Create account'}
        </button>
      </div>
    </form>
  );
}

export function Empty({ text, children }) {
  return (
    <div className="empty">
      <ShoppingBag size={36} />
      <h3>{text}</h3>
      {children}
    </div>
  );
}

export function Cart({ items, update, next, close }) {
  if (!items.length)
    return (
      <Empty text="Your cart is empty">
        <button className="primary" onClick={close}>
          Explore products
        </button>
      </Empty>
    );
  const unavailable = (line) => !line.product.active || line.quantity > line.product.stock;
  return (
    <>
      {items.map((line) => {
        const { product: p, quantity: q } = line;
        return (
          <div className="cartLine" key={p._id}>
            <Photo {...p} />
            <div className="grow">
              <b>{p.name}</b>
              {unavailable(line) && (
                <p className="warning">
                  {p.active && p.stock ? 'Only ' + p.stock + ' left' : 'Unavailable'}
                </p>
              )}
              <div className="row">
                <div className="stepper">
                  <button
                    aria-label="Decrease quantity"
                    disabled={q === 1 || !p.stock || !p.active}
                    onClick={() => update(p, Math.min(q - 1, p.stock))}
                  >
                    <Minus />
                  </button>
                  <b>{q}</b>
                  <button
                    aria-label="Increase quantity"
                    disabled={!p.active || q >= Math.min(20, p.stock)}
                    onClick={() => update(p, q + 1)}
                  >
                    <Plus />
                  </button>
                </div>
                <button
                  className="icon"
                  aria-label={'Remove ' + p.name}
                  onClick={() => update(p, 0)}
                >
                  <Trash2 />
                </button>
              </div>
            </div>
            <b>{money(p.price * q)}</b>
          </div>
        );
      })}
      <div className="row spread summary">
        <span>Delivery</span>
        <b>Free</b>
      </div>
      <h3 className="row spread">
        Total <span>{money(total(items))}</span>
      </h3>
      <button className="primary full" disabled={items.some(unavailable)} onClick={next}>
        Checkout <ArrowRight />
      </button>
    </>
  );
}

export function Checkout({ items, user, submit, back }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      <label>
        Recipient name
        <input
          required
          name="name"
          minLength={2}
          maxLength={70}
          defaultValue={user.name}
          autoComplete="name"
        />
      </label>
      <label>
        Mobile number
        <input
          required
          name="phone"
          type="tel"
          pattern="[6-9][0-9]{9}"
          placeholder="10-digit Indian mobile"
          autoComplete="tel-national"
        />
      </label>
      <label>
        Street address
        <input
          required
          name="address"
          minLength={5}
          maxLength={200}
          placeholder="Flat, building, street"
          autoComplete="street-address"
        />
      </label>
      <div className="pair">
        <label>
          City
          <input name="city" minLength={2} maxLength={60} required autoComplete="address-level2" />
        </label>
        <label>
          PIN code
          <input
            name="pin"
            inputMode="numeric"
            pattern="[1-9][0-9]{5}"
            required
            autoComplete="postal-code"
          />
        </label>
      </div>
      <div className="notice">
        <b>Cash on delivery</b>
        <br />
        Free delivery within India. Demo orders only.
      </div>
      <button className="primary">
        Place order · {money(total(items))} <Check />
      </button>
      <button type="button" className="link" onClick={back}>
        Back to cart
      </button>
    </form>
  );
}

export function Editor({ product: p, categories, submit }) {
  const [image, setImage] = useState(p?.image || '0');
  const remote = !/^[0-8]$/.test(image);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.currentTarget));
        submit({
          ...data,
          price: Number(data.price),
          stock: Number(data.stock),
          image,
          version: p?.__v,
        });
      }}
    >
      <label>
        Product name
        <input required name="name" maxLength={80} defaultValue={p?.name} />
      </label>
      <div className="pair">
        <label>
          Price (₹)
          <input
            required
            name="price"
            type="number"
            min={1}
            max={10000000}
            defaultValue={p?.price}
          />
        </label>
        <label>
          Stock
          <input
            required
            name="stock"
            type="number"
            min={0}
            max={1000000}
            defaultValue={p?.stock}
          />
        </label>
      </div>
      <div className="pair">
        <label>
          Category
          <select name="category" defaultValue={p?.category}>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Image
          <select value={remote ? '' : image} onChange={(e) => setImage(e.target.value)}>
            {localImages.map((label, i) => (
              <option key={i} value={i}>
                {label}
              </option>
            ))}
            <option value="">Custom URL</option>
          </select>
        </label>
      </div>
      {remote && (
        <label>
          Image URL
          <input
            type="url"
            required
            pattern="https://.+"
            maxLength={1024}
            value={image}
            placeholder="https://…"
            onChange={(e) => setImage(e.target.value)}
          />
        </label>
      )}
      <label>
        Description
        <textarea
          required
          maxLength={700}
          rows="3"
          name="description"
          defaultValue={p?.description}
        />
      </label>
      <button className="primary">{p ? 'Save changes' : 'Create product'}</button>
    </form>
  );
}
