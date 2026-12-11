'use client';

import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from 'react';
import { io, type Socket } from 'socket.io-client';
import { CLOCK_SYNC_REFRESH_MS, type AllowedEmoji } from '@/lib/shared/constants';
import { formatTimestampSec, mediaLabel } from '@/lib/shared/format';
import type { BookmarkItem, ChatMessageItem, MediaRequestItem, SyncStatePayload } from '@/server/types';
import type { FloatingReaction } from '../FloatingReactions';
import type { MediaLibraryItem } from '../MediaRequestPanel';
import type { KickedMember, PresenceMember } from '../ParticipantList';
import type { VideoPlayerHandle } from '../VideoPlayer';
import type { SyncAnchor } from './useRoomSync';

// Produksi: socket dilayani origin yang sama (ingress tunnel/proxy
// meneruskan /socket.io/* ke proses socket), jadi default-nya origin
// halaman ini. NEXT_PUBLIC_SOCKET_URL hanya untuk dev atau topology
// terpisah. Variabel NEXT_PUBLIC_* dibakar saat build: ubah, lalu build ulang.
const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL ||
  (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3001');

type RoomStatePayload = {
  room: {
    isPlaying: boolean;
    positionSec: number;
    status: 'active' | 'closed';
    mediaUrl: string;
    mediaType: 'youtube' | 'mp4' | 'hls';
    title: string | null;
    allowRequests: boolean;
    expiresAt: string;
    subtitleUrl: string | null;
    queue: MediaRequestItem[];
  };
  members: PresenceMember[];
  messages: ChatMessageItem[];
  bookmarks: BookmarkItem[];
  hostOnline: boolean;
  serverTime: number;
};

export type UseRoomSocketOptions = {
  /** Socket connects only while the room is active (not read-only archive). */
  enabled: boolean;
  roomCode: string;
  isHost: boolean;
  currentUserId: string;
  socketRef: RefObject<Socket | null>;
  playerRef: RefObject<VideoPlayerHandle | null>;
  chatOpenRef: RefObject<boolean>;
  applySyncSnapshot: (snapshot: SyncAnchor & { forceSeek?: boolean }) => Promise<void>;
  triggerClockBurst: (socket: Socket) => void;
  handleClockPong: (payload: { t0: number; serverTime: number }) => void;
  resetClockSamples: () => void;
  router: { replace: (href: string) => void; refresh: () => void };
  setErrorBanner: Dispatch<SetStateAction<string | null>>;
  setSyncLabel: Dispatch<SetStateAction<string>>;
  setMembers: Dispatch<SetStateAction<PresenceMember[]>>;
  setKickedMembers: Dispatch<SetStateAction<KickedMember[]>>;
  setMessages: Dispatch<SetStateAction<ChatMessageItem[]>>;
  setNextCursor: Dispatch<SetStateAction<string | null>>;
  setBookmarks: Dispatch<SetStateAction<BookmarkItem[]>>;
  setHostOnline: Dispatch<SetStateAction<boolean>>;
  setHostAutoPaused: Dispatch<SetStateAction<boolean>>;
  setRoomStatus: Dispatch<SetStateAction<'active' | 'closed'>>;
  setRoomTitle: Dispatch<SetStateAction<string>>;
  setSettingsTitle: Dispatch<SetStateAction<string>>;
  setAllowRequests: Dispatch<SetStateAction<boolean>>;
  setExpiresAt: Dispatch<SetStateAction<string>>;
  setMediaUrl: Dispatch<SetStateAction<string>>;
  setMediaType: Dispatch<SetStateAction<'youtube' | 'mp4' | 'hls'>>;
  setSubtitleUrl: Dispatch<SetStateAction<string | null>>;
  setMediaRequests: Dispatch<SetStateAction<MediaRequestItem[]>>;
  setLibrary: Dispatch<SetStateAction<MediaLibraryItem[]>>;
  setIsPlaying: Dispatch<SetStateAction<boolean>>;
  setIsMuted: Dispatch<SetStateAction<boolean>>;
  setReactions: Dispatch<SetStateAction<FloatingReaction[]>>;
  setUnreadChat: Dispatch<SetStateAction<number>>;
  setChatToast: Dispatch<SetStateAction<ChatMessageItem | null>>;
  setJoinNotice: Dispatch<SetStateAction<string | null>>;
  setFullscreenNotice: Dispatch<SetStateAction<{ id: number; text: string } | null>>;
  setQueueNotice: Dispatch<SetStateAction<string | null>>;
  setSeekNotice: Dispatch<SetStateAction<{ id: number; positionSec: number } | null>>;
};

/**
 * Owns the room socket connection and every socket.on handler, writing into
 * RoomClient state through the setters above. Extracted from RoomClient
 * without changing events, payloads, labels, or handler logic.
 *
 * One deliberate difference: handlers read the latest callbacks/flags from
 * refs, so the socket no longer reconnects when the media type changes
 * (previously applySyncSnapshot identity was an effect dependency).
 *
 * @returns Connection state for the header chip.
 */
export function useRoomSocket(options: UseRoomSocketOptions): { connected: boolean } {
  const [connected, setConnected] = useState(false);
  const optionsRef = useRef(options);
  useEffect(() => {
    optionsRef.current = options;
  });
  const knownMembersRef = useRef<Set<string>>(new Set());
  const pendingRequestIdsRef = useRef<Set<string>>(new Set());
  const chatToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const joinNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fullscreenNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fullscreenNoticeIdRef = useRef(0);
  const seekNoticeIdRef = useRef(0);

  const { enabled, roomCode } = options;

  useEffect(() => {
    if (!enabled) return;
    const opts = () => optionsRef.current;

    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      auth: async (cb) => {
        try {
          const res = await fetch('/api/socket-token', { method: 'POST' });
          if (!res.ok) {
            cb({ token: '' });
            return;
          }
          const data = (await res.json()) as { token?: string };
          cb({ token: data.token || '' });
        } catch {
          cb({ token: '' });
        }
      },
    });
    opts().socketRef.current = socket;
    /** Queues a short banner that stays visible inside fullscreen playback. */
    const showFullscreenNotice = (text: string) => {
      fullscreenNoticeIdRef.current += 1;
      opts().setFullscreenNotice({ id: fullscreenNoticeIdRef.current, text });
      if (fullscreenNoticeTimerRef.current) clearTimeout(fullscreenNoticeTimerRef.current);
      fullscreenNoticeTimerRef.current = setTimeout(() => opts().setFullscreenNotice(null), 4000);
    };

    socket.on('connect', () => {
      setConnected(true);
      if (opts().isHost) socket.emit('member:kicked:list');
      opts().setErrorBanner(null);
      opts().resetClockSamples();
      opts().triggerClockBurst(socket);
      socket.emit('room:join', { code: roomCode });
    });

    socket.on('disconnect', () => {
      setConnected(false);
      opts().setSyncLabel('Koneksi terputus, mencoba ulang...');
    });

    socket.on('connect_error', () => {
      setConnected(false);
      opts().setSyncLabel('Menunggu autentikasi ulang socket...');
    });

    socket.on('clock:pong', (payload: { t0: number; serverTime: number }) => {
      opts().handleClockPong(payload);
    });

    socket.on('room:state', (payload: RoomStatePayload) => {
      const o = opts();
      o.setMembers(payload.members);
      knownMembersRef.current = new Set(payload.members.map((member) => member.userId));
      o.setMessages(payload.messages);
      o.setNextCursor(payload.messages[0]?.id ?? null);
      o.setBookmarks(payload.bookmarks);
      o.setHostOnline(payload.hostOnline);
      o.setRoomStatus(payload.room.status);
      o.setRoomTitle(payload.room.title ?? '');
      o.setAllowRequests(payload.room.allowRequests);
      o.setExpiresAt(payload.room.expiresAt);
      o.setMediaUrl(payload.room.mediaUrl);
      o.setMediaType(payload.room.mediaType);
      o.setSubtitleUrl(payload.room.subtitleUrl);
      o.setMediaRequests(payload.room.queue);

      void o.applySyncSnapshot({
        positionSec: payload.room.positionSec,
        serverTime: payload.serverTime,
        isPlaying: payload.room.isPlaying,
        forceSeek: true,
      });
    });

    socket.on('sync:state', (payload: SyncStatePayload) => {
      const o = opts();
      void o.applySyncSnapshot({
        positionSec: payload.positionSec,
        serverTime: payload.serverTime,
        isPlaying: payload.isPlaying,
        forceSeek: payload.action === 'seek',
      });
      if (payload.action === 'seek' && !o.isHost) {
        seekNoticeIdRef.current += 1;
        o.setSeekNotice({ id: seekNoticeIdRef.current, positionSec: payload.positionSec });
      }
    });

    socket.on('queue:update', (payload: { queue: MediaRequestItem[] }) => {
      const o = opts();
      o.setMediaRequests(payload.queue);
      const pending = payload.queue.filter((item) => item.status === 'pending');
      const fresh = pending.filter((item) => !pendingRequestIdsRef.current.has(item.id));
      pendingRequestIdsRef.current = new Set(pending.map((item) => item.id));
      // The host has no other signal that a guest asked for something to watch.
      const firstFresh = fresh[0];
      if (o.isHost && firstFresh) {
        o.setQueueNotice(`${firstFresh.displayName} mengajukan ${mediaLabel(firstFresh.mediaUrl)}`);
      }
      o.setLibrary((prev) => {
        const added = payload.queue
          .filter((item) => !prev.some((entry) => entry.url === item.mediaUrl))
          .map((item) => ({
            id: item.id,
            url: item.mediaUrl,
            label: mediaLabel(item.mediaUrl),
            type: item.mediaType,
          }));
        return added.length > 0 ? [...prev, ...added] : prev;
      });
    });

    socket.on('media:request:resolved', (payload: { requestId: string; accepted: boolean }) => {
      opts().setSyncLabel(payload.accepted ? 'Request diterima host' : 'Request ditolak host');
    });

    socket.on(
      'media:changed',
      (payload: {
        mediaUrl: string;
        mediaType: 'youtube' | 'mp4' | 'hls';
        by: string;
        removedMediaUrl?: string | null;
        autoPlay?: boolean;
      }) => {
        const o = opts();
        o.setMediaUrl(payload.mediaUrl);
        o.setMediaType(payload.mediaType);
        o.setLibrary((prev) => {
          const kept = payload.removedMediaUrl
            ? prev.filter((item) => item.url !== payload.removedMediaUrl)
            : prev;
          return [
            ...kept.filter((item) => item.url !== payload.mediaUrl),
            {
              id: `media-${Date.now()}`,
              url: payload.mediaUrl,
              label: mediaLabel(payload.mediaUrl),
              type: payload.mediaType,
            },
          ];
        });
        o.playerRef.current?.seekTo(0);
        if (payload.autoPlay) {
          o.setIsPlaying(true);
          void o.playerRef.current?.play();
          o.setSyncLabel(`${payload.by} memutar video baru`);
        } else {
          o.setIsPlaying(false);
          o.playerRef.current?.pause();
          o.setSyncLabel(`${payload.by} mengganti video. Tekan play untuk mulai bareng.`);
        }
      },
    );

    socket.on('subtitle:changed', (payload: { subtitleUrl: string | null; by: string }) => {
      opts().setSubtitleUrl(payload.subtitleUrl);
      opts().setSyncLabel(`${payload.by} memperbarui subtitle lokal`);
    });

    socket.on('room:settings', (payload: { title: string | null; allowRequests: boolean }) => {
      const o = opts();
      o.setRoomTitle(payload.title ?? '');
      o.setSettingsTitle(payload.title ?? '');
      o.setAllowRequests(payload.allowRequests);
      o.setSyncLabel('Pengaturan room diperbarui host');
    });

    socket.on('room:extended', (payload: { expiresAt: string }) => {
      opts().setExpiresAt(payload.expiresAt);
      opts().setSyncLabel('Masa aktif room diperpanjang 24 jam');
    });

    socket.on('member:kicked:list', (payload: { members: KickedMember[] }) => {
      opts().setKickedMembers(payload.members);
    });

    socket.on('presence:update', (payload: { members: PresenceMember[] }) => {
      const o = opts();
      o.setMembers(payload.members);
      const self = payload.members.find((m) => m.userId === o.currentUserId);
      if (self) o.setIsMuted(self.isMuted);

      // Host sees who just walked in; knownMembers resets on every update so a rejoin notifies again.
      const arrived = payload.members.filter(
        (member) => member.userId !== o.currentUserId && !knownMembersRef.current.has(member.userId),
      );
      knownMembersRef.current = new Set(payload.members.map((member) => member.userId));
      if (!o.isHost || arrived.length === 0) return;
      o.setJoinNotice(`${arrived.map((member) => member.displayName).join(', ')} masuk ke room`);
      if (joinNoticeTimerRef.current) clearTimeout(joinNoticeTimerRef.current);
      joinNoticeTimerRef.current = setTimeout(() => opts().setJoinNotice(null), 5000);
    });

    socket.on('chat:new', (payload: { message: ChatMessageItem }) => {
      const o = opts();
      o.setMessages((prev) => [...prev, payload.message]);
      const fromOther = payload.message.userId !== o.currentUserId;
      if (fromOther) {
        showFullscreenNotice(`${payload.message.displayName}: ${payload.message.body.slice(0, 80)}`);
      }
      if (!fromOther || o.chatOpenRef.current) return;
      o.setUnreadChat((count) => count + 1);
      o.setChatToast(payload.message);
      if (chatToastTimerRef.current) clearTimeout(chatToastTimerRef.current);
      chatToastTimerRef.current = setTimeout(() => opts().setChatToast(null), 4500);
    });

    socket.on('reaction:new', (payload: { emoji: AllowedEmoji }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const xOffset = Math.floor(10 + Math.random() * 75);
      opts().setReactions((prev) => [...prev.slice(-12), { id, emoji: payload.emoji, xOffset }]);
      setTimeout(() => {
        opts().setReactions((prev) => prev.filter((item) => item.id !== id));
      }, 1500);
    });

    socket.on('mark:new', (payload: { bookmark: BookmarkItem }) => {
      const o = opts();
      o.setBookmarks((prev) =>
        [...prev, payload.bookmark].sort((a, b) => a.positionSec - b.positionSec),
      );
      if (payload.bookmark.userId !== o.currentUserId) {
        showFullscreenNotice(
          `${payload.bookmark.displayName} menandai ${formatTimestampSec(payload.bookmark.positionSec)}`,
        );
      }
    });

    socket.on('mark:updated', (payload: { bookmark: BookmarkItem }) => {
      opts().setBookmarks((prev) =>
        prev.map((item) => (item.id === payload.bookmark.id ? payload.bookmark : item)),
      );
    });

    socket.on('mark:deleted', (payload: { bookmarkId: string }) => {
      opts().setBookmarks((prev) => prev.filter((item) => item.id !== payload.bookmarkId));
    });

    socket.on('room:host_status', (payload: { online: boolean; autoPaused: boolean }) => {
      opts().setHostOnline(payload.online);
      opts().setHostAutoPaused(payload.autoPaused);
    });

    socket.on('room:muted', (payload: { muted: boolean }) => {
      opts().setIsMuted(payload.muted);
    });

    socket.on('room:kicked', (payload: { reason: string }) => {
      const o = opts();
      o.setErrorBanner(payload.reason);
      o.setRoomStatus('closed');
      socket.disconnect();
      o.router.replace('/dashboard');
    });

    socket.on('room:closed', () => {
      const o = opts();
      o.setRoomStatus('closed');
      // Drop the cached dashboard payload so the closed room shows up without a manual reload.
      o.router.refresh();
      o.setIsPlaying(false);
      o.playerRef.current?.pause();
      o.setSyncLabel('Room ditutup oleh host (mode baca-saja)');
    });

    socket.on('room:error', (payload: { code: string; message: string }) => {
      const o = opts();
      if (payload.code === 'ROOM_CLOSED') {
        o.setRoomStatus('closed');
      }
      o.setErrorBanner(payload.message);
    });

    const clockRefreshTimer = setInterval(() => {
      if (socket.connected) {
        opts().triggerClockBurst(socket);
      }
    }, CLOCK_SYNC_REFRESH_MS);

    return () => {
      clearInterval(clockRefreshTimer);
      if (chatToastTimerRef.current) clearTimeout(chatToastTimerRef.current);
      if (joinNoticeTimerRef.current) clearTimeout(joinNoticeTimerRef.current);
      if (fullscreenNoticeTimerRef.current) clearTimeout(fullscreenNoticeTimerRef.current);
      socket.emit('room:leave');
      socket.disconnect();
      opts().socketRef.current = null;
    };
  }, [enabled, roomCode]);

  return { connected };
}
