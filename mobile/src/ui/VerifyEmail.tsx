/** Shown to a customer whose email is not verified yet — the rules refuse their bookings and shop orders until then (same as the website). */
import { useState } from 'react';
import { errorText, useAuth } from '../data/auth';
import { Banner, Body, Button, Card, Row } from './kit';

export function VerifyEmailCard() {
  const { user, role, verified, resendVerification, checkVerified } = useAuth();
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState<{ tone: 'ok' | 'bad' | 'info'; text: string } | null>(null);
  if (!user || role !== 'customer' || verified) return null;

  const run = async (what: 'check' | 'send') => {
    setBusy(what); setNote(null);
    try {
      if (what === 'send') { await resendVerification(); setNote({ tone: 'ok', text: `Verification email sent to ${user.email}.` }); }
      else if (!(await checkVerified())) setNote({ tone: 'info', text: 'Not verified yet — open the link in the email we sent you, then tap “I’ve verified”.' });
    } catch (e) { setNote({ tone: 'bad', text: errorText(e) }); }
    finally { setBusy(''); }
  };

  return (
    <Card>
      <Banner tone="warn">Please verify your email. We sent a link to {user.email}. Open it to book repairs and order from the shop.</Banner>
      {note ? <Banner tone={note.tone}>{note.text}</Banner> : null}
      <Row gap={1}>
        <Button small title={busy === 'check' ? 'Checking…' : 'I’ve verified'} disabled={!!busy} onPress={() => void run('check')} />
        <Button small variant="outline" title={busy === 'send' ? 'Sending…' : 'Resend email'} disabled={!!busy} onPress={() => void run('send')} />
      </Row>
      <Body muted>Can’t find it? Check your spam folder.</Body>
    </Card>
  );
}
