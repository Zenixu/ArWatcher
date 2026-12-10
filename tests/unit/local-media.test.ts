import { mkdtemp, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { touchUploadIfStale } from '@/lib/media/local-media';

let tempDir: string | null = null;

afterEach(async () => {
  if (tempDir) await rm(tempDir, { recursive: true, force: true });
  tempDir = null;
});

/** Creates a temp file with a controlled mtime. */
async function makeFile(ageMs: number): Promise<string> {
  tempDir = await mkdtemp(path.join(tmpdir(), 'arwatcher-touch-'));
  const filePath = path.join(tempDir, 'media.mp4');
  await writeFile(filePath, 'x');
  const when = new Date(Date.now() - ageMs);
  await utimes(filePath, when, when);
  return filePath;
}

describe('touchUploadIfStale', () => {
  it('refreshes a stale file so the sweep treats it as recently used', async () => {
    const filePath = await makeFile(2 * 60 * 60 * 1000);
    const before = await stat(filePath);
    await touchUploadIfStale(filePath, before.mtimeMs);
    const after = await stat(filePath);
    expect(after.mtimeMs).toBeGreaterThan(before.mtimeMs + 60_000);
  });

  it('leaves a recently served file untouched', async () => {
    const filePath = await makeFile(1_000);
    const before = await stat(filePath);
    await touchUploadIfStale(filePath, before.mtimeMs);
    const after = await stat(filePath);
    expect(after.mtimeMs).toBe(before.mtimeMs);
  });

  it('ignores a file that a concurrent sweep already removed', async () => {
    await expect(
      touchUploadIfStale(path.join(tmpdir(), 'missing-media.mp4'), 0),
    ).resolves.toBeUndefined();
  });
});
