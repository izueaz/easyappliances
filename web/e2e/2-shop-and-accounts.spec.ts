/** Shop: cart → order → pay → office confirms (stock taken) → fulfil. Accounts: register, guards, settings permissions. */
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ADMIN, MERE, SARAH, WEB_DIR, signIn, toast } from './helpers';

test.describe.configure({ mode: 'serial' });

const seed = JSON.parse(readFileSync(resolve(WEB_DIR, '..', 'seed', 'seed.json'), 'utf8')) as { products: Array<{ id: string; name: string; stock: number; price: number; published: boolean }> };
const product = seed.products.find(p => p.published && p.stock >= 2)!;
const ORDER = 'SO-2322';
const nzd = (n: number) => '$' + n.toLocaleString('en-NZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

test('customer orders a product and is sent to payment', async ({ page }) => {
  await signIn(page, SARAH, /\/dashboard$/);
  await page.goto(`/shop/${product.id}`);
  await expect(page.getByRole('heading', { name: product.name })).toBeVisible();
  await page.getByRole('button', { name: 'Add to cart' }).first().click();   // the main button, before "You may also like"
  await toast(page, `${product.name} added to cart`);
  await page.getByRole('link', { name: /Cart, 1 item/ }).click();
  await page.getByRole('button', { name: 'Click & collect' }).click();
  await page.getByRole('button', { name: /^Place order/ }).click();
  await expect(page).toHaveURL(/\/pay\/demo/);
  await expect(page.getByTestId('pay-ref')).toHaveText(ORDER);
  await page.getByRole('button', { name: /\(test\)/ }).click();
  await expect(page.getByRole('heading', { name: 'Thanks — payment sent' })).toBeVisible();
  await page.goto('/dashboard');
  await expect(page.getByText('Payment pending')).toBeVisible();

  // My orders lists it with the full amount outstanding (click & collect = free delivery)
  await page.getByRole('link', { name: 'My orders' }).click();
  const row = page.getByTestId(`my-order-${ORDER}`);
  await expect(row).toContainText('Awaiting payment');
  await expect(row).toContainText('Free');
  await expect(row.locator('.pill.warn').first()).toHaveText(nzd(product.price));
  await row.getByRole('link', { name: ORDER }).click();
  await expect(page.getByTestId('order-money')).toContainText('Click & collect');
  await expect(page.getByTestId('paid-amount')).toHaveText('$0.00');
  await expect(page.getByTestId('outstanding')).toHaveText(nzd(product.price));
});

test('office confirms the payment (stock goes down) and dispatches the order', async ({ page, browser }) => {
  await signIn(page, MERE, /\/admin$/);
  await page.goto('/admin/orders');
  await page.getByTestId(`order-${ORDER}`).click();
  await page.getByRole('button', { name: 'Record payment received' }).click();   // amount left empty = the order total
  await toast(page, 'Payment recorded');
  await expect(page.getByTestId(`order-${ORDER}`)).toContainText('Paid');
  await expect(page.getByText('Paid amount')).toBeVisible();
  await expect(page.getByText('Balance due')).toHaveCount(0);
  await page.getByRole('button', { name: 'Mark as packed' }).click();
  await toast(page, 'Order updated');
  await expect(page.getByTestId(`order-${ORDER}`)).toContainText('Packed');

  await page.goto('/admin/products');
  const stockCell = page.getByRole('row', { name: new RegExp(product.name) }).locator('td').nth(4);
  await expect(stockCell).toHaveText(new RegExp(`^${product.stock - 1}(\\D|$)`));

  // The customer now sees it paid in full: nothing outstanding
  const customer = await browser.newPage();
  await signIn(customer, SARAH, /\/dashboard$/);
  await customer.goto('/orders');
  const row = customer.getByTestId(`my-order-${ORDER}`);
  await expect(row).toContainText('Packed');
  await expect(row.locator('.pill.ok').first()).toHaveText('$0.00');
  await customer.close();
});

test('a new customer can register and lands on their dashboard', async ({ page }) => {
  const email = `test.${Date.now()}@example.com`;
  await page.goto('/register');
  await page.getByLabel('First name').fill('Test');
  await page.getByLabel('Last name').fill('Customer');
  // a strict email check and an international phone (country code first)
  await page.getByLabel('Email address').fill('123456789');
  await page.getByLabel('Mobile', { exact: true }).fill('123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Enter a valid email address')).toBeVisible();
  await expect(page.getByText(/A New Zealand number has 8–10 digits after \+64/)).toBeVisible();
  await page.getByLabel('Email address').fill(email);
  await expect(page.getByLabel('Country code')).toHaveValue('NZ');
  await page.getByLabel('Mobile', { exact: true }).fill('021 000 1111');
  await page.getByLabel('Service address').fill('1 Queen Street');
  await page.getByLabel('Suburb').fill('Auckland Central');
  await page.getByLabel('Choose a password').fill('Secret123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Kia ora, Test' })).toBeVisible();
  await expect(page.getByText('No active jobs.')).toBeVisible();

  // Not verified yet: the banner shows and bookings are held back until the link in the email is opened.
  const banner = page.getByTestId('verify-email');
  await expect(banner).toContainText(email);
  await banner.getByRole('button', { name: 'I’ve verified' }).click();
  await expect(page.getByText(/Not verified yet/)).toBeVisible();
  // Open the verification link the Auth emulator "sent", then confirm in the app.
  const codes = await (await fetch('http://127.0.0.1:9099/emulator/v1/projects/easy-appliances-dev/oobCodes')).json() as { oobCodes: Array<{ email: string; requestType: string; oobLink: string }> };
  const link = codes.oobCodes.filter(c => c.email === email && c.requestType === 'VERIFY_EMAIL').pop();
  expect(link, 'a verification email was sent').toBeTruthy();
  await fetch(link!.oobLink);
  await banner.getByRole('button', { name: 'I’ve verified' }).click();
  await expect(page.getByText('Email verified — thank you')).toBeVisible();
  await expect(banner).toBeHidden();
});

test('signed-out visitors are sent to sign in and brought back', async ({ page }) => {
  await page.goto('/book');
  await expect(page).toHaveURL(/\/signin$/);
  await page.getByLabel('Email address').fill(SARAH);
  await page.getByLabel('Password').fill('Passw0rd!');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/book$/);
});

test('wrong password shows a helpful error', async ({ page }) => {
  await page.goto('/signin');
  await page.getByLabel('Email address').fill(SARAH);
  await page.getByLabel('Password').fill('wrong-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('don’t match');
});

test('only an admin can change business settings', async ({ page, browser }) => {
  await signIn(page, MERE, /\/admin$/);
  await page.goto('/admin/settings');
  await expect(page.getByText('Only an administrator can change these')).toBeVisible();
  await expect(page.getByLabel('Call-out fee ($)')).toBeDisabled();

  const admin = await browser.newPage();
  await signIn(admin, ADMIN, /\/admin$/);
  await admin.goto('/admin/settings');
  await admin.getByLabel('Opening hours').fill('Mon–Sat · 7:30 am – 6 pm');
  await admin.getByRole('button', { name: 'Save changes' }).click();
  await toast(admin, 'Settings saved');
  await admin.close();
});
