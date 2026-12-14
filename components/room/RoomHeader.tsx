'use client';

import {
  ArrowLeft,
  Check,
  CircleHelp,
  Copy,
  Globe,
  ListVideo,
  Lock,
  MessageSquare,
  Power,
  Settings,
  UserRound,
  Wifi,
  WifiOff,
} from 'lucide-react';
import Link from 'next/link';

type RoomHeaderProps = {
  code: string;
  visibility: 'private' | 'public';
  isHost: boolean;
  roomTitle: string;
  syncLabel: string;
  connected: boolean;
  readOnly: boolean;
  copied: boolean;
  settingsOpen: boolean;
  pendingCount: number;
  chatOpen: boolean;
  unreadChat: number;
  onCopyRoomLink: () => void;
  onToggleSettings: () => void;
  onOpenQueue: () => void;
  onToggleChat: () => void;
  onCloseRoom: () => void;
  onReplayTutorial: () => void;
};

/**
 * Sticky room header: room code/visibility/role, sync status, and the
 * copy-link, settings, queue, chat, account, and close-room actions.
 * Markup and labels are unchanged from the inline RoomClient header.
 */
export function RoomHeader({
  code,
  visibility,
  isHost,
  roomTitle,
  syncLabel,
  connected,
  readOnly,
  copied,
  settingsOpen,
  pendingCount,
  chatOpen,
  unreadChat,
  onCopyRoomLink,
  onToggleSettings,
  onOpenQueue,
  onToggleChat,
  onCloseRoom,
  onReplayTutorial,
}: RoomHeaderProps) {
  return (
<header className="glass-strong sticky top-0 z-40 border-b border-[var(--line-subtle)]">
  <div className="mx-auto flex min-h-14 max-w-[1600px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2.5 sm:min-h-16 sm:px-4">
    <div className="flex min-w-0 items-center gap-3">
      <Link
        href="/dashboard"
        data-tour={isHost ? undefined : 'leave'}
        aria-label="Kembali ke dashboard"
        className="btn-base btn-secondary h-11 w-11 shrink-0 px-0"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      </Link>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span
            data-tour="code"
            className="mono text-sm font-bold tracking-[0.18em] text-white sm:text-base"
          >
            {code}
          </span>
          <span className="chip">
            {visibility === 'public' ? (
              <Globe className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Lock className="h-3 w-3" aria-hidden="true" />
            )}
            {visibility === 'public' ? 'Publik' : 'Privat'}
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
        onClick={onCopyRoomLink}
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
        onClick={onToggleSettings}
        aria-expanded={settingsOpen}
        className="btn-base btn-secondary h-11 w-11 px-0 sm:w-auto sm:px-3"
        title="Pengaturan room"
      >
        <Settings className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">Pengaturan</span>
      </button>
      <button
        type="button"
        onClick={onOpenQueue}
        data-tour="media queue"
        aria-label="Antrean Tonton"
        className="btn-base btn-secondary relative hidden h-11 w-11 px-0 md:inline-flex md:w-auto md:px-3"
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
        onClick={onToggleChat}
        data-tour="chat"
        aria-expanded={chatOpen}
        aria-label={
          unreadChat > 0 && !chatOpen
            ? `Buka chat, ${unreadChat} pesan belum dibaca`
            : chatOpen
              ? 'Sembunyikan chat'
              : 'Buka chat'
        }
        className="btn-base btn-secondary relative hidden h-11 w-11 px-0 md:inline-flex md:w-auto md:px-3"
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
      {!readOnly && (
        <button
          type="button"
          onClick={onReplayTutorial}
          aria-label="Putar ulang tutorial room"
          title="Putar ulang tutorial"
          className="btn-base btn-secondary h-11 w-11 px-0"
        >
          <CircleHelp className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
      {isHost && !readOnly && (
        <button
          type="button"
          onClick={onCloseRoom}
          data-tour="leave"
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
  );
}
