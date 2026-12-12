import { expect, test, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve('screenshots');
const desktop = path.join(root, 'desktop');
const mobile = path.join(root, 'mobile');

async function capture(page: Page, folder: string, name: string, fullPage = true) {
  await page.screenshot({ path: path.join(folder, `${name}.png`), fullPage, animations: 'disabled' });
}

async function register(page: Page, prefix: string, waitForEvents = true) {
  const email = `${prefix}-${Date.now()}@example.test`;
  const password = 'A-real-world-password!123';
  await page.goto('/register');
  await page.getByLabel('Full name').fill('Evently Explorer');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Create a password').fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await page.getByRole('button', { name: /create account/i }).click();
  await expect(page).toHaveURL(/\/events$/);
  if (waitForEvents) await expect(page.locator('.event-card').first()).toBeVisible();
  return { email, password };
}

async function loginAdmin(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(process.env.E2E_ADMIN_EMAIL!);
  await page.getByLabel('Password', { exact: true }).fill(process.env.E2E_ADMIN_PASSWORD!);
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/events$/);
  await page.locator('.main-nav').getByRole('link', { name: /manage events/i }).click();
  await expect(page.getByRole('heading', { name: 'Organizer studio.' })).toBeVisible();
}

test('captures the running app page and interaction gallery', async ({ page }) => {
  test.setTimeout(180_000);
  await mkdir(desktop, { recursive: true });
  await mkdir(mobile, { recursive: true });
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto('/login');
  await capture(page, desktop, '01-login-desktop', false);
  await page.getByRole('link', { name: /create an account/i }).click();
  await capture(page, desktop, '02-registration-desktop', false);
  const desktopUser = await register(page, 'gallery-desktop');

  await capture(page, desktop, '03-event-dashboard-desktop', false);
  await capture(page, desktop, '04-event-dashboard-full-page');
  await page.getByLabel('Search events').fill('Bengaluru');
  await page.getByRole('button', { name: /find events/i }).click();
  await expect(page.locator('.event-card')).toHaveCount(3);
  await capture(page, desktop, '05-event-search-results-desktop');
  await page.getByRole('button', { name: /filters/i }).click();
  await capture(page, desktop, '06-event-filters-expanded-desktop');
  await page.getByLabel('Category').selectOption('Sports');
  await page.getByRole('button', { name: /find events/i }).click();
  await expect(page.locator('.event-card')).toHaveCount(1);
  await capture(page, desktop, '07-event-filtered-results-desktop');
  await page.getByLabel('Search events').fill('No matching event 847291');
  await page.getByRole('button', { name: /find events/i }).click();
  await expect(page.getByText('Nothing on this search (yet).')).toBeVisible();
  await capture(page, desktop, '08-no-search-results-desktop');
  await page.locator('.filter-actions').getByRole('button', { name: /clear/i }).click();
  await page.getByLabel('Category').selectOption('Comedy');
  await page.getByRole('button', { name: /find events/i }).click();
  await expect(page.locator('.event-card').first()).toContainText('Sold out');
  await capture(page, desktop, '09-sold-out-event-desktop');
  await page.locator('.filter-actions').getByRole('button', { name: /clear/i }).click();

  const firstCard = page.locator('.event-card').filter({ has: page.getByRole('button', { name: /get tickets/i }) }).first();
  await firstCard.getByRole('button', { name: /get tickets/i }).click();
  const bookingDialog = page.getByRole('dialog');
  await expect(bookingDialog).toBeVisible();
  await capture(page, desktop, '10-booking-dialog-desktop', false);
  await bookingDialog.getByLabel('How many of you?').selectOption('2');
  await capture(page, desktop, '11-booking-multiple-tickets-desktop', false);
  await bookingDialog.getByRole('button', { name: /confirm booking/i }).click();
  await expect(page.getByRole('status')).toContainText('2 tickets booked');
  await capture(page, desktop, '12-booking-success-desktop', false);

  await page.locator('.main-nav').getByRole('link', { name: /my tickets/i }).click();
  await expect(page.locator('.booking-card')).toHaveCount(1);
  await capture(page, desktop, '13-my-bookings-desktop');
  await capture(page, desktop, '14-confirmed-booking-desktop', false);
  await page.getByRole('button', { name: /cancel booking/i }).click();
  const cancelDialog = page.getByRole('alertdialog');
  await expect(cancelDialog).toBeVisible();
  await capture(page, desktop, '15-cancellation-confirmation-desktop', false);
  await cancelDialog.getByRole('button', { name: /cancel booking/i }).click();
  await expect(page.locator('.status-badge')).toContainText('Cancelled');
  await capture(page, desktop, '16-cancelled-booking-desktop');

  await page.getByRole('button', { name: 'Log out' }).click();
  await page.goto('/login');
  await page.getByLabel('Email address').fill(desktopUser.email);
  await page.getByLabel('Password', { exact: true }).fill(desktopUser.password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/events$/);
  await page.locator('.main-nav').getByRole('link', { name: /my tickets/i }).click();
  await expect(page.locator('.status-badge')).toContainText('Cancelled');

  await page.getByRole('button', { name: 'Log out' }).click();
  await register(page, 'gallery-empty');
  await page.locator('.main-nav').getByRole('link', { name: /my tickets/i }).click();
  await expect(page.getByText('Your calendar is wide open.')).toBeVisible();
  await capture(page, desktop, '17-empty-booking-history-desktop');
  await page.getByRole('button', { name: 'Log out' }).click();

  await page.goto('/login');
  await page.getByLabel('Email address').fill('unknown-user@example.test');
  await page.getByLabel('Password', { exact: true }).fill('incorrect-password');
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await capture(page, desktop, '27-validation-error-desktop', false);

  await page.route('**/api/events', (route) => route.abort('failed'));
  await page.getByRole('link', { name: /create an account/i }).click();
  const restoredUser = await register(page, 'gallery-network', false);
  // The first post-registration events request is intercepted to show the actual recoverable application state.
  await expect(page.getByRole('button', { name: /^retry$/i })).toBeVisible();
  await capture(page, desktop, '26-connectivity-error-desktop');
  await page.unroute('**/api/events');
  await page.getByRole('button', { name: /^retry$/i }).click();
  await expect(page.locator('.event-card').first()).toBeVisible();

  await page.goto('/admin');
  await expect(page).toHaveURL(/\/events$/);
  await capture(page, desktop, '28-unauthorized-access-desktop', false);
  await page.goto('/this-page-does-not-exist');
  await expect(page.getByText('That page wandered off.')).toBeVisible();
  await capture(page, desktop, '29-not-found-desktop', false);

  await page.goto('/events');
  await page.getByRole('button', { name: 'Log out' }).click();
  await loginAdmin(page);
  await capture(page, desktop, '18-admin-dashboard-desktop');
  await capture(page, desktop, '19-admin-event-list-desktop', false);
  const eventCode = `GAL${Date.now()}`;
  const eventName = `Gallery Preview ${eventCode}`;
  await page.getByRole('button', { name: /create event/i }).click();
  const createDialog = page.getByRole('dialog');
  const date = new Date(Date.now() + 60 * 86400000);
  const dateTime = new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  await createDialog.getByLabel('Event name').fill(eventName);
  await createDialog.getByLabel('Event code').fill(eventCode);
  await createDialog.getByLabel('Category').selectOption('Conference');
  await createDialog.getByLabel('Venue').fill('Gallery Hall, Bengaluru');
  await createDialog.getByLabel('Date & time').fill(dateTime);
  await createDialog.getByLabel(/Ticket price/).fill('425.50');
  await createDialog.getByLabel('Available seats').fill('30');
  await createDialog.getByLabel('Description').fill('A temporary event used for the actual browser screenshot gallery.');
  await capture(page, desktop, '20-admin-create-event-desktop');
  await createDialog.getByRole('button', { name: /save event/i }).click();
  const row = page.locator('.admin-event-row').filter({ hasText: eventName });
  await expect(row).toBeVisible();
  await capture(page, desktop, '24-admin-event-created-desktop');
  await row.getByRole('button', { name: `Edit ${eventName}` }).click();
  const editDialog = page.getByRole('dialog');
  await editDialog.getByLabel(/Ticket price/).fill('450');
  await capture(page, desktop, '21-admin-edit-event-desktop');
  await editDialog.getByRole('button', { name: /save event/i }).click();
  await expect(row).toContainText('₹450.00');
  await row.getByRole('button', { name: `Add seats for ${eventName}` }).click();
  const seatsDialog = page.getByRole('dialog', { name: 'Add seats' });
  await capture(page, desktop, '22-admin-add-seats-desktop', false);
  await seatsDialog.getByLabel('Seats to add').fill('12');
  await seatsDialog.getByRole('button', { name: /add seats/i }).click();
  await expect(row).toContainText('42');
  await row.getByRole('button', { name: `Delete ${eventName}` }).click();
  const deleteDialog = page.getByRole('alertdialog');
  await expect(deleteDialog).toBeVisible();
  await capture(page, desktop, '23-admin-delete-confirmation-desktop', false);
  await deleteDialog.getByRole('button', { name: /delete event/i }).click();
  await expect(row).toHaveCount(0);
  await capture(page, desktop, '25-admin-event-management-desktop');

  // Mobile workflow: registration, discovery, search, booking, history, cancellation, and admin dialogs.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Log out' }).click();
  await page.goto('/login');
  await capture(page, mobile, '30-login-mobile', false);
  await page.getByRole('link', { name: /create an account/i }).click();
  await capture(page, mobile, '31-registration-mobile', false);
  await register(page, 'gallery-mobile');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await capture(page, mobile, '32-event-dashboard-mobile', false);
  await capture(page, mobile, '33-event-dashboard-full-page-mobile');
  await capture(page, mobile, '45-mobile-navigation', false);
  await page.getByLabel('Search events').fill('Bengaluru');
  await page.getByRole('button', { name: /find events/i }).click();
  await expect(page.locator('.event-card').first()).toBeVisible();
  await capture(page, mobile, '34-event-search-mobile');
  await page.getByRole('button', { name: /filters/i }).click();
  await capture(page, mobile, '35-event-filters-mobile');
  await page.locator('.filter-actions').getByRole('button', { name: /clear/i }).click();
  const mobileCard = page.locator('.event-card').filter({ has: page.getByRole('button', { name: /get tickets/i }) }).first();
  await mobileCard.getByRole('button', { name: /get tickets/i }).click();
  const mobileBooking = page.getByRole('dialog');
  await expect(mobileBooking).toBeVisible();
  await capture(page, mobile, '36-booking-dialog-mobile', false);
  await mobileBooking.getByLabel('How many of you?').selectOption('2');
  await mobileBooking.getByRole('button', { name: /confirm booking/i }).click();
  await expect(page.getByRole('status')).toContainText('2 tickets booked');
  await capture(page, mobile, '37-booking-success-mobile', false);
  await page.locator('.main-nav').getByRole('link', { name: /my tickets/i }).click();
  await expect(page.locator('.booking-card')).toHaveCount(1);
  await capture(page, mobile, '38-my-bookings-mobile');
  await page.getByRole('button', { name: /cancel booking/i }).click();
  const mobileCancel = page.getByRole('alertdialog');
  await capture(page, mobile, '39-cancellation-mobile', false);
  await mobileCancel.getByRole('button', { name: /cancel booking/i }).click();
  await expect(page.locator('.status-badge')).toContainText('Cancelled');
  await capture(page, mobile, '40-cancelled-booking-mobile');

  await page.getByRole('button', { name: 'Log out' }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await loginAdmin(page);
  await capture(page, mobile, '41-admin-dashboard-mobile');
  await page.getByRole('button', { name: /create event/i }).click();
  await capture(page, mobile, '42-admin-create-event-mobile');
  await page.getByRole('button', { name: 'Close dialog' }).click();
  const firstRow = page.locator('.admin-event-row').first();
  const firstName = await firstRow.locator('h3').innerText();
  await firstRow.getByRole('button', { name: `Edit ${firstName}` }).click();
  await capture(page, mobile, '43-admin-edit-event-mobile');
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await firstRow.getByRole('button', { name: `Add seats for ${firstName}` }).click();
  await capture(page, mobile, '44-admin-add-seats-mobile', false);
  await page.getByRole('button', { name: /cancel/i }).click();

  expect(desktopUser.email).toContain('@example.test');
  expect(restoredUser.email).toContain('@example.test');
});
