import {
  ArrowLeft,
  Cast,
  Check,
  Gauge,
  Lock,
  MessageSquareText,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { MediaRatingValue } from '@/services/fxStream';
import { formatPlaybackTime } from '@/services/vidlink';

interface OfflineSubtitle {
  language: string;
  languageCode: string;
  url: string;
}

interface OfflinePlayerProps {
  url: string;
  streamType: 'dash' | 'hls';
  title: string;
  subtitleLabel?: string;
  audioLabel?: string;
  subtitles?: OfflineSubtitle[];
  startAt?: number;
  initialUserRating?: MediaRatingValue;
  onRatingChange?: (rating: MediaRatingValue) => void;
  onExit: () => void;
  onProgress?: (currentTime: number, duration: number) => void;
}

const SPEED_STOPS = [0.5, 0.75, 1, 1.25, 1.5];

export function OfflinePlayer({
  url,
  streamType,
  title,
  subtitleLabel,
  audioLabel = 'Indonesia (Default)',
  subtitles = [],
  startAt = 0,
  initialUserRating = null,
  onRatingChange,
  onExit,
  onProgress,
}: OfflinePlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const trackRef = useRef<HTMLTrackElement | null>(null);
  const speedWrapRef = useRef<HTMLDivElement | null>(null);
  const isSpeedDragRef = useRef(false);
  const dashRef = useRef<{ reset: () => void } | null>(null);
  const hlsRef = useRef<{ destroy: () => void } | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const appliedStartRef = useRef(false);

  const [playing, setPlaying] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [showRemaining, setShowRemaining] = useState(true);
  const [locked, setLocked] = useState(false);
  const [activeModal, setActiveModal] = useState<null | 'audioSub' | 'speed' | 'quality'>(null);
  const [userRating, setUserRating] = useState<MediaRatingValue>(initialUserRating);

  const [activeSub, setActiveSub] = useState<string>('off');
  const [draftSub, setDraftSub] = useState<string>('off');
  const [cueLines, setCueLines] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const showControls = useCallback((autoHide = true) => {
    setControlsVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    if (autoHide) {
      hideTimerRef.current = setTimeout(() => {
        if (videoRef.current && !videoRef.current.paused) {
          setControlsVisible(false);
        }
      }, 3400);
    }
  }, []);

  const applySubtitle = useCallback(
    (value: string) => {
      const video = videoRef.current;
      if (trackRef.current) {
        trackRef.current.remove();
        trackRef.current = null;
      }
      setActiveSub(value);
      setDraftSub(value);
      setCueLines([]);
      if (value === 'off' || !video) return;
      const sub = subtitles[Number(value)];
      if (!sub) return;
      const track = document.createElement('track');
      track.kind = 'subtitles';
      track.label = sub.language;
      track.srclang = sub.languageCode || 'und';
      track.src = sub.url;
      track.default = true;
      video.appendChild(track);
      track.track.mode = 'hidden';
      const sync = () => {
        const cues = track.track?.activeCues;
        if (!cues || cues.length === 0) return setCueLines([]);
        const lines: string[] = [];
        for (let i = 0; i < cues.length; i += 1) {
          const txt = String((cues[i] as VTTCue).text || '').replace(/<[^>]+>/g, '').trim();
          if (txt) lines.push(...txt.split(/\n+/).map((x) => x.trim()).filter(Boolean));
        }
        setCueLines(lines);
      };
      track.track.addEventListener('cuechange', sync);
      track.addEventListener('load', sync);
      trackRef.current = track;
    },
    [subtitles],
  );

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let cancelled = false;
    appliedStartRef.current = false;
    setErrorMsg(null);

    const startPlayback = () => {
      if (!appliedStartRef.current && startAt >= 5) {
        appliedStartRef.current = true;
        try {
          video.currentTime = startAt;
        } catch {}
      }
      video.play().catch(() => {});
    };

    const boot = async () => {
      if (streamType === 'dash') {
        const dashMod = await import('dashjs');
        const dashjs = ((dashMod as unknown as { default?: typeof dashMod }).default?.MediaPlayer
          ? (dashMod as unknown as { default: typeof dashMod }).default
          : dashMod);
        if (cancelled) return;
        const player = dashjs.MediaPlayer().create();
        dashRef.current = player;
        player.on(dashjs.MediaPlayer.events.STREAM_INITIALIZED, startPlayback);
        player.on(dashjs.MediaPlayer.events.ERROR, () => {
          if (!cancelled) setErrorMsg('Gagal memutar berkas offline.');
        });
        player.initialize(video, url, true, startAt >= 5 ? startAt : undefined);
      } else {
        const hlsMod = await import('hls.js');
        const Hls = hlsMod.default;
        if (cancelled) return;
        if (Hls?.isSupported?.()) {
          const hls = new Hls({ startPosition: startAt >= 5 ? startAt : -1 });
          hlsRef.current = hls;
          hls.loadSource(url);
          hls.attachMedia(video);
          hls.on(Hls.Events.MANIFEST_PARSED, startPlayback);
          hls.on(Hls.Events.ERROR, (_e, data) => {
            if (!cancelled && data.fatal) setErrorMsg('Gagal memutar berkas offline.');
          });
        } else {
          video.src = url;
          video.addEventListener('loadedmetadata', startPlayback, { once: true });
        }
      }
    };

    void boot().catch(() => {
      if (!cancelled) setErrorMsg('Gagal memuat pemutar offline.');
    });

    if (subtitles.length > 0) {
      const idIdx = subtitles.findIndex((s) => {
        const c = String(s.languageCode || '').toLowerCase();
        const l = String(s.language || '').toLowerCase();
        return c.startsWith('id') || c === 'ind' || l.includes('indo');
      });
      applySubtitle(String(idIdx >= 0 ? idIdx : 0));
    }

    return () => {
      cancelled = true;
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      try {
        dashRef.current?.reset();
      } catch {}
      try {
        hlsRef.current?.destroy();
      } catch {}
    };
  }, [url, streamType, startAt, subtitles, applySubtitle]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
    showControls(true);
  };

  const seekBy = (delta: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + delta));
    showControls(true);
  };

  const handleRate = (val: Exclude<MediaRatingValue, null>) => {
    const next: MediaRatingValue = userRating === val ? null : val;
    setUserRating(next);
    onRatingChange?.(next);
    showControls(true);
  };

  const remaining = Math.max(0, duration - currentTime);
  const ratio = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const speedIdx = Math.max(0, SPEED_STOPS.indexOf(speed));
  const speedPct = (speedIdx / (SPEED_STOPS.length - 1)) * 100;

  const pickSpeedFromClientX = (clientX: number) => {
    const el = speedWrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const next = SPEED_STOPS[Math.round(frac * (SPEED_STOPS.length - 1))];
    if (next !== undefined) {
      setSpeed(next);
      if (videoRef.current) videoRef.current.playbackRate = next;
    }
  };

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-black text-white select-none"
      onMouseMove={() => {
        if (!locked && !activeModal) showControls(true);
      }}
    >
      <video
        ref={videoRef}
        className="h-full w-full object-cover"
        playsInline
        onClick={() => {
          if (!locked && !activeModal) {
            if (controlsVisible && playing) setControlsVisible(false);
            else showControls(true);
          }
        }}
        onPlay={() => {
          setPlaying(true);
          showControls(true);
        }}
        onPause={() => {
          setPlaying(false);
          showControls(false);
        }}
        onTimeUpdate={() => {
          const v = videoRef.current;
          if (!v) return;
          setCurrentTime(v.currentTime);
          if (Number.isFinite(v.duration) && v.duration > 0) {
            setDuration(v.duration);
            onProgress?.(v.currentTime, v.duration);
          }
        }}
      />

      {!activeModal && cueLines.length > 0 ? (
        <div
          className={`pointer-events-none fixed inset-x-0 z-20 flex flex-col items-center gap-0.5 text-center transition-all ${
            !locked && (controlsVisible || !playing) ? 'bottom-28' : 'bottom-8'
          }`}
        >
          {cueLines.map((ln, idx) => (
            <p
              key={`${idx}-${ln}`}
              className="text-base font-medium text-white md:text-lg"
              style={{ textShadow: '0 1px 4px rgba(0,0,0,0.95)' }}
            >
              {ln}
            </p>
          ))}
        </div>
      ) : null}

      {errorMsg ? (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-black">
          <p className="text-base font-bold">{errorMsg}</p>
          <button
            type="button"
            onClick={onExit}
            className="rounded-md bg-[#E50914] px-5 py-2.5 text-sm font-bold text-white cursor-pointer"
          >
            Kembali
          </button>
        </div>
      ) : null}

      {locked ? (
        <div
          className="fixed inset-0 z-30 flex items-end justify-center pb-9"
          onClick={() => setLocked(false)}
        >
          <button
            type="button"
            className="flex items-center gap-2 rounded-full border border-white/20 bg-zinc-900/90 px-5 py-2.5 text-xs font-semibold text-white cursor-pointer"
          >
            <Lock className="h-4 w-4" />
            Layar Terkunci · Ketuk untuk membuka
          </button>
        </div>
      ) : null}

      {!locked && !activeModal ? (
        <div
          className={`pointer-events-none fixed inset-0 z-30 flex flex-col justify-between transition-opacity duration-200 ${
            controlsVisible || !playing ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {/* Top Bar (persis layout 3 kolom StreamPlayer.js) */}
          <header className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 bg-gradient-to-b from-black/85 via-black/35 to-transparent px-6 pb-10 pt-5">
            <div className="pointer-events-auto flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={onExit}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-white/15 cursor-pointer"
              >
                <ArrowLeft className="h-6 w-6" />
              </button>
              <div className="min-w-0">
                <p className="truncate text-lg font-bold leading-tight">{title}</p>
                {subtitleLabel ? (
                  <p className="truncate text-xs font-medium text-white/75">{subtitleLabel}</p>
                ) : null}
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleRate('dislike')}
                className={`flex h-11 w-11 items-center justify-center rounded-full transition cursor-pointer ${
                  userRating === 'dislike' ? 'bg-white text-black' : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                <ThumbsDown className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => handleRate('like')}
                className={`flex h-11 w-11 items-center justify-center rounded-full transition cursor-pointer ${
                  userRating === 'like' ? 'bg-white text-black' : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                <ThumbsUp className={`h-5 w-5 ${userRating === 'like' ? 'fill-current' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => handleRate('love')}
                className={`flex h-11 w-11 items-center justify-center rounded-full transition cursor-pointer ${
                  userRating === 'love' ? 'bg-[#E50914] text-white' : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                <ThumbsUp className={`h-5 w-5 ${userRating === 'love' ? 'fill-current' : ''}`} />
              </button>
            </div>

            <div className="pointer-events-auto flex items-center justify-end gap-2">
              <button
                type="button"
                className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/15 cursor-pointer"
                aria-label="Cast"
              >
                <Cast className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setLocked(true)}
                className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/15 cursor-pointer"
                aria-label="Kunci layar"
              >
                <Lock className="h-5 w-5" />
              </button>
            </div>
          </header>

          {/* Center controls */}
          <div className="flex items-center justify-center gap-24">
            <button
              type="button"
              onClick={() => seekBy(-10)}
              className="pointer-events-auto flex h-14 w-14 flex-col items-center justify-center rounded-full hover:scale-105 transition cursor-pointer"
            >
              <RotateCcw className="h-11 w-11 stroke-[1.6]" />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              className="pointer-events-auto flex h-16 w-16 items-center justify-center rounded-full hover:scale-110 transition cursor-pointer"
            >
              {playing ? (
                <Pause className="h-14 w-14 fill-white" />
              ) : (
                <Play className="h-14 w-14 fill-white" />
              )}
            </button>
            <button
              type="button"
              onClick={() => seekBy(10)}
              className="pointer-events-auto flex h-14 w-14 flex-col items-center justify-center rounded-full hover:scale-105 transition cursor-pointer"
            >
              <RotateCw className="h-11 w-11 stroke-[1.6]" />
            </button>
          </div>

          {/* Bottom bar */}
          <footer className="pointer-events-auto bg-gradient-to-t from-black/90 via-black/50 to-transparent px-6 pb-5 pt-10">
            <div className="mb-3.5 flex items-center gap-4">
              <div className="relative flex flex-1 items-center">
                <div className="h-1 w-full rounded-full bg-white/30">
                  <div className="h-full rounded-full bg-[#E50914]" style={{ width: `${ratio}%` }} />
                </div>
                <div
                  className="pointer-events-none absolute h-4.5 w-4.5 -translate-x-1/2 rounded-full bg-[#E50914] shadow-md"
                  style={{ left: `${ratio}%` }}
                />
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  value={currentTime}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (videoRef.current) videoRef.current.currentTime = val;
                    setCurrentTime(val);
                  }}
                  className="absolute inset-0 h-6 w-full opacity-0 cursor-pointer"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowRemaining((v) => !v)}
                className="text-sm font-semibold tabular-nums text-white/95 cursor-pointer"
              >
                {showRemaining
                  ? formatPlaybackTime(remaining)
                  : `${formatPlaybackTime(currentTime)} / ${formatPlaybackTime(duration)}`}
              </button>
            </div>

            <div className="flex items-center justify-center gap-14">
              <button
                type="button"
                onClick={() => setActiveModal('speed')}
                className="inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-bold hover:bg-white/10 cursor-pointer"
              >
                <Gauge className="h-5 w-5" />
                Kecepatan ({speed}x)
              </button>

              <button
                type="button"
                onClick={() => setActiveModal('quality')}
                className="inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-bold hover:bg-white/10 cursor-pointer"
              >
                <span className="rounded border border-white px-1 text-[10px] font-black leading-tight">
                  HD
                </span>
                Kualitas (Otomatis)
              </button>

              <button
                type="button"
                onClick={() => {
                  setDraftSub(activeSub);
                  setActiveModal('audioSub');
                }}
                className="inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-bold hover:bg-white/10 cursor-pointer"
              >
                <MessageSquareText className="h-5 w-5" />
                Audio & Subtitle
              </button>
            </div>
          </footer>
        </div>
      ) : null}

      {/* Full-Screen Horizontal Speed Bar Overlay (CSS persis .fx-speed-backdrop StreamPlayer.js) */}
      {activeModal === 'speed' ? (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/92 px-[clamp(28px,8vw,120px)] pb-[clamp(36px,8vh,72px)]"
          onClick={() => setActiveModal(null)}
        >
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            className="fixed right-6 top-5 flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/15 cursor-pointer"
            aria-label="Tutup"
          >
            <X className="h-6 w-6" />
          </button>

          <div onClick={(e) => e.stopPropagation()}>
            <div
              ref={speedWrapRef}
              className="relative flex h-11 w-full items-center cursor-pointer touch-none"
              onPointerDown={(e) => {
                isSpeedDragRef.current = true;
                e.currentTarget.setPointerCapture?.(e.pointerId);
                pickSpeedFromClientX(e.clientX);
              }}
              onPointerMove={(e) => {
                if (isSpeedDragRef.current) pickSpeedFromClientX(e.clientX);
              }}
              onPointerUp={() => {
                isSpeedDragRef.current = false;
              }}
              onPointerCancel={() => {
                isSpeedDragRef.current = false;
              }}
            >
              <div className="relative h-[18px] w-full rounded-full bg-white/28">
                <div
                  className={`absolute inset-y-0 left-0 bg-white ${
                    speedIdx === SPEED_STOPS.length - 1 ? 'rounded-full' : 'rounded-l-full'
                  }`}
                  style={{ width: `${speedPct}%` }}
                />
                {speedIdx < SPEED_STOPS.length - 1 ? (
                  <div className="pointer-events-none absolute right-1 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-white/85" />
                ) : null}
                <div
                  className="pointer-events-none absolute top-1/2 h-[52px] w-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_12px_rgba(0,0,0,0.8)]"
                  style={{ left: `${speedPct}%` }}
                />
              </div>
            </div>

            <div className="mt-3.5 flex items-start justify-between">
              {SPEED_STOPS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setSpeed(s);
                    if (videoRef.current) videoRef.current.playbackRate = s;
                  }}
                  className={`flex min-w-[54px] flex-col items-center gap-0.5 text-base cursor-pointer ${
                    speed === s ? 'font-extrabold text-white' : 'font-medium text-white/75'
                  }`}
                >
                  <span>{s}x</span>
                  {s === 1 ? <span className="text-xs font-bold text-white">Normal</span> : null}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* Quality Modal (CSS persis .fx-modal-backdrop StreamPlayer.js) */}
      {activeModal === 'quality' ? (
        <div className="fixed inset-0 z-50 flex flex-col justify-between bg-black/94 px-[clamp(20px,6vw,68px)] pb-8 pt-12">
          <div>
            <h2 className="mb-4 pl-8 text-2xl font-extrabold">Kualitas</h2>
            <div className="flex items-center gap-3 px-1.5 py-3 text-lg font-bold text-white">
              <Check className="h-5 w-5" />
              <span>Otomatis (Default Offline)</span>
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="rounded-full bg-[#2b2b2e] px-7 py-2.5 text-[15px] font-bold text-white hover:bg-[#3a3a3f] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="rounded-full bg-white px-7 py-2.5 text-[15px] font-extrabold text-black hover:bg-zinc-200 cursor-pointer"
            >
              Terapkan
            </button>
          </div>
        </div>
      ) : null}

      {/* Split Audio & Subtitle Modal (CSS persis .fx-modal-backdrop StreamPlayer.js) */}
      {activeModal === 'audioSub' ? (
        <div className="fixed inset-0 z-50 flex flex-col justify-between bg-black/94 px-[clamp(20px,6vw,68px)] pb-8 pt-12">
          <div className="grid flex-1 grid-cols-2 gap-14 overflow-hidden">
            <section>
              <h2 className="mb-4 pl-8 text-2xl font-extrabold">Audio</h2>
              <div className="flex items-center gap-3 px-1.5 py-3 text-lg font-bold text-white">
                <Check className="h-5 w-5" />
                <span>{audioLabel}</span>
              </div>
            </section>
            <section className="overflow-y-auto">
              <h2 className="mb-4 pl-8 text-2xl font-extrabold">Subtitle</h2>
              <button
                type="button"
                onClick={() => setDraftSub('off')}
                className={`flex w-full items-center gap-3 px-1.5 py-3 text-left text-lg cursor-pointer ${
                  draftSub === 'off' ? 'font-bold text-white' : 'text-white/65 hover:text-white'
                }`}
              >
                <span className="w-5">{draftSub === 'off' ? <Check className="h-5 w-5" /> : null}</span>
                <span>Mati</span>
              </button>
              {subtitles.map((s, idx) => {
                const val = String(idx);
                const active = draftSub === val;
                return (
                  <button
                    key={`${s.url}-${idx}`}
                    type="button"
                    onClick={() => setDraftSub(val)}
                    className={`flex w-full items-center gap-3 px-1.5 py-3 text-left text-lg cursor-pointer ${
                      active ? 'font-bold text-white' : 'text-white/65 hover:text-white'
                    }`}
                  >
                    <span className="w-5">{active ? <Check className="h-5 w-5" /> : null}</span>
                    <span>{s.language}</span>
                  </button>
                );
              })}
            </section>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="rounded-full bg-[#2b2b2e] px-7 py-2.5 text-[15px] font-bold text-white hover:bg-[#3a3a3f] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => {
                applySubtitle(draftSub);
                setActiveModal(null);
                showControls(true);
              }}
              className="rounded-full bg-white px-7 py-2.5 text-[15px] font-extrabold text-black hover:bg-zinc-200 cursor-pointer"
            >
              Terapkan
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
