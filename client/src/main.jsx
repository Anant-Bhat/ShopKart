import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import {
  Search,
  ShoppingCart,
  Heart,
  UserRound,
  Package,
  LogOut,
  Store as Shop,
  Boxes,
  X,
  Truck,
} from 'lucide-react';
import '@fontsource-variable/manrope';
import './style.css';
import Store from './Store';
import { Inventory, Orders } from './Dashboard';
import { Dialog, Photo, AuthForm, Cart, Checkout, Editor, money, orderCode } from './ui';

const api = axios.create({ baseURL: '/api', headers: { 'X-ShopKart': '1' }, timeout: 20000 });
const emptyCart = { items: [], version: 0 };
const emptyCatalog = { products: [], categories: [], transitions: {} };
const message = (e) =>
  e.response?.data?.message || 'Could not reach ShopKart. Check the server and try again.';

function App() {
  const [user, setUser] = useState(null);
  const [catalog, setCatalog] = useState(emptyCatalog);
  const [cart, setCart] = useState(emptyCart);
  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState('shop');
  const [dialog, setDialog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('featured');
  const [limit, setLimit] = useState(8);
  const [saved, setSaved] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('shopkart.saved')) || [];
    } catch {
      return [];
    }
  });
  const admin = user?.role === 'admin';
  const count = cart.items.reduce((sum, x) => sum + x.quantity, 0);
  const shop = page === 'shop' || page === 'saved';
  const refreshCatalog = async () => setCatalog((await api.get('/products')).data);
  const refreshCart = async () => setCart((await api.get('/cart')).data);
  const refreshOrders = async () =>
    setOrders((await api.get(admin ? '/admin/orders' : '/orders')).data);

  useEffect(() => {
    async function init() {
      try {
        const [account] = await Promise.all([api.get('/auth/me'), refreshCatalog()]);
        setUser(account.data);
        if (account.data?.role === 'customer') await refreshCart();
        if (account.data?.role === 'admin') setPage('inventory');
      } catch (e) {
        setError(message(e));
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => setLimit(8), [category, query, page, sort]);

  function open(type, data) {
    setError('');
    setNotice('');
    setDialog({ type, data });
  }
  function close() {
    setDialog(null);
    setError('');
  }
  function navigate(to) {
    close();
    setPage(to);
    setQuery('');
    setCategory('All');
    setSort('featured');
    setLimit(8);
    window.scrollTo(0, 0);
  }
  function reset() {
    setUser(null);
    setCart(emptyCart);
    setOrders([]);
    navigate('shop');
  }
  async function run(task) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await task();
    } catch (e) {
      const status = e.response?.status;
      if (status === 401 && user) {
        reset();
        open('login');
      }
      if (status === 409 || status === 404) {
        await Promise.allSettled([
          refreshCatalog(),
          ...(user && !admin ? [refreshCart()] : []),
          ...(page === 'orders' ? [refreshOrders()] : []),
        ]);
        if (dialog?.type === 'checkout') open('cart');
      }
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  function go(to) {
    if (to === 'orders' && !user) {
      open('login', { to });
      return;
    }
    run(async () => {
      if (to === 'orders') await refreshOrders();
      else await refreshCatalog();
      navigate(to);
    });
  }
  function toggle(id) {
    const next = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id];
    setSaved(next);
    try {
      localStorage.setItem('shopkart.saved', JSON.stringify(next));
    } catch {
      setNotice('Saved for this visit only.');
    }
  }
  async function update(p, quantity, current = cart) {
    const result = await api.put('/cart/' + p._id, { quantity, version: current.version });
    setCart(result.data);
  }
  async function addNow(p, current) {
    const existing = current.items.find((x) => x.product._id === p._id);
    await update(p, (existing?.quantity || 0) + 1, current);
    close();
    setNotice('Added ' + p.name + ' to cart');
  }
  function add(p) {
    if (!user) {
      open('login', { product: p });
      return;
    }
    run(() => addNow(p, cart));
  }
  function showCart() {
    if (!user) {
      open('login', { to: 'cart' });
      return;
    }
    run(async () => {
      await refreshCart();
      open('cart');
    });
  }
  const what = dialog?.type;
  const data = dialog?.data;
  function authenticate(values) {
    run(async () => {
      const account = (await api.post('/auth/' + what, values)).data;
      setUser(account);
      close();
      if (account.role === 'admin') {
        navigate('inventory');
        await refreshCatalog();
        return;
      }
      const latest = (await api.get('/cart')).data;
      setCart(latest);
      if (data?.product) await addNow(data.product, latest);
      if (data?.to === 'cart') open('cart');
      if (data?.to === 'orders') {
        await refreshOrders();
        navigate('orders');
      }
    });
  }
  function checkout(shipping) {
    run(async () => {
      const quote = Object.fromEntries(cart.items.map((x) => [x.product._id, x.product.price]));
      const receipt = (await api.post('/orders', { shipping, quote, version: cart.version })).data;
      setOrders([receipt, ...orders]);
      setCart(emptyCart);
      navigate('orders');
      setNotice('Order ' + orderCode(receipt) + ' placed successfully');
      await Promise.all([refreshCatalog(), refreshCart(), refreshOrders()]);
    });
  }
  function saveProduct(values) {
    run(async () => {
      if (data) await api.put('/admin/products/' + data._id, values);
      else await api.post('/admin/products', values);
      close();
      setNotice(data ? 'Product updated' : 'Product created');
      await refreshCatalog();
    });
  }
  function remove() {
    run(async () => {
      await api.delete('/admin/products/' + data._id, { data: { version: data.__v } });
      close();
      setNotice('Product removed');
      await refreshCatalog();
    });
  }
  function changeStatus() {
    run(async () => {
      await api.patch('/admin/orders/' + data.order._id, { status: data.status });
      close();
      setNotice('Order updated');
      await Promise.all([refreshOrders(), refreshCatalog()]);
    });
  }
  const titles = {
    login: 'Sign in',
    register: 'Create account',
    cart: 'Your cart (' + count + ')',
    checkout: 'Checkout',
    product: 'Product details',
    editor: data ? 'Edit product' : 'New product',
    delete: 'Delete product?',
    status: 'Update order',
    account: 'Your account',
  };
  return (
    <>
      <header>
        <div className="wrap bar">
          <button className="brand" onClick={() => go('shop')}>
            <img src="/bag.svg" alt="" />
            ShopKart
          </button>
          {shop && (
            <div className="search">
              <Search />
              <input
                aria-label="Search products"
                placeholder="Search products…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <button className="icon" onClick={() => setQuery('')} aria-label="Clear search">
                  <X />
                </button>
              )}
            </div>
          )}
          <nav className="links">
            {(!shop || admin) && (
              <button aria-label="Shop" onClick={() => go('shop')}>
                <Shop />
                <span>Shop</span>
              </button>
            )}
            {admin ? (
              <button aria-label="Inventory" onClick={() => go('inventory')}>
                <Boxes />
                <span>Inventory</span>
              </button>
            ) : (
              <button
                aria-label="Saved items"
                className={page === 'saved' ? 'selected' : ''}
                onClick={() => go(page === 'saved' ? 'shop' : 'saved')}
              >
                <Heart />
                <span>Saved</span>
              </button>
            )}
            {user && (
              <button aria-label="Orders" onClick={() => go('orders')}>
                <Package />
                <span>Orders</span>
              </button>
            )}
            <button
              aria-label={user ? 'Account' : 'Sign in'}
              onClick={() => open(user ? 'account' : 'login')}
            >
              <UserRound />
              <span>{user ? user.name.split(' ')[0] : 'Sign in'}</span>
            </button>
            {!admin && (
              <button
                aria-label={'Cart, ' + count + ' items'}
                className="cartButton"
                onClick={showCart}
              >
                <ShoppingCart />
                <span>Cart</span>
                <b>{count}</b>
              </button>
            )}
          </nav>
        </div>
      </header>
      <main className="wrap" aria-busy={busy || loading}>
        {error && !dialog && (
          <div className="error row spread" role="alert">
            {error}
            <button className="link" onClick={() => location.reload()}>
              Reload
            </button>
          </div>
        )}
        {loading ? (
          <p>Loading ShopKart…</p>
        ) : shop ? (
          <Store
            {...{
              catalog,
              query,
              category,
              setCategory,
              sort,
              setSort,
              saved,
              toggle,
              add,
              cart,
              admin,
              limit,
            }}
            open={(type, item) => (type === 'cart' ? showCart() : open(type, item))}
            loadMore={() => setLimit(limit + 8)}
            onlySaved={page === 'saved'}
            showAll={() => go('shop')}
          />
        ) : page === 'inventory' && admin ? (
          <Inventory products={catalog.products} open={open} refresh={() => run(refreshCatalog)} />
        ) : page === 'orders' && user ? (
          <Orders
            {...{ orders, admin, open }}
            transitions={catalog.transitions}
            refresh={() => run(refreshOrders)}
          />
        ) : null}
      </main>
      <footer className="wrap row spread">
        <b>ShopKart</b>
        <span>Demo store · Prices in INR</span>
      </footer>
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
      {dialog && (
        <Dialog
          key={what}
          title={titles[what]}
          error={error}
          close={() => {
            if (!busy) close();
          }}
          wide={what === 'product'}
        >
          <fieldset disabled={busy}>
            {(what === 'register' || what === 'login') && (
              <>
                {data?.product && (
                  <p>
                    Sign in or create an account to add <b>{data.product.name}</b> to your cart.
                  </p>
                )}
                <AuthForm
                  register={what === 'register'}
                  submit={authenticate}
                  change={() => open(what === 'login' ? 'register' : 'login', data)}
                />
              </>
            )}
            {what === 'account' && (
              <>
                <h3>{user.name}</h3>
                <p>
                  {user.email} · {user.role}
                </p>
                <button
                  className="primary full"
                  onClick={() =>
                    run(async () => {
                      await api.post('/auth/logout');
                      reset();
                    })
                  }
                >
                  <LogOut />
                  Sign out
                </button>
              </>
            )}
            {what === 'product' && (
              <div className="details">
                <Photo {...data} />
                <div>
                  <small>{data.category}</small>
                  <h2>{data.name}</h2>
                  <h3>{money(data.price)}</h3>
                  <p>{data.description}</p>
                  <p className="row">
                    <Truck /> Free delivery · {data.stock ? data.stock + ' in stock' : 'Sold out'}
                  </p>
                  {admin ? (
                    <button className="primary full" onClick={() => open('editor', data)}>
                      Edit product
                    </button>
                  ) : (
                    <button
                      className="primary full"
                      disabled={!data.stock}
                      onClick={() => add(data)}
                    >
                      <ShoppingCart />
                      Add to cart
                    </button>
                  )}
                </div>
              </div>
            )}
            {what === 'cart' && (
              <Cart
                items={cart.items}
                update={(p, q) => run(() => update(p, q))}
                next={() => open('checkout')}
                close={close}
              />
            )}
            {what === 'checkout' && (
              <Checkout
                items={cart.items}
                user={user}
                submit={checkout}
                back={() => open('cart')}
              />
            )}
            {what === 'editor' && (
              <Editor product={data} categories={catalog.categories} submit={saveProduct} />
            )}
            {what === 'delete' && (
              <>
                <p>
                  Remove <b>{data.name}</b> from the store? Past orders will keep their receipts.
                </p>
                <button className="danger full" onClick={remove}>
                  Delete product
                </button>
              </>
            )}
            {what === 'status' && (
              <>
                <p>
                  Set order {orderCode(data.order)} to <b>{data.status}</b>?{' '}
                  {data.status === 'Cancelled' ? 'This will return all items to inventory.' : ''}
                </p>
                <button className="primary full" onClick={changeStatus}>
                  Confirm update
                </button>
              </>
            )}
            {busy && <small role="status">Please wait…</small>}
          </fieldset>
        </Dialog>
      )}
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
