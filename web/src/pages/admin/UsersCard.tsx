/**
 * Admin › Settings › Users — every sign-in (users/{uid}). Admins can:
 *  - switch an account on/off (users/{uid}.active — the rules then block that user everywhere)
 *  - send Firebase's built-in password-reset email (from the browser; no server key)
 * Roles are NOT editable here: they are set only by `npm run set-role` on a trusted computer.
 */
import { useState } from 'react';
import { collection, doc, updateDoc } from 'firebase/firestore';
import { sendPasswordResetEmail } from 'firebase/auth';
import type { Role } from '@shared/types';
import { auth, db } from '../../lib/firebase';
import { useAuth } from '../../data/auth';
import { useLiveQuery } from '../../data/hooks';
import { fmtDate } from '../../lib/format';
import { Avatar, Search, Toggle } from '../../ui/kit';
import { errorText, useToast } from '../../ui/toast';

interface UserProfile { email: string; name: string; role: Role; active: boolean; createdAt?: string }
const ROLE_LABEL: Record<Role, string> = { admin: 'Admin', staff: 'Office staff', technician: 'Technician', customer: 'Customer' };

export function UsersCard() {
  const { user, role } = useAuth();
  const admin = role === 'admin';
  const toast = useToast();
  const users = useLiveQuery<UserProfile>(admin ? collection(db, 'users') : null, admin ? 'users:all' : 'users:none');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState('');
  const order: Record<Role, number> = { admin: 0, staff: 1, technician: 2, customer: 3 };
  const list = users.data
    .filter(u => !q || `${u.name} ${u.email} ${u.role}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (order[a.role] ?? 9) - (order[b.role] ?? 9) || a.name.localeCompare(b.name));

  const setActive = async (id: string, email: string, active: boolean) => {
    if (!active && !confirm(`Deactivate ${email}? They will be signed out and blocked until an admin switches them back on.`)) return;
    setBusy(id);
    try { await updateDoc(doc(db, 'users', id), { active }); toast(active ? `${email} reactivated` : `${email} deactivated`, 'shield'); }
    catch (e) { toast(errorText(e), 'shield'); } finally { setBusy(''); }
  };
  const reset = async (id: string, email: string) => {
    setBusy(id);
    try { await sendPasswordResetEmail(auth, email); toast(`Password reset email sent to ${email}`, 'mail'); }
    catch (e) { toast(errorText(e), 'shield'); } finally { setBusy(''); }
  };

  return (
    <div className="card pad0">
      <div className="card-h">
        <div><h3>Users</h3><span className="small muted">Switch accounts on or off and send password reset emails. Roles are changed only with the admin script.</span></div>
        {admin && <Search id="users-q" value={q} onChange={setQ} placeholder="Search users" />}
      </div>
      {!admin ? <p className="small muted" style={{ padding: '0 24px 20px' }}>Only an administrator can manage users.</p> : (
        <div className="tbl-wrap"><table className="t"><thead><tr><th>User</th><th>Role</th><th>Since</th><th>Active</th><th /></tr></thead><tbody>
          {list.map(u => {
            const me = u.id === user?.uid;
            return (
              <tr key={u.id} data-testid={`user-${u.email}`}>
                <td><span className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><Avatar name={u.name} size={32} soft={!u.active} />
                  <span><strong>{u.name}{me ? ' (you)' : ''}</strong><span className="sub">{u.email}</span></span></span></td>
                <td><span className={`pill ${u.role === 'customer' ? '' : 'info'}`}>{ROLE_LABEL[u.role] ?? u.role}</span></td>
                <td>{u.createdAt ? fmtDate(u.createdAt) : '—'}</td>
                <td><span className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
                  <Toggle on={u.active !== false} label={`${u.email} active`} disabled={me || busy === u.id} onChange={v => setActive(u.id, u.email, v)} />
                  <span className={`pill ${u.active === false ? 'bad' : 'ok'}`}>{u.active === false ? 'Deactivated' : 'Active'}</span></span></td>
                <td style={{ textAlign: 'right' }}><button className="btn out sm" disabled={busy === u.id} onClick={() => reset(u.id, u.email)}>Send password reset email</button></td>
              </tr>
            );
          })}
          {!users.loading && !list.length && <tr><td colSpan={5} className="empty">No users match.</td></tr>}
        </tbody></table></div>
      )}
    </div>
  );
}
