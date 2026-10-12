/* Forgot password — its own page (linked from Sign in). Firebase emails a reset link; no server or key needed. */
import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { validEmail } from '../../lib/format';
import { useAuth } from '../../data/auth';
import { Icon } from '../../ui/Icon';
import { FieldError } from '../../ui/kit';
import { errorText } from '../../ui/toast';

export default function ForgotPassword() {
  const { resetPassword } = useAuth();
  const loc = useLocation();
  const [email, setEmail] = useState((loc.state as { email?: string } | null)?.email ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!validEmail(email)) return setError('Enter the email address you signed up with.');
    setBusy(true);
    try {
      await resetPassword(email);
      setSentTo(email.trim());
    } catch (err) {
      // Don't reveal whether an account exists for the address.
      if ((err as { code?: string })?.code === 'auth/user-not-found') setSentTo(email.trim());
      else setError(errorText(err));
    } finally { setBusy(false); }
  };

  return (
    <section className="wrap page"><div className="card stack" style={{ maxWidth: 480, margin: '0 auto' }}>
      {sentTo ? (
        <>
          <div className="stack-sm" style={{ gap: 4 }}>
            <h2>Check your email</h2>
            <p className="muted">If an account exists for <b>{sentTo}</b>, we’ve sent it a link to choose a new password.
              The link works once and expires after an hour. Check your spam folder if it hasn’t arrived in a few minutes.</p>
          </div>
          <Link className="btn pri block" to="/signin" style={{ textDecoration: 'none' }}>Back to sign in</Link>
          <button type="button" className="linkish small" onClick={() => setSentTo('')}>Use a different email address</button>
        </>
      ) : (
        <form className="stack" noValidate onSubmit={submit}>
          <div className="stack-sm" style={{ gap: 4 }}>
            <h2>Forgot your password?</h2>
            <p className="muted">Enter the email address you sign in with and we’ll email you a link to choose a new password.</p>
          </div>
          <label className="f" htmlFor="fp-email">Email address
            <input className="in" id="fp-email" type="email" autoComplete="email" autoFocus value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
          </label>
          <FieldError msg={error} />
          <button className="btn pri block" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
          <div className="between small">
            <Link to="/signin">Back to sign in</Link>
            <span className="muted">No longer have that email? Call the office.</span>
          </div>
          <div className="row small muted" style={{ gap: 6 }}><Icon name="shield" size={14} /> Secured by Firebase Authentication</div>
        </form>
      )}
    </div></section>
  );
}
