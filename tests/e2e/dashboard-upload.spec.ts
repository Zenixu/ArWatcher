import { expect, test } from '@playwright/test';

test('dashboard upload fills create-room form and starts room with local file', async ({ page }) => {
  const email = `upload-${Date.now()}@example.test`;
  await page.goto('/login?mode=register');
  await page.getByLabel('Nama tampilan').fill('Uploader');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('ArWatcherDemo2026!');
  await page.getByRole('button', { name: 'Buat Akun Baru' }).click();
  await expect(page).toHaveURL('/dashboard');

  const uploadResponse = page.waitForResponse((response) =>
    response.url().includes('/api/media/upload'),
  );
  await page.setInputFiles('input[type="file"][accept*=".mkv"]', 'public/demo/sample.mp4');
  expect((await uploadResponse).ok()).toBe(true);

  await expect(page.getByText(/File siap:/)).toBeVisible();
  await expect(page.getByLabel('URL Video')).toHaveValue(/\/api\/media\/[a-f0-9-]+\.mp4$/);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: /Buat Room/i }).click();
  await expect(page).toHaveURL(/\/room\/[A-Z0-9]{6}/);
  await expect(page.locator('video')).toHaveAttribute('src', /\/api\/media\/[a-f0-9-]+\.mp4$/);
});
