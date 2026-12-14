'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { buildYouTubeCaptionVars, captionModuleAction } from '@/lib/media/youtube-captions';
import { extractYouTubeVideoId } from '@/lib/media/youtube-catalog';

/**
 * Imperative handle mirroring the media-element surface VideoPlayer needs,
 * so host/guest sync code does not care which player implementation runs.
 */
export type YouTubeStageHandle = {
  getCurrentTime: () => number;
  getDuration: () => number;
  isPaused: () => boolean;
  seekTo: (seconds: number) => void;
  /** Resolves false when playback did not start (autoplay policy). */
  play: () => Promise<boolean>;
  pause: () => void;
  setPlaybackRate: (rate: number) => void;
  setVolume: (volume: number) => void;
  setMuted: (muted: boolean) => void;
  /** Applies a caption language without remounting the iframe; '' turns captions off. */
  applyCaptions: (language: string) => void;
};

type YouTubeStageProps = {
  mediaUrl: string;
  playing: boolean;
  volume: number;
  muted: boolean;
  captionLang: string;
  /**
   * 'contain' shows the whole video (YouTube letterboxes non-16:9 itself).
   * 'cover' zooms the iframe by 4/3 so a 4:3 video fills the 16:9 stage,
   * cropping top/bottom instead of showing side bars.
   */
  fit: 'contain' | 'cover';
  onPlay: () => void;
  onPause: () => void;
  onWaiting: () => void;
  onPlaying: () => void;
  onEnded: () => void;
  onError: () => void;
};

/** Minimal slice of the YT IFrame API this component uses. */
type YtPlayer = {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  setPlaybackRate: (rate: number) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  loadVideoById: (options: { videoId: string; startSeconds?: number }) => void;
  loadModule: (module: string) => void;
  unloadModule: (module: string) => void;
  setOption: (module: string, option: string, value: unknown) => void;
  destroy: () => void;
};

type YtNamespace = {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string;
      playerVars: Record<string, number | string>;
      events: {
        onReady: () => void;
        onStateChange: (event: { data: number }) => void;
        onApiChange: () => void;
        onError: () => void;
      };
    },
  ) => YtPlayer;
};

declare global {
  interface Window {
    YT?: YtNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

// YT.PlayerState values.
const YT_ENDED = 0;
const YT_PLAYING = 1;
const YT_PAUSED = 2;
const YT_BUFFERING = 3;

let apiPromise: Promise<YtNamespace> | null = null;

/** Loads the YouTube IFrame API script once per page. */
function loadYouTubeApi(): Promise<YtNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise<YtNamespace>((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (window.YT?.Player) resolve(window.YT);
      else reject(new Error('YouTube IFrame API tidak tersedia'));
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => reject(new Error('Gagal memuat YouTube IFrame API'));
    document.head.appendChild(script);
  });
  return apiPromise;
}

/**
 * YouTube playback stage built directly on the YT IFrame API.
 *
 * Replaces react-player/youtube-video-element: captions are controlled via
 * loadModule/unloadModule/setOption on the live player (no iframe remount,
 * no re-buffering on language change), a thumbnail poster covers the stage
 * until first playback, and `fit="cover"` can zoom non-16:9 videos.
 * The iframe never receives pointer events so end-screen cards cannot
 * navigate the room away; all control goes through the imperative handle.
 */
export const YouTubeStage = forwardRef<YouTubeStageHandle, YouTubeStageProps>(
  function YouTubeStage(
    { mediaUrl, playing, volume, muted, captionLang, fit, onPlay, onPause, onWaiting, onPlaying, onEnded, onError },
    ref,
  ) {
    const hostRef = useRef<HTMLDivElement | null>(null);
    const playerRef = useRef<YtPlayer | null>(null);
    const readyRef = useRef(false);
    const stateRef = useRef(-1);
    const pendingSeekRef = useRef<number | null>(null);
    const currentVideoRef = useRef<string | null>(null);
    const callbacksRef = useRef({ onPlay, onPause, onWaiting, onPlaying, onEnded, onError });
    callbacksRef.current = { onPlay, onPause, onWaiting, onPlaying, onEnded, onError };
    const propsRef = useRef({ playing, volume, muted, captionLang });
    propsRef.current = { playing, volume, muted, captionLang };
    const [hasStarted, setHasStarted] = useState(false);

    const videoId = extractYouTubeVideoId(mediaUrl);

    function applyCaptionsTo(player: YtPlayer, language: string) {
      try {
        if (captionModuleAction(language) === 'load') {
          player.loadModule('captions');
          player.setOption('captions', 'track', { languageCode: language });
        } else {
          // cc_load_policy: 0 follows the viewer's YouTube preference, so
          // "off" must actively clear the track and unload the module.
          // This only sticks once the module has loaded; onApiChange and
          // first playback re-apply it (see below).
          player.setOption('captions', 'track', {});
          player.unloadModule('captions');
        }
      } catch {
        // Caption module may not exist for videos without tracks; playback continues.
      }
    }

    const videoIdRef = useRef(videoId);
    videoIdRef.current = videoId;

    // Satu player per room: ganti video lewat loadVideoById supaya iframe tidak
    // dibuat ulang. Iframe baru kehilangan izin autoplay, jadi host terpaksa
    // menekan "Putar bareng" lagi setiap kali antrean berganti.
    useEffect(() => {
      const initialVideoId = videoIdRef.current;
      setHasStarted(false);
      readyRef.current = false;
      stateRef.current = -1;
      pendingSeekRef.current = null;
      if (!initialVideoId || !hostRef.current) {
        if (!initialVideoId) callbacksRef.current.onError();
        return;
      }
      let cancelled = false;
      const mount = document.createElement('div');
      mount.style.width = '100%';
      mount.style.height = '100%';
      hostRef.current.replaceChildren(mount);

      loadYouTubeApi()
        .then((YT) => {
          if (cancelled) return;
          const player = new YT.Player(mount, {
            videoId: initialVideoId,
            playerVars: {
              autoplay: 0,
              controls: 0,
              disablekb: 1,
              fs: 0,
              iv_load_policy: 3,
              modestbranding: 1,
              playsinline: 1,
              rel: 0,
              ...buildYouTubeCaptionVars(propsRef.current.captionLang),
            },
            events: {
              onReady: () => {
                if (cancelled) return;
                readyRef.current = true;
                const latestVideoId = videoIdRef.current;
                currentVideoRef.current = latestVideoId;
                if (latestVideoId && initialVideoId !== latestVideoId) {
                  player.loadVideoById({ videoId: latestVideoId });
                }
                player.setVolume(Math.round(propsRef.current.volume * 100));
                if (propsRef.current.muted) player.mute();
                applyCaptionsTo(player, propsRef.current.captionLang);
                if (pendingSeekRef.current != null) {
                  player.seekTo(pendingSeekRef.current, true);
                  pendingSeekRef.current = null;
                }
                if (propsRef.current.playing) player.playVideo();
              },
              onApiChange: () => {
                // The captions module loads after onReady (often only when
                // playback starts), so an unload in onReady alone is a
                // no-op and YouTube then shows captions per the viewer's
                // account preference even though the picker says "CC off".
                // Re-apply the picker state the moment the module exists.
                if (cancelled) return;
                applyCaptionsTo(player, propsRef.current.captionLang);
              },
              onStateChange: (event) => {
                stateRef.current = event.data;
                if (event.data === YT_PLAYING) {
                  // Belt and braces: captions can (re)appear when playback
                  // starts; keep them off until the picker chooses a language.
                  if (!propsRef.current.captionLang) applyCaptionsTo(player, '');
                  setHasStarted(true);
                  callbacksRef.current.onPlay();
                  callbacksRef.current.onPlaying();
                } else if (event.data === YT_PAUSED) {
                  callbacksRef.current.onPause();
                } else if (event.data === YT_BUFFERING) {
                  callbacksRef.current.onWaiting();
                } else if (event.data === YT_ENDED) {
                  callbacksRef.current.onEnded();
                }
              },
              onError: () => callbacksRef.current.onError(),
            },
          });
          playerRef.current = player;
        })
        .catch(() => {
          if (!cancelled) callbacksRef.current.onError();
        });

      return () => {
        cancelled = true;
        readyRef.current = false;
        try {
          playerRef.current?.destroy();
        } catch {
          // Player may already be gone with its iframe.
        }
        playerRef.current = null;
      };
    }, []);

    // Video berganti (approve antrean atau lanjut otomatis): muat di player
    // yang sama lalu mainkan tanpa membuat iframe baru.
    useEffect(() => {
      if (!videoId) return;
      setHasStarted(false);
      const player = playerRef.current;
      if (!player || !readyRef.current) return;
      if (currentVideoRef.current === videoId) return;
      currentVideoRef.current = videoId;
      player.loadVideoById({ videoId, startSeconds: 0 });
      // A new video can re-enable captions from the viewer's preference;
      // re-apply the picker state (onApiChange also fires for the new video).
      applyCaptionsTo(player, propsRef.current.captionLang);
      if (propsRef.current.playing) player.playVideo();
    }, [videoId]);
    useEffect(() => {
      const player = playerRef.current;
      if (!player || !readyRef.current) return;
      if (playing) player.playVideo();
      else player.pauseVideo();
    }, [playing]);

    useEffect(() => {
      const player = playerRef.current;
      if (!player || !readyRef.current) return;
      player.setVolume(Math.round(volume * 100));
      if (muted) player.mute();
      else player.unMute();
    }, [muted, volume]);

    // Caption language changes hit the live player: no remount, no seek restore.
    useEffect(() => {
      const player = playerRef.current;
      if (!player || !readyRef.current) return;
      applyCaptionsTo(player, captionLang);
    }, [captionLang]);

    useImperativeHandle(ref, () => ({
      getCurrentTime() {
        try {
          return playerRef.current?.getCurrentTime() ?? 0;
        } catch {
          return 0;
        }
      },
      getDuration() {
        try {
          return playerRef.current?.getDuration() ?? 0;
        } catch {
          return 0;
        }
      },
      isPaused() {
        return stateRef.current !== YT_PLAYING && stateRef.current !== YT_BUFFERING;
      },
      seekTo(seconds: number) {
        const target = Math.max(0, seconds);
        if (playerRef.current && readyRef.current) playerRef.current.seekTo(target, true);
        else pendingSeekRef.current = target;
      },
      play() {
        const player = playerRef.current;
        if (!player || !readyRef.current) return Promise.resolve(false);
        player.playVideo();
        // playVideo has no promise; autoplay blocks surface as "state never
        // reaches PLAYING/BUFFERING", which the caller treats as blocked.
        return new Promise<boolean>((resolve) => {
          const startedAt = Date.now();
          const check = () => {
            if (stateRef.current === YT_PLAYING || stateRef.current === YT_BUFFERING) {
              resolve(true);
            } else if (Date.now() - startedAt > 900) {
              resolve(false);
            } else {
              setTimeout(check, 100);
            }
          };
          check();
        });
      },
      pause() {
        playerRef.current?.pauseVideo();
      },
      setPlaybackRate(rate: number) {
        playerRef.current?.setPlaybackRate(rate);
      },
      setVolume(next: number) {
        playerRef.current?.setVolume(Math.round(next * 100));
      },
      setMuted(next: boolean) {
        if (!playerRef.current) return;
        if (next) playerRef.current.mute();
        else playerRef.current.unMute();
      },
      applyCaptions(language: string) {
        if (playerRef.current && readyRef.current) applyCaptionsTo(playerRef.current, language);
      },
    }));

    return (
      <div className="absolute inset-0 overflow-hidden bg-[#02050b]">
        <div
          className="absolute"
          style={
            fit === 'cover'
              ? { width: '133.34%', height: '133.34%', left: '-16.67%', top: '-16.67%' }
              : { inset: 0 }
          }
        >
          <div ref={hostRef} className="h-full w-full [&>iframe]:h-full [&>iframe]:w-full" style={{ pointerEvents: 'none' }} />
        </div>
        {!hasStarted && videoId && (
          // Poster until first playback so a paused room shows the video
          // thumbnail instead of YouTube's own chrome.
          // eslint-disable-next-line @next/next/no-img-element -- YouTube thumbnail CDN, no Next image loader needed
          <img
            src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
        )}
      </div>
    );
  },
);
