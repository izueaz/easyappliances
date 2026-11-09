import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BACKEND_MODE, USE_EMULATOR } from '../lib/env';
import { firstName } from '../lib/format';
import { isStaffRole, useAuth } from '../data/auth';
import { useCart } from '../data/cart';
import { useStore } from '../data/store';
import { Icon } from '../ui/Icon';
import { Avatar } from '../ui/kit';
import { useToast } from '../ui/toast';
import { VerifyEmailBanner } from '../ui/VerifyEmail';

export function Logo({ dark = false, to = '/' }: { dark?: boolean; to?: string }) {
  return (
    <Link to={to} className="logo" aria-label="Easy Appliances home" style={{ textDecoration: 'none' }}>
      <span className="mk" style={dark ? { background: 'var(--accent)', color: '#16244A' } : undefined}><Icon name="wrench" size={18} /></span>
      <span style={dark ? { color: '#fff' } : undefined}>Easy <b style={dark ? { color: '#C5DBFE' } : undefined}>Appliances</b></span>
    </Link>
  );
}

export function ThemeButton({ className = '' }: { className?: string }) {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const cur = document.documentElement.getAttribute('data-theme');
    if (cur === 'light' || cur === 'dark') return cur;
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('ea.theme', next); } catch { /* ignore */ }
    setTheme(next);
  };
  const label = theme === 'dark' ? 'Light' : 'Dark';
  return (
    <button type="button" className={className} onClick={toggle}
      aria-label={`Switch to ${label.toLowerCase()} theme`} title={`Switch to ${label.toLowerCase()} theme`}>
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={14} /> {label}
    </button>
  );
}

/** Thin bar shown only against the emulators, so nobody mistakes local data for the live site. */
export function EnvBar() {
  const { user, role, name } = useAuth();
  if (!USE_EMULATOR) return null;
  return (
    <div className="devbar"><div className="wrap">
      <span>Local emulator · {BACKEND_MODE} mode · {user ? `Signed in as ${name} (${role})` : 'Not signed in'}</span>
      <span className="row" style={{ gap: 8 }}><span className="live on">Live data</span></span>
    </div></div>
  );
}

const LINKS: Array<[string, string]> = [['/', 'Home'], ['/book', 'Book a Repair'], ['/track', 'Track My Job'], ['/shop', 'Shop'], ['/help', 'Support']];

export function SiteShell() {
  const { user, role, signOut } = useAuth();
  const { me, messages } = useStore();
  const nav = useNavigate();
  const toast = useToast();
  const cart = useCart();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  const unread = role === 'customer' ? messages.filter(m => m.channel === 'inapp' && m.read === false).length : 0;
  const isOn = (to: string) => (to === '/' ? pathname === '/' : pathname.startsWith(to)) ||
    (to === '/shop' && (pathname.startsWith('/checkout') || pathname.startsWith('/orders')));

  return (
    <>
      <EnvBar />
      <header className="nav"><div className="nav-in">
        <Logo />
        <nav className="links" aria-label="Main">
          {LINKS.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'} className={isOn(to) ? 'on' : ''}
            style={{ border: 0, background: 'none', padding: '8px 12px', borderRadius: 8, color: isOn(to) ? 'var(--primary)' : 'var(--ink-2)', fontWeight: isOn(to) ? 600 : 500, position: 'relative', textDecoration: 'none' }}>
            {label}{isOn(to) && <span style={{ position: 'absolute', left: '50%', bottom: 0, width: 22, height: 3, borderRadius: 2, background: 'var(--primary)', transform: 'translateX(-50%)' }} />}
          </NavLink>)}
        </nav>
        <div className="nav-r">
          <ThemeButton className="btn out sm" />
          <Link className="icon-btn" to="/checkout" aria-label={`Cart, ${cart.count} item${cart.count === 1 ? '' : 's'}`}>
            <Icon name="cart" />{cart.count > 0 && <span className="badge-n">{cart.count}</span>}
          </Link>
          {user && role === 'customer' && (
            <>
              <Link className="icon-btn" to="/orders" aria-label="My orders" title="My orders"><Icon name="package" /></Link>
              <Link className="icon-btn" to="/dashboard#notifications" aria-label={`Notifications, ${unread} unread`}>
                <Icon name="bell" />{unread > 0 && <span className="badge-n">{Math.min(unread, 9)}</span>}
              </Link>
              <Link className="btn out sm" to="/dashboard" style={{ textDecoration: 'none' }}><Avatar name={me?.name ?? user.displayName ?? ''} size={26} soft /> {firstName(me?.name ?? user.displayName ?? 'Account')}</Link>
            </>
          )}
          {user && isStaffRole(role) && <Link className="btn sec sm" to="/admin" style={{ textDecoration: 'none' }}>Admin console</Link>}
          {user && role === 'technician' && <Link className="btn sec sm" to="/tech" style={{ textDecoration: 'none' }}>My jobs</Link>}
          {user && <button type="button" className="btn out sm" onClick={async () => { await signOut(); toast('Signed out'); nav('/'); }}>
            <Icon name="logout" size={16} /> Sign out</button>}
          {!user && <Link className="btn pri sm" to="/signin" style={{ textDecoration: 'none' }}>Sign in</Link>}
        </div>
      </div></header>
      <main><VerifyEmailBanner /><Outlet /></main>
      <SiteFooter />
    </>
  );
}

function SiteFooter() {
  const { settings } = useStore();
  return (
    <footer className="foot"><div className="foot-in">
      <div className="stack-sm" style={{ maxWidth: 420 }}>
        <Logo dark />
        <span className="small">Auckland appliance repairs, servicing and quality new &amp; refurbished appliances since 2009.</span>
      </div>
      <div className="small">© 2026 {settings.name} · {settings.phone} · {settings.email}</div>
    </div></footer>
  );
}
