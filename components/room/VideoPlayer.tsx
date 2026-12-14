'use client';

import Hls from 'hls.js';
import { AlertTriangle, Film, Maximize2, Minimize2, Pause, Play, RefreshCw, Volume2, VolumeX } from 'lucide-react';
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  OVERLAY_CONTROLS_VISIBLE_MS,
  SEEK_NOTICE_VISIBLE_MS,
  YOUTUBE_END_THRESHOLD_SEC,
  YOUTUBE_SEEK_POLL_MS,
} from '@/lib/shared/constants';
import { formatPlaybackTime } from '@/lib/shared/format';
import { detectSeekJump } from '@/lib/room/sync';
import { YOUTUBE_CAPTION_LANGUAGES } from '@/lib/media/youtube-captions';
import { YouTubeStage, type YouTubeStageHandle } from './YouTubeStage';
import { FloatingReactions, type FloatingReaction } from './FloatingReactions';

export type VideoPlayerHandle = {
  getCurrentTime: () => number;
  seekTo: (seconds: number) => void;
  play: () => Promise<boolean>;
  pause: () => void;
  setPlaybackRate: (rate: number) => void;
};

type VideoPlayerProps = {
  mediaUrl: string;
  mediaType: 'youtube' | 'mp4' | 'hls';
  subtitleUrl: string | null;
  floatingReactions?: FloatingReaction[];
  mediaTitle: string | null;
  momentPositions: number[];
  connectionLost: boolean;
  seekNotice: { id: number; positionSec: number } | null;
  /** Transient chat/moment notice shown while the player owns the screen. */
  fullscreenNotice?: { id: number; text: string } | null;
  isHost: boolean;
  readOnly: boolean;
  isPlaying: boolean;
  onHostAction: (action: 'play' | 'pause' | 'seek', positionSec: number) => void;
  onBufferingChange: (buffering: boolean) => void;
  onResyncClick: () => void;
  onMediaEnded: () => void;
};

export const VideoPlayer = forwardRef<VideoPlayerHandle, VideoPlayerProps>(
  function VideoPlayer(
    {
      mediaUrl,
      mediaType,
      subtitleUrl,
      floatingReactions = [],
      mediaTitle,
      momentPositions,
      connectionLost,
      seekNotice,
      fullscreenNotice = null,
      isHost,
      readOnly,
      isPlaying,
      onHostAction,
      onBufferingChange,
      onResyncClick,
      onMediaEnded,
    },
    ref,
  ) {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const youtubeRef = useRef<YouTubeStageHandle | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const overlayControlsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const lastSeekNoticeIdRef = useRef(0);
    const autoAdvanceStateRef = useRef<{ mediaUrl: string; done: boolean }>({ mediaUrl: '', done: false });
    const suppressEmitUntilRef = useRef<number>(0);
    const lastPollRef = useRef<{ timeSec: number; wallMs: number; playing: boolean }>({
      timeSec: 0,
      wallMs: Date.now(),
      playing: false,
    });

    const [autoplayBlocked, setAutoplayBlocked] = useState(false);
    const [playerError, setPlayerError] = useState<string | null>(null);
    const [ytPlaying, setYtPlaying] = useState(isPlaying && !readOnly);
    const [localVolume, setLocalVolume] = useState(1);
    const [localMuted, setLocalMuted] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [durationSec, setDurationSec] = useState(0);
    const [playbackTimeSec, setPlaybackTimeSec] = useState(0);
    const [buffering, setBuffering] = useState(false);
    const [overlayControlsVisible, setOverlayControlsVisible] = useState(false);
    const [seekToast, setSeekToast] = useState<string | null>(null);
    const [captionLang, setCaptionLang] = useState('');
    const [youtubeFit, setYoutubeFit] = useState<'contain' | 'cover'>('contain');

    useEffect(() => {
      const onChange = () => setIsFullscreen(document.fullscreenElement === containerRef.current);
      document.addEventListener('fullscreenchange', onChange);
      return () => document.removeEventListener('fullscreenchange', onChange);
    }, []);

    // Player overlays appear after a touch and disappear after a short idle.
    // Media helpers route to the native element or the YouTube stage so the
    // sync contract (host-only control, heartbeat, buffering) stays identical.
    // They are stable callbacks reading refs so polling effects do not reset
    // on every render.
    const mediaTypeRef = useRef(mediaType);
    mediaTypeRef.current = mediaType;
    const playbackTimeRef = useRef(playbackTimeSec);
    playbackTimeRef.current = playbackTimeSec;
    const mediaTime = useCallback((): number => {
      if (mediaTypeRef.current === 'youtube') {
        return youtubeRef.current?.getCurrentTime() ?? playbackTimeRef.current;
      }
      return videoRef.current?.currentTime ?? playbackTimeRef.current;
    }, []);
    const mediaDuration = useCallback((): number => {
      if (mediaTypeRef.current === 'youtube') return youtubeRef.current?.getDuration() ?? 0;
      return Number(videoRef.current?.duration || 0);
    }, []);
    const mediaPaused = useCallback((): boolean => {
      if (mediaTypeRef.current === 'youtube') return youtubeRef.current?.isPaused() ?? true;
      return videoRef.current?.paused ?? true;
    }, []);
    const seekMedia = useCallback((seconds: number) => {
      if (mediaTypeRef.current === 'youtube') {
        youtubeRef.current?.seekTo(seconds);
        return;
      }
      const el = videoRef.current;
      if (el) el.currentTime = Math.max(0, seconds);
    }, []);
    const playMedia = useCallback(async (): Promise<boolean> => {
      if (mediaTypeRef.current === 'youtube') {
        const started = (await youtubeRef.current?.play()) ?? false;
        if (started) setAutoplayBlocked(false);
        else setAutoplayBlocked(true);
        return started;
      }
      const el = videoRef.current;
      if (!el) return false;
      try {
        await el.play();
        setAutoplayBlocked(false);
        return true;
      } catch (error) {
        // A seek can abort an in-flight play(); that is not a user-facing autoplay block.
        if (error instanceof DOMException && error.name === 'AbortError') return false;
        setAutoplayBlocked(true);
        return false;
      }
    }, []);
    const pauseMedia = useCallback(() => {
      if (mediaTypeRef.current === 'youtube') {
        youtubeRef.current?.pause();
        return;
      }
      videoRef.current?.pause();
    }, []);
    /**
     * Caption choice is local to this browser and applied to the live
     * YouTube player (no iframe remount); it is not shared sync state.
     */
    function handleCaptionChange(event: ChangeEvent<HTMLSelectElement>) {
      setCaptionLang(event.target.value);
    }
    function revealOverlayControls() {
      if (readOnly) return;
      setOverlayControlsVisible(true);
      if (overlayControlsTimerRef.current) clearTimeout(overlayControlsTimerRef.current);
      overlayControlsTimerRef.current = setTimeout(
        () => setOverlayControlsVisible(false),
        OVERLAY_CONTROLS_VISIBLE_MS,
      );
    }

    useEffect(() => {
      return () => {
        if (overlayControlsTimerRef.current) clearTimeout(overlayControlsTimerRef.current);
      };
    }, []);

    useEffect(() => {
      if (!seekNotice || readOnly || seekNotice.id === lastSeekNoticeIdRef.current) return;
      lastSeekNoticeIdRef.current = seekNotice.id;
      setSeekToast(formatPlaybackTime(seekNotice.positionSec, durationSec));
      const timer = setTimeout(() => setSeekToast(null), SEEK_NOTICE_VISIBLE_MS);
      return () => clearTimeout(timer);
    }, [durationSec, readOnly, seekNotice]);

    useEffect(() => {
      setYtPlaying(isPlaying && !readOnly);
    }, [isPlaying, readOnly]);

    // Closed rooms are read-only archives: stop playback even if the socket disconnected before the close event.
    useEffect(() => {
      if (!readOnly) return;
      pauseMedia();
      setYtPlaying(false);
    }, [pauseMedia, readOnly]);

    // Guest volume is local only; it never changes host playback or the synced position.
    useEffect(() => {
      if (mediaType === 'youtube') {
        youtubeRef.current?.setVolume(localVolume);
        youtubeRef.current?.setMuted(localMuted);
        return;
      }
      const el = videoRef.current;
      if (!el) return;
      el.volume = localVolume;
      el.muted = localMuted;
    }, [localMuted, localVolume, mediaType]);

    useImperativeHandle(ref, () => ({
      getCurrentTime() {
        return mediaTime();
      },
      seekTo(seconds: number) {
        suppressEmitUntilRef.current = Date.now() + 350;
        seekMedia(seconds);
      },
      async play() {
        suppressEmitUntilRef.current = Date.now() + 350;
        return playMedia();
      },
      pause() {
        suppressEmitUntilRef.current = Date.now() + 350;
        pauseMedia();
      },
      setPlaybackRate(rate: number) {
        if (mediaType === 'youtube') {
          youtubeRef.current?.setPlaybackRate(rate);
          return;
        }
        const el = videoRef.current;
        if (el) el.playbackRate = rate;
      },
    }));

    // Attach locally bundled hls.js for .m3u8 streams without relying on any external CDN.
    useEffect(() => {
      if (mediaType !== 'hls') return;
      const el = videoRef.current;
      if (!el) return;

      setPlayerError(null);
      if (el.canPlayType('application/vnd.apple.mpegurl')) {
        el.src = mediaUrl;
        return;
      }

      if (!Hls.isSupported()) {
        setPlayerError('Browser tidak mendukung pemutaran HLS.');
        return;
      }

      const hls = new Hls();
      hls.loadSource(mediaUrl);
      hls.attachMedia(el);
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          setPlayerError('Stream HLS gagal dimuat.');
        }
      });

      return () => {
        hls.destroy();
      };
    }, [mediaType, mediaUrl]);

    // Poll YouTube IFrame player time on host because YouTube IFrame API lacks a dedicated seek event.
    useEffect(() => {
      if (!isHost || readOnly || mediaType !== 'youtube') return;

      const interval = setInterval(() => {
        if (!youtubeRef.current) return;
        const actual = mediaTime() || 0;
        const now = Date.now();
        const elapsedSec = (now - lastPollRef.current.wallMs) / 1000;
        const wasPlaying = !mediaPaused();

        if (
          now > suppressEmitUntilRef.current &&
          detectSeekJump(lastPollRef.current.timeSec, actual, elapsedSec, lastPollRef.current.playing)
        ) {
          onHostAction('seek', actual);
        }

        lastPollRef.current = { timeSec: actual, wallMs: now, playing: wasPlaying };
        setPlaybackTimeSec(actual);
        const duration = mediaDuration();
        if (Number.isFinite(duration) && Math.abs(duration - durationSec) > 0.5) setDurationSec(duration);
        if (autoAdvanceStateRef.current.mediaUrl !== mediaUrl) {
          autoAdvanceStateRef.current = { mediaUrl, done: false };
        }
        if (
          wasPlaying &&
          duration > YOUTUBE_END_THRESHOLD_SEC &&
          actual >= duration - YOUTUBE_END_THRESHOLD_SEC &&
          !autoAdvanceStateRef.current.done
        ) {
          autoAdvanceStateRef.current.done = true;
          onMediaEnded();
        }
      }, YOUTUBE_SEEK_POLL_MS);

      return () => clearInterval(interval);
    }, [durationSec, isHost, mediaDuration, mediaPaused, mediaTime, mediaType, mediaUrl, onHostAction, onMediaEnded, readOnly]);

    function handleWaiting() {
      setBuffering(true);
      onBufferingChange(true);
    }

    function handlePlaying() {
      setBuffering(false);
      onBufferingChange(false);
    }

    // A seek can leave the element paused after data arrives; clear buffering so sync can resume playback.
    function handleCanPlay() {
      setBuffering(false);
      onBufferingChange(false);
    }

    function handleEnded() {
      if (isHost && !readOnly) onMediaEnded();
    }

    function handleHostPlayToggle() {
      if (ytPlaying) pauseMedia();
      else void playMedia();
    }

    function handleHostSeek(event: ChangeEvent<HTMLInputElement>) {
      const next = Number(event.target.value);
      suppressEmitUntilRef.current = Date.now() + 350;
      seekMedia(next);
      setPlaybackTimeSec(next);
      onHostAction('seek', next);
    }

    function handleNativePlay() {
      if (isHost) setYtPlaying(true);
      onBufferingChange(false);
      if (!isHost || readOnly || Date.now() < suppressEmitUntilRef.current) return;
      onHostAction('play', mediaTime());
    }

    function handleNativePause() {
      if (isHost) setYtPlaying(false);
      if (!isHost || readOnly || Date.now() < suppressEmitUntilRef.current) return;
      onHostAction('pause', mediaTime());
    }

    function handleNativeSeeked() {
      if (!isHost || readOnly || Date.now() < suppressEmitUntilRef.current) return;
      onHostAction('seek', mediaTime());
    }

    async function handleToggleFullscreen() {
      const container = containerRef.current;
      if (!container) return;
      try {
        if (document.fullscreenElement === container) {
          await document.exitFullscreen();
        } else {
          await container.requestFullscreen();
        }
      } catch {
        setPlayerError('Browser menolak permintaan fullscreen.');
      }
    }

    async function handleUnlockAutoplay() {
      const started = await playMedia();
      if (!started) {
        setLocalMuted(true);
        if (mediaType === 'youtube') youtubeRef.current?.setMuted(true);
        else if (videoRef.current) videoRef.current.muted = true;
        await playMedia();
      }
      setAutoplayBlocked(false);
      onResyncClick();
    }

    const statusLabel = readOnly
      ? 'ARSIP'
      : connectionLost
        ? 'MENGHUBUNGKAN ULANG'
        : buffering
          ? 'BUFFERING'
          : autoplayBlocked
            ? 'MENUNGGU INPUT'
            : isPlaying
              ? 'PLAYING'
              : 'PAUSED';
    const visibleMoments = durationSec > 0
      ? momentPositions.filter((position) => position >= 0 && position <= durationSec)
      : [];
    const showStatusHud = !readOnly && mediaType !== 'youtube' && (isHost || overlayControlsVisible);

    return (
      <div
        ref={containerRef}
        data-tour="controls"
        onPointerMove={revealOverlayControls}
        onPointerDown={revealOverlayControls}
        onFocusCapture={revealOverlayControls}
        className="relative aspect-video w-full overflow-hidden rounded-[20px] border border-[var(--line-glass)] bg-[#02050b] shadow-2xl"
      >
        {readOnly ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#02050b] px-6 text-center">
            <Film className="h-8 w-8 text-moment" aria-hidden="true" />
            <p className="text-sm font-semibold text-white">Room ditutup — pemutaran dihentikan.</p>
            <p className="max-w-sm text-sm text-muted">
              Chat dan penanda momen tetap bisa dibaca.
            </p>
          </div>
        ) : mediaType === 'youtube' ? (
          <YouTubeStage
            ref={youtubeRef}
            mediaUrl={mediaUrl}
            playing={ytPlaying}
            volume={localVolume}
            muted={localMuted}
            captionLang={captionLang}
            fit={youtubeFit}
            onPlay={handleNativePlay}
            onPause={handleNativePause}
            onWaiting={handleWaiting}
            onPlaying={handlePlaying}
            onEnded={handleEnded}
            onError={() =>
              setPlayerError('Video YouTube gagal dimuat atau embed dinonaktifkan oleh pemilik video.')
            }
          />
        ) : (
          <video
            ref={videoRef}
            src={mediaType === 'mp4' ? mediaUrl : undefined}
            controls={false}
            playsInline
            preload="metadata"
            className="h-full w-full object-contain"
            onClick={() => {
              if (isHost) handleHostPlayToggle();
            }}
            onTimeUpdate={(event) => {
              if (isHost) setPlaybackTimeSec(event.currentTarget.currentTime || 0);
            }}
            onPlay={handleNativePlay}
            onPause={handleNativePause}
            onSeeked={handleNativeSeeked}
            onLoadedMetadata={(event) => setDurationSec(event.currentTarget.duration || 0)}
            onCanPlay={handleCanPlay}
            onWaiting={handleWaiting}
            onPlaying={handlePlaying}
            onEnded={handleEnded}
            onError={() =>
              setPlayerError(
                'Media gagal diputar. Kalau ini file upload, filenya mungkin sudah kedaluwarsa — upload ulang atau pilih video lain.',
              )
            }
          >
            {subtitleUrl && (
              <track kind="subtitles" src={subtitleUrl} srcLang="id" label="Subtitle lokal" default />
            )}
          </video>
        )}

        <FloatingReactions items={floatingReactions} />
        {mediaType === 'youtube' && !readOnly && (
          <div className="absolute top-3 left-3 z-30 flex items-center gap-2">
            <select
              value={captionLang}
              onChange={handleCaptionChange}
              aria-label="Bahasa subtitle YouTube"
              className="h-11 rounded-full border border-[var(--line-glass)] bg-[#02050b]/80 px-3 text-[11px] font-semibold text-white backdrop-blur-md focus-visible:ring-2 focus-visible:ring-sync focus-visible:outline-none"
            >
              <option value="">CC off</option>
              {YOUTUBE_CAPTION_LANGUAGES.map((language) => (
                <option key={language.code} value={language.code}>
                  {language.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setYoutubeFit((fit) => (fit === 'cover' ? 'contain' : 'cover'))}
              aria-pressed={youtubeFit === 'cover'}
              aria-label="Isi layar untuk video non-16:9"
              className="h-11 rounded-full border border-[var(--line-glass)] bg-[#02050b]/80 px-3 text-[11px] font-semibold text-white backdrop-blur-md focus-visible:ring-2 focus-visible:ring-sync focus-visible:outline-none"
            >
              {youtubeFit === 'cover' ? 'Pas layar' : 'Isi layar'}
            </button>
          </div>
        )}
        {isHost && !readOnly && !ytPlaying && playbackTimeSec < 1 && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#02050b]/90 px-6 pt-10 text-center backdrop-blur-sm">
            {mediaTitle && (
              <p className="line-clamp-2 hidden text-sm font-semibold text-white sm:block">
                {mediaTitle}
              </p>
            )}
            <button
              type="button"
              onClick={handleHostPlayToggle}
              className="btn-base btn-primary px-5"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              Putar bareng
            </button>
            <p className="hidden text-xs text-muted sm:block">
              Kontrol play dan seek ada di bawah saat diputar.
            </p>
          </div>
        )}

        {isHost && !readOnly && overlayControlsVisible && (
          <div className="absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-2 pt-10 pb-1 sm:px-3">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleHostPlayToggle}
                aria-label={ytPlaying ? 'Jeda video' : 'Putar video'}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                {ytPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
              </button>
              <span className="mono shrink-0 text-[11px] font-medium text-white/90 tabular-nums">
                {formatPlaybackTime(playbackTimeSec, durationSec)}
              </span>
              <input
                type="range"
                min={0}
                max={durationSec || 1}
                step={0.1}
                value={Math.min(playbackTimeSec, durationSec || playbackTimeSec || 1)}
                aria-label="Posisi video"
                onChange={handleHostSeek}
                className="mx-1 h-1 min-w-0 flex-1 cursor-pointer accent-[var(--moment)]"
              />
              <button
                type="button"
                onClick={() => setLocalMuted((muted) => !muted)}
                aria-label={localMuted ? 'Nyalakan suara' : 'Matikan suara'}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                {localMuted || localVolume === 0 ? (
                  <VolumeX className="h-5 w-5" />
                ) : (
                  <Volume2 className="h-5 w-5" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={localVolume}
                aria-label="Volume"
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setLocalVolume(next);
                  setLocalMuted(next === 0);
                }}
                className="hidden h-1 w-20 cursor-pointer accent-white sm:block"
              />
              <button
                type="button"
                onClick={handleToggleFullscreen}
                aria-label={isFullscreen ? 'Keluar dari fullscreen' : 'Masuk fullscreen'}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                {isFullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
              </button>
            </div>
          </div>
        )}

        {showStatusHud && (
          <div className="pointer-events-none absolute top-3 left-3 z-20 max-w-[70%]">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-glass)] bg-[#02050b]/80 px-2.5 py-1 text-[10px] font-semibold tracking-widest text-[var(--moment-text)] uppercase backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-moment" aria-hidden="true" />
              {statusLabel}
            </div>
            {mediaTitle && (
              <p className="mt-1.5 truncate text-xs font-medium text-white drop-shadow">{mediaTitle}</p>
            )}
          </div>
        )}

        {showStatusHud && durationSec > 0 && visibleMoments.length > 0 && (
          <div
            className={`pointer-events-none absolute right-3 left-3 z-20 h-1 rounded-full bg-white/15 ${
              overlayControlsVisible ? 'bottom-16' : 'bottom-3'
            }`}
          >
            {visibleMoments.map((position, index) => (
              <span
                key={`${position}-${index}`}
                title={`Momen ${position.toFixed(0)} detik`}
                className="timeline-marker absolute top-0 h-1 w-1 rounded-full bg-moment"
                style={{ left: `${(position / durationSec) * 100}%` }}
              />
            ))}
          </div>
        )}

        {isFullscreen && fullscreenNotice && (
          <div
            key={fullscreenNotice.id}
            role="status"
            className="notice-pop absolute top-4 left-1/2 z-50 max-w-[85%] -translate-x-1/2 truncate rounded-full border border-[var(--line-glass)] bg-[#02050b]/90 px-4 py-2 text-sm font-medium text-white shadow-lg backdrop-blur-md"
          >
            {fullscreenNotice.text}
          </div>
        )}
        {seekToast && (
          <div
            role="status"
            className="pointer-events-none absolute top-3 left-1/2 z-40 -translate-x-1/2 rounded-full border border-[var(--moment)]/40 bg-[#02050b]/90 px-3 py-1.5 text-xs font-medium text-[var(--moment-text)] shadow-lg backdrop-blur-md"
          >
            Loncat ke {seekToast}
          </div>
        )}

        {/* Prevent guest clicks from directly toggling local playback outside host sync. */}
        {!isHost && !readOnly && (
          <div
            aria-label="Playback dikontrol oleh host"
            className="absolute inset-0 z-10 cursor-default bg-transparent"
          />
        )}

        {/* Guest volume is local; playback position and host controls stay untouched. */}
        {!isHost && !readOnly && overlayControlsVisible && (
          <div className="absolute top-3 right-3 z-30 flex min-h-11 items-center gap-2 rounded-xl border border-[var(--line-glass)] bg-[#02050b]/90 px-3 shadow backdrop-blur-xl">
            <span className="text-xs font-medium text-secondary">Volume Anda</span>
            <button
              type="button"
              aria-label={localMuted ? 'Nyalakan suara lokal' : 'Matikan suara lokal'}
              onClick={() => setLocalMuted((muted) => !muted)}
              className="flex h-11 w-11 items-center justify-center rounded text-white transition-colors hover:text-moment focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sync"
            >
              {localMuted || localVolume === 0 ? (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={localVolume}
              aria-label="Volume lokal"
              onChange={(event) => {
                const next = Number(event.target.value);
                setLocalVolume(next);
                setLocalMuted(next === 0);
              }}
              className="h-1.5 w-20 cursor-pointer accent-[var(--sync)] sm:w-24"
            />
          </div>
        )}

        {!isHost && !readOnly && overlayControlsVisible && (
          <button
            type="button"
            aria-label={isFullscreen ? 'Keluar dari fullscreen' : 'Masuk fullscreen'}
            onClick={handleToggleFullscreen}
            className="absolute bottom-3 left-3 z-30 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--line-glass)] bg-[#02050b]/90 text-white shadow transition-colors hover:border-moment focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sync"
          >
            {isFullscreen ? (
              <Minimize2 className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        )}

        {autoplayBlocked && !isHost && !readOnly && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#02050b]/90 p-4 text-center backdrop-blur-sm">
            <p className="text-sm font-medium text-white">
              Browser menahan autoplay suara. Klik sekali untuk mengikuti host.
            </p>
            <button
              type="button"
              onClick={handleUnlockAutoplay}
              className="btn-base btn-primary px-4"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              Mulai ikut nonton
            </button>
          </div>
        )}

        {playerError && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-[#02050b]/95 p-6 text-center">
            <AlertTriangle className="h-8 w-8 text-moment" aria-hidden="true" />
            <p className="max-w-md text-sm text-danger">{playerError}</p>
          </div>
        )}

        {!isHost && !readOnly && overlayControlsVisible && (
          <button
            type="button"
            onClick={onResyncClick}
            className="absolute right-3 bottom-3 z-20 inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--line-glass)] bg-[#02050b]/90 px-3 text-xs font-medium text-white shadow transition hover:border-moment backdrop-blur-md"
          >
            <RefreshCw className="h-3.5 w-3.5 text-sync" aria-hidden="true" />
            Resync
          </button>
        )}
      </div>
    );
  },
);
