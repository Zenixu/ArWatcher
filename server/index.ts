import 'dotenv/config';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { LOCAL_UPLOAD_SWEEP_INTERVAL_MS, LOCAL_UPLOAD_TTL_MS } from '../lib/shared/constants';
import { sweepOldUploads } from '../lib/media/local-media';
import type { SessionPayload } from '../lib/auth/session';
import { verifySocketToken } from '../lib/auth/socket-token';
import { roomCodeSchema } from '../lib/room/validation';
import { handleHostSync, handleRoomClose, handleRoomJoin, handleSocketLeave } from './room/manager';
import type { SyncAction } from './types';
import { registerRoomFeatureHandlers } from './room/handlers';
const SOCKET_PORT = Number(process.env.SOCKET_PORT || 3001);
const ALLOWED_ORIGIN = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';




/**
 * Starts the standalone Socket.io HTTP server on the configured port.
 *
 * @param port TCP port to listen on.
 * @returns Running HTTP and Socket.io server handles.
 */
export function createSocketServer(port = SOCKET_PORT) {
  const httpServer = createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, service: 'arwatcher-socket' }));
  });

  const io = new Server(httpServer, {
    cors: {
      origin: ALLOWED_ORIGIN,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (typeof token !== 'string' || !token) {
      return next(new Error('UNAUTHORIZED'));
    }
    const user = await verifySocketToken(token);
    if (!user) {
      return next(new Error('UNAUTHORIZED'));
    }
    socket.data.user = user;
    return next();
  });

  io.on('connection', (socket) => {
    const user = socket.data.user as SessionPayload;

    socket.on('clock:ping', (payload: { t0?: unknown }) => {
      const t0 = typeof payload?.t0 === 'number' ? payload.t0 : Date.now();
      socket.emit('clock:pong', { t0, serverTime: Date.now() });
    });

    socket.on('room:join', async (payload: { code?: unknown }) => {
      const parsed = roomCodeSchema.safeParse(payload?.code);
      if (!parsed.success) {
        socket.emit('room:error', { code: 'ROOM_NOT_FOUND', message: 'Kode room tidak valid' });
        return;
      }
      await handleRoomJoin(io, socket, user, parsed.data);
    });

    socket.on('sync:action', async (payload: { action?: unknown; positionSec?: unknown }) => {
      const action = payload?.action;
      if (action !== 'play' && action !== 'pause' && action !== 'seek') return;
      await handleHostSync(io, socket, action as SyncAction, Number(payload?.positionSec ?? 0));
    });

    socket.on('sync:heartbeat', async (payload: { positionSec?: unknown }) => {
      await handleHostSync(io, socket, 'heartbeat', Number(payload?.positionSec ?? 0));
    });

    socket.on('room:close', async () => {
      await handleRoomClose(io, socket);
    });

    socket.on('room:leave', async () => {
      await handleSocketLeave(io, socket);
    });

    socket.on('disconnect', async () => {
      await handleSocketLeave(io, socket);
    });

    registerRoomFeatureHandlers(io, socket);
  });

  httpServer.listen(port, () => {
    console.info(`ArWatcher Socket.io server listening on port ${port}`);
  });

  // Session files are disposable: remove leftovers from crashed rooms without waiting for a close event.
  void sweepOldUploads(LOCAL_UPLOAD_TTL_MS).catch(() => undefined);
  const sweepTimer = setInterval(() => {
    void sweepOldUploads(LOCAL_UPLOAD_TTL_MS).catch(() => undefined);
  }, LOCAL_UPLOAD_SWEEP_INTERVAL_MS);
  sweepTimer.unref();
  httpServer.on('close', () => clearInterval(sweepTimer));

  return { httpServer, io };
}

const isMainModule = process.argv[1]?.endsWith('server/index.ts') || process.argv[1]?.endsWith('server/index.js');
if (isMainModule) {
  createSocketServer();
}
