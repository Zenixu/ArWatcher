import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { TEST_PASSWORD } from './credentials';

test('dashboard upload fills create-room form and starts room with local file', async ({ page }) => {
  const email = `upload-${Date.now()}@example.test`;
  await page.goto('/login?mode=register');
  await page.getByLabel('Nama tampilan').fill('Uploader');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(TEST_PASSWORD);
  await page.getByRole('button', { name: 'Buat Akun Baru' }).click();
  await expect(page).toHaveURL('/panduan?baru=1', { timeout: 15_000 });
  await page.goto('/dashboard');
  await page.getByLabel('Nama room').fill('Room Upload E2E');
  await page.getByRole('button', { name: 'Lanjut atur video' }).click();

  const uploadResponse = page.waitForResponse((response) =>
    response.url().includes('/api/media/upload'),
  );
  await page.setInputFiles('input[type="file"][accept*=".mkv"]', 'public/demo/sample.mp4');
  expect((await uploadResponse).ok()).toBe(true);

  await expect(page.getByText(/File siap:/)).toBeVisible();
  await expect(page.getByLabel('URL Video')).toHaveValue(/\/api\/media\/[a-f0-9-]+\.mp4$/);
  await page.getByRole('button', { name: /Buat room/i }).click();
  await expect(page).toHaveURL(/\/room\/[A-Z0-9]{6}/);
  await expect(page.locator('video')).toHaveAttribute('src', /\/api\/media\/[a-f0-9-]+\.mp4$/);
  // The room library and upload control now live in the queue overlay.
  await page.getByRole('button', { name: /Antrean Tonton/ }).click();

  // Replacing an upload must delete the old file and drop it from the room library.
  const firstSrc = await page.locator('video').getAttribute('src');
  const secondUpload = page.waitForResponse((response) =>
    response.url().includes('/api/media/upload'),
  );
  await page.setInputFiles('input[type="file"][accept*=".mkv"]', {
    name: 'second.mp4',
    mimeType: 'video/mp4',
    buffer: readFileSync('public/demo/sample.mp4'),
  });
  expect((await secondUpload).ok()).toBe(true);

  await expect
    .poll(async () => page.locator('video').getAttribute('src'), { timeout: 10_000 })
    .not.toBe(firstSrc);
  const secondSrc = await page.locator('video').getAttribute('src');
  await expect.poll(async () => (await page.request.get(String(firstSrc))).status()).toBe(404);
  await expect(page.locator(`button[title="${firstSrc}"]`)).toHaveCount(0);
  await expect(page.locator(`button[title="${secondSrc}"]`)).toBeVisible();
  await expect
    .poll(
      async () =>
        page.locator('video').evaluate((video) => (video as HTMLVideoElement).error?.code ?? 0),
      { timeout: 10_000 },
    )
    .toBe(0);
});
