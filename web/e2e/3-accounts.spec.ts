/** Account administration: deactivate / reactivate, password-reset email, and changing your own password. */
import { test, expect } from '@playwright/test';
import { ADMIN, PASSWORD, signIn, toast } from './helpers';

test.describe.configure({ mode: 'serial' });

const BEN = 'ben@cartercafe.co.nz';

test('admin deactivates a customer, who is then blocked at sign-in', async ({ page, browser }) => {
  await signIn(page, ADMIN, /\/admin$/);
  await page.goto('/admin/settings');
  const row = page.getByTestId(`user-${BEN}`);
  await expect(row).toContainText('Active');
  page.once('dialog', d => d.accept());
  await row.getByRole('button', { name: `${BEN} active` }).click();
  await toast(page, `${BEN} deactivated`);
  await expect(row).toContainText('Deactivated');

  const ben = await browser.newPage();
  await ben.goto('/signin');
  await ben.getByLabel('Email address').fill(BEN);
  await ben.getByLabel('Password').fill(PASSWORD);
  await ben.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(ben.getByRole('alert')).toContainText('This account has been deactivated');
  await expect(ben).toHaveURL(/\/signin$/);
  await ben.close();
});

test('the admin cannot switch their own account off', async ({ page }) => {
  await signIn(page, ADMIN, /\/admin$/);
  await page.goto('/admin/settings');
  await expect(page.getByTestId(`user-${ADMIN}`).getByRole('button', { name: `${ADMIN} active` })).toBeDisabled();
});

test('admin reactivates the customer, who can sign in again', async ({ page, browser }) => {
  await signIn(page, ADMIN, /\/admin$/);
  await page.goto('/admin/settings');
  const row = page.getByTestId(`user-${BEN}`);
  await row.getByRole('button', { name: `${BEN} active` }).click();
  await toast(page, `${BEN} reactivated`);
  const ben = await browser.newPage();
  await signIn(ben, BEN, /\/dashboard$/);
  await expect(ben.getByRole('heading', { name: /Kia ora, Ben/ })).toBeVisible();
  await ben.close();
});

test('admin sends a password reset email from the user list', async ({ page }) => {
  await signIn(page, ADMIN, /\/admin$/);
  await page.goto('/admin/settings');
  await page.getByTestId(`user-${BEN}`).getByRole('button', { name: 'Send password reset email' }).click();
  await toast(page, `Password reset email sent to ${BEN}`);
});

test('a customer changes their own password after re-entering the current one', async ({ page, browser }) => {
  await signIn(page, BEN, /\/dashboard$/);
  await page.goto('/account');
  await page.getByLabel('New password', { exact: true }).fill('NewPassw0rd!');
  await page.getByLabel('Repeat new password').fill('NewPassw0rd!');
  await page.getByLabel('Current password').fill('wrong-one');
  await page.getByRole('button', { name: 'Update sign-in details' }).click();
  await expect(page.getByRole('alert')).toContainText('current password isn’t right');
  await page.getByLabel('Current password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Update sign-in details' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Your password has been changed.' })).toBeVisible();

  const again = await browser.newPage();
  await again.goto('/signin');
  await again.getByLabel('Email address').fill(BEN);
  await again.getByLabel('Password').fill('NewPassw0rd!');
  await again.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(again).toHaveURL(/\/dashboard$/);
  await again.close();
});

test('a customer starts an email change: a confirmation link is sent to the new address', async ({ page }) => {
  await signIn(page, 'aroha.w@xtra.co.nz', /\/dashboard$/);
  await page.goto('/account');
  await page.getByLabel('New email').fill('aroha.new@example.com');
  await page.getByLabel('Current password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Update sign-in details' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'confirmation link to aroha.new@example.com' })).toBeVisible();
});
