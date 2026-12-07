import { expect, test } from '@playwright/test';

test('closed chat shows a floating notification and unread badge', async ({ browser }) => {
  const hostContext = await browser.newContext();
  const guestContext = await browser.newContext();
  const hostPage = await hostContext.newPage();
  const guestPage = await guestContext.newPage();

  await hostPage.goto('/login');
  await hostPage.getByRole('button', { name: 'Isi Host Demo' }).click();
  await hostPage.getByRole('button', { name: 'Masuk ke Akun' }).click();
  await expect(hostPage).toHaveURL('/dashboard', { timeout: 15_000 });
  await hostPage.getByRole('button', { name: 'Pakai video demo offline' }).click();
  await hostPage.getByRole('checkbox').check();
  await hostPage.getByRole('button', { name: /Buat Room/i }).click();
  await expect(hostPage).toHaveURL(/\/room\/[A-Z0-9]{6}/, { timeout: 15_000 });
  const roomCode = hostPage.url().split('/').pop()!;

  await guestPage.goto('/login', { waitUntil: 'networkidle' });
  await guestPage.getByRole('button', { name: 'Isi Guest Demo' }).click();
  await guestPage.getByRole('button', { name: 'Masuk ke Akun' }).click();
  await expect(guestPage).toHaveURL('/dashboard', { timeout: 15_000 });
  await guestPage.getByLabel(/Kode Room/i).fill(roomCode);
  await guestPage.getByRole('button', { name: 'Gabung ke Room' }).click();
  await expect(guestPage).toHaveURL(new RegExp(`/room/${roomCode}$`), { timeout: 15_000 });

  await hostPage.getByRole('button', { name: 'Buka chat' }).click();
  await hostPage.getByPlaceholder(/Tulis pesan/i).fill('Pesan notif E2E');
  await hostPage.getByRole('button', { name: 'Kirim pesan' }).click();

  // Guest keeps chat closed: a floating toast appears and the chat button gains an unread badge.
  await expect(guestPage.getByText('Pesan notif E2E')).toBeVisible({ timeout: 5_000 });
  await expect(guestPage.getByRole('button', { name: /1 pesan belum dibaca/ })).toBeVisible();

  // Tapping the toast opens the chat panel and clears the unread state.
  await guestPage.getByText('Pesan notif E2E').click();
  await expect(guestPage.getByRole('button', { name: 'Sembunyikan chat' })).toBeVisible();
  await expect(guestPage.getByText('Pesan notif E2E')).toBeVisible();

  await hostContext.close();
  await guestContext.close();
});
