import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import type { Role } from '@shared/types';
import { isStaffRole, useAuth } from '../data/auth';
import { Loading } from '../ui/kit';

/** Pages that need a signed-in user with one of the given roles. Signed-out visitors go to /signin and come back. */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user, role, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <div className="center-page"><Loading /></div>;
  if (!user) return <Navigate to="/signin" replace state={{ next: loc.pathname + loc.search }} />;
  if (!role || !roles.includes(role)) return <WrongRole role={role} />;
  return <>{children}</>;
}

function WrongRole({ role }: { role: Role | null }) {
  const home = isStaffRole(role) ? ['/admin', 'the admin console'] : role === 'technician' ? ['/tech', 'your jobs'] : ['/dashboard', 'your dashboard'];
  return (
    <section className="wrap page">
      <div className="card empty stack" style={{ alignItems: 'center' }}>
        <h2>This page isn’t available for your account</h2>
        <p className="muted">You’re signed in as {role === 'admin' ? 'an administrator' : role === 'staff' ? 'office staff' : role === 'technician' ? 'a technician' : 'a customer'}.</p>
        <Link className="btn pri" to={home[0]} style={{ textDecoration: 'none' }}>Go to {home[1]}</Link>
      </div>
    </section>
  );
}

export const STAFF: Role[] = ['staff', 'admin'];
export const CUSTOMER: Role[] = ['customer'];
