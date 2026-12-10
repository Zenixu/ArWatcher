'use client';

import { useCallback, useEffect, useRef, type RefObject } from 'react';
import type { Socket } from 'socket.io-client';
import { CLOCK_SYNC_SAMPLE_COUNT, HEARTBEAT_INTERVAL_MS } from '@/lib/shared/constants';
import {
  canAutoSeek,
  computeExpectedPositionSec,
  computeNtpSample,
  evaluateDriftCorrection,
  pickBestClockOffset,
  type NtpSample,
} from '@/lib/room/sync';
import type { VideoPlayerHandle } from '../VideoPlayer';

export type SyncAnchor = {
  positionSec: number;
  serverTime: number;
  isPlaying: boolean;
};

type UseRoomSyncOptions = {
  isHost: boolean;
  readOnly: boolean;
  isPlaying: boolean;
  mediaType: 'youtube' | 'mp4' | 'hls';
  playerRef: RefObject<VideoPlayerHandle | null>;
  socketRef: RefObject<Socket | null>;
  setIsPlaying: (playing: boolean) => void;
  setSyncLabel: (label: string) => void;
};

/**
 * Playback synchronisation for one room: NTP-style clock offset sampling,
 * applying sync snapshots to the local player (seek / playback-rate drift
 * correction for guests, force-seek for the host), and the host heartbeat.
 *
 * Extracted from RoomClient without behaviour change; socket events and
 * payloads are untouched.
 */
export function useRoomSync({
  isHost,
  readOnly,
  isPlaying,
  mediaType,
  playerRef,
  socketRef,
  setIsPlaying,
  setSyncLabel,
}: UseRoomSyncOptions) {
  const isBufferingRef = useRef(false);
  const lastAutoSeekAtRef = useRef(0);
  const ntpSamplesRef = useRef<NtpSample[]>([]);
  const clockOffsetMsRef = useRef(0);
  const syncAnchorRef = useRef<SyncAnchor>({
    positionSec: 0,
    serverTime: 0,
    isPlaying: false,
  });

  const applySyncSnapshot = useCallback(
    async (snapshot: SyncAnchor & { forceSeek?: boolean }) => {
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
    [isHost, mediaType, playerRef, setIsPlaying, setSyncLabel],
  );

  /** Sends a burst of clock pings; the lowest-RTT sample wins the offset. */
  const triggerClockBurst = useCallback((socket: Socket) => {
    for (let i = 0; i < CLOCK_SYNC_SAMPLE_COUNT; i += 1) {
      setTimeout(() => {
        if (socket.connected) {
          socket.emit('clock:ping', { t0: Date.now() });
        }
      }, i * 120);
    }
  }, []);

  /** Folds one clock pong into the offset estimate. */
  const handleClockPong = useCallback((payload: { t0: number; serverTime: number }) => {
    const sample = computeNtpSample(payload.t0, payload.serverTime, Date.now());
    ntpSamplesRef.current = [...ntpSamplesRef.current.slice(-7), sample];
    clockOffsetMsRef.current = pickBestClockOffset(ntpSamplesRef.current);
  }, []);

  /** Clears clock samples before a fresh burst (on socket connect). */
  const resetClockSamples = useCallback(() => {
    ntpSamplesRef.current = [];
  }, []);

  /** Expected playback position right now, from the last sync anchor. */
  const expectedPositionSec = useCallback((): number => {
    return computeExpectedPositionSec({
      positionSec: syncAnchorRef.current.positionSec,
      serverTime: syncAnchorRef.current.serverTime,
      isPlaying: syncAnchorRef.current.isPlaying,
      clockOffsetMs: clockOffsetMsRef.current,
      clientNowMs: Date.now(),
    });
  }, []);

  /** Records a local host action as the new sync anchor. */
  const anchorHostAction = useCallback((positionSec: number, nextPlaying: boolean) => {
    syncAnchorRef.current = {
      positionSec,
      serverTime: Date.now() + clockOffsetMsRef.current,
      isPlaying: nextPlaying,
    };
  }, []);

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
  }, [isHost, isPlaying, playerRef, readOnly, socketRef]);

  return {
    applySyncSnapshot,
    triggerClockBurst,
    handleClockPong,
    resetClockSamples,
    expectedPositionSec,
    anchorHostAction,
    syncAnchorRef,
    isBufferingRef,
  };
}
