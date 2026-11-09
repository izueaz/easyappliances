/** Mobile number with a country-code picker first (NZ +64 by default). Digits only; saved as "+64 213301188" via makePhone(). */
import { COUNTRIES, digitsOnly } from '@core/contact';
import { FieldError } from './kit';

export function PhoneInput({ id, label = 'Mobile', iso, number, onChange, error }: {
  id: string; label?: string; iso: string; number: string; onChange: (iso: string, number: string) => void; error?: string;
}) {
  return (
    <label className="f" htmlFor={id}>{label}
      <span className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
        <select className="in" aria-label="Country code" value={iso} onChange={ev => onChange(ev.target.value, number)} style={{ width: 'auto', flex: 'none' }}>
          {COUNTRIES.map(c => <option key={c.iso} value={c.iso} title={c.name}>{c.iso} {c.dial}</option>)}
        </select>
        <input className="in" id={id} type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="21 123 4567" value={number}
          onChange={ev => onChange(iso, digitsOnly(ev.target.value))} aria-label={label} aria-invalid={!!error} style={{ flex: 1, minWidth: 0 }} />
      </span>
      <FieldError msg={error} />
    </label>
  );
}
