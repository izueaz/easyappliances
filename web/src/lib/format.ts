/** Display formatting (en-NZ) — same rules as the prototype. */
export const money = (n: number | undefined) =>
  '$' + Number(n || 0).toLocaleString('en-NZ', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
export const money2 = (n: number | undefined) =>
  '$' + Number(n || 0).toLocaleString('en-NZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const fmtDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-NZ', { weekday: 'short', day: 'numeric', month: 'short' }) : '—';
export const fmtTime = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleTimeString('en-NZ', { hour: 'numeric', minute: '2-digit' }) : '';
export const fmtDT = (iso?: string | null) => (iso ? `${fmtDate(iso)}, ${fmtTime(iso)}` : '—');

export const ago = (iso: string) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return Math.round(s / 60) + ' min ago';
  if (s < 86400) return Math.round(s / 3600) + ' h ago';
  return fmtDate(iso);
};

export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => ymd(new Date());
export const initials = (n?: string) => (n || '?').split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase();
export const firstName = (n?: string) => (n || '').split(' ')[0];

/** The next n working days (Mon–Sat), starting tomorrow. */
export function nextDays(n: number): string[] {
  const out: string[] = [];
  const d = new Date(); d.setHours(12);
  while (out.length < n) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0) out.push(ymd(d)); }
  return out;
}

export const ORDINAL = ['1st', '2nd', '3rd'];
/** Strict email check, shared with the Android app (core/contact.ts). */
export { validEmail } from '@core/contact';
