/**
 * Contact details shared by the web and Android apps: a strict email check and international phone numbers.
 * Phones are stored as "+<country code> <national digits>", e.g. "+64 213301188" (no leading trunk 0).
 * firestore.rules / firestore.blaze.rules check the same shape (phoneOk) when a customer saves a phone.
 * Older records may still hold local NZ numbers ("021 330 1188"); splitPhone() reads both.
 */

export interface Country { iso: string; name: string; dial: string; min: number; max: number }

/** Countries offered in the picker, NZ first. min/max = national digits after the code (without the leading 0). */
export const COUNTRIES: Country[] = [
  { iso: 'NZ', name: 'New Zealand', dial: '+64', min: 8, max: 10 },
  { iso: 'AU', name: 'Australia', dial: '+61', min: 9, max: 9 },
  { iso: 'FJ', name: 'Fiji', dial: '+679', min: 7, max: 7 },
  { iso: 'WS', name: 'Samoa', dial: '+685', min: 5, max: 7 },
  { iso: 'TO', name: 'Tonga', dial: '+676', min: 5, max: 7 },
  { iso: 'CK', name: 'Cook Islands', dial: '+682', min: 5, max: 5 },
  { iso: 'GB', name: 'United Kingdom', dial: '+44', min: 10, max: 10 },
  { iso: 'US', name: 'United States / Canada', dial: '+1', min: 10, max: 10 },
  { iso: 'IN', name: 'India', dial: '+91', min: 10, max: 10 },
  { iso: 'NP', name: 'Nepal', dial: '+977', min: 9, max: 10 },
  { iso: 'NG', name: 'Nigeria', dial: '+234', min: 10, max: 10 },
  { iso: 'CN', name: 'China', dial: '+86', min: 11, max: 11 },
  { iso: 'PH', name: 'Philippines', dial: '+63', min: 10, max: 10 },
  { iso: 'ZA', name: 'South Africa', dial: '+27', min: 9, max: 9 },
];
export const DEFAULT_COUNTRY = 'NZ';

export const countryOf = (iso: string): Country => COUNTRIES.find(c => c.iso === iso) ?? COUNTRIES[0];

/** A real-looking address: name@domain.tld with a letters-only TLD — "123456789" or "1@2.3" are refused. */
export function validEmail(s: string): boolean {
  return /^[A-Za-z0-9._%+'-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/.test(s.trim());
}

/** Keep only digits while typing (spaces, dashes, letters and a pasted "+64" are dropped). */
export const digitsOnly = (s: string) => s.replace(/\D/g, '');

/** Build the stored phone from the picked country and the typed number, or explain what is wrong. */
export function makePhone(iso: string, typed: string): { phone: string; error?: undefined } | { phone?: undefined; error: string } {
  const c = countryOf(iso);
  const national = digitsOnly(typed).replace(/^0+/, '');
  if (!national) return { error: 'Enter your mobile number' };
  if (national.length < c.min || national.length > c.max) {
    const n = c.min === c.max ? `${c.min}` : `${c.min}–${c.max}`;
    return { error: `A ${c.name} number has ${n} digits after ${c.dial} (leave out the first 0)` };
  }
  return { phone: `${c.dial} ${national}` };
}

/** Split a stored phone back into picker + number for editing. Old local numbers are treated as NZ. */
export function splitPhone(stored: string | undefined): { iso: string; number: string } {
  const s = (stored ?? '').trim();
  if (s.startsWith('+')) {
    const byLongest = [...COUNTRIES].sort((a, b) => b.dial.length - a.dial.length);
    const c = byLongest.find(x => s.replace(/\s/g, '').startsWith(x.dial));
    if (c) return { iso: c.iso, number: digitsOnly(s.replace(/\s/g, '').slice(c.dial.length)) };
  }
  return { iso: DEFAULT_COUNTRY, number: digitsOnly(s).replace(/^0+/, '') };
}
