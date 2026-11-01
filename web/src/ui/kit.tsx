/** Small presentational components — the prototype's design-system pieces as React components. */
import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Fulfilment, JobStatus } from '@shared/types';
import { FUL, STATUS } from '../lib/domain';
import { initials } from '../lib/format';
import { Icon, type IconName } from './Icon';

export function IBox({ icon, size = 36, style, iconStyle }: { icon: IconName; size?: number; style?: CSSProperties; iconStyle?: CSSProperties }) {
  return <span className="ibox" style={{ width: size, height: size, ...style }}><Icon name={icon} size={Math.round(size * 0.5)} style={iconStyle} /></span>;
}

export function Avatar({ name, size = 36, soft = false, style }: { name?: string; size?: number; soft?: boolean; style?: CSSProperties }) {
  return <span className={`av ${soft ? 'soft' : ''}`} style={{ width: size, height: size, fontSize: size >= 48 ? 15 : undefined, ...style }} aria-hidden="true">{initials(name)}</span>;
}

export function StatusBadge({ status }: { status: JobStatus }) {
  const [label, kind] = STATUS[status] ?? [status, ''];
  return <span className={`pill dot ${kind}`}>{label}</span>;
}

export function FulBadge({ status }: { status: Fulfilment }) {
  const [label, kind] = FUL[status] ?? [status, ''];
  return <span className={`pill ${kind}`}>{label}</span>;
}

export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return <button type="button" className="toggle" aria-pressed={on} aria-label={label} disabled={disabled}
    style={disabled ? { opacity: 0.5, cursor: 'not-allowed' } : undefined} onClick={() => onChange(!on)} />;
}

export function Stars({ rating }: { rating: number }) {
  return (
    <span className="stars" aria-label={`${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map(i => (
        <svg key={i} width="14" height="14" viewBox="0 0 24 24" fill={i <= Math.round(rating) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} aria-hidden="true">
          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z" />
        </svg>
      ))}
    </span>
  );
}

export function Stepper({ steps, active }: { steps: string[]; active: number }) {
  return (
    <div className="card flat stepper" style={{ padding: '18px 24px' }}>
      {steps.map((t, i) => (
        <div key={t} style={{ display: 'contents' }}>
          <div className={`step ${i < active ? 'done' : i === active ? 'on' : ''}`}>
            <span className="n">{i < active ? <Icon name="check" size={16} /> : i + 1}</span>
            <span><span className="over" style={{ fontSize: 10.5 }}>Step {i + 1}</span><br />
              <strong style={{ fontSize: 13.5, color: i > active ? 'var(--ink-2)' : undefined }}>{t}</strong></span>
          </div>
          {i < steps.length - 1 && <span className={`step-line ${i < active ? 'done' : ''}`} />}
        </div>
      ))}
    </div>
  );
}

export function Kpi({ icon, label, value, delta, tone = '' }: { icon: IconName; label: string; value: ReactNode; delta?: ReactNode; tone?: '' | 'ok' | 'warn' | 'bad' }) {
  const color = tone === 'ok' ? 'var(--ok-ink)' : tone === 'warn' ? 'var(--warn-ink)' : tone === 'bad' ? 'var(--bad-ink)' : 'var(--ink-2)';
  return (
    <div className="card kpi" style={{ padding: 20 }}>
      <div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><IBox icon={icon} /><span className="muted" style={{ fontWeight: 500 }}>{label}</span></div>
      <span className="v tnum">{value}</span>
      {delta && <span className="small" style={{ color }}>{delta}</span>}
    </div>
  );
}

export function PageHead({ title, sub, actions }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="ph-head">
      <div className="stack-sm" style={{ gap: 4 }}><h1 className="row" style={{ gap: 12, color: '#14213D' }}>{title}</h1>{sub && <p className="muted" style={{ color: '#5B6B82' }}>{sub}</p>}</div>
      {actions && <div className="row">{actions}</div>}
    </div>
  );
}

export const Crumb = ({ children }: { children: ReactNode }) => <div className="crumb">{children}</div>;

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return <div className="empty row" style={{ justifyContent: 'center', gap: 12 }} role="status"><span className="spin" />{label}</div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function Search({ value, onChange, placeholder, width = 200, id }: { value: string; onChange: (v: string) => void; placeholder: string; width?: number; id: string }) {
  return (
    <label className="row" style={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 10, padding: '0 12px', gap: 8, flexWrap: 'nowrap' }}>
      <Icon name="search" size={16} className="muted" />
      <input className="in" id={id} style={{ border: 0, minHeight: 40, paddingInline: 0, boxShadow: 'none', width }} placeholder={placeholder}
        value={value} onChange={e => onChange(e.target.value)} aria-label={placeholder} />
    </label>
  );
}

/** A Link styled as a button. */
export const ButtonLink = ({ to, className = 'btn out', children, ...rest }: { to: string; className?: string; children: ReactNode; [k: string]: unknown }) =>
  <Link to={to} className={className} style={{ textDecoration: 'none' }} {...rest}>{children}</Link>;

export function FieldError({ msg }: { msg?: string }) {
  return msg ? <span className="err" role="alert">{msg}</span> : null;
}
