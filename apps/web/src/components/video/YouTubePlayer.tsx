import { useEffect, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';

interface YTPlayerInstance {
  getCurrentTime: () => number;
  getDuration: () => number;
  destroy: () => void;
}

interface YTPlayerEvent {
  data: number;
  target: YTPlayerInstance;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      videoId: string;
      host?: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: YTPlayerEvent) => void;
        onError?: (event: { data: number }) => void;
      };
    },
  ) => YTPlayerInstance;
  PlayerState: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) {
    return ytApiPromise;
  }

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]',
    );

    const previousCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previousCallback?.();
      if (window.YT) {
        resolve(window.YT);
      } else {
        reject(new Error('YouTube IFrame API failed to initialize'));
      }
    };

    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => reject(new Error('Failed to load YouTube IFrame API'));
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

export interface ProgressSyncPayload {
  lastPositionSeconds: number;
  watchedDeltaSeconds: number;
  videoDurationSeconds?: number;
}

export function YouTubePlayer({
  videoId,
  initialPositionSeconds = 0,
  readOnlyPreview = false,
  onProgressSync,
}: {
  videoId: string;
  initialPositionSeconds?: number;
  readOnlyPreview?: boolean;
  onProgressSync?: (payload: ProgressSyncPayload) => void | Promise<void>;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const syncCallbackRef = useRef(onProgressSync);
  syncCallbackRef.current = onProgressSync;

  const isPlayingRef = useRef(false);
  const lastSyncWallMsRef = useRef<number | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let intervalId: number | null = null;

    const flushProgress = (forceZeroDelta = false) => {
      if (readOnlyPreview || !playerRef.current || !syncCallbackRef.current) return;

      const currentTime = Math.max(0, Math.floor(playerRef.current.getCurrentTime() || 0));
      const duration = Math.floor(playerRef.current.getDuration() || 0);

      let delta = 0;
      if (!forceZeroDelta && isPlayingRef.current && lastSyncWallMsRef.current !== null) {
        const elapsedSec = Math.round((Date.now() - lastSyncWallMsRef.current) / 1000);
        delta = Math.min(Math.max(0, elapsedSec), 60);
        lastSyncWallMsRef.current = Date.now();
      }

      void syncCallbackRef.current({
        lastPositionSeconds: currentTime,
        watchedDeltaSeconds: delta,
        ...(duration > 0 ? { videoDurationSeconds: duration } : {}),
      });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && isPlayingRef.current) {
        flushProgress(false);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !containerRef.current) return;

        // Clear any previous node inside container before instantiating YT.Player
        containerRef.current.innerHTML = '';
        const mountEl = document.createElement('div');
        containerRef.current.appendChild(mountEl);

        playerRef.current = new YT.Player(mountEl, {
          videoId,
          host: 'https://www.youtube-nocookie.com',
          width: '100%',
          height: '100%',
          playerVars: {
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            ...(initialPositionSeconds > 0 ? { start: Math.floor(initialPositionSeconds) } : {}),
          },
          events: {
            onReady: () => {
              if (!cancelled) {
                setIsLoading(false);
              }
            },
            onStateChange: (event) => {
              if (cancelled) return;
              if (event.data === YT.PlayerState.PLAYING) {
                isPlayingRef.current = true;
                lastSyncWallMsRef.current = Date.now();
                if (intervalId === null) {
                  intervalId = window.setInterval(() => flushProgress(false), 12000);
                }
              } else if (
                event.data === YT.PlayerState.PAUSED ||
                event.data === YT.PlayerState.ENDED
              ) {
                flushProgress(false);
                isPlayingRef.current = false;
                lastSyncWallMsRef.current = null;
                if (intervalId !== null) {
                  window.clearInterval(intervalId);
                  intervalId = null;
                }
              }
            },
            onError: () => {
              if (!cancelled) {
                setIsLoading(false);
                setErrorMsg(
                  'This video is unavailable or embedding is disabled by the video owner.',
                );
              }
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          setIsLoading(false);
          setErrorMsg('Unable to load the YouTube player. Please check your network connection.');
        }
      });

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
      if (isPlayingRef.current) {
        flushProgress(false);
      }
      isPlayingRef.current = false;
      playerRef.current?.destroy();
      playerRef.current = null;
    };
  }, [videoId, initialPositionSeconds, readOnlyPreview]);

  if (errorMsg) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center rounded-2xl border border-red-200 bg-zinc-950 p-6 text-center text-white">
        <AlertCircle className="h-8 w-8 text-red-400" />
        <p className="mt-3 text-sm font-semibold">Video Playback Error</p>
        <p className="mt-1 max-w-md text-xs text-zinc-400">{errorMsg}</p>
      </div>
    );
  }

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-zinc-950 shadow-sm">
      {isLoading ? (
        <div className="absolute inset-0 flex items-center justify-center bg-zinc-950 text-xs font-medium text-zinc-400">
          Loading video player...
        </div>
      ) : null}
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
}
