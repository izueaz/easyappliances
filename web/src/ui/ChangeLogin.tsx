/** "Change email / password" — the signed-in user changes their own login after re-entering their current password. */
import { useState, type FormEvent } from 'react';
import { useAuth } from '../data/auth';
import { validEmail } from '../lib/format';
import { FieldError } from './kit';
import { errorText, useToast } from './toast';

export function ChangeLogin() {
  const { user, changeLogin } = useAuth();
  const toast = useToast();
  const [d, setD] = useState({ current: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError(''); setDone('');
    const newEmail = d.email.trim();
    if (!newEmail && !d.password) return setError('Enter a new email, a new password, or both.');
    if (newEmail && !validEmail(newEmail)) return setError('Enter a valid new email address.');
    if (d.password && d.password.length < 8) return setError('Use at least 8 characters for the new password.');
    if (d.password !== d.confirm) return setError('The new passwords don’t match.');
    if (!d.current) return setError('Enter your current password to confirm it’s you.');
    setBusy(true);
    try {
      const r = await changeLogin({ currentPassword: d.current, newEmail: newEmail || undefined, newPassword: d.password || undefined });
      const parts = [r.passwordChanged && 'Your password has been changed.',
        r.emailLinkSentTo && `We’ve sent a confirmation link to ${r.emailLinkSentTo}. Your sign-in email changes when you click it; then sign in with the new address.`].filter(Boolean);
      setDone(parts.join(' ') || 'Nothing changed.');
      setD({ current: '', email: '', password: '', confirm: '' });
      toast(r.passwordChanged ? 'Password changed' : 'Confirmation email sent', 'shield');
    } catch (x) {
      const code = (x as { code?: string }).code;
      setError(code === 'auth/invalid-credential' || code === 'auth/wrong-password' ? 'Your current password isn’t right.'
        : code === 'auth/requires-recent-login' ? 'For your security, sign out and in again, then retry.'
        : code === 'auth/email-already-in-use' ? 'Another account already uses that email.' : errorText(x));
    } finally { setBusy(false); }
  };

  return (
    <form className="card stack" noValidate onSubmit={submit} aria-labelledby="cl-h">
      <div className="stack-sm" style={{ gap: 4 }}><h3 id="cl-h">Change email / password</h3>
        <span className="small muted">Signed in as <strong>{user?.email}</strong>. Fill in only what you want to change.</span></div>
      <div className="grid g2" style={{ gap: 12 }}>
        <label className="f" htmlFor="cl-email">New email<input className="in" id="cl-email" type="email" autoComplete="email" value={d.email} onChange={e => setD({ ...d, email: e.target.value })} /></label>
        <span />
        <label className="f" htmlFor="cl-pw">New password<input className="in" id="cl-pw" type="password" autoComplete="new-password" value={d.password} onChange={e => setD({ ...d, password: e.target.value })} /></label>
        <label className="f" htmlFor="cl-pw2">Repeat new password<input className="in" id="cl-pw2" type="password" autoComplete="new-password" value={d.confirm} onChange={e => setD({ ...d, confirm: e.target.value })} /></label>
      </div>
      <label className="f" htmlFor="cl-cur">Current password<input className="in" id="cl-cur" type="password" autoComplete="current-password" value={d.current} onChange={e => setD({ ...d, current: e.target.value })} /></label>
      <FieldError msg={error} />
      {done && <div className="banner info" role="status">{done}</div>}
      <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn pri" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Update sign-in details'}</button></div>
    </form>
  );
}
