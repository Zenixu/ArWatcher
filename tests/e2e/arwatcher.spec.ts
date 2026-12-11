import { expect, test } from '@playwright/test';
import { TEST_PASSWORD } from './credentials';

test('host and guest sync local MP4 under CDP network throttling, chat, and Tandai Momen', async ({
  browser,
}) => {
  const hostContext = await browser.newContext();
  const guestContext = await browser.newContext();

  const hostPage = await hostContext.newPage();
  const guestPage = await guestContext.newPage();

  // Simulate slower guest network (150ms latency) via CDP to verify drift tolerance.
  const cdp = await guestContext.newCDPSession(guestPage);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });

  // 1. Host logs in and creates a fresh room using /demo/sample.mp4.
  await hostPage.goto('/login');
  await expect(hostPage.getByRole('link', { name: /Lanjutkan dengan Google/ })).toHaveAttribute(
    'href',
    '/api/auth/google?next=%2Fdashboard',
  );
  await hostPage.getByRole('button', { name: 'Daftar' }).click();
  await hostPage.getByLabel('Nama tampilan').fill('Host Sinkron');
  await hostPage.getByLabel('Email').fill(`sync-host-${Date.now()}@example.test`);
  await hostPage.getByLabel('Password').fill(TEST_PASSWORD);
  await hostPage.getByRole('button', { name: 'Buat Akun Baru' }).click();
  await expect(hostPage).toHaveURL('/panduan?baru=1', { timeout: 15_000 });
  await hostPage.goto('/dashboard');

  // Recover if a previous failed run left the demo host with an active room.
  const activeRoomLink = hostPage.getByRole('link', { name: 'Buka room untuk menutup sesi' });
  if (await activeRoomLink.isVisible().catch(() => false)) {
    const code = (await activeRoomLink.getAttribute('href'))?.split('/').pop();
    if (code) await hostPage.request.delete(`/api/rooms/${code}/membership`);
    await hostPage.reload();
  }

  await hostPage.getByLabel('Nama room').fill('Room E2E Sinkron');
  await hostPage.getByRole('button', { name: 'Lanjut atur video' }).click();
  await hostPage.getByRole('button', { name: 'Pakai video demo offline' }).click();
  await hostPage.getByRole('button', { name: /Buat room/i }).click();

  await expect(hostPage).toHaveURL(/\/room\/[A-Z0-9]{6}/, { timeout: 15_000 });
  const roomUrl = hostPage.url();
  const roomCode = roomUrl.split('/').pop()!;

  // The queue is a glass overlay opened from a button, not an inline panel.
  await hostPage.getByRole('button', { name: /Antrean Tonton/ }).click();
  // Picker works without pasting a link: curated thumbnails load from the API route.
  await hostPage.getByRole('button', { name: 'Cari video di YouTube' }).click();
  await expect(hostPage.getByRole('button', { name: /Big Buck Bunny/ })).toBeVisible({ timeout: 10_000 });
  await hostPage.getByRole('button', { name: 'Tutup pemilih video' }).click();
  await hostPage.getByRole('button', { name: 'Tutup antrean' }).click();

  // 2. Guest registers and joins the created room. Throttled network delays hydration,
  // so wait for the form before filling it.
  await guestPage.goto('/login?mode=register', { waitUntil: 'networkidle' });
  await guestPage.getByLabel('Nama tampilan').fill('Rani (Guest)');
  await guestPage.getByLabel('Email').fill(`sync-guest-${Date.now()}@example.test`);
  await guestPage.getByLabel('Password').fill(TEST_PASSWORD);
  await guestPage.getByRole('button', { name: 'Buat Akun Baru' }).click();
  await expect(guestPage).toHaveURL('/panduan?baru=1', { timeout: 15_000 });
  await guestPage.goto('/dashboard');

  await guestPage.getByLabel(/Kode Room/i).fill(roomCode);
  await guestPage.getByRole('button', { name: 'Gabung ke Room' }).click();
  await expect(guestPage).toHaveURL(new RegExp(`/room/${roomCode}$`), { timeout: 15_000 });
  await expect(hostPage.getByText(/Rani \(Guest\) masuk ke room/)).toBeVisible({ timeout: 8_000 });

  // Wait for both sockets to connect. Guest HUD is hidden until the player is touched.
  await expect(guestPage.getByLabel('Volume lokal')).toBeHidden();
  await guestPage.locator('[aria-label="Playback dikontrol oleh host"]').click();
  await expect(guestPage.getByLabel('Volume lokal')).toBeVisible();
  await expect(guestPage.getByRole('button', { name: 'Masuk fullscreen' })).toBeVisible();
  await guestPage.getByRole('button', { name: /Antrean Tonton/ }).click();
  await expect(guestPage.getByRole('button', { name: /Request · sample.mp4/ })).toBeVisible();
  await guestPage.getByRole('button', { name: 'Tutup antrean' }).click();
  await expect(hostPage.getByText('Terhubung', { exact: true })).toBeVisible();
  await expect(guestPage.getByText('Terhubung', { exact: true })).toBeVisible();

  // 3. Host seeks & plays local MP4; verify guest syncs within 3 seconds.
  await hostPage.evaluate(() => {
    const video = document.querySelector('video');
    if (video) {
      video.currentTime = 12;
      void video.play();
    }
  });

  await expect(guestPage.getByText(/Loncat ke 0:12/)).toBeVisible({ timeout: 3000 });
  await expect
    .poll(
      async () => {
        const times = await Promise.all([
          hostPage.evaluate(() => document.querySelector('video')?.currentTime ?? 0),
          guestPage.evaluate(() => document.querySelector('video')?.currentTime ?? 0),
        ]);
        return Math.abs(times[0] - times[1]);
      },
      { timeout: 6000, intervals: [300] },
    )
    .toBeLessThan(0.5);

  // Regression: a guest stuck in buffering must still follow a host seek instead of freezing.
  await guestPage.evaluate(() => {
    const video = document.querySelector('video');
    if (!video) return;
    video.pause();
    video.dispatchEvent(new Event('waiting'));
  });
  await hostPage.evaluate(() => {
    const video = document.querySelector('video');
    if (video) {
      video.currentTime = 20;
      void video.play();
    }
  });
  await expect
    .poll(
      async () => guestPage.evaluate(() => document.querySelector('video')?.paused ?? true),
      { timeout: 6000, intervals: [300] },
    )
    .toBe(false);

  await hostPage.evaluate(() => {
    const video = document.querySelector('video');
    if (video) video.pause();
  });
  await expect
    .poll(
      async () => guestPage.evaluate(() => document.querySelector('video')?.paused ?? false),
      { timeout: 5000, intervals: [300] },
    )
    .toBe(true);

  // 4. Chat & Tandai Momen verification. Chat is a floating half-screen panel.
  await guestPage.getByRole('button', { name: 'Buka chat' }).click();
  await hostPage.getByRole('button', { name: 'Buka chat' }).click();
  await hostPage.getByPlaceholder(/Tulis pesan/i).fill('Halo dari host E2E');
  await hostPage.getByRole('button', { name: 'Kirim pesan' }).click();
  await expect(guestPage.getByText('Halo dari host E2E')).toBeVisible();
  await hostPage.getByRole('button', { name: 'Tutup chat' }).click();
  await guestPage.getByRole('button', { name: 'Tutup chat' }).click();

  await guestPage.getByPlaceholder(/Catat momen/i).fill('Momen E2E dari Rani');
  await guestPage.getByRole('button', { name: 'Tandai' }).click();
  await expect(hostPage.getByText('Momen E2E dari Rani')).toBeVisible();

  // 5. Guest can request a video and the host can start it for everyone.
  await guestPage.getByRole('button', { name: /Antrean Tonton/ }).click();
  await guestPage.getByLabel('URL request tonton').fill('/demo/sample.mp4');
  await guestPage.getByRole('button', { name: 'Kirim', exact: true }).click();
  await hostPage.getByRole('button', { name: /Antrean Tonton/ }).click();
  await expect(hostPage.getByRole('button', { name: /^Putar sekarang/ }).first()).toBeVisible();
  await hostPage.getByRole('button', { name: /^Putar sekarang/ }).first().click();
  await hostPage.getByRole('button', { name: 'Tutup antrean' }).click();
  await expect(guestPage.getByText(/Diantrekan/)).toBeVisible();

  // 6. Guest uploads a local movie; it becomes a request the host can start for everyone.
  // Lift CDP throttling so the 8 MB fixture does not take minutes to upload.
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });
  // The media-request rate limit is one per 5 seconds, so wait out the previous request.
  await guestPage.waitForTimeout(5_500);
  const uploadResponse = guestPage.waitForResponse((response) =>
    response.url().includes('/api/media/upload'),
  );
  await guestPage.setInputFiles('input[type="file"][accept*=".mkv"]', 'public/demo/sample.mp4');
  expect((await uploadResponse).status()).toBe(200);
  await hostPage.getByRole('button', { name: /Antrean Tonton/ }).click();
  await expect(hostPage.getByRole('button', { name: /^Putar sekarang Video lokal/ })).toBeVisible({ timeout: 30_000 });
  await hostPage.getByRole('button', { name: /^Putar sekarang Video lokal/ }).click();
  await hostPage.getByRole('button', { name: 'Tutup antrean' }).click();

  await expect
    .poll(
      async () => guestPage.evaluate(() => document.querySelector('video')?.getAttribute('src') ?? ''),
      { timeout: 10_000, intervals: [300] },
    )
    .toMatch(/^\/api\/media\/[a-f0-9-]{36}\.mp4$/);

  const uploadedSrc = await guestPage.evaluate(
    () => document.querySelector('video')?.getAttribute('src') ?? '',
  );

  const servedUpload = await guestPage.request.get(String(uploadedSrc));
  expect(servedUpload.ok()).toBe(true);

  // Host turns requests off: the guest queue must say so instead of faking a queued request.
  await hostPage.getByRole('button', { name: /Pengaturan/ }).click();
  await hostPage.getByLabel('Izinkan request guest').uncheck();
  await hostPage.getByRole('button', { name: 'Simpan pengaturan' }).click();
  await guestPage.getByRole('button', { name: 'Tutup antrean' }).click();
  await guestPage.getByRole('button', { name: /Antrean Tonton/ }).click();
  await expect(guestPage.getByText('Host menonaktifkan request tonton', { exact: true })).toBeVisible();
  await expect(guestPage.getByText(/Host menonaktifkan request di room ini/)).toBeVisible();
  await expect(guestPage.getByLabel('URL request tonton')).toBeDisabled();

  // 7. Closing the room stops playback for guests; read-only artifacts remain.
  await hostPage.getByRole('button', { name: 'Tutup Room' }).click();
  await expect(guestPage.getByText('Room ditutup — pemutaran dihentikan.')).toBeVisible();

  // Session-scoped uploads are deleted as soon as the room closes.
  await expect
    .poll(async () => (await guestPage.request.get(String(uploadedSrc))).status(), {
      timeout: 10_000,
      intervals: [300],
    })
    .toBe(404);

  await hostContext.close();
  await guestContext.close();
});
