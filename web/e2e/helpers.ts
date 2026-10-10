import { expect, type Page } from '@playwright/test';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** web/ (the package is an ES module, so there is no __dirname). */
export const WEB_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const PASSWORD = 'Passw0rd!';
export const SARAH = 'sarah.m@gmail.com';
export const MERE = 'mere@easyappliances.test';
export const JAMES = 'james@easyappliances.test';
export const ADMIN = 'admin@easyappliances.test';

/** Sign in through the real form and wait until the role's home page has loaded. */
export async function signIn(page: Page, email: string, landing: RegExp) {
  // Surface browser-side errors in the test output (Firestore / rules problems show up here first).
  page.on('console', m => { if (m.type() === 'error' || (m.type() === 'warning' && /firestore|firebase/i.test(m.text()))) console.log(`[browser ${m.type()}] ${m.text().slice(0, 500)}`); });
  page.on('pageerror', e => console.log(`[browser pageerror] ${e.message.slice(0, 500)}`));
  await page.goto('/signin');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(landing);
}

export async function toast(page: Page, text: string | RegExp) {
  await expect(page.locator('#toast')).toContainText(text);
}
