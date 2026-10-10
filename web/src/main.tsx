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

// Restore the chosen colour theme before the first paint.
try { const th = localStorage.getItem('ea.theme'); if (th) document.documentElement.setAttribute('data-theme', th); } catch { /* ignore */ }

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
