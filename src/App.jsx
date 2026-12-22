import { useState, useEffect } from 'react';
import { Routes, Route, Navigate, NavLink, Link, Outlet, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import { useCart } from './context/CartContext.jsx';
import { categories } from './api/index.js';
import { useAsync, emojiFor } from './components/ui.jsx';
import ThemeToggle from './components/ThemeToggle.jsx';

import { Login, RegisterCustomer, RegisterVendor } from './pages/Auth.jsx';
import { Products, ProductDetail, WishlistPage } from './pages/Shop.jsx';
import CartPage from './pages/Cart.jsx';
import { OrdersPage, OrderDetail } from './pages/Orders.jsx';
import { ProfilePage, MyReturns, MyReviews, MyCoupons } from './pages/Account.jsx';

import VendorDashboard from './pages/vendor/Dashboard.jsx';
import VendorProducts from './pages/vendor/Products.jsx';
import VendorShipments from './pages/vendor/Shipments.jsx';
import VendorReturns from './pages/vendor/Returns.jsx';
import VendorFinance from './pages/vendor/Finance.jsx';

import AdminDashboard from './pages/admin/Dashboard.jsx';
import AdminPeople from './pages/admin/People.jsx';
import AdminCatalog from './pages/admin/Catalog.jsx';
import AdminCoupons from './pages/admin/Coupons.jsx';
import AdminOrders from './pages/admin/Orders.jsx';
import AdminReturns from './pages/admin/Returns.jsx';
import AdminFinance from './pages/admin/Finance.jsx';

const SUBNAV = {
  vendor: [
    ['/vendor', 'Dashboard'], ['/vendor/products', 'Products'], ['/vendor/shipments', 'Shipments'],
    ['/vendor/returns', 'Returns'], ['/vendor/finance', 'Earnings & Payouts'],
  ],
  admin: [
    ['/admin', 'Dashboard'], ['/admin/people', 'Customers & Vendors'], ['/admin/catalog', 'Catalog'],
    ['/admin/coupons', 'Coupons'], ['/admin/orders', 'Orders'], ['/admin/returns', 'Returns & Refunds'],
    ['/admin/finance', 'Finance'],
  ],
};
const HOME = { customer: '/', vendor: '/vendor', admin: '/admin' };
const ACCOUNT_LINKS = [
  ['/profile', '👤  My Profile'], ['/orders', '📦  Orders'], ['/wishlist', '♥  Wishlist'],
  ['/returns', '↩️  Returns'], ['/reviews', '⭐  My Reviews'], ['/coupons', '🏷️  Coupons'],
];

function Header() {
  const { session, logout } = useAuth();
  const { count } = useCart();
  const nav = useNavigate();
  const loc = useLocation();
  const [sp] = useSearchParams();
  const [q, setQ] = useState(sp.get('q') || '');
  const [menu, setMenu] = useState(false);
  const shopper = !session || session.role === 'customer';

  useEffect(() => setMenu(false), [loc.pathname]);
  useEffect(() => { if (loc.pathname === '/') setQ(sp.get('q') || ''); }, [loc.pathname, loc.search]); // eslint-disable-line

  const submit = (e) => {
    e.preventDefault();
    nav(q.trim() ? `/?q=${encodeURIComponent(q.trim())}` : '/');
  };
  const signOut = () => { logout(); setMenu(false); nav('/login'); };

  return (
    <>
      <header className="hdr">
        <div className="hdr-inner">
          <Link to={session ? HOME[session.role] : '/'} className="logo">
            MarketSphere<small>Explore <b>Plus</b> ✦</small>
          </Link>

          {shopper ? (
            <form className="hdr-search" onSubmit={submit}>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for products, vendors and more" />
              <button aria-label="Search">🔍</button>
            </form>
          ) : <div style={{ flex: 1 }} />}

          <div className="hdr-right">
            <ThemeToggle />
            {!session && <Link to="/register/vendor" className="hdr-link">Become a Seller</Link>}

            {session ? (
              <div className="menu-wrap">
                <button className="hdr-link" onClick={() => setMenu(!menu)}>
                  {session.name} <small>▾</small>
                </button>
                {menu && (
                  <>
                    <div className="menu-backdrop" onClick={() => setMenu(false)} />
                    <div className="menu">
                      <div className="menu-head">{session.name}<br /><span className="muted small">{session.role}</span></div>
                      {session.role === 'customer' && ACCOUNT_LINKS.map(([to, label]) => <Link key={to} to={to}>{label}</Link>)}
                      <button onClick={signOut}>⏻  Logout</button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <Link to="/login" className="btn-login">Login</Link>
            )}

            {shopper && (
              <Link to="/cart" className="hdr-link">
                🛒 Cart {count > 0 && <span className="cart-badge">{count}</span>}
              </Link>
            )}
          </div>
        </div>
      </header>

      {session && SUBNAV[session.role] && (
        <div className="subnav">
          <div className="subnav-inner">
            {SUBNAV[session.role].map(([to, label]) => (
              <NavLink key={to} to={to} end className={({ isActive }) => (isActive ? 'on' : '')}>{label}</NavLink>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function CategoryBar() {
  const state = useAsync(() => categories.list());
  const [sp] = useSearchParams();
  const loc = useLocation();
  const active = loc.pathname === '/' ? Number(sp.get('cat')) || null : undefined;
  const list = (state.data || []).filter((c) => c.active);
  if (!list.length) return null;
  return (
    <div className="catbar">
      <div className="catbar-inner">
        <Link to="/" className={active === null ? 'on' : ''}><i>🏠</i><span>For You</span></Link>
        {list.map((c) => (
          <Link key={c.id} to={`/?cat=${c.id}`} className={active === c.id ? 'on' : ''}>
            <i>{emojiFor(c.name)}</i><span>{c.name}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div><h5>About</h5><Link to="/">Home</Link><Link to="/login">Login</Link><Link to="/register/customer">Create account</Link></div>
        <div><h5>Sell on MarketSphere</h5><Link to="/register/vendor">Become a seller</Link><Link to="/login">Seller login</Link></div>
        <div><h5>Help</h5><Link to="/orders">Your orders</Link><Link to="/returns">Returns &amp; refunds</Link><Link to="/coupons">Coupons</Link></div>
        <div><h5>MarketSphere</h5><span className="small">A multi-vendor marketplace. Shop from independent sellers, all in one cart.</span></div>
      </div>
    </footer>
  );
}

function Layout() {
  const { session } = useAuth();
  const shopper = !session || session.role === 'customer';
  return (
    <>
      <Header />
      {shopper && <CategoryBar />}
      <main className="container">
        <Outlet />
      </main>
      <Footer />
    </>
  );
}

// Redirects to /login unless the signed-in role matches.
function Guard({ role }) {
  const { session } = useAuth();
  if (!session) return <Navigate to="/login" replace />;
  if (session.role !== role) return <Navigate to={HOME[session.role]} replace />;
  return <Outlet />;
}

export default function App() {
  const { session } = useAuth();
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register/customer" element={<RegisterCustomer />} />
        <Route path="/register/vendor" element={<RegisterVendor />} />

        {/* Browsing is public; vendors/admins are bounced to their own home. */}
        <Route
          path="/"
          element={session && session.role !== 'customer' ? <Navigate to={HOME[session.role]} replace /> : <Products />}
        />
        <Route path="/products/:id" element={<ProductDetail />} />

        <Route element={<Guard role="customer" />}>
          <Route path="/cart" element={<CartPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/orders/:id" element={<OrderDetail />} />
          <Route path="/returns" element={<MyReturns />} />
          <Route path="/reviews" element={<MyReviews />} />
          <Route path="/coupons" element={<MyCoupons />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>

        <Route element={<Guard role="vendor" />}>
          <Route path="/vendor" element={<VendorDashboard />} />
          <Route path="/vendor/products" element={<VendorProducts />} />
          <Route path="/vendor/shipments" element={<VendorShipments />} />
          <Route path="/vendor/returns" element={<VendorReturns />} />
          <Route path="/vendor/finance" element={<VendorFinance />} />
        </Route>

        <Route element={<Guard role="admin" />}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/people" element={<AdminPeople />} />
          <Route path="/admin/catalog" element={<AdminCatalog />} />
          <Route path="/admin/coupons" element={<AdminCoupons />} />
          <Route path="/admin/orders" element={<AdminOrders />} />
          <Route path="/admin/returns" element={<AdminReturns />} />
          <Route path="/admin/finance" element={<AdminFinance />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
