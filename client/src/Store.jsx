import React from 'react';
import {
  Heart,
  ArrowRight,
  Plus,
  LayoutGrid,
  Headphones,
  Backpack,
  Watch,
  Coffee,
  ArrowDownUp,
  Check,
} from 'lucide-react';
import { Photo, money, Empty } from './ui';

const icons = {
  All: LayoutGrid,
  Audio: Headphones,
  Bags: Backpack,
  Electronics: Watch,
  Lifestyle: Coffee,
};

export default function Store({
  catalog,
  query,
  category,
  setCategory,
  sort,
  setSort,
  saved,
  toggle,
  onlySaved,
  open,
  add,
  showAll,
  cart,
  admin,
  limit,
  loadMore,
}) {
  const { categories, products } = catalog;
  const feature = products.find(
    (p) => p.featured && p.image === '0' && p.category === 'Audio' && p.stock > 0,
  );
  const filtered = products.filter(
    (p) =>
      (!onlySaved || saved.includes(p._id)) &&
      (category === 'All' || p.category === category) &&
      (p.name + ' ' + p.category + ' ' + p.description)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  if (sort === 'low') filtered.sort((a, b) => a.price - b.price);
  if (sort === 'high') filtered.sort((a, b) => b.price - a.price);
  if (sort === 'latest') filtered.reverse();

  return (
    <>
      {feature && feature.name.length <= 32 && !query && !onlySaved && category === 'All' && (
        <section className="hero">
          <div className="eyebrow">
            <span /> Featured product
          </div>
          <h1>
            Sound in
            <br />
            full colour.
          </h1>
          <p>
            {feature.name} <span>·</span> <b>{money(feature.price)}</b>
          </p>
          <button onClick={() => open('product', feature)}>
            Shop now <ArrowRight />
          </button>
        </section>
      )}
      <div className="sectionTitle">
        <h2>
          {onlySaved ? 'Saved items' : query ? 'Search results' : 'Shop products'}{' '}
          <small>{filtered.length}</small>
        </h2>
        <div className="sort">
          <ArrowDownUp />
          <select aria-label="Sort products" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="featured">Featured</option>
            <option value="latest">Newest</option>
            <option value="low">Price: low to high</option>
            <option value="high">Price: high to low</option>
          </select>
        </div>
      </div>
      <nav className="chips" aria-label="Categories">
        {['All', ...categories].map((c) => {
          const Icon = icons[c];
          return (
            <button key={c} aria-pressed={category === c} onClick={() => setCategory(c)}>
              <Icon />
              {c === 'All' ? 'All products' : c}
            </button>
          );
        })}
      </nav>
      {!filtered.length && (
        <Empty
          text={
            onlySaved && !saved.length ? 'Save a product with the heart icon' : 'No products found'
          }
        >
          <button className="link" onClick={showAll}>
            Show all products
          </button>
        </Empty>
      )}
      <div className="grid">
        {filtered.slice(0, limit).map((p) => {
          const liked = saved.includes(p._id);
          const qty = cart.items.find((i) => i.product._id === p._id)?.quantity || 0;
          return (
            <article className="card" key={p._id}>
              <button
                className="picture"
                aria-label={'View ' + p.name}
                onClick={() => open('product', p)}
              >
                <Photo {...p} />
              </button>
              <button
                className={'save icon' + (liked ? ' liked' : '')}
                aria-label={'Save ' + p.name}
                aria-pressed={liked}
                onClick={() => toggle(p._id)}
              >
                <Heart fill={liked ? 'currentColor' : 'none'} />
              </button>
              {p.stock <= 5 && (
                <span className="stock">{p.stock ? 'Only ' + p.stock + ' left' : 'Sold out'}</span>
              )}
              <div className="cardDetail">
                <div>
                  <small>{p.category}</small>
                  <button className="productName" onClick={() => open('product', p)}>
                    {p.name}
                  </button>
                  <strong>{money(p.price)}</strong>
                </div>
                {!admin && (
                  <button
                    className={'add icon' + (qty ? ' added' : '')}
                    disabled={!p.stock}
                    aria-label={qty ? 'Open cart for ' + p.name : 'Add ' + p.name + ' to cart'}
                    onClick={() => (qty ? open('cart') : add(p))}
                  >
                    {qty ? <Check /> : <Plus />}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {filtered.length > limit && (
        <div className="center">
          <button className="outline more" onClick={loadMore}>
            Show more products
          </button>
        </div>
      )}
    </>
  );
}
