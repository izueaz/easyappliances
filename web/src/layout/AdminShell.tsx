import { useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../data/auth';
import { useStore } from '../data/store';
import { Icon, type IconName } from '../ui/Icon';
import { Avatar } from '../ui/kit';
import { useToast } from '../ui/toast';
import { EnvBar, Logo, ThemeButton } from './SiteShell';

type Item = [to: string, icon: IconName, label: string, count?: 'new' | 'orders' | 'enquiries'];
const SIDE: Array<Item | [group: string]> = [
  ['Operations'],
  ['/admin', 'home', 'Dashboard'], ['/admin/requests', 'clipboard', 'Service requests', 'new'], ['/admin/schedule', 'calendar', 'Schedule'],
  ['/admin/technicians', 'users', 'Technicians'], ['/admin/customers', 'user', 'Customers'], ['/admin/comms', 'message', 'Communications', 'enquiries'],
  ['Store'],
  ['/admin/orders', 'cart', 'Shop orders', 'orders'], ['/admin/products', 'package', 'Products'], ['/admin/reports', 'chart', 'Reports'], ['/admin/settings', 'sliders', 'Settings'],
];

export function AdminShell() {
  const { name, role, signOut } = useAuth();
  const { jobs, orders, enquiries } = useStore();
  const { pathname } = useLocation();
  const nav = useNavigate();
  const toast = useToast();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  const signOutNow = async () => { await signOut(); toast('Signed out'); nav('/'); };
  const count = (k?: Item[3]) => k === 'new' ? jobs.filter(j => j.status === 'new').length
    : k === 'orders' ? orders.filter(o => o.fulfilment === 'new').length
    : k === 'enquiries' ? enquiries.filter(e => e.status === 'open').length : 0;
  const isOn = (to: string) => (to === '/admin' ? pathname === '/admin' : pathname.startsWith(to) || (to === '/admin/requests' && pathname.startsWith('/admin/jobs')));

  return (
    <>
      <EnvBar />
      <div className="admin">
        <aside className="side">
          <Logo dark to="/admin" />
          <nav className="stack-sm" style={{ gap: 2 }} aria-label="Admin">
            {SIDE.map(s => s.length === 1
              ? <div key={s[0]} className="grp">{s[0]}</div>
              : <NavLink key={s[0]} to={s[0]} end={s[0] === '/admin'} className={`it ${isOn(s[0]) ? 'on' : ''}`}
                  style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', color: isOn(s[0]) ? '#fff' : 'var(--sidebar-ink)', padding: '10px 12px', borderRadius: 10, fontWeight: isOn(s[0]) ? 600 : 500, background: isOn(s[0]) ? 'var(--sidebar-active)' : undefined, textDecoration: 'none' }}>
                  <Icon name={s[1]} size={18} /><span>{s[2]}</span>
                  {s[3] && count(s[3]) > 0 && <span className="cnt">{count(s[3])}</span>}
                </NavLink>)}
            {/* Always visible (the .me card below is hidden on narrow screens). */}
            <ThemeButton className="it" />
            <button type="button" className="it" onClick={signOutNow}
              style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', color: 'var(--sidebar-ink)', padding: '10px 12px', borderRadius: 10, fontWeight: 500, border: 0, background: 'none', cursor: 'pointer', font: 'inherit', textAlign: 'left' }}>
              <Icon name="logout" size={18} /><span>Sign out</span>
            </button>
          </nav>
          <div className="me">
            <Avatar name={name} size={36} soft />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ color: '#fff', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</div>
              <div className="small">{role === 'admin' ? 'Administrator' : 'Office staff'}</div>
            </div>
            <button className="icon-btn" style={{ color: 'var(--sidebar-ink)' }} aria-label="Sign out"
              onClick={signOutNow}><Icon name="logout" size={18} /></button>
          </div>
        </aside>
        <div className="main"><Outlet /></div>
      </div>
    </>
  );
}
