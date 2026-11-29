'use client';

import { Crown, Mic, MicOff, UserX, Users } from 'lucide-react';

export type PresenceMember = {
  userId: string;
  displayName: string;
  role: 'host' | 'guest';
  isMuted: boolean;
};

type ParticipantListProps = {
  members: PresenceMember[];
  currentUserId: string;
  isHost: boolean;
  readOnly: boolean;
  onToggleMute: (targetUserId: string, nextMuted: boolean) => void;
  onKick: (targetUserId: string) => void;
};

export function ParticipantList({
  members,
  currentUserId,
  isHost,
  readOnly,
  onToggleMute,
  onKick,
}: ParticipantListProps) {
  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-sky-400" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-white">Peserta Online</h2>
        </div>
        <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
          {members.length}
        </span>
      </div>

      {members.length === 0 ? (
        <p className="text-xs text-slate-400">
          {readOnly ? 'Room telah ditutup (arsip baca-saja).' : 'Belum ada peserta terhubung.'}
        </p>
      ) : (
        <ul className="space-y-2">
          {members.map((member) => {
            const isSelf = member.userId === currentUserId;
            return (
              <li
                key={member.userId}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/70 px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full bg-emerald-400"
                  />
                  <span className="truncate text-xs font-medium text-slate-100">
                    {member.displayName}
                    {isSelf ? ' (Anda)' : ''}
                  </span>
                  {member.role === 'host' && (
                    <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                      <Crown className="h-3 w-3" aria-hidden="true" />
                      Host
                    </span>
                  )}
                  {member.isMuted && (
                    <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-medium text-rose-300">
                      Mute
                    </span>
                  )}
                </div>

                {isHost && !readOnly && member.role !== 'host' && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onToggleMute(member.userId, !member.isMuted)}
                      title={member.isMuted ? 'Buka mute chat' : 'Mute chat peserta'}
                      className="rounded-lg border border-slate-700 p-1.5 text-slate-300 transition hover:border-amber-400 hover:text-white"
                    >
                      {member.isMuted ? (
                        <Mic className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      ) : (
                        <MicOff className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onKick(member.userId)}
                      title="Keluarkan peserta"
                      className="rounded-lg border border-slate-700 p-1.5 text-slate-300 transition hover:border-rose-400 hover:text-rose-300"
                    >
                      <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
