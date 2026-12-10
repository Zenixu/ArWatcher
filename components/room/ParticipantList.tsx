'use client';

import { Crown, Mic, MicOff, MoreHorizontal, UserX, Users } from 'lucide-react';
import { useState } from 'react';

export type PresenceMember = {
  userId: string;
  displayName: string;
  role: 'host' | 'guest';
  isMuted: boolean;
};

export type KickedMember = {
  userId: string;
  displayName: string;
};

type ParticipantListProps = {
  members: PresenceMember[];
  kicked: KickedMember[];
  currentUserId: string;
  isHost: boolean;
  readOnly: boolean;
  onToggleMute: (targetUserId: string, nextMuted: boolean) => void;
  onKick: (targetUserId: string) => void;
  onRestore: (targetUserId: string) => void;
};

/** Reads the first letter of a display name for the fallback avatar. */
function initialOf(name: string) {
  return name.trim().charAt(0).toUpperCase() || '?';
}

/** Room presence list with host-only moderation kept behind a per-member menu. */
export function ParticipantList({
  members,
  kicked,
  currentUserId,
  isHost,
  readOnly,
  onToggleMute,
  onKick,
  onRestore,
}: ParticipantListProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  return (
    <section className="rounded-[20px] border border-[var(--line-glass)] bg-[var(--glass)] p-4 backdrop-blur-xl">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-sync" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-white">Sekarang di room</h2>
        </div>
        <span className="chip">{members.length} online</span>
      </div>

      {members.length === 0 ? (
        <p className="surface-inset rounded-xl px-3 py-4 text-xs text-muted">
          {readOnly ? 'Arsip baca-saja — tidak ada peserta online.' : 'Belum ada peserta terhubung.'}
        </p>
      ) : (
        <ul className="space-y-2">
          {members.map((member) => {
            const isSelf = member.userId === currentUserId;
            const canModerate = isHost && !readOnly && member.role !== 'host';
            const menuOpen = openMenuId === member.userId;

            return (
              <li key={member.userId} className="surface-inset rounded-xl px-3 py-2">
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--bg-raised)] text-xs font-semibold text-secondary"
                  >
                    {initialOf(member.displayName)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-white">
                      {member.displayName}
                      {isSelf ? ' (Anda)' : ''}
                    </p>
                    <p className="flex items-center gap-1.5 text-[11px] text-muted">
                      <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
                      Online
                      {member.isMuted && <span className="text-danger">· Mute</span>}
                    </p>
                  </div>
                  {member.role === 'host' && (
                    <span className="chip chip-amber">
                      <Crown className="h-3 w-3" aria-hidden="true" />
                      Host
                    </span>
                  )}
                  {canModerate && (
                    <button
                      type="button"
                      onClick={() => setOpenMenuId(menuOpen ? null : member.userId)}
                      aria-label={`Opsi ${member.displayName}`}
                      aria-expanded={menuOpen}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted transition-colors hover:text-white"
                    >
                      <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {canModerate && menuOpen && (
                  <div className="mt-2 flex flex-wrap gap-2 border-t border-[var(--line-subtle)] pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        onToggleMute(member.userId, !member.isMuted);
                        setOpenMenuId(null);
                      }}
                      className="btn-base btn-secondary min-h-10 flex-1 px-2 text-xs"
                    >
                      {member.isMuted ? (
                        <Mic className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                      ) : (
                        <MicOff className="h-3.5 w-3.5 text-moment" aria-hidden="true" />
                      )}
                      {member.isMuted ? 'Buka mute' : 'Mute chat'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onKick(member.userId);
                        setOpenMenuId(null);
                      }}
                      className="btn-base btn-danger min-h-10 px-2 text-xs"
                    >
                      <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                      Keluarkan
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {isHost && !readOnly && kicked.length > 0 && (
        <div className="mt-3 border-t border-[var(--line-subtle)] pt-3">
          <p className="text-[10px] font-extrabold tracking-[0.16em] text-muted uppercase">
            Dikeluarkan ({kicked.length})
          </p>
          <ul className="mt-2 space-y-1.5">
            {kicked.map((member) => (
              <li
                key={member.userId}
                className="flex items-center gap-2 rounded-lg bg-[var(--bg-void)]/60 px-2.5 py-1.5"
              >
                <span className="min-w-0 flex-1 truncate text-xs text-secondary">
                  {member.displayName}
                </span>
                <button
                  type="button"
                  onClick={() => onRestore(member.userId)}
                  className="min-h-9 shrink-0 rounded-md border border-[var(--line-strong)] px-2 text-[11px] font-bold text-[var(--sync)] hover:border-[var(--sync)]"
                >
                  Pulihkan
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] leading-relaxed text-muted">
            Peserta yang dipulihkan bisa masuk lagi dengan kode room.
          </p>
        </div>
      )}
    </section>
  );
}
