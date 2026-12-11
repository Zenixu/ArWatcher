import { expect, test } from '@playwright/test';
import { TEST_PASSWORD } from './credentials';

test('closed chat shows a floating notification and unread badge', async ({ browser }) => {
  const hostContext = await browser.newContext();
  const guestContext = await browser.newContext();
  const hostPage = await hostContext.newPage();
  const guestPage = await guestContext.newPage();

  // Unique host per run: the demo host may still hold a room from a previous run.
  const email = `notify-${Date.now()}@example.test`;
  await hostPage.goto('/login?mode=register');
  await hostPage.getByLabel('Nama tampilan').fill('Notifier');
  await hostPage.getByLabel('Email').fill(email);
  await hostPage.getByLabel('Password').fill(TEST_PASSWORD);
  await hostPage.getByRole('button', { name: 'Buat Akun Baru' }).click();
  await expect(hostPage).toHaveURL('/panduan?baru=1', { timeout: 15_000 });
  await hostPage.goto('/dashboard');
  await hostPage.getByLabel('Nama room').fill('Room Notif E2E');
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
  await guestPage.getByLabel(/Kode Room/i).fill(roomCode);
  await guestPage.getByRole('button', { name: 'Gabung ke Room' }).click();
  await expect(guestPage).toHaveURL(new RegExp(`/room/${roomCode}$`), { timeout: 15_000 });

  await hostPage.getByRole('button', { name: 'Buka chat' }).click();
  await hostPage.getByPlaceholder(/Tulis pesan/i).fill('Pesan notif E2E');
  await hostPage.getByRole('button', { name: 'Kirim pesan' }).click();

  // Guest keeps chat closed: a floating toast appears and the chat button gains an unread badge.
  await expect(guestPage.getByText('Pesan notif E2E')).toBeVisible({ timeout: 5_000 });
  await expect(guestPage.getByRole('button', { name: /1 pesan belum dibaca/ })).toBeVisible();

  // The unread chat button opens the panel and clears the badge.
  await guestPage.getByRole('button', { name: /1 pesan belum dibaca/ }).click();
  await expect(guestPage.getByRole('button', { name: 'Sembunyikan chat' })).toBeVisible();
  await expect(guestPage.getByText('Pesan notif E2E')).toBeVisible();

  await hostContext.close();
  await guestContext.close();
});
