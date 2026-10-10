/* F05 New service request */
import { useEffect, useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { APPLIANCES, MAX_PHOTO_BYTES, MAX_PHOTOS, VISIT_WINDOWS } from '@shared/constants';
import type { NotifyPrefs } from '@shared/types';
import { useBooking } from '../../data/booking';
import { useStore } from '../../data/store';
import { APPL_ICON } from '../../lib/domain';
import { BACKEND_MODE } from '../../lib/env';
import { money2, nextDays, ORDINAL } from '../../lib/format';
import { dayLabel } from '../../lib/time';
import { Icon } from '../../ui/Icon';
import { Crumb, FieldError, IBox, Stepper, Toggle } from '../../ui/kit';
import { useToast } from '../../ui/toast';

export const BOOK_STEPS = ['Appliance', 'Fault & photos', 'Preferred times', 'Review & submit'];

/** Which notification channels exist on the current plan. */
export const NOTIFY_CHANNELS: Array<[keyof NotifyPrefs, string, 'bell' | 'message' | 'mail', string]> = [
  ['email', 'Email', 'mail', ''],
  ['push', 'Mobile app', 'bell', 'Push notifications in the Android app'],
  ['sms', 'SMS', 'message', BACKEND_MODE === 'spark' ? 'Available when SMS is enabled' : ''],
];

export default function Book() {
  const { draft: d, update, ensurePrefs } = useBooking();
  const { me, settings } = useStore();
  const nav = useNavigate();
  const toast = useToast();
  const [e, setE] = useState<{ fault?: string; slots?: string; photos?: string }>({});
  useEffect(() => { if (me?.prefs) ensurePrefs(me.prefs); }, [me, ensurePrefs]);
  const days = nextDays(6);
  const selIdx = (date: string, w: string) => d.slots.findIndex(s => s.date === date && s.window === w);

  const pickSlot = (date: string, window: string) => {
    const i = selIdx(date, window);
    if (i >= 0) update({ slots: d.slots.filter((_, k) => k !== i) });
    else if (d.slots.length < 3) update({ slots: [...d.slots, { date, window }] });
    else toast('You can choose up to 3 slots — remove one first', 'calendar');
  };
  const addPhotos = (ev: ChangeEvent<HTMLInputElement>) => {
    const files = [...(ev.target.files ?? [])]; ev.target.value = '';
    const errs: string[] = []; const add = [...d.photos];
    for (const f of files) {
      if (add.length >= MAX_PHOTOS) { errs.push(`Only ${MAX_PHOTOS} photos can be attached`); break; }
      if (!f.type.startsWith('image/')) { errs.push(`${f.name} isn’t an image`); continue; }
      if (f.size > MAX_PHOTO_BYTES) { errs.push(`${f.name} is larger than 5 MB`); continue; }
      add.push({ file: f, preview: URL.createObjectURL(f) });
    }
    update({ photos: add });
    setE(x => ({ ...x, photos: errs.join(' · ') || undefined }));
  };
  const toReview = () => {
    const err: typeof e = {};
    if (d.fault.trim().length < 10) err.fault = 'Describe the fault in a sentence or two (at least 10 characters).';
    if (!d.slots.length) err.slots = 'Choose at least one preferred visit time.';
    setE(err);
    if (!Object.keys(err).length) nav('/book/review');
  };
  const via = NOTIFY_CHANNELS.filter(([k]) => d.notify[k]).map(([, l]) => l).join(', ') || 'in-app updates';

  return (
    <section className="wrap page stack" style={{ gap: 24 }}>
      <div className="stack-sm" style={{ gap: 4 }}><Crumb><Link to="/">Home</Link> / Book a repair</Crumb><h1>Log a service request</h1>
        <p className="muted">Takes about 2 minutes. We’ll confirm your appointment in your account and by {via}.</p></div>
      <Stepper steps={BOOK_STEPS} active={0} />
      <div className="split">
        <form className="card stack" style={{ gap: 24 }} noValidate onSubmit={ev => { ev.preventDefault(); toReview(); }}>
          <div className="stack-sm"><h3>Appliance details</h3><p className="muted small">Help our technicians bring the right parts first time.</p></div>
          <div className="grid g2" style={{ gap: 12 }}>
            <label className="f" htmlFor="b-app">Appliance type
              <select className="in" id="b-app" value={d.appliance} onChange={ev => update({ appliance: ev.target.value })}>{APPLIANCES.map(a => <option key={a}>{a}</option>)}</select></label>
            <label className="f" htmlFor="b-brand">Brand<input className="in" id="b-brand" value={d.brand} onChange={ev => update({ brand: ev.target.value })} placeholder="e.g. Fisher & Paykel" /></label>
            <label className="f" htmlFor="b-model">Model number <span className="muted" style={{ fontWeight: 400 }}>(optional)</span>
              <input className="in" id="b-model" value={d.model} onChange={ev => update({ model: ev.target.value })} placeholder="On the label inside the door" /></label>
            <label className="f" htmlFor="b-year">Year purchased <span className="muted" style={{ fontWeight: 400 }}>(optional)</span>
              <input className="in" id="b-year" inputMode="numeric" value={d.year} onChange={ev => update({ year: ev.target.value })} placeholder="e.g. 2019" /></label>
          </div>
          <label className="f" htmlFor="b-fault">Describe the fault
            <textarea className="in" id="b-fault" maxLength={1000} value={d.fault} onChange={ev => update({ fault: ev.target.value })} placeholder="What happens, when it started, any error code on the display" />
            <FieldError msg={e.fault} /></label>
          <hr className="divider" />
          <div className="stack-sm"><h3>Photos</h3><p className="muted small">{d.photos.length} of {MAX_PHOTOS} added · JPG, PNG or HEIC up to 5 MB each</p></div>
          <div className="thumbs">
            {d.photos.map((p, i) => (
              <div key={p.preview} className="thumb" style={{ backgroundImage: `url("${p.preview}")` }} title={p.file.name}>
                <button type="button" aria-label={`Remove ${p.file.name}`} onClick={() => update({ photos: d.photos.filter((_, k) => k !== i) })}><Icon name="x" size={14} /></button>
              </div>
            ))}
            {d.photos.length < MAX_PHOTOS && (
              <label className="drop" htmlFor="b-photos"><Icon name="upload" size={22} /><strong className="small">Add photos</strong>
                <span className="small muted">{MAX_PHOTOS - d.photos.length} more allowed</span>
                <input id="b-photos" type="file" accept="image/*" multiple hidden onChange={addPhotos} data-testid="photo-input" /></label>
            )}
          </div>
          <FieldError msg={e.photos} />
          <hr className="divider" />
          <div className="stack-sm"><h3>Preferred visit times</h3><p className="muted small">Choose up to 3 slots in order of preference — we’ll confirm one within 30 minutes during business hours.</p></div>
          <div className="tbl-wrap"><div style={{ display: 'grid', gridTemplateColumns: `repeat(${days.length},minmax(110px,1fr))`, gap: 8, minWidth: 680 }}>
            {days.map(dd => (
              <div key={dd} className="stack-sm" style={{ gap: 6 }}><strong className="small" style={{ textAlign: 'center' }}>{dayLabel(dd)}</strong>
                {VISIT_WINDOWS.map(w => { const i = selIdx(dd, w); return (
                  <button key={w} type="button" className={`slot ${i >= 0 ? 'on' : ''}`} style={{ padding: 8, justifyContent: 'center', fontSize: 12 }}
                    aria-pressed={i >= 0} aria-label={`${dayLabel(dd)} ${w}`} onClick={() => pickSlot(dd, w)}>
                    {i >= 0 && <span className="pill info" style={{ padding: '1px 6px' }}>{ORDINAL[i]}</span>}{w.replace(' – ', '–')}
                  </button>); })}
              </div>
            ))}
          </div></div>
          <FieldError msg={e.slots} />
          <div className="between"><Link className="btn out" to={me ? '/dashboard' : '/'} style={{ textDecoration: 'none' }}>Cancel</Link>
            <button className="btn pri" type="submit">Continue to review</button></div>
        </form>

        <div className="stack panel" style={{ gap: 20 }}>
          <div className="card stack-sm"><h3>Request summary</h3>
            <div className="row" style={{ gap: 12, flexWrap: 'nowrap' }}><IBox icon={APPL_ICON(d.appliance)} /><div><span className="small muted">Appliance</span><br /><strong>{(d.brand ? d.brand + ' ' : '') + d.appliance.toLowerCase()}</strong></div></div>
            <div className="row" style={{ gap: 12, flexWrap: 'nowrap' }}><IBox icon="pin" /><div><span className="small muted">Service address</span><br /><strong>{me ? `${me.address}, ${me.suburb}` : '—'}</strong></div></div>
            <hr className="divider" />
            <div className="between"><span className="muted">Call-out &amp; diagnosis</span><strong>{money2(settings.callOutFee)}</strong></div>
            <div className="between"><span className="muted">Payment</span><strong>After the repair</strong></div>
            <div className="banner warn"><Icon name="package" size={18} /> A deposit may be requested if parts need to be ordered.</div>
          </div>
          <div className="card stack-sm"><h3>Notify me via</h3>
            <div className="between"><span className="row" style={{ gap: 10 }}><Icon name="bell" size={18} /> In-app updates</span><span className="small muted">Always on</span></div>
            {NOTIFY_CHANNELS.map(([k, l, i, note]) => (
              <div key={k} className="between"><span className="row" style={{ gap: 10 }}><Icon name={i} size={18} /> {l}{note && <span className="sub">{note}</span>}</span>
                <Toggle on={d.notify[k]} label={l} onChange={v => update({ notify: { ...d.notify, [k]: v } })} /></div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
