import React, { useState } from 'react';
import { Pencil, Trash2, Plus, RefreshCw } from 'lucide-react';
import { Photo, money, Empty, orderCode } from './ui';

export function Inventory({ products, open, refresh }) {
  const [filter, setFilter] = useState('');
  const visible = products.filter((p) =>
    (p.name + ' ' + p.category).toLowerCase().includes(filter.trim().toLowerCase()),
  );
  return (
    <>
      <div className="sectionTitle">
        <h1>Inventory</h1>
        <div className="row">
          <button className="icon" aria-label="Refresh inventory" onClick={refresh}>
            <RefreshCw />
          </button>
          <button className="primary" onClick={() => open('editor')}>
            <Plus />
            New product
          </button>
        </div>
      </div>
      <div className="metrics">
        <div>
          Products<b>{products.length}</b>
        </div>
        <div>
          Units in stock<b>{products.reduce((sum, p) => sum + p.stock, 0)}</b>
        </div>
        <div>
          Low stock (1–5)<b>{products.filter((p) => p.stock > 0 && p.stock <= 5).length}</b>
        </div>
        <div>
          Sold out<b>{products.filter((p) => !p.stock).length}</b>
        </div>
      </div>
      <input
        type="search"
        placeholder="Filter inventory…"
        aria-label="Filter inventory"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />
      <div className="inventory">
        {visible.map((p) => (
          <div className="inventoryRow" key={p._id}>
            <Photo {...p} />
            <div>
              <b>{p.name}</b>
              <small>{p.category}</small>
            </div>
            <b>{money(p.price)}</b>
            <span className={p.stock <= 5 ? 'warning' : ''}>{p.stock} in stock</span>
            <div className="row">
              <button
                className="icon"
                aria-label={'Edit ' + p.name}
                onClick={() => open('editor', p)}
              >
                <Pencil />
              </button>
              <button
                className="icon"
                aria-label={'Delete ' + p.name}
                onClick={() => open('delete', p)}
              >
                <Trash2 />
              </button>
            </div>
          </div>
        ))}
        {!visible.length && <Empty text="No matching products" />}
      </div>
    </>
  );
}

export function Orders({ orders, admin, transitions, open, refresh }) {
  const [filter, setFilter] = useState('');
  const visible = orders.filter((o) => !filter || o.status === filter);
  return (
    <>
      <div className="sectionTitle">
        <h1>{admin ? 'Customer orders' : 'My orders'}</h1>
        <div className="row">
          <select
            aria-label="Filter orders"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">All orders</option>
            {Object.keys(transitions).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <button className="icon" aria-label="Refresh orders" onClick={refresh}>
            <RefreshCw />
          </button>
        </div>
      </div>
      {!visible.length && <Empty text={filter ? 'No orders with this status' : 'No orders yet'} />}
      {visible.map((o) => {
        const s = o.shipping;
        return (
          <article key={o._id} className="order">
            <div className="row spread">
              <div>
                <b>Order {orderCode(o)}</b>
                <small>{new Date(o.createdAt).toLocaleString('en-IN')}</small>
              </div>
              <span className={'status ' + o.status}>{o.status}</span>
            </div>
            {o.items.map((item) => (
              <div className="cartLine" key={item.product}>
                <Photo {...item} />
                <div className="grow">
                  {item.name}
                  <small>
                    {money(item.price)} × {item.quantity}
                  </small>
                </div>
                <b>{money(item.price * item.quantity)}</b>
              </div>
            ))}
            <div className="row spread summary">
              <span>Cash on delivery</span>
              <b>Total {money(o.total)}</b>
            </div>
            <details>
              <summary>Delivery details</summary>
              <p>
                {s.name} · {s.phone}
                <br />
                {s.address}, {s.city} – {s.pin}
                <br />
                {o.email}
              </p>
            </details>
            {admin && (
              <div className="row actions">
                {transitions[o.status].map((status) => (
                  <button
                    key={status}
                    className={status === 'Cancelled' ? 'danger' : 'primary'}
                    onClick={() => open('status', { order: o, status })}
                  >
                    {status === 'Cancelled' ? 'Cancel order' : 'Mark as ' + status.toLowerCase()}
                  </button>
                ))}
              </div>
            )}
          </article>
        );
      })}
    </>
  );
}
