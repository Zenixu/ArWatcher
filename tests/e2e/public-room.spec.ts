import { expect, test } from '@playwright/test';
import { TEST_PASSWORD } from './credentials';

test('public room appears on other dashboards and blocks a second room for its host', async ({
  browser,
}) => {
  const hostContext = await browser.newContext();
  const guestContext = await browser.newContext();
  const hostPage = await hostContext.newPage();
  const guestPage = await guestContext.newPage();

  await hostPage.goto('/login?mode=register');
  await hostPage.getByLabel('Nama tampilan').fill('Host Publik');
  await hostPage.getByLabel('Email').fill(`public-host-${Date.now()}@example.test`);
  await hostPage.getByLabel('Password').fill(TEST_PASSWORD);
  await hostPage.getByRole('button', { name: 'Buat Akun Baru' }).click();
  await expect(hostPage).toHaveURL('/panduan?baru=1', { timeout: 15_000 });
  await hostPage.goto('/dashboard');

  await hostPage.getByLabel('Nama room').fill('Room Publik E2E');
  await hostPage.getByRole('button', { name: 'Publik' }).click();
  await hostPage.getByRole('button', { name: 'Lanjut atur video' }).click();
  await hostPage.getByRole('button', { name: 'Pakai video demo offline' }).click();
  await hostPage.getByRole('button', { name: /Buat room/i }).click();
  await expect(hostPage).toHaveURL(/\/room\/[A-Z0-9]{6}/, { timeout: 15_000 });
  const roomCode = hostPage.url().split('/').pop()!;

  // One active room per host: the dashboard replaces the form with a notice.
  await hostPage.goto('/dashboard');
  await expect(hostPage.getByText('Kamu masih punya room aktif')).toBeVisible();

  await guestPage.goto('/login?mode=register');
  await guestPage.getByLabel('Nama tampilan').fill('Tamu Publik');
  await guestPage.getByLabel('Email').fill(`public-guest-${Date.now()}@example.test`);
  await guestPage.getByLabel('Password').fill(TEST_PASSWORD);
  await guestPage.getByRole('button', { name: 'Buat Akun Baru' }).click();
  await expect(guestPage).toHaveURL('/panduan?baru=1', { timeout: 15_000 });
  await guestPage.goto('/dashboard');

  const publicRow = guestPage.locator('section#room-publik li', { hasText: roomCode });
  await expect(publicRow).toContainText('Room Publik E2E');
  await publicRow.getByRole('button', { name: 'Gabung' }).click();
  await expect(guestPage).toHaveURL(new RegExp(`/room/${roomCode}$`), { timeout: 15_000 });

  await hostContext.close();
  await guestContext.close();
});
