/** Shared app logic for the web app and the Android app (Firebase Spark). Import from here, not from the files. */
export { configureCore, type CoreConfig, type CorePlatform } from './runtime';
export { ConfigError } from './errors';
export { nowNZ, dayLabel, money } from './time';
export { newJobId, jobAmount, validatePhoto, getSettings, priceCart, buildJob } from './common';
export { COUNTRIES, DEFAULT_COUNTRY, countryOf, validEmail, digitsOnly, makePhone, splitPhone, type Country } from './contact';
export { watchAlerts, markAlertRead, unreadCount, type Alert } from './alerts';
export { sparkBackend } from './spark';
export type * from './types';
