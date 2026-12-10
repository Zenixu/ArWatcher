'use client';

import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  Check,
  Copy,
  Globe,
  ListVideo,
  Lock,
  MessageSquare,
  Power,
  Radio,
  Settings,
  UserRound,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  CLOCK_SYNC_REFRESH_MS,
  CLOCK_SYNC_SAMPLE_COUNT,
  HEARTBEAT_INTERVAL_MS,
  type AllowedEmoji,
} from '@/lib/shared/constants';
import { formatTimestampSec, mediaLabel } from '@/lib/shared/format';
import {
  canAutoSeek,
  computeExpectedPositionSec,
  computeNtpSample,
  evaluateDriftCorrection,
  pickBestClockOffset,
  type NtpSample,
} from '@/lib/room/sync';
import type { BookmarkItem, ChatMessageItem, MediaRequestItem, SyncStatePayload } from '@/server/types';
import { uploadLocalFile, type UploadKind } from '@/lib/media/upload-client';
import { ChatPanel } from './ChatPanel';
import { MediaRequestPanel, type MediaLibraryItem } from './MediaRequestPanel';
import { MomentMarker } from './MomentMarker';
import { ParticipantList, type KickedMember, type PresenceMember } from './ParticipantList';
import { FloatingReaction } from './FloatingReactions';
import { ReactionOverlay } from './ReactionOverlay';
import { VideoPlayer, type VideoPlayerHandle } from './VideoPlayer';

export type InitialRoomAccess = {
  code: string;
  title: string | null;
  visibility: 'private' | 'public';
  allowRequests: boolean;
  mediaUrl: string;
  mediaType: 'youtube' | 'mp4' | 'hls';
  status: 'active' | 'closed';
  hostId: string;
  role: 'host' | 'guest';
  isMuted: boolean;
  expiresAt: string;
};

type RoomClientProps = {
  initialRoom: InitialRoomAccess;
  currentUser: {
    userId: string;
    displayName: string;
  };
  initialClosedMessages?: ChatMessageItem[];
  initialClosedNextCursor?: string | null;
  initialClosedBookmarks?: BookmarkItem[];
};

// Produksi: socket dilayani origin yang sama (ingress tunnel/proxy
// meneruskan /socket.io/* ke proses socket), jadi default-nya origin
// halaman ini. NEXT_PUBLIC_SOCKET_URL hanya untuk dev atau topology
// terpisah. Variabel NEXT_PUBLIC_* dibakar saat build: ubah, lalu build ulang.
const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL ||
  (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3001');

export function RoomClient({
  initialRoom,
  currentUser,
  initialClosedMessages = [],
  initialClosedNextCursor = null,
  initialClosedBookmarks = [],
}: RoomClientProps) {
  const router = useRouter();
  const isHost = initialRoom.role === 'host';
  const playerRef = useRef<VideoPlayerHandle | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const isBufferingRef = useRef(false);
  const lastAutoSeekAtRef = useRef(0);
  const ntpSamplesRef = useRef<NtpSample[]>([]);
  const clockOffsetMsRef = useRef(0);
  const syncAnchorRef = useRef<{ positionSec: number; serverTime: number; isPlaying: boolean }>({
    positionSec: 0,
    serverTime: 0,
    isPlaying: false,
  });
  const lastHostActionRef = useRef<{ action: string; at: number }>({ action: '', at: 0 });

  const [roomTitle, setRoomTitle] = useState(initialRoom.title ?? '');
  const [settingsTitle, setSettingsTitle] = useState(initialRoom.title ?? '');
  const [allowRequests, setAllowRequests] = useState(initialRoom.allowRequests);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [expiresAt, setExpiresAt] = useState(initialRoom.expiresAt);
  const [roomStatus, setRoomStatus] = useState<'active' | 'closed'>(initialRoom.status);
  const [connected, setConnected] = useState(false);
  const [hostOnline, setHostOnline] = useState(true);
  const [hostAutoPaused, setHostAutoPaused] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(initialRoom.isMuted);
  const [members, setMembers] = useState<PresenceMember[]>([]);
  const [kickedMembers, setKickedMembers] = useState<KickedMember[]>([]);
  const [messages, setMessages] = useState<ChatMessageItem[]>(initialClosedMessages);
  const [nextCursor, setNextCursor] = useState<string | null>(initialClosedNextCursor);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(initialClosedBookmarks);
  const [mediaUrl, setMediaUrl] = useState(initialRoom.mediaUrl);
  const [mediaType, setMediaType] = useState(initialRoom.mediaType);
  const [mediaRequests, setMediaRequests] = useState<MediaRequestItem[]>([]);
  const [subtitleUrl, setSubtitleUrl] = useState<string | null>(null);
  const [library, setLibrary] = useState<MediaLibraryItem[]>([
    {
      id: 'initial',
      url: initialRoom.mediaUrl,
      label: mediaLabel(initialRoom.mediaUrl),
      type: initialRoom.mediaType,
    },
  ]);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const [syncLabel, setSyncLabel] = useState<string>(
    initialRoom.status === 'closed' ? 'Arsip baca-saja' : 'Menghubungkan...',
  );
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [uploadState, setUploadState] = useState<{
    fileName: string;
    percent: number;
    phase: 'uploading' | 'processing';
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  // The chat is a docked rail on desktop and a drawer below lg; only one is mounted.
  const isDesktop = useSyncExternalStore(
    (onChange: () => void) => {
      const query = window.matchMedia('(min-width: 1024px)');
      query.addEventListener('change', onChange);
      return () => query.removeEventListener('change', onChange);
    },
    () => window.matchMedia('(min-width: 1024px)').matches,
    () => false,
  );
  const [unreadChat, setUnreadChat] = useState(0);
  const [chatToast, setChatToast] = useState<ChatMessageItem | null>(null);
  const chatOpenRef = useRef(false);
  const chatToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [joinNotice, setJoinNotice] = useState<string | null>(null);
  const [fullscreenNotice, setFullscreenNotice] = useState<{ id: number; text: string } | null>(
    null,
  );
  const knownMembersRef = useRef<Set<string>>(new Set());
  const joinNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fullscreenNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fullscreenNoticeIdRef = useRef(0);
  const [mobilePanel, setMobilePanel] = useState<'moments' | 'participants' | null>(null);
  const [queueOpen, setQueueOpen] = useState(false);
  const [queueNotice, setQueueNotice] = useState<string | null>(null);
  const pendingRequestIdsRef = useRef<Set<string>>(new Set());
  const [seekNotice, setSeekNotice] = useState<{ id: number; positionSec: number } | null>(null);
  const seekNoticeIdRef = useRef(0);

  const readOnly = roomStatus === 'closed';
  // Title of the video currently on screen, shown under the player like a cinema card.
  // Generic generated labels (for example "YouTube dQw4w9WgXcQ") are dropped in favour of a plain fallback.
  const libraryLabel = library.find((item) => item.url === mediaUrl)?.label ?? null;
  const pendingCount = mediaRequests.filter((request) => request.status === 'pending').length;
  const videoTitle = libraryLabel && !/^YouTube \S+$/.test(libraryLabel) ? libraryLabel : null;

  // Reading the open state in socket handlers needs a ref; the socket effect never re-subscribes.
  useEffect(() => {
    chatOpenRef.current = chatOpen;
  }, [chatOpen]);

  /** Opens the chat panel and clears its unread indicators. */
  const openChat = useCallback(() => {
    setChatOpen(true);
    setUnreadChat(0);
    setChatToast(null);
  }, []);

  const applySyncSnapshot = useCallback(
    async (snapshot: {
      positionSec: number;
      serverTime: number;
      isPlaying: boolean;
      forceSeek?: boolean;
    }) => {
      syncAnchorRef.current = {
        positionSec: snapshot.positionSec,
        serverTime: snapshot.serverTime,
        isPlaying: snapshot.isPlaying,
      };
      setIsPlaying(snapshot.isPlaying);

      const player = playerRef.current;
      if (!player) return;

      if (isHost) {
        if (snapshot.forceSeek) {
          player.seekTo(snapshot.positionSec);
          if (snapshot.isPlaying) {
            await player.play();
          } else {
            player.pause();
          }
        }
        setSyncLabel('Anda mengontrol playback (Host)');
        return;
      }

      if (isBufferingRef.current && !snapshot.forceSeek) {
        setSyncLabel('Buffering — menunggu pemutaran stabil');
        if (snapshot.isPlaying) await player.play();
        return;
      }

      const expected = computeExpectedPositionSec({
        positionSec: snapshot.positionSec,
        serverTime: snapshot.serverTime,
        isPlaying: snapshot.isPlaying,
        clockOffsetMs: clockOffsetMsRef.current,
        clientNowMs: Date.now(),
      });

      const current = player.getCurrentTime();
      const correction = evaluateDriftCorrection(current, expected, mediaType);

      if (snapshot.forceSeek || correction.action === 'seek') {
        // A stalled guest that seeks on every tick never finishes buffering, so automatic
        // seeks are spaced out; an explicit resync from the user still runs immediately.
        if (
          snapshot.forceSeek ||
          canAutoSeek(isBufferingRef.current, Date.now() - lastAutoSeekAtRef.current)
        ) {
          lastAutoSeekAtRef.current = Date.now();
          player.setPlaybackRate(1);
          player.seekTo(expected);
          setSyncLabel(`Resync (${correction.driftSec.toFixed(2)}s)`);
        } else {
          setSyncLabel('Menunggu video stabil');
        }
      } else if (correction.action === 'rate') {
        player.setPlaybackRate(correction.playbackRate);
        setSyncLabel(`Menyesuaikan laju (${correction.playbackRate}x)`);
      } else {
        player.setPlaybackRate(1);
        setSyncLabel('Mengikuti host (sinkron)');
      }

      if (snapshot.isPlaying) {
        await player.play();
      } else {
        player.pause();
      }
    },
    [mediaType, isHost],
  );

  const triggerClockBurst = useCallback((socket: Socket) => {
    for (let i = 0; i < CLOCK_SYNC_SAMPLE_COUNT; i += 1) {
      setTimeout(() => {
        if (socket.connected) {
          socket.emit('clock:ping', { t0: Date.now() });
        }
      }, i * 120);
    }
  }, []);

  useEffect(() => {
    if (readOnly) return;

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
    socketRef.current = socket;
    /** Queues a short banner that stays visible inside fullscreen playback. */
    const showFullscreenNotice = (text: string) => {
      fullscreenNoticeIdRef.current += 1;
      setFullscreenNotice({ id: fullscreenNoticeIdRef.current, text });
      if (fullscreenNoticeTimerRef.current) clearTimeout(fullscreenNoticeTimerRef.current);
      fullscreenNoticeTimerRef.current = setTimeout(() => setFullscreenNotice(null), 4000);
    };

    socket.on('connect', () => {
      setConnected(true);
      if (isHost) socket.emit('member:kicked:list');
      setErrorBanner(null);
      ntpSamplesRef.current = [];
      triggerClockBurst(socket);
      socket.emit('room:join', { code: initialRoom.code });
    });

    socket.on('disconnect', () => {
      setConnected(false);
      setSyncLabel('Koneksi terputus, mencoba ulang...');
    });

    socket.on('connect_error', () => {
      setConnected(false);
      setSyncLabel('Menunggu autentikasi ulang socket...');
    });

    socket.on('clock:pong', (payload: { t0: number; serverTime: number }) => {
      const sample = computeNtpSample(payload.t0, payload.serverTime, Date.now());
      ntpSamplesRef.current = [...ntpSamplesRef.current.slice(-7), sample];
      clockOffsetMsRef.current = pickBestClockOffset(ntpSamplesRef.current);
    });

    socket.on(
      'room:state',
      (payload: {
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
      }) => {
        setMembers(payload.members);
        knownMembersRef.current = new Set(payload.members.map((member) => member.userId));
        setMessages(payload.messages);
        setNextCursor(payload.messages[0]?.id ?? null);
        setBookmarks(payload.bookmarks);
        setHostOnline(payload.hostOnline);
        setRoomStatus(payload.room.status);
        setRoomTitle(payload.room.title ?? '');
        setAllowRequests(payload.room.allowRequests);
        setExpiresAt(payload.room.expiresAt);
        setMediaUrl(payload.room.mediaUrl);
        setMediaType(payload.room.mediaType);
        setSubtitleUrl(payload.room.subtitleUrl);
        setMediaRequests(payload.room.queue);

        void applySyncSnapshot({
          positionSec: payload.room.positionSec,
          serverTime: payload.serverTime,
          isPlaying: payload.room.isPlaying,
          forceSeek: true,
        });
      },
    );

    socket.on('sync:state', (payload: SyncStatePayload) => {
      void applySyncSnapshot({
        positionSec: payload.positionSec,
        serverTime: payload.serverTime,
        isPlaying: payload.isPlaying,
        forceSeek: payload.action === 'seek',
      });
      if (payload.action === 'seek' && !isHost) {
        seekNoticeIdRef.current += 1;
        setSeekNotice({ id: seekNoticeIdRef.current, positionSec: payload.positionSec });
      }
    });

    socket.on('queue:update', (payload: { queue: MediaRequestItem[] }) => {
      setMediaRequests(payload.queue);
      const pending = payload.queue.filter((item) => item.status === 'pending');
      const fresh = pending.filter((item) => !pendingRequestIdsRef.current.has(item.id));
      pendingRequestIdsRef.current = new Set(pending.map((item) => item.id));
      // The host has no other signal that a guest asked for something to watch.
      const firstFresh = fresh[0];
      if (isHost && firstFresh) {
        setQueueNotice(`${firstFresh.displayName} mengajukan ${mediaLabel(firstFresh.mediaUrl)}`);
      }
      setLibrary((prev) => {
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
      setSyncLabel(payload.accepted ? 'Request diterima host' : 'Request ditolak host');
    });

    socket.on('media:changed', (payload: { mediaUrl: string; mediaType: 'youtube' | 'mp4' | 'hls'; by: string; removedMediaUrl?: string | null }) => {
      setMediaUrl(payload.mediaUrl);
      setMediaType(payload.mediaType);
      setLibrary((prev) => {
        const kept = payload.removedMediaUrl
          ? prev.filter((item) => item.url !== payload.removedMediaUrl)
          : prev;
        return [
          ...kept.filter((item) => item.url !== payload.mediaUrl),
          { id: `media-${Date.now()}`, url: payload.mediaUrl, label: mediaLabel(payload.mediaUrl), type: payload.mediaType },
        ];
      });
      setIsPlaying(false);
      playerRef.current?.pause();
      playerRef.current?.seekTo(0);
      setSyncLabel(`${payload.by} mengganti video. Tekan play untuk mulai bareng.`);
    });

    socket.on('subtitle:changed', (payload: { subtitleUrl: string | null; by: string }) => {
      setSubtitleUrl(payload.subtitleUrl);
      setSyncLabel(`${payload.by} memperbarui subtitle lokal`);
    });

    socket.on('room:settings', (payload: { title: string | null; allowRequests: boolean }) => {
      setRoomTitle(payload.title ?? '');
      setSettingsTitle(payload.title ?? '');
      setAllowRequests(payload.allowRequests);
      setSyncLabel('Pengaturan room diperbarui host');
    });

    socket.on('room:extended', (payload: { expiresAt: string }) => {
      setExpiresAt(payload.expiresAt);
      setSyncLabel('Masa aktif room diperpanjang 24 jam');
    });

    socket.on('member:kicked:list', (payload: { members: KickedMember[] }) => {
      setKickedMembers(payload.members);
    });

    socket.on('presence:update', (payload: { members: PresenceMember[] }) => {
      setMembers(payload.members);
      const self = payload.members.find((m) => m.userId === currentUser.userId);
      if (self) setIsMuted(self.isMuted);

      // Host sees who just walked in; knownMembers resets on every update so a rejoin notifies again.
      const arrived = payload.members.filter(
        (member) => member.userId !== currentUser.userId && !knownMembersRef.current.has(member.userId),
      );
      knownMembersRef.current = new Set(payload.members.map((member) => member.userId));
      if (!isHost || readOnly || arrived.length === 0) return;
      setJoinNotice(`${arrived.map((member) => member.displayName).join(', ')} masuk ke room`);
      if (joinNoticeTimerRef.current) clearTimeout(joinNoticeTimerRef.current);
      joinNoticeTimerRef.current = setTimeout(() => setJoinNotice(null), 5000);
    });

    socket.on('chat:new', (payload: { message: ChatMessageItem }) => {
      setMessages((prev) => [...prev, payload.message]);
      const fromOther = payload.message.userId !== currentUser.userId;
      if (fromOther) {
        showFullscreenNotice(`${payload.message.displayName}: ${payload.message.body.slice(0, 80)}`);
      }
      if (!fromOther || chatOpenRef.current) return;
      setUnreadChat((count) => count + 1);
      setChatToast(payload.message);
      if (chatToastTimerRef.current) clearTimeout(chatToastTimerRef.current);
      chatToastTimerRef.current = setTimeout(() => setChatToast(null), 4500);
    });

    socket.on('reaction:new', (payload: { emoji: AllowedEmoji }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const xOffset = Math.floor(10 + Math.random() * 75);
      setReactions((prev) => [...prev.slice(-12), { id, emoji: payload.emoji, xOffset }]);
      setTimeout(() => {
        setReactions((prev) => prev.filter((item) => item.id !== id));
      }, 1500);
    });

    socket.on('mark:new', (payload: { bookmark: BookmarkItem }) => {
      setBookmarks((prev) =>
        [...prev, payload.bookmark].sort((a, b) => a.positionSec - b.positionSec),
      );
      if (payload.bookmark.userId !== currentUser.userId) {
        showFullscreenNotice(
          `${payload.bookmark.displayName} menandai ${formatTimestampSec(payload.bookmark.positionSec)}`,
        );
      }
    });

    socket.on('mark:updated', (payload: { bookmark: BookmarkItem }) => {
      setBookmarks((prev) =>
        prev.map((item) => (item.id === payload.bookmark.id ? payload.bookmark : item)),
      );
    });

    socket.on('mark:deleted', (payload: { bookmarkId: string }) => {
      setBookmarks((prev) => prev.filter((item) => item.id !== payload.bookmarkId));
    });

    socket.on('room:host_status', (payload: { online: boolean; autoPaused: boolean }) => {
      setHostOnline(payload.online);
      setHostAutoPaused(payload.autoPaused);
    });

    socket.on('room:muted', (payload: { muted: boolean }) => {
      setIsMuted(payload.muted);
    });

    socket.on('room:kicked', (payload: { reason: string }) => {
      setErrorBanner(payload.reason);
      setRoomStatus('closed');
      socket.disconnect();
      router.replace('/dashboard');
    });

    socket.on('room:closed', () => {
      setRoomStatus('closed');
      // Drop the cached dashboard payload so the closed room shows up without a manual reload.
      router.refresh();
      setIsPlaying(false);
      playerRef.current?.pause();
      setSyncLabel('Room ditutup oleh host (mode baca-saja)');
    });

    socket.on('room:error', (payload: { code: string; message: string }) => {
      if (payload.code === 'ROOM_CLOSED') {
        setRoomStatus('closed');
      }
      setErrorBanner(payload.message);
    });

    const clockRefreshTimer = setInterval(() => {
      if (socket.connected) {
        triggerClockBurst(socket);
      }
    }, CLOCK_SYNC_REFRESH_MS);

    return () => {
      clearInterval(clockRefreshTimer);
      if (chatToastTimerRef.current) clearTimeout(chatToastTimerRef.current);
      if (joinNoticeTimerRef.current) clearTimeout(joinNoticeTimerRef.current);
      if (fullscreenNoticeTimerRef.current) clearTimeout(fullscreenNoticeTimerRef.current);
      socket.emit('room:leave');
      socket.disconnect();
      socketRef.current = null;
    };
  }, [applySyncSnapshot, currentUser.userId, initialRoom.code, isHost, readOnly, router, triggerClockBurst]);

  // Host sends heartbeat every 3 seconds while playing without writing to DB on each tick.
  useEffect(() => {
    if (!isHost || readOnly || !isPlaying) return;
    const timer = setInterval(() => {
      const socket = socketRef.current;
      const player = playerRef.current;
      if (!socket?.connected || !player) return;
      const pos = player.getCurrentTime();
      syncAnchorRef.current = {
        positionSec: pos,
        serverTime: Date.now() + clockOffsetMsRef.current,
        isPlaying: true,
      };
      socket.emit('sync:heartbeat', { positionSec: pos, clientTimeMs: Date.now() });
    }, HEARTBEAT_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [isHost, isPlaying, readOnly]);
  // Auto-dismiss the floating notice so it never stacks with the queue dialog.
  useEffect(() => {
    if (!queueNotice) return;
    const timer = setTimeout(() => setQueueNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [queueNotice]);
  // The queue is a modal, so Escape must close it like the other overlays.
  useEffect(() => {
    if (!queueOpen) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setQueueOpen(false);
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [queueOpen]);

  function handleHostAction(action: 'play' | 'pause' | 'seek', positionSec: number) {
    if (!isHost || readOnly) return;
    // Native players can emit duplicate play/pause events while React state is still catching up.
    if (action !== 'seek') {
      const now = Date.now();
      if (lastHostActionRef.current.action === action && now - lastHostActionRef.current.at < 600) return;
      if (action === 'pause' && !isPlaying) return;
      if (action === 'play' && isPlaying) return;
      lastHostActionRef.current = { action, at: now };
    }
    const nextPlaying = action === 'play' ? true : action === 'pause' ? false : isPlaying;
    setIsPlaying(nextPlaying);
    syncAnchorRef.current = {
      positionSec,
      serverTime: Date.now() + clockOffsetMsRef.current,
      isPlaying: nextPlaying,
    };
    socketRef.current?.emit('sync:action', {
      action,
      positionSec,
      clientTimeMs: Date.now(),
    });
  }

  function handleHostSeekBookmark(positionSec: number) {
    if (!isHost || readOnly) return;
    playerRef.current?.seekTo(positionSec);
    handleHostAction('seek', positionSec);
  }

  async function handleUpload(file: File, kind: UploadKind) {
    if (readOnly) return;
    setErrorBanner(null);
    setUploadState({ fileName: file.name, percent: 0, phase: 'uploading' });

    try {
      const data = await uploadLocalFile(file, kind, (percent) => {
        setUploadState((prev) => (prev ? { ...prev, percent } : prev));
      });
      setUploadState((prev) => (prev ? { ...prev, percent: 100, phase: 'processing' } : prev));

      if (kind === 'subtitle') {
        socketRef.current?.emit('subtitle:set', { subtitleUrl: data.url });
        setUploadState(null);
        return;
      }

      const item: MediaLibraryItem = {
        id: `upload-${Date.now()}`,
        url: data.url,
        label: file.name,
        type: 'mp4',
      };
      setLibrary((prev) => [...prev, item]);
      if (isHost) {
        socketRef.current?.emit('media:set', { mediaUrl: item.url });
      } else {
        socketRef.current?.emit('media:request', { mediaUrl: item.url });
      }
      setUploadState(null);
    } catch (error) {
      setErrorBanner(error instanceof Error ? error.message : 'Gagal mengunggah file');
      setUploadState(null);
    }
  }

  function handleAddBookmark(note: string) {
    if (readOnly || isMuted) return;
    const expectedSec = isHost
      ? playerRef.current?.getCurrentTime() ?? 0
      : computeExpectedPositionSec({
          positionSec: syncAnchorRef.current.positionSec,
          serverTime: syncAnchorRef.current.serverTime,
          isPlaying: syncAnchorRef.current.isPlaying,
          clockOffsetMs: clockOffsetMsRef.current,
          clientNowMs: Date.now(),
        });
    socketRef.current?.emit('mark:add', { positionSec: expectedSec, note });
  }

  async function handleLoadOlderMessages() {
    if (!nextCursor || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(initialRoom.code)}/messages?cursor=${encodeURIComponent(nextCursor)}`,
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        messages: ChatMessageItem[];
        nextCursor: string | null;
      };
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const older = data.messages.filter((m) => !seen.has(m.id));
        return [...older, ...prev];
      });
      setNextCursor(data.nextCursor);
    } finally {
      setLoadingOlder(false);
    }
  }

  async function handleCopyRoomLink() {
    const shareUrl = `${window.location.origin}/room/${initialRoom.code}`;
    await navigator.clipboard.writeText(shareUrl).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  /**
   * Sends room title and guest-request permission changes to the host-only socket handler.
   */
  function saveRoomSettings() {
    const title = settingsTitle.trim();
    if (!isHost || readOnly || title.length < 2) return;
    socketRef.current?.emit('room:update', { title, allowRequests });
  }

  /**
   * Opens the queue overlay. Guests get a floating notice when the host has requests off,
   * because the panel alone made the closed state easy to miss.
   */
  const openQueue = useCallback(() => {
    setQueueOpen(true);
    if (isHost || readOnly || allowRequests) return;
    setQueueNotice('Host menonaktifkan request tonton');
  }, [allowRequests, isHost, readOnly]);
  /** Builds the responsive class set for a mobile bottom-sheet panel. */
  function panelClass(id: 'moments' | 'participants') {
    return [
      mobilePanel === id
        ? 'fixed inset-x-0 bottom-0 z-50 h-[82vh] overflow-y-auto rounded-t-2xl border border-[var(--line-glass)] bg-[var(--glass-strong)] p-4 pb-24 shadow-2xl backdrop-blur-xl'
        : 'hidden',
      'md:static md:z-auto md:block md:h-auto md:overflow-visible md:rounded-none md:border-0 md:bg-transparent md:p-0 md:shadow-none md:backdrop-blur-none',
    ].join(' ');
  }

  /**
   * Renders the participants and moments panels.
   * The caller decides where they dock: right rail on desktop, below the video on mobile.
   */
  function renderSidePanels(fill = false) {
    return (
      <>
        <div className={panelClass('participants')}>
          {sheetHeader('Sekarang di Room')}
          <ParticipantList
            members={members}
            kicked={kickedMembers}
            currentUserId={currentUser.userId}
            isHost={isHost}
            readOnly={readOnly}
            onToggleMute={(targetUserId, muted) =>
              socketRef.current?.emit('member:mute', { targetUserId, muted })
            }
            onKick={(targetUserId) => socketRef.current?.emit('member:kick', { targetUserId })}
            onRestore={(targetUserId) => socketRef.current?.emit('member:unkick', { targetUserId })}
          />
        </div>
        <div className={`${panelClass('moments')} ${fill ? 'lg:flex lg:min-h-0 lg:flex-1' : ''}`}>
          {sheetHeader('Tandai Momen')}
          <MomentMarker
            bookmarks={bookmarks}
            currentUserId={currentUser.userId}
            isHost={isHost}
            isMuted={isMuted}
            readOnly={readOnly}
            onAddBookmark={handleAddBookmark}
            onUpdateBookmark={(bookmarkId, note) =>
              socketRef.current?.emit('mark:update', { bookmarkId, note })
            }
            onDeleteBookmark={(bookmarkId) =>
              socketRef.current?.emit('mark:delete', { bookmarkId })
            }
            onHostSeekBookmark={handleHostSeekBookmark}
            className={fill ? 'lg:min-h-0 lg:flex-1' : ''}
          />
        </div>
      </>
    );
  }

  /** Renders the mobile-only header for an open bottom sheet. */
  function sheetHeader(title: string) {
    return (
      <div className="mb-3 flex items-center justify-between md:hidden">
        <h2 className="text-sm font-semibold text-white">{title}</h2>
        <button
          type="button"
          onClick={() => setMobilePanel(null)}
          aria-label="Tutup panel"
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--line-glass)] text-secondary"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div data-theme="dark" className="min-h-screen bg-[var(--bg-void)]">
      <header className="glass-strong sticky top-0 z-40 border-b border-[var(--line-subtle)]">
        <div className="mx-auto flex min-h-14 max-w-[1600px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2.5 sm:min-h-16 sm:px-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/dashboard"
              aria-label="Kembali ke dashboard"
              className="btn-base btn-secondary h-11 w-11 shrink-0 px-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="mono text-sm font-bold tracking-[0.18em] text-white sm:text-base">
                  {initialRoom.code}
                </span>
                <span className="chip">
                  {initialRoom.visibility === 'public' ? (
                    <Globe className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Lock className="h-3 w-3" aria-hidden="true" />
                  )}
                  {initialRoom.visibility === 'public' ? 'Publik' : 'Privat'}
                </span>
                <span className={`chip ${isHost ? 'chip-amber' : 'chip-sync'}`}>
                  {isHost ? 'Host' : 'Guest'}
                </span>
                {roomTitle && (
                  <span className="max-w-40 truncate text-xs text-secondary sm:max-w-64">
                    {roomTitle}
                  </span>
                )}
              </div>
              <p className="truncate text-[11px] text-muted">{syncLabel}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!readOnly && (
              <span className={`chip ${connected ? 'chip-success' : 'chip-danger'}`}>
                {connected ? (
                  <Wifi className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <WifiOff className="h-3 w-3" aria-hidden="true" />
                )}
                {connected ? 'Terhubung' : 'Terputus'}
              </span>
            )}
            <button
              type="button"
              onClick={handleCopyRoomLink}
              className="btn-base btn-secondary hidden px-3 sm:inline-flex"
            >
              {copied ? (
                <Check className="h-4 w-4 text-success" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              {copied ? 'Link disalin' : 'Salin Link'}
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen((open) => !open)}
              aria-expanded={settingsOpen}
              className="btn-base btn-secondary h-11 w-11 px-0 sm:w-auto sm:px-3"
              title="Pengaturan room"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Pengaturan</span>
            </button>
            <button
              type="button"
              onClick={openQueue}
              aria-label="Antrean Tonton"
              className="btn-base btn-secondary relative h-11 w-11 px-0 sm:w-auto sm:px-3"
            >
              <ListVideo className="h-4 w-4 text-moment" aria-hidden="true" />
              <span className="hidden sm:inline">Antrean</span>
              {pendingCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--danger)] px-1 text-[10px] font-extrabold text-white">
                  {pendingCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => (chatOpen ? setChatOpen(false) : openChat())}
              aria-expanded={chatOpen}
              aria-label={
                unreadChat > 0 && !chatOpen
                  ? `Buka chat, ${unreadChat} pesan belum dibaca`
                  : chatOpen
                    ? 'Sembunyikan chat'
                    : 'Buka chat'
              }
              className="btn-base btn-secondary relative h-11 w-11 px-0 sm:w-auto sm:px-3"
            >
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Chat</span>
              {unreadChat > 0 && !chatOpen && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[var(--danger)] ring-2 ring-[var(--bg-raised)]"
                />
              )}
            </button>
            <Link
              href="/settings"
              className="btn-base btn-secondary hidden h-11 w-11 px-0 sm:inline-flex"
              title="Akun"
              aria-label="Pengaturan akun"
            >
              <UserRound className="h-4 w-4" aria-hidden="true" />
            </Link>
            {isHost && !readOnly && (
              <button
                type="button"
                onClick={() => socketRef.current?.emit('room:close')}
                aria-label="Tutup Room"
                className="btn-base btn-danger h-11 w-11 px-0 sm:w-auto sm:px-3"
              >
                <Power className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Tutup Room</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] space-y-3 p-3 sm:p-4">
        {!hostOnline && !readOnly && !isHost && (
          <div role="status" className="status-banner status-banner-amber">
            <Radio className="h-4 w-4 shrink-0" aria-hidden="true" />
            {hostAutoPaused
              ? 'Host terputus — playback dijeda sementara menunggu host kembali.'
              : 'Koneksi host sedang terganggu...'}
          </div>
        )}

        {readOnly && (
          <div role="status" className="status-banner">
            <AlertCircle className="h-4 w-4 shrink-0 text-sync" aria-hidden="true" />
            Arsip baca-saja. Chat, penanda momen, dan catatan tetap dapat dibaca.
          </div>
        )}

        {errorBanner && (
          <div role="alert" className="status-banner status-banner-danger justify-between">
            <span>{errorBanner}</span>
            <button type="button" onClick={() => setErrorBanner(null)} className="underline">
              Tutup
            </button>
          </div>
        )}

        <div
          className={`grid gap-3 pb-24 lg:pb-0 ${
            isDesktop ? 'lg:grid-cols-[minmax(0,1fr)_360px]' : ''
          }`}
        >
          <div className="min-w-0 space-y-3 lg:col-start-1 lg:row-start-1">
            <VideoPlayer
              ref={playerRef}
              mediaUrl={mediaUrl}
              mediaType={mediaType}
              subtitleUrl={subtitleUrl}
              floatingReactions={reactions}
              mediaTitle={videoTitle}
              momentPositions={bookmarks.map((bookmark) => bookmark.positionSec)}
              connectionLost={!hostOnline && !isHost && !readOnly}
              seekNotice={seekNotice}
              fullscreenNotice={fullscreenNotice}
              isHost={isHost}
              readOnly={readOnly}
              isPlaying={isPlaying}
              onHostAction={handleHostAction}
              onBufferingChange={(buffering) => {
                isBufferingRef.current = buffering;
                if (!buffering && !isHost && !readOnly) {
                  void applySyncSnapshot({ ...syncAnchorRef.current, forceSeek: false });
                }
              }}
              onResyncClick={() => {
                void applySyncSnapshot({ ...syncAnchorRef.current, forceSeek: true });
              }}
              onMediaEnded={() => socketRef.current?.emit('queue:advance')}
            />
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="min-w-0 truncate text-lg font-semibold tracking-tight text-white sm:text-xl">
                {videoTitle ?? (mediaType === 'youtube' ? 'Video YouTube' : 'Video di room ini')}
              </h2>
              {initialRoom.mediaUrl.startsWith('/demo/') ? (
                <span className="shrink-0 text-xs text-muted">
                  Big Buck Bunny — Blender Foundation (CC-BY 3.0)
                </span>
              ) : (
                // Only label the source when a real title is shown, otherwise it repeats the fallback.
                videoTitle && (
                  <span className="shrink-0 text-xs text-muted">
                    {mediaType === 'youtube' ? 'YouTube' : 'Video room'}
                  </span>
                )
              )}
              </div>
              <ReactionOverlay
                disabled={readOnly || isMuted}
                onReact={(emoji) => socketRef.current?.emit('reaction:send', { emoji })}
              />
            </div>
            {isDesktop && chatOpen && (
              <div className="grid gap-3 md:grid-cols-2">{renderSidePanels()}</div>
            )}
            {!isDesktop && <div className="grid gap-3 md:grid-cols-2">{renderSidePanels()}</div>}
          </div>
          {isDesktop && !chatOpen && (
            <div className="flex flex-col gap-3 lg:col-start-2 lg:row-start-1">
              {renderSidePanels(true)}
            </div>
          )}
          {chatOpen && isDesktop && (
            <aside className="sticky top-20 hidden h-[calc(100dvh-6rem)] min-h-0 flex-col overflow-hidden rounded-xl border border-[var(--line-strong)] bg-[var(--bg-raised)] lg:flex">
              <ChatPanel
                messages={messages}
                hasOlder={Boolean(nextCursor)}
                loadingOlder={loadingOlder}
                isMuted={isMuted}
                readOnly={readOnly}
                fill
                onClose={() => setChatOpen(false)}
                onLoadOlder={handleLoadOlderMessages}
                onSendMessage={(body) => socketRef.current?.emit('chat:send', { body })}
              />
            </aside>
          )}
        </div>
      </main>

      {mobilePanel && (
        <button
          type="button"
          aria-label="Tutup panel"
          onClick={() => setMobilePanel(null)}
          className="fixed inset-0 z-40 bg-[var(--bg-void)]/70 md:hidden"
        />
      )}

      <nav
        aria-label="Panel room"
        className="glass-strong fixed inset-x-0 bottom-0 z-40 flex items-stretch justify-around border-t border-[var(--line-glass)] px-2 pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {[
          {
            id: 'chat',
            label: 'Chat',
            icon: MessageSquare,
            action: () => {
              setMobilePanel(null);
              openChat();
            },
          },
          { id: 'moments', label: 'Momen', icon: Bookmark, action: () => setMobilePanel('moments') },
          { id: 'queue', label: 'Antrean', icon: ListVideo, action: () => openQueue() },
          {
            id: 'participants',
            label: 'Peserta',
            icon: Users,
            action: () => setMobilePanel('participants'),
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = tab.id !== 'chat' && mobilePanel === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={tab.action}
              aria-pressed={active}
              aria-label={
                tab.id === 'chat' && unreadChat > 0 && !chatOpen
                  ? `Chat, ${unreadChat} pesan belum dibaca`
                  : undefined
              }
              className={`relative flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors ${
                active ? 'text-[var(--moment-text)]' : 'text-secondary hover:text-white'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              {tab.label}
              {tab.id === 'chat' && unreadChat > 0 && !chatOpen && (
                <span
                  aria-hidden="true"
                  className="absolute top-2 right-[calc(50%-1.25rem)] h-2 w-2 rounded-full bg-[var(--danger)]"
                />
              )}
            </button>
          );
        })}
      </nav>

      {settingsOpen && !readOnly && (
        <section
          role="dialog"
          aria-label="Pengaturan Room"
          className="glass-float fixed inset-x-4 bottom-20 z-50 max-h-[70vh] overflow-y-auto rounded-[20px] p-4 sm:inset-x-auto sm:top-20 sm:right-4 sm:bottom-auto sm:max-h-[calc(100vh-8rem)] sm:w-[420px] sm:p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Pengaturan Room</h2>
              <p className="mt-0.5 text-[11px] text-muted">
                Berlaku sampai {new Date(expiresAt).toLocaleString('id-ID')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              aria-label="Tutup pengaturan"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--line-glass)] text-secondary transition-colors hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {isHost ? (
            <>
              <div className="mt-4 space-y-3">
                <label className="block">
                  <span className="text-xs font-medium text-secondary">Judul room</span>
                  <input
                    type="text"
                    value={settingsTitle}
                    maxLength={60}
                    onChange={(event) => setSettingsTitle(event.target.value)}
                    aria-label="Judul room"
                    className="field-base mt-1"
                  />
                </label>
                <label className="flex min-h-11 items-center gap-3 rounded-xl border border-[var(--line-subtle)] bg-[rgb(2_6_23_/_72%)] px-3 text-xs text-secondary">
                  <input
                    type="checkbox"
                    checked={allowRequests}
                    onChange={(event) => setAllowRequests(event.target.checked)}
                    aria-label="Izinkan request guest"
                    className="h-5 w-5 accent-[var(--moment)]"
                  />
                  Izinkan request tonton dari guest
                </label>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={saveRoomSettings}
                  disabled={settingsTitle.trim().length < 2}
                  className="btn-base btn-primary"
                >
                  Simpan pengaturan
                </button>
                <button
                  type="button"
                  onClick={() => socketRef.current?.emit('room:extend')}
                  className="btn-base btn-secondary"
                >
                  Perpanjang 24 jam
                </button>
              </div>
            </>
          ) : (
            <p className="mt-3 text-xs text-secondary">
              {roomTitle || 'Room tanpa judul'} · Request guest{' '}
              {allowRequests ? 'diizinkan' : 'dinonaktifkan'}.
            </p>
          )}
        </section>
      )}

      {queueNotice && (
        <div
          role="status"
          aria-live="polite"
          className="glass-float fixed top-24 left-1/2 z-[60] hidden -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white sm:flex"
        >
          <Lock className="h-3.5 w-3.5 text-[var(--danger)]" aria-hidden="true" />
          {queueNotice}
        </div>
      )}
      {joinNotice && (
        <div
          role="status"
          aria-live="polite"
          className="notice-slide fixed top-[7.5rem] right-3 z-50 flex max-w-[min(20rem,calc(100vw-1.5rem))] items-center gap-2.5 rounded-xl border border-[var(--sync)]/50 bg-[#072b25]/95 px-3 py-2.5 shadow-[0_10px_30px_rgb(0_0_0_/_50%)] backdrop-blur-md sm:top-20"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--sync)] text-[#03211c]">
            <Users className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-[10px] font-extrabold tracking-[0.16em] text-[var(--sync)] uppercase">
              Peserta baru
            </span>
            <span className="block truncate text-sm font-semibold text-white">{joinNotice}</span>
          </span>
        </div>
      )}

      {chatToast && !chatOpen && (
        <button
          type="button"
          onClick={openChat}
          aria-live="polite"
          className="notice-slide fixed right-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 flex w-[min(20rem,calc(100vw-1.5rem))] items-start gap-3 rounded-xl border border-[var(--line-glass)] bg-[var(--bg-void)]/65 p-3 text-left shadow-[0_10px_30px_rgb(0_0_0_/_45%)] backdrop-blur-md sm:bottom-6"
        >
          <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sync)]" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold text-white">
              {chatToast.displayName}
            </span>
            <span className="mt-0.5 line-clamp-2 block text-xs text-secondary">
              {chatToast.body}
            </span>
          </span>
        </button>
      )}

      {queueOpen && (
        <div
          role="presentation"
          onClick={() => setQueueOpen(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--bg-void)]/70 sm:items-center sm:p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Antrean Tonton"
            onClick={(event) => event.stopPropagation()}
            className="glass-strong max-h-[86vh] w-full overflow-y-auto rounded-t-2xl border border-[var(--line-glass)] p-4 pb-8 shadow-2xl sm:max-w-2xl sm:rounded-2xl"
          >
            <div className="mb-1 flex justify-end">
              <button
                type="button"
                onClick={() => setQueueOpen(false)}
                aria-label="Tutup antrean"
                className="-mt-1 -mr-1 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--line-glass)] text-secondary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <MediaRequestPanel
              isHost={isHost}
              currentMediaUrl={mediaUrl}
              requests={mediaRequests}
              library={library}
              disabled={readOnly || isMuted}
              allowRequests={allowRequests}
              onRequest={(url) => socketRef.current?.emit('media:request', { mediaUrl: url })}
              onDecision={(requestId, url, accept) =>
                socketRef.current?.emit('media:decision', { requestId, mediaUrl: url, accept })
              }
              onQueueNext={(requestId) => socketRef.current?.emit('queue:next', { requestId })}
              onQueueAdvance={() => socketRef.current?.emit('queue:advance')}
              onSelect={(item) =>
                isHost
                  ? socketRef.current?.emit('media:set', { mediaUrl: item.url })
                  : socketRef.current?.emit('media:request', { mediaUrl: item.url })
              }
              onUpload={handleUpload}
              uploadState={uploadState}
            />
          </div>
        </div>
      )}
      {chatOpen && !isDesktop && (
        <>
          <aside
            role="dialog"
            aria-label="Chat Room"
            className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-50 flex h-[52vh] flex-col rounded-t-2xl border-t border-[var(--line-glass)] bg-[var(--bg-void)]/95 shadow-[0_-12px_40px_rgb(0_0_0_/_55%)] backdrop-blur-xl sm:inset-x-auto sm:right-3 sm:bottom-[calc(3.5rem+env(safe-area-inset-bottom))] sm:h-[60vh] sm:w-[420px] sm:rounded-2xl sm:border"
          >
            <ChatPanel
              messages={messages}
              hasOlder={Boolean(nextCursor)}
              loadingOlder={loadingOlder}
              isMuted={isMuted}
              readOnly={readOnly}
              floating
              onClose={() => setChatOpen(false)}
              onLoadOlder={handleLoadOlderMessages}
              onSendMessage={(body) => socketRef.current?.emit('chat:send', { body })}
            />
          </aside>
        </>
      )}
    </div>
  );
}
