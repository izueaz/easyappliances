/** ISO timestamp in New Zealand time — same format as nowNZ() in functions/src/admin.ts. */
export function nowNZ(d: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-NZ', {
    timeZone: 'Pacific/Auckland', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZoneName: 'longOffset',
  }).formatToParts(d);
  const get = (t: string) => parts.find(p => p.type === t)?.value ?? '';
  const hour = get('hour').replace('24', '00');
  let off = get('timeZoneName').replace('GMT', '');
  if (!/^[+-]\d\d:\d\d$/.test(off)) {
    // Engines without 'longOffset' (e.g. Hermes on Android): derive the offset from NZ wall-clock time vs UTC.
    const wall = Date.UTC(+get('year'), +get('month') - 1, +get('day'), +hour, +get('minute'), +get('second'));
    const mins = Math.round((wall - Math.floor(d.getTime() / 1000) * 1000) / 60000);
    const abs = Math.abs(mins);
    off = `${mins < 0 ? '-' : '+'}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
  }
  return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}:${get('second')}${off}`;
}

/** "Thu 9 Oct" for a YYYY-MM-DD slot date. */
export const dayLabel = (ymd: string) =>
  new Date(ymd + 'T12:00:00').toLocaleDateString('en-NZ', { weekday: 'short', day: 'numeric', month: 'short' });

export const money = (n: number) => '$' + n.toLocaleString('en-NZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
