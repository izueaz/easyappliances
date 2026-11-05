/**
 * The core repair journey across three roles, against the emulators:
 * customer books (with a photo) → office assigns → technician works & completes → customer pays → office records payment.
 */
import { test, expect } from '@playwright/test';
import { resolve } from 'node:path';
import { JAMES, MERE, SARAH, WEB_DIR, signIn, toast } from './helpers';

test.describe.configure({ mode: 'serial' });

const JOB = 'EA-1049'; // first number after the seed data

test('customer books a repair with a photo and two preferred times', async ({ page }) => {
  await signIn(page, SARAH, /\/dashboard$/);
  await expect(page.getByRole('heading', { name: /Kia ora, Sarah/ })).toBeVisible();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Book a Repair' }).click();

  await page.getByLabel('Appliance type').selectOption('Dishwasher');
  await page.getByLabel('Brand').fill('Bosch');
  await page.getByLabel('Describe the fault').fill('Water left in the bottom after every cycle, error E24 on display.');
  await page.getByTestId('photo-input').setInputFiles(resolve(WEB_DIR, 'public', 'img', 'fault-washer.jpg'));
  await page.getByRole('button', { name: 'Use photo' }).click();
  await expect(page.getByText('1 of 10 added')).toBeVisible();
  await page.locator('button.slot').nth(0).click();
  await page.locator('button.slot').nth(6).click();
  await page.getByRole('button', { name: 'Continue to review' }).click();

  await expect(page.getByRole('heading', { name: 'Review & submit' })).toBeVisible();
  await page.getByRole('button', { name: 'Submit request' }).click();
  await expect(page.getByRole('heading', { name: 'Request submitted!' })).toBeVisible();
  await expect(page.getByTestId('job-number')).toContainText(JOB);

  await page.getByRole('link', { name: 'Track my job', exact: true }).click();   // not the nav's "Track My Job"
  await expect(page.getByRole('heading', { name: `Job ${JOB}` })).toBeVisible();
  await expect(page.getByText('Error code E24')).toBeVisible();
  await expect(page.getByText(`We’ve received request ${JOB} and 1 photo`)).toBeVisible();
});

test('a customer cannot open the admin console', async ({ page }) => {
  await signIn(page, SARAH, /\/dashboard$/);
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'This page isn’t available for your account' })).toBeVisible();
});

test('office assigns James to the new request', async ({ page }) => {
  await signIn(page, MERE, /\/admin$/);
  await expect(page.getByRole('heading', { name: 'Operations dashboard' })).toBeVisible();
  await page.goto('/admin/requests');
  await page.getByTestId(`req-${JOB}`).getByRole('button', { name: 'Assign' }).click();
  const panel = page.getByRole('region', { name: `Assign technician to ${JOB}` });
  await panel.getByRole('button', { name: /James Tane/ }).click();
  await panel.getByRole('button', { name: 'Assign & notify' }).click();
  await toast(page, `${JOB} assigned to James Tane`);
  await expect(page.getByTestId(`req-${JOB}`)).toContainText('Assigned');
});

test('technician starts the repair, adds a part and completes the job', async ({ page }) => {
  await signIn(page, JAMES, /\/tech$/);
  const card = page.locator('.card', { hasText: `${JOB} · Dishwasher` });
  await card.getByRole('button', { name: 'Open job' }).click();
  await page.getByRole('button', { name: 'Start repair' }).click();
  await toast(page, `${JOB} start repair`);
  await page.getByLabel('Part or labour item').fill('Drain pump');
  await page.getByLabel('Unit price').fill('120');
  await page.getByRole('button', { name: 'Add item' }).click();
  await toast(page, 'Item added');
  await page.getByLabel('Internal note').fill('Replaced drain pump, tested two cycles.');
  await page.getByRole('button', { name: 'Add note' }).click();
  await toast(page, 'Note added');
  await page.getByRole('button', { name: 'Mark completed' }).click();
  await toast(page, `${JOB} mark completed`);
});

test('customer sees the completed job (not the internal note) and pays online', async ({ page }) => {
  await signIn(page, SARAH, /\/dashboard$/);
  await page.getByRole('cell', { name: JOB }).click();
  await expect(page.getByRole('heading', { name: `Job ${JOB}` })).toBeVisible();
  await expect(page.getByText('Drain pump')).toBeVisible();
  await expect(page.getByText('Replaced drain pump')).toHaveCount(0);
  await expect(page.getByText(`Job ${JOB} is complete. Your invoice is ready to pay online.`).first()).toBeVisible();
  await page.getByRole('button', { name: /^Pay \$209\.00 securely$/ }).click();
  await expect(page).toHaveURL(/\/pay\/demo/);
  await expect(page.getByTestId('pay-ref')).toHaveText(JOB);
  await page.getByRole('button', { name: /Pay \$209\.00 \(test\)/ }).click();
  await expect(page.getByRole('heading', { name: 'Thanks — payment sent' })).toBeVisible();
});

test('office records the payment and the customer sees it as paid', async ({ page, browser }) => {
  await signIn(page, MERE, /\/admin$/);
  await page.goto('/admin/requests');
  await page.getByTestId(`req-${JOB}`).click();
  await expect(page.getByTestId('payment-status')).toHaveText('Unpaid');
  // The customer chose to pay $200 on the Payment Link: staff copy that amount from the Stripe dashboard.
  await page.getByLabel('Amount received (from the Stripe dashboard)').fill('200');
  await page.getByRole('button', { name: /Record payment received \(\$200\.00\)/ }).click();
  await toast(page, 'Payment recorded');
  await expect(page.getByTestId('payment-status')).toHaveText('Paid');

  const customer = await browser.newPage();
  await signIn(customer, SARAH, /\/dashboard$/);
  await expect(customer.getByRole('row', { name: new RegExp(JOB) }).getByText('Paid')).toBeVisible();
  await expect(customer.locator('#notifications')).toContainText(`Payment of $200.00 received for ${JOB}. Thank you! Balance still due: $9.00.`);
  await customer.getByRole('cell', { name: JOB }).click();
  await expect(customer.getByTestId('paid-amount')).toHaveText('$200.00');
  await expect(customer.getByText('Balance due')).toBeVisible();
  await customer.close();
});
