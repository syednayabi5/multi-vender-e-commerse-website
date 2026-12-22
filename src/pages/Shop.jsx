import { useState, useMemo, useEffect } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { products, categories, reviews, wishlist, cart, coupons } from '../api/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { Async, useAsync, useAction, ProductArt, RatingChip, emojiFor, money, dt, Confirm } from '../components/ui.jsx';
import { findLocalImage } from '../productImages.js';
import '../backdrops.css'; // photo backdrops for category sections, banners and product cards

// Shared: add-to-cart / wishlist / buy-now that bounce guests to the login page.
function useShopActions() {
  const { session } = useAuth();
  const { refresh } = useCart();
  const nav = useNavigate();
  const run = useAction();
  const guard = () => {
    if (session?.role !== 'customer') {
      nav('/login');
      return false;
    }
    return true;
  };
  return {
    addToCart: async (productId, quantity = 1) => {
      if (!guard()) return;
      if (await run(() => cart.add(session.id, { productId, quantity }), 'Added to cart')) refresh();
    },
    buyNow: async (productId, quantity = 1) => {
      if (!guard()) return;
      if (await run(() => cart.add(session.id, { productId, quantity }))) {
        await refresh();
        nav('/cart');
      }
    },
    addToWishlist: async (productId) => {
      if (!guard()) return;
      await run(() => wishlist.add(session.id, productId), 'Added to wishlist');
    },
  };
}

// Ratings for many products at once (one call per product, cached).
function useRatings(ids) {
  const [map, setMap] = useState({});
  const key = ids.join(',');
  useEffect(() => {
    let alive = true;
    const todo = ids.filter((id) => !(id in map));
    if (!todo.length) return undefined;
    Promise.all(todo.map((id) => reviews.rating(id).then((r) => [id, r]).catch(() => [id, null]))).then((pairs) => {
      if (alive) setMap((m) => ({ ...m, ...Object.fromEntries(pairs) }));
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return map;
}

// ---- photo lookup -------------------------------------------------------
// A product photo can come from 3 places: saved in the backend (imageUrl),
// mapped in src/productImages.js, or named like the product (public/products/<name>.jpg).
// usePhoto() tries them in order and returns the first one that REALLY loads,
// so a backdrop never points at a missing file.
const slugify = (s = '') => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const candidates = (p) => [
  p.imageUrl,
  findLocalImage(p.productName),
  ...['jpg', 'jpeg', 'png'].map((e) => `/products/${slugify(p.productName)}.${e}`),
].filter(Boolean);

function usePhoto(p) {
  const key = `${p.id}|${p.productName}|${(p.imageUrl || '').length}`;
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let alive = true;
    setSrc(null);
    const list = candidates(p);
    (function next(i) {
      if (!alive || i >= list.length) return;
      const img = new Image();
      img.onload = () => alive && setSrc(list[i]);
      img.onerror = () => next(i + 1);
      img.src = list[i];
    })(0);
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return src;
}

// first photo that really loads among a category's products (used by the category tiles)
function useFirstPhoto(items) {
  const key = items.slice(0, 8).map((p) => `${p.id}:${(p.imageUrl || '').length}`).join(',');
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let alive = true;
    setSrc(null);
    const pool = [...items].sort((a, b) => !!b.imageUrl - !!a.imageUrl).slice(0, 6);
    const list = pool.flatMap(candidates);
    (function next(i) {
      if (!alive || i >= list.length) return;
      const img = new Image();
      img.onload = () => alive && setSrc(list[i]);
      img.onerror = () => next(i + 1);
      img.src = list[i];
    })(0);
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return src;
}

// Category tile: shows a photo from that category when there is one, otherwise the emoji
function CategoryTile({ cat, items }) {
  const src = useFirstPhoto(items);
  return (
    <Link
      to={`/?cat=${cat.id}`}
      className={`tile ${src ? 'photo' : ''}`}
      style={src ? { backgroundImage: `url("${src}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}
    >
      <i>{emojiFor(cat.name)}</i>
      <span>{cat.name}</span>
    </Link>
  );
}

// one blurred slice of the collage; renders nothing until its photo has loaded
function BgPic({ p }) {
  const src = usePhoto(p);
  return src ? <i style={{ backgroundImage: `url("${src}")` }} /> : null;
}

// Soft blurred collage of a category's own product photos (behind sections and banners)
function Backdrop({ items }) {
  const pool = [...items].sort((a, b) => !!b.imageUrl - !!a.imageUrl).slice(0, 8); // css shows the first 4 that loaded
  return (
    <div className="cat-bg" aria-hidden="true">
      {pool.map((p) => <BgPic key={p.id} p={p} />)}
    </div>
  );
}

// Product photo with a blurred copy of the same photo filling the empty sides
function PImg({ p, big }) {
  const src = usePhoto(p);
  return (
    <div className={`pimg ${big ? 'big' : ''} ${src ? 'has-img' : ''}`} style={src ? { '--img': `url("${src}")` } : undefined}>
      <ProductArt big={big} name={p.productName} category={p.categoryName} image={p.imageUrl} />
    </div>
  );
}

function CategoryBanner({ cat, items }) {
  return (
    <div className="cat-banner">
      <Backdrop items={items} />
      <div className="cat-banner-text">
        <span className="cat-banner-emoji">{emojiFor(cat.name)}</span>
        <div><h1>{cat.name}</h1><p>{items.length} product{items.length === 1 ? '' : 's'}</p></div>
      </div>
    </div>
  );
}

function Hero({ offers }) {
  const defaults = [
    { title: 'Shop from independent sellers', sub: 'One marketplace, thousands of products', cls: 's0' },
    { title: 'Wishlist it. Cart it. Own it.', sub: 'Save favourites and move them to cart in one tap', cls: 's2' },
    { title: 'Easy returns & refunds', sub: 'Raise a return from any delivered order', cls: 's1' },
  ];
  const fromCoupons = offers.slice(0, 3).map((c, i) => ({
    title: c.discountType === 'PERCENTAGE' ? `${c.discountValue}% OFF` : `${money(c.discountValue)} OFF`,
    sub: `Use code ${c.code}${Number(c.minimumOrderAmount) > 0 ? ` on orders above ${money(c.minimumOrderAmount)}` : ''}`,
    cls: ['s1', 's0', 's3'][i],
  }));
  const slides = [...fromCoupons, ...defaults].slice(0, 4);
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % slides.length), 4500);
    return () => clearInterval(t);
  }, [slides.length]);
  return (
    <div className="hero">
      {slides.map((s, n) => (
        <div key={n} className={`slide ${s.cls} ${n === i ? 'on' : ''}`}>
          <h2>{s.title}</h2>
          <p>{s.sub}</p>
        </div>
      ))}
      <button className="hero-arrow l" onClick={() => setI((i - 1 + slides.length) % slides.length)} aria-label="Previous">‹</button>
      <button className="hero-arrow r" onClick={() => setI((i + 1) % slides.length)} aria-label="Next">›</button>
      <div className="hero-dots">
        {slides.map((_, n) => <span key={n} className={n === i ? 'on' : ''} onClick={() => setI(n)} />)}
      </div>
    </div>
  );
}

function ProductCard({ p, rating, onCart, onWish }) {
  const out = p.stockQuantity <= 0;
  const hasRating = rating?.totalReviews > 0;
  return (
    <div className="pcard">
      <button className="wish" onClick={() => onWish(p.id)} title="Add to wishlist" aria-label="Add to wishlist">♥</button>
      <Link to={`/products/${p.id}`}><PImg p={p} /></Link>
      <Link to={`/products/${p.id}`} className="pname">{p.productName}</Link>
      <div className="row" style={{ gap: '.4rem', minHeight: 22 }}>
        <RatingChip value={rating?.averageRating} count={rating?.totalReviews} />
        {hasRating && <span className="muted small">({rating.totalReviews})</span>}
      </div>
      <div className="price">{money(p.price)}</div>
      <div className="small muted">{p.vendorBusinessName}</div>
      {out ? <span className="badge bad" style={{ alignSelf: 'flex-start' }}>Out of stock</span>
        : p.stockQuantity < 5 && <span className="small" style={{ color: 'var(--orange)' }}>Only {p.stockQuantity} left</span>}
      <button className="btn cart sm" disabled={out} onClick={() => onCart(p.id)}>Add to cart</button>
    </div>
  );
}

// "Best of <category>" horizontal row on the home page.
function CategoryRow({ cat, items, ratings, onCart, onWish }) {
  if (!items.length) return null;
  return (
    <div className="card flush cat-section" style={{ marginBottom: '.75rem' }}>
      <Backdrop items={items} />
      <div className="row between panel-title" style={{ textTransform: 'none', fontSize: '1.1rem', color: 'var(--text)' }}>
        <b>Best of {cat.name}</b>
        <Link className="btn primary sm" to={`/?cat=${cat.id}`}>VIEW ALL</Link>
      </div>
      <div className="hrow">
        {items.slice(0, 6).map((p) => (
          <ProductCard key={p.id} p={p} rating={ratings[p.id]} onCart={onCart} onWish={onWish} />
        ))}
      </div>
    </div>
  );
}

export function Products() {
  const state = useAsync(() => Promise.all([products.list(), categories.list(), coupons.active().catch(() => [])]));
  const [sp] = useSearchParams();
  const q = (sp.get('q') || '').trim();
  const cat = Number(sp.get('cat')) || null;
  const [sort, setSort] = useState('new');
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const [inStock, setInStock] = useState(false);
  const [vend, setVend] = useState([]);
  const { addToCart, addToWishlist } = useShopActions();

  const all = useMemo(() => (state.data ? state.data[0].filter((p) => p.active) : []), [state.data]);
  const vendorList = useMemo(() => [...new Map(all.map((p) => [p.vendorId, p.vendorBusinessName])).entries()], [all]);

  const base = useMemo(() => {
    let list = all;
    if (cat) list = list.filter((p) => p.categoryId === cat);
    if (q) {
      const t = q.toLowerCase();
      list = list.filter((p) => [p.productName, p.description, p.vendorBusinessName, p.categoryName].some((s) => s?.toLowerCase().includes(t)));
    }
    if (min !== '') list = list.filter((p) => Number(p.price) >= Number(min));
    if (max !== '') list = list.filter((p) => Number(p.price) <= Number(max));
    if (inStock) list = list.filter((p) => p.stockQuantity > 0);
    if (vend.length) list = list.filter((p) => vend.includes(p.vendorId));
    return list;
  }, [all, q, cat, min, max, inStock, vend]);

  const ratings = useRatings(base.slice(0, 60).map((p) => p.id));

  const list = useMemo(() => {
    const by = {
      new: (a, b) => b.id - a.id,
      low: (a, b) => a.price - b.price,
      high: (a, b) => b.price - a.price,
      rated: (a, b) => (ratings[b.id]?.averageRating || 0) - (ratings[a.id]?.averageRating || 0),
    };
    return [...base].sort(by[sort]);
  }, [base, sort, ratings]);

  const toggleVendor = (id) => setVend((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]));

  return (
    <Async state={state}>
      {([, cats, offers]) => {
        const browsing = !q && !cat;
        const activeCats = cats.filter((c) => c.active);
        if (!all.length) {
          return (
            <div className="card" style={{ textAlign: 'center', padding: '3rem 1rem' }}>
              <div style={{ fontSize: '4rem' }}>🏬</div>
              <h2>The store is empty</h2>
              <p className="muted">Sign in as <b>Admin</b> → Dashboard → click <b>Load demo data</b> to fill it with sample products.</p>
              <Link className="btn primary" to="/login">Go to login</Link>
            </div>
          );
        }
        const curCat = cat ? activeCats.find((c) => c.id === cat) : null;
        const heading = q ? `Results for "${q}"` : cat ? activeCats.find((c) => c.id === cat)?.name || 'Category' : 'All products';
        return (
          <>
            {browsing && <Hero offers={offers} />}
            {curCat && !q && <CategoryBanner cat={curCat} items={all.filter((p) => p.categoryId === curCat.id)} />}
            {browsing && activeCats.length > 0 && (
              <div className="tiles">
                {activeCats.map((c) => (
                  <CategoryTile key={c.id} cat={c} items={all.filter((p) => p.categoryId === c.id)} />
                ))}
              </div>
            )}

            {browsing && activeCats.map((c) => (
              <CategoryRow key={c.id} cat={c} items={all.filter((p) => p.categoryId === c.id)} ratings={ratings} onCart={addToCart} onWish={addToWishlist} />
            ))}

            <div className="shop-layout">
              <aside className="card filters">
                <h3>Filters</h3>
                <h4>Price (₹)</h4>
                <div className="row" style={{ flexWrap: 'nowrap' }}>
                  <input type="number" min="0" placeholder="Min" value={min} onChange={(e) => setMin(e.target.value)} />
                  <span>to</span>
                  <input type="number" min="0" placeholder="Max" value={max} onChange={(e) => setMax(e.target.value)} />
                </div>
                <h4>Availability</h4>
                <label className="check"><input type="checkbox" checked={inStock} onChange={(e) => setInStock(e.target.checked)} /> Exclude out of stock</label>
                {vendorList.length > 0 && (
                  <>
                    <h4>Seller</h4>
                    {vendorList.map(([id, name]) => (
                      <label key={id} className="check"><input type="checkbox" checked={vend.includes(id)} onChange={() => toggleVendor(id)} /> {name}</label>
                    ))}
                  </>
                )}
                {(min || max || inStock || vend.length > 0) && (
                  <button className="link small" style={{ marginTop: '.75rem' }} onClick={() => { setMin(''); setMax(''); setInStock(false); setVend([]); }}>Clear filters</button>
                )}
              </aside>

              <section className="card flush">
                <div className="sortbar">
                  <div><b>{heading}</b> <span className="muted small">({list.length} items)</span></div>
                  <span className="muted small" style={{ marginLeft: 'auto' }}>Sort By</span>
                  {[['new', 'Newest'], ['rated', 'Top Rated'], ['low', 'Price: Low to High'], ['high', 'Price: High to Low']].map(([k, l]) => (
                    <button key={k} className={sort === k ? 'on' : ''} onClick={() => setSort(k)}>{l}</button>
                  ))}
                </div>
                {list.length === 0 ? (
                  <div className="empty" style={{ border: 0 }}>No products match your search or filters.</div>
                ) : (
                  <div className="pgrid">
                    {list.map((p) => <ProductCard key={p.id} p={p} rating={ratings[p.id]} onCart={addToCart} onWish={addToWishlist} />)}
                  </div>
                )}
              </section>
            </div>
          </>
        );
      }}
    </Async>
  );
}

export function ProductDetail() {
  const { id } = useParams();
  const state = useAsync(
    () => Promise.all([products.get(id), reviews.byProduct(id), reviews.rating(id), coupons.active().catch(() => [])]),
    [id]
  );
  const [qty, setQty] = useState(1);
  const { addToCart, addToWishlist, buyNow } = useShopActions();

  return (
    <Async state={state}>
      {([p, revs, rating, offers]) => {
        const unavailable = !p.active || p.stockQuantity <= 0;
        const dist = [5, 4, 3, 2, 1].map((n) => ({ n, c: revs.filter((r) => r.rating === n).length }));
        return (
          <div className="stack">
            <div className="small muted">
              <Link to="/">Home</Link> › <Link to={`/?cat=${p.categoryId}`}>{p.categoryName}</Link> › {p.productName}
            </div>
            <div className="pd">
              <div className="card pd-left" style={{ position: 'relative' }}>
                <button className="wish" style={{ width: 40, height: 40, fontSize: '1.2rem' }} onClick={() => addToWishlist(p.id)} title="Add to wishlist" aria-label="Add to wishlist">♥</button>
                <PImg p={p} big />
                <div className="pd-actions">
                  <button className="btn cart lg" disabled={unavailable} onClick={() => addToCart(p.id, qty)}>🛒 Add to cart</button>
                  <button className="btn buy lg" disabled={unavailable} onClick={() => buyNow(p.id, qty)}>⚡ Buy now</button>
                </div>
              </div>

              <div className="stack">
                <div className="card stack">
                  <h1 style={{ fontSize: '1.3rem', fontWeight: 500 }}>{p.productName}</h1>
                  <div className="row">
                    {rating.totalReviews > 0 ? <RatingChip value={rating.averageRating} count={rating.totalReviews} /> : <span className="muted small">No ratings yet</span>}
                    <span className="muted small">{rating.totalReviews} review(s)</span>
                  </div>
                  <div className="price" style={{ fontSize: '1.9rem' }}>{money(p.price)}</div>
                  {unavailable ? <span className="badge bad" style={{ alignSelf: 'flex-start' }}>Currently unavailable</span> : (
                    <div className="row">
                      <span className="muted small">Quantity</span>
                      <div className="qty">
                        <button onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
                        <span>{qty}</span>
                        <button onClick={() => setQty(Math.min(p.stockQuantity, qty + 1))}>+</button>
                      </div>
                      <span className="muted small">{p.stockQuantity} in stock</span>
                    </div>
                  )}
                  {offers.length > 0 && (
                    <div>
                      <b>Available offers</b>
                      {offers.slice(0, 4).map((c) => (
                        <div key={c.couponId} className="offer">
                          <span>🏷️</span>
                          <span>
                            <b>{c.discountType === 'PERCENTAGE' ? `${c.discountValue}% off` : `${money(c.discountValue)} off`}</b>
                            {c.maximumDiscountAmount ? ` (up to ${money(c.maximumDiscountAmount)})` : ''} with code <b>{c.code}</b>
                            {Number(c.minimumOrderAmount) > 0 && ` on orders above ${money(c.minimumOrderAmount)}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="small">Seller: <b style={{ color: 'var(--primary)' }}>{p.vendorBusinessName}</b></div>
                  <div><b>Description</b><p style={{ margin: '.3rem 0 0' }}>{p.description || <span className="muted">No description provided.</span>}</p></div>
                </div>

                <div className="card">
                  <h2>Ratings &amp; Reviews</h2>
                  {revs.length === 0 ? <div className="muted">No reviews yet. You can review a product after it's delivered.</div> : (
                    <>
                      <div className="row" style={{ alignItems: 'flex-start', gap: '2rem', marginBottom: '1rem' }}>
                        <div><div style={{ fontSize: '2.2rem', fontWeight: 600 }}>{Number(rating.averageRating).toFixed(1)} ★</div><div className="muted small">{rating.totalReviews} ratings</div></div>
                        <div style={{ flex: 1, minWidth: 200 }}>
                          {dist.map((d) => (
                            <div key={d.n} className="rate-row"><span className="small">{d.n} ★</span>
                              <div className="bar"><div style={{ width: `${(d.c / revs.length) * 100}%` }} /></div><span className="small muted">{d.c}</span></div>
                          ))}
                        </div>
                      </div>
                      {revs.map((r) => (
                        <div key={r.id} style={{ padding: '.75rem 0', borderTop: '1px solid var(--border)' }}>
                          <div className="row"><RatingChip value={r.rating} count={1} /><b>{r.customerName}</b><span className="small muted">{dt(r.createdAt)}</span></div>
                          <p style={{ margin: '.35rem 0 0' }}>{r.comment}</p>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      }}
    </Async>
  );
}

export function WishlistPage() {
  const { session } = useAuth();
  const { refresh } = useCart();
  const state = useAsync(() => wishlist.get(session.id), [session.id]);
  const prods = useAsync(() => products.list());
  const img = (id) => prods.data?.find((p) => p.id === id)?.imageUrl;
  const run = useAction();
  const act = async (fn, msg, refreshCart) => {
    if (await run(fn, msg)) {
      state.reload();
      if (refreshCart) refresh();
    }
  };
  return (
    <Async state={state}>
      {(w) => !w.items?.length ? (
        <div className="card" style={{ textAlign: 'center', padding: '3rem 1rem' }}>
          <div style={{ fontSize: '4rem' }}>💝</div><h2>Your wishlist is empty</h2>
          <p className="muted">Tap the heart on any product to save it here.</p><Link className="btn primary" to="/">Continue shopping</Link>
        </div>
      ) : (
        <div className="card flush">
          <div className="panel-title row between">
            <span>My Wishlist ({w.items.length})</span>
            <button className="link small" onClick={() => Confirm('Clear your whole wishlist?') && act(() => wishlist.clear(session.id), 'Wishlist cleared')}>Clear all</button>
          </div>
          {w.items.map((i) => (
            <div key={i.wishlistItemId} className="cart-item">
              <Link to={`/products/${i.productId}`}><ProductArt name={i.productName} image={img(i.productId)} /></Link>
              <div style={{ flex: 1 }}>
                <Link to={`/products/${i.productId}`}><b>{i.productName}</b></Link>
                <div className="small muted">{i.description}</div>
                <div className="price">{money(i.price)}</div>
                {i.active === false ? <span className="badge bad">Unavailable</span> : i.stockQuantity <= 0 && <span className="badge bad">Out of stock</span>}
                <div className="small muted">Added {dt(i.addedAt)}</div>
              </div>
              <div className="stack" style={{ minWidth: 150 }}>
                <button className="btn cart sm block" disabled={!i.active || i.stockQuantity <= 0} onClick={() => act(() => wishlist.moveToCart(session.id, i.productId), 'Moved to cart', true)}>Move to cart</button>
                <button className="btn sm block danger" onClick={() => act(() => wishlist.remove(session.id, i.productId), 'Removed')}>Remove</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Async>
  );
}