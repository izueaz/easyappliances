/**
 * Routes. Only a placeholder home page exists — the feature pages (F01–F13, B01–B11) are Vivek's to build.
 * Add each page as a route here; screens call src/services, never Cloudinary/EmailJS/Stripe/functions directly.
 */
import { createBrowserRouter, Link, Outlet } from 'react-router-dom';
import { BACKEND_MODE, USE_EMULATOR } from './lib/env';

function Layout() {
  return (
    <div className="min-h-screen">
      <header className="bg-primary text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link to="/" className="text-lg font-semibold">Easy Appliances</Link>
          <span className="rounded-control bg-primary-dark px-3 py-1 text-xs">
            {BACKEND_MODE}{USE_EMULATOR ? ' · emulator' : ''}
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}

function Home() {
  return (
    <section className="rounded-card bg-white p-8 shadow-sm">
      <h1 className="text-2xl font-bold text-ink">Easy Appliances</h1>
      <p className="mt-2 text-ink/80">Scaffold is running. Build the pages listed in CLAUDE.md here.</p>
      <div className="mt-6 flex gap-2">
        <span className="h-10 w-10 rounded-control bg-primary" title="#305BAB main" />
        <span className="h-10 w-10 rounded-control bg-secondary" title="#C5DBFE secondary" />
        <span className="h-10 w-10 rounded-control bg-extra" title="#DDDDD8 extra" />
      </div>
    </section>
  );
}

function NotFound() {
  return <p className="text-ink/80">Page not found. <Link className="text-primary underline" to="/">Go home</Link></p>;
}

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);
