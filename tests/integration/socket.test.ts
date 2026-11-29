import 'dotenv/config';
import type { AddressInfo } from 'node:net';
import { io as createClient, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import { signSocketToken } from '@/lib/socket-token';
import { generateRoomCode } from '@/lib/validation';
import { createSocketServer } from '@/server/index';

let serverPort = 0;
let closeServer: (() => Promise<void>) | null = null;

function connectWithToken(token: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const client = createClient(`http://127.0.0.1:${serverPort}`, {
      transports: ['websocket'],
      auth: { token },
      reconnection: false,
    });
    client.once('connect', () => resolve(client));
    client.once('connect_error', (err) => {
      client.close();
      reject(err);
    });
  });
}

describe('Socket.io room sync & authorization integration', () => {
  beforeAll(async () => {
    const { httpServer, io } = createSocketServer(0);
    await new Promise<void>((resolve) => {
      if (httpServer.listening) return resolve();
      httpServer.once('listening', () => resolve());
    });
    serverPort = (httpServer.address() as AddressInfo).port;
    closeServer = async () => {
      io.close();
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    };
  });

  afterAll(async () => {
    if (closeServer) await closeServer();
    await prisma.$disconnect();
  });

  it('rejects missing or invalid handshake tokens', async () => {
    await expect(connectWithToken('invalid-token')).rejects.toThrow(/UNAUTHORIZED/);
  });

  it('syncs host actions to guest, rejects guest sync:action, and measures broadcast latency', async () => {
    const hostUser = await prisma.user.findUniqueOrThrow({ where: { email: 'demo@arwatcher.local' } });
    const guestUser = await prisma.user.findUniqueOrThrow({ where: { email: 'guest@arwatcher.local' } });

    const [hostToken, guestToken] = await Promise.all([
      signSocketToken({ userId: hostUser.id, email: hostUser.email, displayName: hostUser.displayName, sessionVersion: hostUser.sessionVersion }),
      signSocketToken({ userId: guestUser.id, email: guestUser.email, displayName: guestUser.displayName, sessionVersion: guestUser.sessionVersion }),
    ]);

    const hostSocket = await connectWithToken(hostToken);
    const guestSocket = await connectWithToken(guestToken);

    try {
      const hostStatePromise = new Promise<Record<string, unknown>>((resolve) =>
        hostSocket.once('room:state', resolve),
      );
      const guestStatePromise = new Promise<Record<string, unknown>>((resolve) =>
        guestSocket.once('room:state', resolve),
      );

      hostSocket.emit('room:join', { code: 'DEMK42' });
      guestSocket.emit('room:join', { code: 'DEMK42' });

      await Promise.all([hostStatePromise, guestStatePromise]);

      // Negative auth test: guest cannot control playback.
      const guestErrorPromise = new Promise<{ code: string }>((resolve) =>
        guestSocket.once('room:error', resolve),
      );
      guestSocket.emit('sync:action', { action: 'play', positionSec: 10 });
      const guestError = await guestErrorPromise;
      expect(guestError.code).toBe('HOST_ONLY');

      // Positive sync + latency test: host play reaches guest quickly.
      const sentAt = Date.now();
      const syncPromise = new Promise<{ action: string; isPlaying: boolean; positionSec: number }>(
        (resolve) => guestSocket.once('sync:state', resolve),
      );
      hostSocket.emit('sync:action', { action: 'play', positionSec: 7.5 });
      const synced = await syncPromise;
      const deliveryMs = Date.now() - sentAt;

      expect(synced.action).toBe('play');
      expect(synced.isPlaying).toBe(true);
      expect(synced.positionSec).toBe(7.5);
      expect(deliveryMs).toBeLessThan(1000);

      // Pause cleanly back to 0 so seeded demo room stays tidy.
      hostSocket.emit('sync:action', { action: 'pause', positionSec: 0 });
    } finally {
      hostSocket.disconnect();
      guestSocket.disconnect();
    }
  });

  it('broadcasts YouTube captions from the host and ignores guest changes', async () => {
    const hostUser = await prisma.user.findUniqueOrThrow({ where: { email: 'demo@arwatcher.local' } });
    const guestUser = await prisma.user.findUniqueOrThrow({ where: { email: 'guest@arwatcher.local' } });
    const [hostToken, guestToken] = await Promise.all([
      signSocketToken({ userId: hostUser.id, email: hostUser.email, displayName: hostUser.displayName, sessionVersion: hostUser.sessionVersion }),
      signSocketToken({ userId: guestUser.id, email: guestUser.email, displayName: guestUser.displayName, sessionVersion: guestUser.sessionVersion }),
    ]);

    const hostSocket = await connectWithToken(hostToken);
    const guestSocket = await connectWithToken(guestToken);

    try {
      const joined = Promise.all([
        new Promise((resolve) => hostSocket.once('room:state', resolve)),
        new Promise((resolve) => guestSocket.once('room:state', resolve)),
      ]);
      hostSocket.emit('room:join', { code: 'DEMK42' });
      guestSocket.emit('room:join', { code: 'DEMK42' });
      await joined;

      const changed = new Promise((resolve) => guestSocket.once('caption:changed', resolve));
      hostSocket.emit('caption:set', { languageCode: 'ja' });
      expect(await changed).toEqual({ languageCode: 'ja' });

      const reset = new Promise((resolve) => guestSocket.once('caption:changed', resolve));
      hostSocket.emit('caption:set', { languageCode: null });
      expect(await reset).toEqual({ languageCode: null });
      await new Promise((resolve) => setTimeout(resolve, 200));

      const guestAttempts: unknown[] = [];
      hostSocket.on('caption:changed', (payload) => guestAttempts.push(payload));
      guestSocket.emit('caption:set', { languageCode: 'en' });
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(guestAttempts).toEqual([]);
    } finally {
      hostSocket.disconnect();
      guestSocket.disconnect();
    }
  });

  it('queues guest requests, auto-advances accepted media, and blocks guest media:set', async () => {
    const hostUser = await prisma.user.findUniqueOrThrow({ where: { email: 'demo@arwatcher.local' } });
    const guestUser = await prisma.user.findUniqueOrThrow({ where: { email: 'guest@arwatcher.local' } });
    const code = generateRoomCode();
    const room = await prisma.room.create({
      data: {
        code,
        hostId: hostUser.id,
        mediaUrl: '/demo/sample.mp4',
        mediaType: 'mp4',
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        members: {
          create: [
            { userId: hostUser.id, role: 'host' },
            { userId: guestUser.id, role: 'guest' },
          ],
        },
      },
    });

    const [hostToken, guestToken] = await Promise.all([
      signSocketToken({ userId: hostUser.id, email: hostUser.email, displayName: hostUser.displayName, sessionVersion: hostUser.sessionVersion }),
      signSocketToken({ userId: guestUser.id, email: guestUser.email, displayName: guestUser.displayName, sessionVersion: guestUser.sessionVersion }),
    ]);
    const hostSocket = await connectWithToken(hostToken);
    const guestSocket = await connectWithToken(guestToken);

    type QueuePayload = {
      queue: Array<{ id: string; status: string; mediaUrl: string }>;
    };

    try {
      const joined = Promise.all([
        new Promise((resolve) => hostSocket.once('room:state', resolve)),
        new Promise((resolve) => guestSocket.once('room:state', resolve)),
      ]);
      hostSocket.emit('room:join', { code });
      guestSocket.emit('room:join', { code });
      await joined;

      const queued = new Promise<QueuePayload>((resolve) => guestSocket.once('queue:update', resolve));
      guestSocket.emit('media:request', { mediaUrl: '/demo/second.mp4' });
      const pending = await queued;
      expect(pending.queue[0]?.status).toBe('pending');
      const requestId = pending.queue[0]?.id;
      expect(requestId).toBeTruthy();

      const queuedNext = new Promise<QueuePayload>((resolve) => hostSocket.once('queue:update', resolve));
      hostSocket.emit('queue:next', { requestId });
      expect((await queuedNext).queue[0]?.status).toBe('accepted');

      const hostChanges: unknown[] = [];
      hostSocket.on('media:changed', (payload) => hostChanges.push(payload));
      guestSocket.emit('media:set', { mediaUrl: '/demo/third.mp4' });
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(hostChanges).toEqual([]);

      const advanced = new Promise<{ mediaUrl: string }>((resolve) =>
        guestSocket.once('media:changed', resolve),
      );
      hostSocket.emit('queue:advance');
      expect((await advanced).mediaUrl).toBe('/demo/second.mp4');
    } finally {
      hostSocket.disconnect();
      guestSocket.disconnect();
      await prisma.room.delete({ where: { id: room.id } });
    }
  });
});
