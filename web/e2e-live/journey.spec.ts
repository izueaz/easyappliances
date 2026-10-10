/**
 * Full LIVE journey with the real integrations: Cloudinary photo upload, EmailJS emails, Stripe test-mode checkout.
 * Uses a dedicated test customer (grow3collab+eatest@gmail.com — emails land in the grow3collab inbox).
 * Passwords come from environment variables only. Creates real records in the live (demo) database.
 */
import { test, expect, type Page } from '@playwright/test';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

test.describe.configure({ mode: 'serial' });
const pw = (k: string) => { const v = process.env[k]; if (!v) throw new Error(`Set ${k}`); return v; };
const WEB = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CUSTOMER = 'grow3collab+eatest@gmail.com';
/** Set JOB_NO=EA-xxxx to resume from an existing booked + completed job (skips the first three steps). */
let jobNo = process.env.JOB_NO ?? '';
const resume = !!process.env.JOB_NO;
let orderNo = '';

async function signIn(page: Page, email: string, password: string, landing: RegExp) {
  await page.goto('/signin');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(landing);
}
const toast = (page: Page, t: string | RegExp) => expect(page.locator('#toast')).toContainText(t);

/** Fill Stripe's hosted test checkout ("customer chooses what to pay") and pay with the 4242 test card. */
async function payOnStripe(page: Page, amount: string) {
  await expect(page).toHaveURL(/buy\.stripe\.com|checkout\.stripe\.com/, { timeout: 30_000 });
  const amountBox = page.locator('input[name="customUnitAmount"], input#customUnitAmount, input[inputmode="decimal"]').first();
  await amountBox.waitFor({ timeout: 30_000 });
  await amountBox.fill(amount);
  const email = page.locator('input#email, input[name="email"]').first();
  if (await email.isVisible() && !(await email.inputValue())) await email.fill(CUSTOMER);
  // Card fields appear only after choosing "Card" under Payment method (alongside Klarna, Link, …).
  const card = page.locator('input#cardNumber, input[name="cardNumber"]').first();
  // Stripe renders an overlay button "Pay with card" (data-testid=card-accordion-item-button) on top of the label.
  if (!(await card.isVisible())) await page.locator('[data-testid="card-accordion-item-button"]').first().evaluate(el => (el as HTMLElement).click());
  await card.waitFor({ state: 'visible', timeout: 20_000 });
  await card.fill('4242 4242 4242 4242');
  await page.locator('input#cardExpiry, input[name="cardExpiry"]').first().fill('12 / 34');
  await page.locator('input#cardCvc, input[name="cardCvc"]').first().fill('123');
  const name = page.locator('input#billingName, input[name="billingName"]').first();
  if (await name.isVisible()) await name.fill('EA Test Customer');
  const pay = page.locator('[data-testid="hosted-payment-submit-button"]').first();
  // Stripe's page sometimes ignores the first press while it is still validating the fields: press again if needed.
  for (let attempt = 0; attempt < 3 && !/\/payment-complete/.test(page.url()); attempt++) {
    await pay.scrollIntoViewIfNeeded().catch(() => undefined);
    if (await pay.isEnabled().catch(() => false)) await pay.click().catch(() => undefined);
    await page.waitForURL(/\/payment-complete/, { timeout: 15_000 }).catch(() => undefined);
  }
  try { await expect(page).toHaveURL(/\/payment-complete/, { timeout: 30_000 }); }
  catch (e) {
    await page.screenshot({ path: resolve(WEB, 'test-results', 'stripe-after-pay.png'), fullPage: true });
    const msgs = await page.locator('[role="alert"], .FieldError, .ConfirmPaymentButton--error, [class*="Error"]').allInnerTexts().catch(() => []);
    console.log('Stripe page messages:', JSON.stringify(msgs.filter(Boolean)).slice(0, 600));
    throw e;
  }
  await expect(page.getByRole('heading', { name: 'Thanks — payment sent' })).toBeVisible();
}

test('customer completes their profile and books a repair with a real photo (Cloudinary)', async ({ page }) => {
  test.skip(resume, 'resuming an existing job');
  await signIn(page, CUSTOMER, pw('PW_TEST_CUSTOMER'), /\/dashboard$/);
  await page.goto('/account');
  await page.getByLabel('Mobile', { exact: true }).fill('021 555 0100');
  await page.getByLabel('Service address').fill('1 Test Street');
  await page.getByLabel('Suburb').fill('Penrose');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await toast(page, 'Changes saved');

  await page.goto('/book');
  await page.getByLabel('Appliance type').selectOption('Dishwasher');
  await page.getByLabel('Brand').fill('Bosch');
  await page.getByLabel('Describe the fault').fill('LIVE TEST — water left in the bottom after each cycle, error E24.');
  await page.getByTestId('photo-input').setInputFiles(resolve(WEB, 'public', 'img', 'fault-washer.jpg'));
  await page.locator('button.slot').nth(0).click();
  await page.getByRole('button', { name: 'Continue to review' }).click();
  await page.getByRole('button', { name: 'Submit request' }).click();
  await expect(page.getByRole('heading', { name: 'Request submitted!' })).toBeVisible({ timeout: 60_000 });
  jobNo = ((await page.getByTestId('job-number').innerText()).match(/EA-\d+/) ?? [''])[0];
  expect(jobNo).toMatch(/^EA-\d+$/);
  await page.getByRole('link', { name: 'Track my job', exact: true }).click();
  const photo = page.getByRole('link', { name: 'Photo 1' });
  await expect(photo).toHaveAttribute('href', /^https:\/\/res\.cloudinary\.com\/vjdkxqvh\//);
  console.log(`booked ${jobNo}; photo at ${await photo.getAttribute('href')}`);
});

test('office assigns James (customer gets an email)', async ({ page }) => {
  test.skip(resume, 'resuming an existing job');
  await signIn(page, 'mere@easyappliances.test', pw('PW_STAFF'), /\/admin$/);
  await page.goto('/admin/requests');
  await page.getByTestId(`req-${jobNo}`).getByRole('button', { name: 'Assign' }).click();
  const panel = page.getByRole('region', { name: `Assign technician to ${jobNo}` });
  await panel.getByRole('button', { name: /James Tane/ }).click();
  await panel.getByRole('button', { name: 'Assign & notify' }).click();
  await toast(page, `${jobNo} assigned to James Tane`);
});

test('technician starts, adds a part and completes the job', async ({ page }) => {
  test.skip(resume, 'resuming an existing job');
  await signIn(page, 'james@easyappliances.test', pw('PW_TECH'), /\/tech$/);
  await page.locator('.card', { hasText: `${jobNo} · Dishwasher` }).getByRole('button', { name: 'Open job' }).click();
  await page.getByRole('button', { name: 'Start repair' }).click();
  await toast(page, `${jobNo} start repair`);
  await page.getByLabel('Part or labour item').fill('Drain pump');
  await page.getByLabel('Unit price').fill('120');
  await page.getByRole('button', { name: 'Add item' }).click();
  await toast(page, 'Item added');
  await page.getByRole('button', { name: 'Mark completed' }).click();
  await toast(page, `${jobNo} mark completed`);
});

test('customer pays the repair on Stripe (test card) and returns to the site', async ({ page }) => {
  await signIn(page, CUSTOMER, pw('PW_TEST_CUSTOMER'), /\/dashboard$/);
  await page.getByRole('cell', { name: jobNo }).click();
  await page.getByRole('button', { name: /^Pay \$209\.00 securely$/ }).click();
  await payOnStripe(page, '209');
});

test('office records the repair payment', async ({ page }) => {
  await signIn(page, 'mere@easyappliances.test', pw('PW_STAFF'), /\/admin$/);
  await page.goto('/admin/requests');
  await page.getByTestId(`req-${jobNo}`).click();
  await page.getByRole('button', { name: /Record payment received/ }).click();
  await toast(page, 'Payment recorded');
  await expect(page.getByTestId('payment-status')).toHaveText('Paid');
});

test('customer buys a product: order created, paid on Stripe', async ({ page }) => {
  await signIn(page, CUSTOMER, pw('PW_TEST_CUSTOMER'), /\/dashboard$/);
  await page.goto('/shop/prod-pana-32');
  await page.getByRole('button', { name: 'Add to cart' }).first().click();
  await page.goto('/checkout');
  await page.getByRole('button', { name: 'Click & collect' }).click();
  const placeBtn = page.getByRole('button', { name: /^Place order/ });
  const total = ((await placeBtn.innerText()).match(/\$([\d,]+\.\d{2})/) ?? ['', ''])[1].replace(/,/g, '');
  await placeBtn.click();
  await expect(page).toHaveURL(/client_reference_id=SO-\d+/, { timeout: 30_000 });
  orderNo = (new URL(page.url()).searchParams.get('client_reference_id')) ?? '';
  await payOnStripe(page, total);
  console.log(`order ${orderNo} paid ${total}`);
});

test('office records the order payment and dispatches it', async ({ page }) => {
  await signIn(page, 'mere@easyappliances.test', pw('PW_STAFF'), /\/admin$/);
  await page.goto('/admin/orders');
  await page.getByTestId(`order-${orderNo}`).click();
  await page.getByRole('button', { name: 'Record payment received' }).click();
  await toast(page, 'Payment recorded');
  await page.getByRole('button', { name: 'Mark as packed' }).click();
  await toast(page, 'Order updated');
});
