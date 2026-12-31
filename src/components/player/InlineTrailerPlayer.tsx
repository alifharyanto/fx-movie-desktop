import { Pause, Play, RefreshCw, Volume2, VolumeX } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

interface InlineTrailerPlayerProps {
  videoKey: string;
  paused: boolean;
  /** Mulai dalam kondisi mute (cocok untuk preview hover ala Netflix) */
  defaultMuted?: boolean;
  /** Lompat otomatis ke momen tengah trailer (hindari logo studio di awal & credits di akhir) */
  startAtEpicMiddle?: boolean;
  /** Sembunyikan kontrol Play/Pause tengah (hanya tampilkan tombol mute/unmute di pojok kanan) */
  minimalHoverMode?: boolean;
  /** Dipanggil saat status putar berubah (berguna untuk menutup cover selama buffering) */
  onPlayingChange?: (isPlaying: boolean) => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: HTMLElement | string,
        opts: {
          width?: string | number;
          height?: string | number;
          videoId: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (e: { target: YtPlayerInstance }) => void;
            onStateChange?: (e: { target: YtPlayerInstance; data: number }) => void;
            onError?: (e: { target: YtPlayerInstance; data: number }) => void;
          };
        },
      ) => YtPlayerInstance;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YtPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  mute: () => void;
  unMute: () => void;
  setVolume: (v: number) => void;
  seekTo: (sec: number, allowSeekAhead?: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  destroy: () => void;
}

let ytApiPromise: Promise<void> | null = null;

function loadYtApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(script);
  });
  return ytApiPromise;
}

export function InlineTrailerPlayer({
  videoKey,
  paused,
  defaultMuted = false,
  startAtEpicMiddle = false,
  minimalHoverMode = false,
  onPlayingChange,
}: InlineTrailerPlayerProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YtPlayerInstance | null>(null);
  const savedTimeRef = useRef(0);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const replayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const replayIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [controlsVisible, setControlsVisible] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [muted, setMuted] = useState(defaultMuted);
  const [progress, setProgress] = useState(0);
  const [replayCountdown, setReplayCountdown] = useState<number | null>(null);
  const [embedError, setEmbedError] = useState<number | null>(null);
  const didJumpMiddleRef = useRef(false);

  const effectivePaused = paused || userPaused;
  const effectivePausedRef = useRef(effectivePaused);
  const mutedRef = useRef(muted);
  effectivePausedRef.current = effectivePaused;
  mutedRef.current = muted;

  const clearReplay = () => {
    if (replayTimerRef.current) clearTimeout(replayTimerRef.current);
    if (replayIntervalRef.current) clearInterval(replayIntervalRef.current);
    replayTimerRef.current = null;
    replayIntervalRef.current = null;
    setReplayCountdown(null);
  };

  useEffect(() => {
    let mounted = true;
    savedTimeRef.current = 0;
    didJumpMiddleRef.current = false;
    setProgress(0);
    setEmbedError(null);
    clearReplay();

    const pickHighlightSecond = (dur: number): number => {
      if (!Number.isFinite(dur) || dur < 40) return 0;
      // Hindari opening/logo studio (0%-28%) dan ending/credits (72%-100%)
      const minSec = Math.max(18, Math.floor(dur * 0.28));
      const maxSec = Math.max(minSec + 5, Math.floor(dur * 0.64));
      return minSec + Math.floor(Math.random() * Math.max(1, maxSec - minSec));
    };

    void loadYtApi().then(() => {
      if (!mounted || !hostRef.current || !window.YT?.Player) return;
      hostRef.current.innerHTML = '';
      const mount = document.createElement('div');
      mount.style.width = '100%';
      mount.style.height = '100%';
      hostRef.current.appendChild(mount);

      playerRef.current = new window.YT.Player(mount, {
        width: '100%',
        height: '100%',
        videoId: videoKey,
        playerVars: {
          autoplay: 1,
          controls: 0,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          iv_load_policy: 3,
          cc_load_policy: 0,
          disablekb: 1,
          fs: 0,
        },
        events: {
          onError: (ev) => {
            if (!mounted) return;
            setEmbedError(ev.data);
            onPlayingChange?.(false);
          },
          onReady: (ev) => {
            if (!mounted) return;
            setEmbedError(null);
            if (!mutedRef.current) {
              ev.target.unMute();
              ev.target.setVolume(100);
            } else {
              ev.target.mute();
            }
            if (startAtEpicMiddle && !didJumpMiddleRef.current) {
              try {
                const dur = ev.target.getDuration();
                const jumpTo = pickHighlightSecond(dur);
                if (jumpTo > 5) {
                  ev.target.seekTo(jumpTo, true);
                  savedTimeRef.current = jumpTo;
                  didJumpMiddleRef.current = true;
                }
              } catch {
                // Abaikan bila durasi belum tersedia
              }
            }
            if (!effectivePausedRef.current) ev.target.playVideo();
            else ev.target.pauseVideo();
          },
          onStateChange: (ev) => {
            if (ev.data === 0) {
              savedTimeRef.current = 0;
              setProgress(1);
              if (!effectivePausedRef.current) {
                clearReplay();
                if (startAtEpicMiddle) {
                  try {
                    const jumpTo = pickHighlightSecond(ev.target.getDuration());
                    ev.target.seekTo(jumpTo, true);
                    savedTimeRef.current = jumpTo;
                    ev.target.playVideo();
                  } catch {
                    // Abaikan
                  }
                  return;
                }
                let left = 5;
                setReplayCountdown(left);
                replayIntervalRef.current = setInterval(() => {
                  left -= 1;
                  if (left > 0) setReplayCountdown(left);
                }, 1000);
                replayTimerRef.current = setTimeout(() => {
                  clearReplay();
                  if (!effectivePausedRef.current && playerRef.current) {
                    playerRef.current.seekTo(0, true);
                    if (!mutedRef.current) {
                      playerRef.current.unMute();
                      playerRef.current.setVolume(100);
                    }
                    playerRef.current.playVideo();
                  }
                }, 5000);
              }
            } else if (ev.data === 1) {
              clearReplay();
              onPlayingChange?.(true);
              if (startAtEpicMiddle && !didJumpMiddleRef.current) {
                try {
                  const dur = ev.target.getDuration();
                  const jumpTo = pickHighlightSecond(dur);
                  if (jumpTo > 5) {
                    didJumpMiddleRef.current = true;
                    ev.target.seekTo(jumpTo, true);
                    savedTimeRef.current = jumpTo;
                  }
                } catch {
                  // Abaikan
                }
              }
              if (effectivePausedRef.current) {
                try {
                  savedTimeRef.current = ev.target.getCurrentTime();
                  ev.target.pauseVideo();
                } catch {
                  // Abaikan
                }
              }
            } else if (ev.data === 2) {
              onPlayingChange?.(false);
              try {
                const t = ev.target.getCurrentTime();
                if (Number.isFinite(t) && t > 1) savedTimeRef.current = t;
              } catch {
                // Abaikan
              }
            }
          },
        },
      });

      const createdIframe = hostRef.current.querySelector('iframe');
      if (createdIframe) {
        createdIframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      }
    });

    const progTimer = setInterval(() => {
      const p = playerRef.current;
      if (!p || effectivePausedRef.current) return;
      try {
        const cur = p.getCurrentTime();
        const dur = p.getDuration();
        if (Number.isFinite(cur) && cur > 0) {
          savedTimeRef.current = cur;
          if (Number.isFinite(dur) && dur > 0) {
            setProgress(Math.min(1, Math.max(0, cur / dur)));
          }
        }
      } catch {
        // Abaikan
      }
    }, 800);

    return () => {
      mounted = false;
      clearInterval(progTimer);
      clearReplay();
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      try {
        playerRef.current?.destroy();
      } catch {
        // Abaikan
      }
      playerRef.current = null;
    };
  }, [videoKey]);

  useEffect(() => {
    const p = playerRef.current;
    if (!p) return;
    try {
      if (effectivePaused) {
        clearReplay();
        const t = p.getCurrentTime();
        if (Number.isFinite(t) && t > 1) savedTimeRef.current = t;
        p.pauseVideo();
      } else {
        const cur = p.getCurrentTime();
        if (savedTimeRef.current > 2 && (!Number.isFinite(cur) || cur < savedTimeRef.current - 1.5)) {
          p.seekTo(savedTimeRef.current, true);
        }
        if (!mutedRef.current) {
          p.unMute();
          p.setVolume(100);
        }
        p.playVideo();
      }
    } catch {
      // Abaikan
    }
  }, [effectivePaused]);

  useEffect(() => {
    const p = playerRef.current;
    if (!p) return;
    try {
      if (muted) p.mute();
      else {
        p.unMute();
        p.setVolume(100);
      }
    } catch {
      // Abaikan
    }
  }, [muted]);

  const scheduleHide = () => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => setControlsVisible(false), 3500);
  };

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-black"
      onClick={() => {
        setControlsVisible((v) => {
          const next = !v;
          if (next) scheduleHide();
          return next;
        });
      }}
    >
      {/* Crop atas/bawah agar judul, channel, share & logo YT benar-benar tersembunyi */}
      <div
        ref={hostRef}
        className={
          minimalHoverMode
            ? 'pointer-events-none absolute -top-[22%] -left-[10%] h-[144%] w-[120%]'
            : 'pointer-events-none absolute -top-[14%] -left-[6%] h-[128%] w-[112%]'
        }
      />

      {minimalHoverMode ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setMuted((m) => !m);
          }}
          title={muted ? 'Nyalakan suara' : 'Bisukan'}
          className="absolute bottom-3 right-3 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-white/35 bg-black/55 text-white backdrop-blur-sm transition hover:bg-black/80 cursor-pointer"
        >
          {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
        </button>
      ) : controlsVisible ? (
        <div className="absolute inset-0 flex items-center justify-center bg-black/30">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setUserPaused((p) => !p);
              scheduleHide();
            }}
            className="flex h-14 w-14 items-center justify-center rounded-full border border-white/30 bg-black/65 text-white hover:bg-black/85 cursor-pointer"
          >
            {effectivePaused ? <Play className="ml-0.5 h-6 w-6 fill-white" /> : <Pause className="h-6 w-6 fill-white" />}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMuted((m) => !m);
              scheduleHide();
            }}
            className="absolute bottom-4 right-4 flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/65 text-white hover:bg-black/85 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4.5 w-4.5" /> : <Volume2 className="h-4.5 w-4.5" />}
          </button>

          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/25">
            <div className="h-full bg-[#E50914]" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
        </div>
      ) : null}

      {embedError !== null ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/85 px-6 text-center">
          <p className="text-sm font-medium text-zinc-300">
            {embedError === 101 || embedError === 150
              ? 'Trailer ini tidak diizinkan untuk diputar di luar YouTube.'
              : 'Trailer tidak dapat dimuat saat ini.'}
          </p>
        </div>
      ) : null}

      {replayCountdown !== null && !effectivePaused ? (
        <div className="pointer-events-none absolute bottom-4 right-4 flex items-center gap-1.5 rounded-full bg-black/75 px-3 py-1.5 text-xs font-bold text-white">
          <RefreshCw className="h-3.5 w-3.5" />
          <span>{replayCountdown}d</span>
        </div>
      ) : null}
    </div>
  );
}
