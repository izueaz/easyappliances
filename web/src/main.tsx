import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { AuthProvider } from './data/auth';
import { BookingProvider } from './data/booking';
import { CartProvider } from './data/cart';
import { StoreProvider } from './data/store';
import { ToastProvider } from './ui/toast';
import { router } from './router';
import './index.css';
import './styles/design-system.css';

// Restore the chosen colour theme before the first paint. Setting an explicit
// value also stops the dark-mode-only CSS from leaking into the light theme.
let theme: 'light' | 'dark' = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
try {
  const stored = localStorage.getItem('ea.theme');
  if (stored === 'dark' || stored === 'light') theme = stored;
} catch { /* ignore */ }
document.documentElement.setAttribute('data-theme', theme);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <AuthProvider>
        <StoreProvider>
          <CartProvider>
            <BookingProvider>
              <RouterProvider router={router} />
            </BookingProvider>
          </CartProvider>
        </StoreProvider>
      </AuthProvider>
    </ToastProvider>
  </StrictMode>,
);
