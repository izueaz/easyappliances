/**
 * Routes. Customer pages F01–F13 live under the site shell; admin pages B01–B11 under /admin; technicians under /tech.
 * Screens call src/services for backend actions — never Cloudinary/EmailJS/Stripe/functions directly.
 */
import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Link } from 'react-router-dom';
import { AdminShell } from './layout/AdminShell';
import { SiteShell } from './layout/SiteShell';
import { CUSTOMER, RequireRole, STAFF } from './layout/guards';
import { Loading } from './ui/kit';

// Customer site
import Home from './pages/customer/Home';
import SignIn from './pages/customer/SignIn';
import Register from './pages/customer/Register';
import ForgotPassword from './pages/customer/ForgotPassword';
import GetApp from './pages/customer/GetApp';
import Dashboard from './pages/customer/Dashboard';
import Book from './pages/customer/Book';
import Review from './pages/customer/Review';
import Submitted from './pages/customer/Submitted';
import Track from './pages/customer/Track';
import Shop from './pages/customer/Shop';
import Product from './pages/customer/Product';
import Checkout from './pages/customer/Checkout';
import Ordered from './pages/customer/Ordered';
import MyOrders from './pages/customer/MyOrders';
import Account from './pages/customer/Account';
import Help from './pages/customer/Help';
import { AppPay, PayDemo, PaymentComplete } from './pages/customer/Payment';

// Admin console and technician view are loaded on demand — customers never download them.
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'));
const Requests = lazy(() => import('./pages/admin/Requests'));
const AdminJob = lazy(() => import('./pages/admin/Job'));
const Schedule = lazy(() => import('./pages/admin/Schedule'));
const Technicians = lazy(() => import('./pages/admin/Technicians'));
const Customers = lazy(() => import('./pages/admin/Customers'));
const Comms = lazy(() => import('./pages/admin/Comms'));
const Orders = lazy(() => import('./pages/admin/Orders'));
const Products = lazy(() => import('./pages/admin/Products'));
const Reports = lazy(() => import('./pages/admin/Reports'));
const Settings = lazy(() => import('./pages/admin/Settings'));
const TechJobs = lazy(() => import('./pages/tech/TechJobs'));

const customer = (el: ReactNode) => <RequireRole roles={CUSTOMER}>{el}</RequireRole>;
const lazyEl = (el: ReactNode) => <Suspense fallback={<Loading />}>{el}</Suspense>;

function NotFound() {
  return <section className="wrap page"><div className="card empty">Page not found. <Link to="/">Go home</Link></div></section>;
}

export const router = createBrowserRouter([
  {
    element: <SiteShell />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/signin', element: <SignIn /> },
      { path: '/register', element: <Register /> },
      { path: '/forgot-password', element: <ForgotPassword /> },
      { path: '/dashboard', element: customer(<Dashboard />) },
      { path: '/book', element: customer(<Book />) },
      { path: '/book/review', element: customer(<Review />) },
      { path: '/book/submitted/:id', element: customer(<Submitted />) },
      { path: '/track', element: customer(<Track />) },
      { path: '/track/:id', element: customer(<Track />) },
      { path: '/shop', element: <Shop /> },
      { path: '/shop/:id', element: <Product /> },
      { path: '/checkout', element: <Checkout /> },
      { path: '/orders', element: customer(<MyOrders />) },
      { path: '/orders/:id', element: customer(<Ordered />) },
      { path: '/payment-complete', element: <PaymentComplete /> },
      { path: '/pay/demo', element: <PayDemo /> },
      { path: '/app-pay', element: <AppPay /> },
      { path: '/app', element: <GetApp /> },
      { path: '/account', element: customer(<Account />) },
      { path: '/help', element: <Help /> },
      { path: '/tech', element: <RequireRole roles={['technician']}>{lazyEl(<TechJobs />)}</RequireRole> },
      { path: '*', element: <NotFound /> },
    ],
  },
  {
    path: '/admin',
    element: <RequireRole roles={STAFF}><AdminShell /></RequireRole>,
    children: [
      { index: true, element: lazyEl(<AdminDashboard />) },
      { path: 'requests', element: lazyEl(<Requests />) },
      { path: 'jobs/:id', element: lazyEl(<AdminJob />) },
      { path: 'schedule', element: lazyEl(<Schedule />) },
      { path: 'technicians', element: lazyEl(<Technicians />) },
      { path: 'customers', element: lazyEl(<Customers />) },
      { path: 'comms', element: lazyEl(<Comms />) },
      { path: 'orders', element: lazyEl(<Orders />) },
      { path: 'products', element: lazyEl(<Products />) },
      { path: 'reports', element: lazyEl(<Reports />) },
      { path: 'settings', element: lazyEl(<Settings />) },
    ],
  },
]);
