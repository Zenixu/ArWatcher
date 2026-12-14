'use client';

import { X } from 'lucide-react';
import type { BookmarkItem } from '@/server/types';
import { MomentMarker } from './MomentMarker';
import { ParticipantList, type KickedMember, type PresenceMember } from './ParticipantList';

/** Undoes the mobile sheet layout from md up, where panels live in the rail. */
const DESKTOP_RESET =
  'md:static md:z-auto md:block md:h-auto md:overflow-visible md:rounded-none md:border-0 md:bg-transparent md:p-0 md:shadow-none md:backdrop-blur-none';

type RoomSidePanelsProps = {
  /** Stretch the moments panel to fill the desktop rail. */
  fill?: boolean;
  mobilePanel: 'participants' | null;
  onCloseMobilePanel: () => void;
  members: PresenceMember[];
  kickedMembers: KickedMember[];
  currentUserId: string;
  isHost: boolean;
  readOnly: boolean;
  isMuted: boolean;
  bookmarks: BookmarkItem[];
  onToggleMute: (targetUserId: string, muted: boolean) => void;
  onKick: (targetUserId: string) => void;
  onRestore: (targetUserId: string) => void;
  onAddBookmark: (note: string) => void;
  onUpdateBookmark: (bookmarkId: string, note: string) => void;
  onDeleteBookmark: (bookmarkId: string) => void;
  onHostSeekBookmark: (positionSec: number) => void;
};

/**
 * Participants and moments panels. The caller decides where they dock:
 * right rail on desktop, below the video / bottom sheet on mobile.
 * Markup and labels are unchanged from the inline RoomClient panels.
 */
export function RoomSidePanels({
  fill = false,
  mobilePanel,
  onCloseMobilePanel,
  members,
  kickedMembers,
  currentUserId,
  isHost,
  readOnly,
  isMuted,
  bookmarks,
  onToggleMute,
  onKick,
  onRestore,
  onAddBookmark,
  onUpdateBookmark,
  onDeleteBookmark,
  onHostSeekBookmark,
}: RoomSidePanelsProps) {
  /**
   * Class set for the participants sheet: a bottom sheet while open on mobile,
   * a plain rail block from md up. Moments are always inline on mobile.
   */
  function participantsClass() {
    return [
      mobilePanel === 'participants'
        ? 'fixed inset-x-0 bottom-0 z-50 h-[82vh] overflow-y-auto rounded-t-2xl border border-[var(--line-glass)] bg-[var(--glass-strong)] p-4 pb-24 shadow-2xl backdrop-blur-xl'
        : 'hidden',
      DESKTOP_RESET,
    ].join(' ');
  }

  /** Renders the mobile-only header for an open bottom sheet. */
  function sheetHeader(title: string) {
    return (
      <div className="mb-3 flex items-center justify-between md:hidden">
        <h2 className="text-sm font-semibold text-white">{title}</h2>
        <button
          type="button"
          onClick={onCloseMobilePanel}
          aria-label="Tutup panel"
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--line-glass)] text-secondary"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <>
      <div className={participantsClass()}>
        {sheetHeader('Sekarang di Room')}
        <ParticipantList
          members={members}
          kicked={kickedMembers}
          currentUserId={currentUserId}
          isHost={isHost}
          readOnly={readOnly}
          onToggleMute={onToggleMute}
          onKick={onKick}
          onRestore={onRestore}
        />
      </div>
      <div
        id="momen"
        data-tour="moment"
        className={`block scroll-mt-24 ${DESKTOP_RESET} ${fill ? 'lg:flex lg:min-h-0 lg:flex-1' : ''}`}
      >
        <MomentMarker
          bookmarks={bookmarks}
          currentUserId={currentUserId}
          isHost={isHost}
          isMuted={isMuted}
          readOnly={readOnly}
          onAddBookmark={onAddBookmark}
          onUpdateBookmark={onUpdateBookmark}
          onDeleteBookmark={onDeleteBookmark}
          onHostSeekBookmark={onHostSeekBookmark}
          className={fill ? 'lg:min-h-0 lg:flex-1' : ''}
        />
      </div>
    </>
  );
}
