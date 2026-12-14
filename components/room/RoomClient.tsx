'use client';

import { AlertCircle, Bookmark, ListVideo, Lock, MessageSquare, Radio, Users, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Socket } from 'socket.io-client';
import { mediaLabel } from '@/lib/shared/format';
import type { BookmarkItem, ChatMessageItem, MediaRequestItem } from '@/server/types';
import { uploadLocalFile, type UploadKind } from '@/lib/media/upload-client';
import { ChatPanel } from './ChatPanel';
import { MediaRequestPanel, type MediaLibraryItem } from './MediaRequestPanel';
import type { KickedMember, PresenceMember } from './ParticipantList';
import { FloatingReaction } from './FloatingReactions';
import type { VideoPlayerHandle } from './VideoPlayer';
import { RoomHeader } from './RoomHeader';
import { RoomSidePanels } from './RoomSidePanels';
import { RoomStage } from './RoomStage';
import { RoomTutorial } from './RoomTutorial';
import { tutorialStepsForRole, tutorialStorageKey } from '@/lib/tutorial/room-tutorial';
import { useRoomSync } from './hooks/useRoomSync';
import { useRoomSocket } from './hooks/useRoomSocket';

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
  const lastHostActionRef = useRef<{ action: string; at: number }>({ action: '', at: 0 });

  const [roomTitle, setRoomTitle] = useState(initialRoom.title ?? '');
  const [settingsTitle, setSettingsTitle] = useState(initialRoom.title ?? '');
  const [allowRequests, setAllowRequests] = useState(initialRoom.allowRequests);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [expiresAt, setExpiresAt] = useState(initialRoom.expiresAt);
  const [roomStatus, setRoomStatus] = useState<'active' | 'closed'>(initialRoom.status);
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
  const [joinNotice, setJoinNotice] = useState<string | null>(null);
  const [fullscreenNotice, setFullscreenNotice] = useState<{ id: number; text: string } | null>(
    null,
  );
  const [mobilePanel, setMobilePanel] = useState<'participants' | null>(null);
  const [queueOpen, setQueueOpen] = useState(false);
  const [queueNotice, setQueueNotice] = useState<string | null>(null);
  const [seekNotice, setSeekNotice] = useState<{ id: number; positionSec: number } | null>(null);
  const [tutorialResetNonce, setTutorialResetNonce] = useState(0);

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

  const {
    applySyncSnapshot,
    triggerClockBurst,
    handleClockPong,
    resetClockSamples,
    expectedPositionSec,
    anchorHostAction,
    syncAnchorRef,
    isBufferingRef,
  } = useRoomSync({
    isHost,
    readOnly,
    isPlaying,
    mediaType,
    playerRef,
    socketRef,
    setIsPlaying,
    setSyncLabel,
  });

  const { connected } = useRoomSocket({
    enabled: !readOnly,
    roomCode: initialRoom.code,
    isHost,
    currentUserId: currentUser.userId,
    socketRef,
    playerRef,
    chatOpenRef,
    applySyncSnapshot,
    triggerClockBurst,
    handleClockPong,
    resetClockSamples,
    router,
    setErrorBanner,
    setSyncLabel,
    setMembers,
    setKickedMembers,
    setMessages,
    setNextCursor,
    setBookmarks,
    setHostOnline,
    setHostAutoPaused,
    setRoomStatus,
    setRoomTitle,
    setSettingsTitle,
    setAllowRequests,
    setExpiresAt,
    setMediaUrl,
    setMediaType,
    setSubtitleUrl,
    setMediaRequests,
    setLibrary,
    setIsPlaying,
    setIsMuted,
    setReactions,
    setUnreadChat,
    setChatToast,
    setJoinNotice,
    setFullscreenNotice,
    setQueueNotice,
    setSeekNotice,
  });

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
    anchorHostAction(positionSec, nextPlaying);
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
      : expectedPositionSec();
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
  /** Clears this user's tutorial markers for the current role and replays the hints. */
  const replayTutorial = useCallback(() => {
    try {
      const key = tutorialStorageKey(currentUser.userId);
      const roleIds = new Set(
        tutorialStepsForRole(isHost ? 'host' : 'guest').map((step) => step.id),
      );
      const raw = window.localStorage.getItem(key);
      const seen: unknown = raw ? JSON.parse(raw) : [];
      const kept = Array.isArray(seen)
        ? seen.filter((id): id is string => typeof id === 'string' && !roleIds.has(id))
        : [];
      window.localStorage.setItem(key, JSON.stringify(kept));
    } catch {
      // Storage unavailable: replay simply starts from current markers.
    }
    setTutorialResetNonce((nonce) => nonce + 1);
  }, [currentUser.userId, isHost]);

  const renderSidePanels = (fill = false) => (
    <RoomSidePanels
      fill={fill}
      mobilePanel={mobilePanel}
      onCloseMobilePanel={() => setMobilePanel(null)}
      members={members}
      kickedMembers={kickedMembers}
      currentUserId={currentUser.userId}
      isHost={isHost}
      readOnly={readOnly}
      isMuted={isMuted}
      bookmarks={bookmarks}
      onToggleMute={(targetUserId, muted) =>
        socketRef.current?.emit('member:mute', { targetUserId, muted })
      }
      onKick={(targetUserId) => socketRef.current?.emit('member:kick', { targetUserId })}
      onRestore={(targetUserId) => socketRef.current?.emit('member:unkick', { targetUserId })}
      onAddBookmark={handleAddBookmark}
      onUpdateBookmark={(bookmarkId, note) =>
        socketRef.current?.emit('mark:update', { bookmarkId, note })
      }
      onDeleteBookmark={(bookmarkId) => socketRef.current?.emit('mark:delete', { bookmarkId })}
      onHostSeekBookmark={handleHostSeekBookmark}
    />
  );

  return (
    <div data-theme="dark" className="min-h-screen bg-[var(--bg-void)]">
      <RoomHeader
        code={initialRoom.code}
        visibility={initialRoom.visibility}
        isHost={isHost}
        roomTitle={roomTitle}
        syncLabel={syncLabel}
        connected={connected}
        readOnly={readOnly}
        copied={copied}
        settingsOpen={settingsOpen}
        pendingCount={pendingCount}
        chatOpen={chatOpen}
        unreadChat={unreadChat}
        onCopyRoomLink={handleCopyRoomLink}
        onToggleSettings={() => setSettingsOpen((open) => !open)}
        onOpenQueue={openQueue}
        onToggleChat={() => (chatOpen ? setChatOpen(false) : openChat())}
        onCloseRoom={() => socketRef.current?.emit('room:close')}
        onReplayTutorial={replayTutorial}
      />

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
            <RoomStage
              playerRef={playerRef}
              mediaUrl={mediaUrl}
              mediaType={mediaType}
              subtitleUrl={subtitleUrl}
              floatingReactions={reactions}
              videoTitle={videoTitle}
              isDemoMedia={initialRoom.mediaUrl.startsWith('/demo/')}
              momentPositions={bookmarks.map((bookmark) => bookmark.positionSec)}
              connectionLost={!hostOnline && !isHost && !readOnly}
              seekNotice={seekNotice}
              fullscreenNotice={fullscreenNotice}
              isHost={isHost}
              readOnly={readOnly}
              isPlaying={isPlaying}
              isMuted={isMuted}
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
              onReact={(emoji) => socketRef.current?.emit('reaction:send', { emoji })}
            />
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
          {
            id: 'moments',
            label: 'Momen',
            icon: Bookmark,
            // Moments sit inline under the video, so the tab only scrolls there.
            action: () => {
              setMobilePanel(null);
              const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
              document
                .getElementById('momen')
                ?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
            },
          },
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
              data-tour={
                tab.id === 'chat'
                  ? 'chat'
                  : tab.id === 'queue'
                    ? 'media queue'
                    : tab.id === 'moments'
                      ? 'moment'
                      : undefined
              }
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
              {tab.id === 'queue' && pendingCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-[calc(50%-1.35rem)] flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--danger)] px-1 text-[9px] font-extrabold text-white"
                >
                  {pendingCount}
                </span>
              )}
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
      {!readOnly && (
        <RoomTutorial
          key={tutorialResetNonce}
          role={isHost ? 'host' : 'guest'}
          userId={currentUser.userId}
          blocked={settingsOpen || queueOpen || mobilePanel !== null || (chatOpen && !isDesktop)}
        />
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
