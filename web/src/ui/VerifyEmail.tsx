/** Shown to a signed-in customer whose email is not verified yet: bookings and shop orders are refused by the rules until then. */
import { useState } from 'react';
import { useAuth } from '../data/auth';
import { Icon } from './Icon';
import { errorText, useToast } from './toast';

export function VerifyEmailBanner() {
  const { user, role, verified, resendVerification, checkVerified } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState('');
  if (!user || role !== 'customer' || verified) return null;

  const run = async (what: 'check' | 'send') => {
    setBusy(what);
    try {
      if (what === 'send') { await resendVerification(); toast(`Verification email sent to ${user.email}`, 'mail'); }
      else if (await checkVerified()) toast('Email verified — thank you', 'check');
      else toast('Not verified yet — open the link in the email we sent you, then try again', 'mail');
    } catch (e) { toast(errorText(e), 'mail'); }
    finally { setBusy(''); }
  };

  return (
    <div className="wrap" style={{ paddingTop: 16 }}>
      <div className="banner warn" role="status" data-testid="verify-email" style={{ flexWrap: 'wrap', gap: 12 }}>
        <Icon name="mail" size={18} />
        <span style={{ flex: 1, minWidth: 220 }}><strong>Please verify your email.</strong> We sent a link to {user.email}. Open it to book repairs and order from the shop.</span>
        <button type="button" className="btn pri sm" disabled={!!busy} onClick={() => void run('check')}>{busy === 'check' ? 'Checking…' : 'I’ve verified'}</button>
        <button type="button" className="btn out sm" disabled={!!busy} onClick={() => void run('send')}>{busy === 'send' ? 'Sending…' : 'Resend email'}</button>
      </div>
    </div>
  );
}
