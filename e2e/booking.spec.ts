import { expect, test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const screenshotDir = path.resolve('screenshots');

test('a registered user discovers, books, and cancels tickets', async ({ page }) => {
  await mkdir(screenshotDir, { recursive: true });
  await page.goto('/login');
  await page.getByRole('link', { name: /create an account/i }).click();
  await page.getByLabel('Full name').fill('E2E Explorer');
  await page.getByLabel('Email address').fill(`explorer-${Date.now()}@example.test`);
  await page.getByLabel('Create a password').fill('A-real-world-password!123');
  await page.getByLabel('Confirm password').fill('A-real-world-password!123');
  await page.getByRole('button', { name: /create account/i }).click();

  await expect(page).toHaveURL(/\/events$/);
  const firstCard = page.locator('.event-card').first();
  await expect(firstCard).toBeVisible();
  await page.screenshot({ path: path.join(screenshotDir, 'events-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: path.join(screenshotDir, 'events-mobile.png'), fullPage: true });

  const unitPrice = Number((await firstCard.locator('.price strong').innerText()).replace(/[^\d.]/g, ''));
  await firstCard.getByRole('button', { name: /get tickets/i }).click();
  const bookingDialog = page.getByRole('dialog');
  await expect(bookingDialog).toBeVisible();
  await bookingDialog.getByLabel('How many of you?').selectOption('2');
  const expectedTotal = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(unitPrice * 2);
  await expect(bookingDialog.locator('.total-row strong')).toHaveText(expectedTotal);
  await bookingDialog.getByRole('button', { name: /confirm booking/i }).click();
  await expect(page.getByRole('status')).toContainText('2 tickets booked');

  await page.locator('.main-nav').getByRole('link', { name: /my tickets/i }).click();
  const booking = page.locator('.booking-card').first();
  await expect(booking).toContainText('2 tickets');
  await expect(booking.locator('.status-badge')).toContainText('Confirmed');
  await booking.getByRole('button', { name: /cancel booking/i }).click();
  const cancellation = page.getByRole('alertdialog');
  await expect(cancellation).toBeVisible();
  await cancellation.getByRole('button', { name: /cancel booking/i }).click();
  await expect(booking.locator('.status-badge')).toContainText('Cancelled');
  await expect(booking.getByRole('button', { name: /cancel booking/i })).toHaveCount(0);
});

test('an administrator creates, edits, adds seats, and removes an event', async ({ page }) => {
  test.skip(!process.env.E2E_ADMIN_EMAIL || !process.env.E2E_ADMIN_PASSWORD, 'Set local demo administrator credentials to run the organizer journey.');
  await mkdir(screenshotDir, { recursive: true });
  await page.goto('/login');
  await page.getByLabel('Email address').fill(process.env.E2E_ADMIN_EMAIL!);
  await page.getByLabel('Password', { exact: true }).fill(process.env.E2E_ADMIN_PASSWORD!);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.locator('.main-nav').getByRole('link', { name: /manage events/i }).click();
  await expect(page.getByRole('heading', { name: 'Organizer studio.' })).toBeVisible();
  await page.screenshot({ path: path.join(screenshotDir, 'organizer-desktop.png'), fullPage: true });

  const eventCode = `E2E${Date.now()}`;
  const name = `E2E Showcase ${eventCode}`;
  await page.getByRole('button', { name: /create event/i }).click();
  const editor = page.getByRole('dialog');
  const future = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000);
  const localDateTime = new Date(future.getTime() - future.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  await editor.getByLabel('Event name').fill(name);
  await editor.getByLabel('Event code').fill(eventCode);
  await editor.getByLabel('Category').selectOption('Conference');
  await editor.getByLabel('Venue').fill('E2E Studio, Bengaluru');
  await editor.getByLabel('Date & time').fill(localDateTime);
  await editor.getByLabel(/Ticket price/).fill('350.50');
  await editor.getByLabel('Available seats').fill('20');
  await editor.getByLabel('Description').fill('Created by the organizer end-to-end journey.');
  await editor.getByRole('button', { name: /save event/i }).click();
  const row = page.locator('.admin-event-row').filter({ hasText: name });
  await expect(row).toBeVisible();

  await row.getByRole('button', { name: `Add seats for ${name}` }).click();
  const seatDialog = page.getByRole('dialog', { name: 'Add seats' });
  await seatDialog.getByLabel('Seats to add').fill('6');
  await seatDialog.getByRole('button', { name: /add seats/i }).click();
  await expect(row).toContainText('26');

  await row.getByRole('button', { name: `Edit ${name}` }).click();
  const editDialog = page.getByRole('dialog');
  await editDialog.getByLabel(/Ticket price/).fill('400');
  await editDialog.getByRole('button', { name: /save event/i }).click();
  await expect(row).toContainText('₹400.00');

  await row.getByRole('button', { name: `Delete ${name}` }).click();
  const confirmation = page.getByRole('alertdialog');
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole('button', { name: /delete event/i }).click();
  await expect(row).toHaveCount(0);
});
