'use client';

import type { RefObject } from 'react';
import type { AllowedEmoji } from '@/lib/shared/constants';
import { ReactionOverlay } from './ReactionOverlay';
import type { FloatingReaction } from './FloatingReactions';
import { VideoPlayer, type VideoPlayerHandle } from './VideoPlayer';

type RoomStageProps = {
  playerRef: RefObject<VideoPlayerHandle | null>;
  mediaUrl: string;
  mediaType: 'youtube' | 'mp4' | 'hls';
  subtitleUrl: string | null;
  floatingReactions: FloatingReaction[];
  videoTitle: string | null;
  /** True when the room still shows the bundled demo clip (attribution line). */
  isDemoMedia: boolean;
  momentPositions: number[];
  connectionLost: boolean;
  seekNotice: { id: number; positionSec: number } | null;
  fullscreenNotice: { id: number; text: string } | null;
  isHost: boolean;
  readOnly: boolean;
  isPlaying: boolean;
  isMuted: boolean;
  onHostAction: (action: 'play' | 'pause' | 'seek', positionSec: number) => void;
  onBufferingChange: (buffering: boolean) => void;
  onResyncClick: () => void;
  onMediaEnded: () => void;
  onReact: (emoji: AllowedEmoji) => void;
};

/**
 * The stage column: video player plus the title/attribution row and the
 * reaction picker under it. Markup and labels are unchanged from the
 * inline RoomClient stage.
 */
export function RoomStage({
  playerRef,
  mediaUrl,
  mediaType,
  subtitleUrl,
  floatingReactions,
  videoTitle,
  isDemoMedia,
  momentPositions,
  connectionLost,
  seekNotice,
  fullscreenNotice,
  isHost,
  readOnly,
  isPlaying,
  isMuted,
  onHostAction,
  onBufferingChange,
  onResyncClick,
  onMediaEnded,
  onReact,
}: RoomStageProps) {
  return (
    <>
      <VideoPlayer
        ref={playerRef}
        mediaUrl={mediaUrl}
        mediaType={mediaType}
        subtitleUrl={subtitleUrl}
        floatingReactions={floatingReactions}
        mediaTitle={videoTitle}
        momentPositions={momentPositions}
        connectionLost={connectionLost}
        seekNotice={seekNotice}
        fullscreenNotice={fullscreenNotice}
        isHost={isHost}
        readOnly={readOnly}
        isPlaying={isPlaying}
        onHostAction={onHostAction}
        onBufferingChange={onBufferingChange}
        onResyncClick={onResyncClick}
        onMediaEnded={onMediaEnded}
      />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="min-w-0 truncate text-lg font-semibold tracking-tight text-white sm:text-xl">
            {videoTitle ?? (mediaType === 'youtube' ? 'Video YouTube' : 'Video di room ini')}
          </h2>
          {isDemoMedia ? (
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
        <ReactionOverlay disabled={readOnly || isMuted} onReact={onReact} />
      </div>
    </>
  );
}
