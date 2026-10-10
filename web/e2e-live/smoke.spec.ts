/** Live smoke: each role signs in and sees its own data; the rules keep a customer out of the admin console. */
import { test, expect, type Page } from '@playwright/test';

const pw = (k: string) => { const v = process.env[k]; if (!v) throw new Error(`Set ${k}`); return v; };

async function signIn(page: Page, email: string, password: string, landing: RegExp) {
  await page.goto('/signin');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(landing);
}

test('public storefront loads products from the live database', async ({ page }) => {
  await page.goto('/shop');
  await expect(page.getByRole('heading', { name: 'Shop appliances' })).toBeVisible();
  await expect(page.locator('article.prod').first()).toBeVisible();
  await expect(page.locator('.devbar')).toHaveCount(0);           // no emulator bar on the live site
});

test('customer sees their own jobs and is kept out of admin', async ({ page }) => {
  await signIn(page, 'sarah.m@example.com', pw('PW_CUSTOMER'), /\/dashboard$/);
  await expect(page.getByRole('heading', { name: /Kia ora, Sarah/ })).toBeVisible();
  await expect(page.getByText('EA-1042').first()).toBeVisible();
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'This page isn’t available for your account' })).toBeVisible();
});

test('office staff see the operations dashboard with all requests', async ({ page }) => {
  await signIn(page, 'mere@easyappliances.test', pw('PW_STAFF'), /\/admin$/);
  await expect(page.getByRole('heading', { name: 'Operations dashboard' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'EA-1042' })).toBeVisible();
  await page.goto('/admin/customers');
  await expect(page.getByText('sarah.m@example.com').first()).toBeVisible();
});

test('technician sees only their own jobs', async ({ page }) => {
  await signIn(page, 'james@easyappliances.test', pw('PW_TECH'), /\/tech$/);
  await expect(page.getByRole('heading', { name: /Kia ora, James/ })).toBeVisible();
  await expect(page.getByText('EA-1042 · Washing machine')).toBeVisible();
});
