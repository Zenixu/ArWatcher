import { expect, test } from '@playwright/test';
import { TEST_PASSWORD } from './credentials';

test('kicked guest returns to the dashboard and the host can restore them', async ({ browser }) => {
  const hostContext = await browser.newContext();
  const guestContext = await browser.newContext();
  const hostPage = await hostContext.newPage();
  const guestPage = await guestContext.newPage();

  await hostPage.goto('/login?mode=register');
  await hostPage.getByLabel('Nama tampilan').fill('Host Kick');
  await hostPage.getByLabel('Email').fill(`kick-${Date.now()}@example.test`);
  await hostPage.getByLabel('Password').fill(TEST_PASSWORD);
  await hostPage.getByRole('button', { name: 'Buat Akun Baru' }).click();
  await expect(hostPage).toHaveURL('/panduan?baru=1', { timeout: 15_000 });
  await hostPage.goto('/dashboard');
  await hostPage.getByLabel('Nama room').fill('Room Kick E2E');
  await hostPage.getByRole('button', { name: 'Lanjut atur video' }).click();
  await hostPage.getByRole('button', { name: 'Pakai video demo offline' }).click();
  await hostPage.getByRole('button', { name: /Buat room/i }).click();
  await expect(hostPage).toHaveURL(/\/room\/[A-Z0-9]{6}/, { timeout: 15_000 });
  const roomCode = hostPage.url().split('/').pop()!;

  await guestPage.goto('/login?mode=register', { waitUntil: 'networkidle' });
  await guestPage.getByLabel('Nama tampilan').fill('Rani (Guest)');
  await guestPage.getByLabel('Email').fill(`guest-${Date.now()}@example.test`);
  await guestPage.getByLabel('Password').fill(TEST_PASSWORD);
  await guestPage.getByRole('button', { name: 'Buat Akun Baru' }).click();
  await expect(guestPage).toHaveURL('/panduan?baru=1', { timeout: 15_000 });
  await guestPage.goto('/dashboard');
  await guestPage.goto(`/room/${roomCode}`, { waitUntil: 'networkidle' });
  await expect(hostPage.getByText('Rani (Guest)').first()).toBeVisible({ timeout: 10_000 });

  await hostPage.getByRole('button', { name: 'Opsi Rani (Guest)' }).click();
  await hostPage.getByRole('button', { name: 'Keluarkan' }).click();
  await expect(guestPage).toHaveURL('/dashboard', { timeout: 10_000 });

  await expect(hostPage.getByText('Dikeluarkan (1)')).toBeVisible();
  await hostPage.getByRole('button', { name: 'Pulihkan' }).click();
  await expect(hostPage.getByText('Dikeluarkan (1)')).toBeHidden();

  await guestPage.goto(`/room/${roomCode}`, { waitUntil: 'networkidle' });
  await expect(guestPage).toHaveURL(new RegExp(`/room/${roomCode}$`));
  await expect(hostPage.getByText('Rani (Guest)').first()).toBeVisible({ timeout: 10_000 });

  await hostContext.close();
  await guestContext.close();
});
