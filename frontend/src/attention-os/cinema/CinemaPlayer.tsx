import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Captions,
  Check,
  ChevronUp,
  ListVideo,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RectangleHorizontal,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

import { AmmMark } from "../../blocks/amm/AmmMark";
import { formatDuration, formatTimecode } from "../../blocks/films/filmTime";
import {
  activeChapterAt,
  resolveCinemaAssetUrl,
  type CinemaChapter,
  type CinemaFilm,
  type CinemaSurface,
} from "../../content/cinema/catalog";
import { NucleusMark } from "../../dot/NucleusMark";
import { parseWebVtt, type VttCue } from "./vtt";
import "./cinema.css";

export type StreamQuality = "auto" | "1080p" | "720p";

export interface CinemaSeekRequest {
  seconds: number;
  nonce: number;
  autoplay?: boolean;
}

export interface CinemaPlayerProps {
  film: CinemaFilm;
  /** True when the player sits below the initial viewport fold. */
  belowFold?: boolean;
  /** Start playback immediately when mounted inside an already-clicked theater modal. */
  autoStart?: boolean;
  /** External seek command from a chapter list or interactive transcript. */
  seekRequest?: CinemaSeekRequest | null;
  /** Reports playback time (throttled to ~4 Hz) for chapter and transcript highlighting. */
  onTimeUpdate?: (seconds: number) => void;
  /** Optional wide-cinema toggle offered on dedicated screening pages. */
  wide?: boolean;
  onToggleWide?: () => void;
  className?: string;
}

function detectSaveData(): boolean {
  if (typeof navigator === "undefined") return false;
  const conn = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  return Boolean(
    conn?.saveData ||
      conn?.effectiveType === "2g" ||
      conn?.effectiveType === "slow-2g",
  );
}

function supportsNativeHls(): boolean {
  if (typeof document === "undefined") return false;
  const probe = document.createElement("video");
  if (typeof probe.canPlayType !== "function") return false;
  return Boolean(
    probe.canPlayType("application/vnd.apple.mpegurl") ||
      probe.canPlayType("audio/mpegurl"),
  );
}

export function CinemaEmblem({ surface }: { surface: CinemaSurface }) {
  return (
    <span className="cinema-emblems" aria-hidden="true">
      {(surface === "dot" || surface === "both") && (
        <span className="cinema-emblem-dot">
          <NucleusMark size={18} reducedMotion />
        </span>
      )}
      {(surface === "amm" || surface === "both") && (
        <span className="cinema-emblem-amm">
          <AmmMark className="cinema-amm-svg" />
        </span>
      )}
    </span>
  );
}

/**
 * First-party Attention-OS Cinema Player (ADR-0070).
 *
 * Designed as an edge-to-edge dark screening stage:
 * - Editorial pre-screening poster curtain (`0 KB` video downloaded before Play).
 * - Auto-hiding floating obsidian-glass control deck that disappears during stillness.
 * - True chapter-segmented timeline with buffered progress and floating hover preview lens.
 * - In-frame chapter drawer, custom Source Serif 4 subtitles, expandable volume fader,
 *   quality selector, theater-width toggle, and natural completion screen (L1, L2, L3, L5, L9).
 */
export function CinemaPlayer({
  film,
  belowFold = false,
  autoStart = false,
  seekRequest = null,
  onTimeUpdate,
  wide,
  onToggleWide,
  className = "",
}: CinemaPlayerProps) {
  const shellRef = useRef<HTMLDivElement | null>(null);
  const scrubberRef = useRef<HTMLDivElement | null>(null);
  const drawerListRef = useRef<HTMLOListElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pendingSeekRef = useRef<{ seconds: number; play: boolean } | null>(null);
  const lastReportedRef = useRef<number>(-1);
  const hideChromeTimerRef = useRef<number>(0);
  const hudTimerRef = useRef<number>(0);

  const [hasStarted, setHasStarted] = useState(autoStart);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [streamError, setStreamError] = useState(false);
  const [time, setTime] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [duration, setDuration] = useState(film.durationSeconds);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [captionsOn, setCaptionsOn] = useState(false);
  const [captionCues, setCaptionCues] = useState<VttCue[]>([]);
  const [chaptersOpen, setChaptersOpen] = useState(false);
  const [qualityMenuOpen, setQualityMenuOpen] = useState(false);
  const [quality, setQuality] = useState<StreamQuality>(() =>
    detectSaveData() ? "720p" : "auto",
  );
  const [chromeAwake, setChromeAwake] = useState(true);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverRatio, setHoverRatio] = useState(0.5);
  const [hudLabel, setHudLabel] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenAvailable, setFullscreenAvailable] = useState(false);

  const nativeHls = useMemo(() => supportsNativeHls(), []);

  const streamOptions = useMemo(
    () => ({
      cdnUrl: import.meta.env.VITE_MEDIA_CDN_URL as string | undefined,
      isDev: import.meta.env.DEV,
      hostname: typeof window !== "undefined" ? window.location.hostname : "",
    }),
    [],
  );

  const streamUrl = useMemo(() => {
    if (quality === "720p") {
      return resolveCinemaAssetUrl(film, "stream-720p.mp4", streamOptions);
    }
    if (quality === "1080p") {
      return resolveCinemaAssetUrl(film, "stream-1080p.mp4", streamOptions);
    }
    if (nativeHls) {
      return resolveCinemaAssetUrl(film, "master.m3u8", streamOptions);
    }
    return resolveCinemaAssetUrl(
      film,
      detectSaveData() ? "stream-720p.mp4" : "stream-1080p.mp4",
      streamOptions,
    );
  }, [film, nativeHls, quality, streamOptions]);

  const flashHud = useCallback((label: string) => {
    window.clearTimeout(hudTimerRef.current);
    setHudLabel(label);
    hudTimerRef.current = window.setTimeout(() => {
      setHudLabel(null);
    }, 650);
  }, []);

  const wakeChrome = useCallback(() => {
    setChromeAwake(true);
    window.clearTimeout(hideChromeTimerRef.current);
    if (playing && !chaptersOpen && !qualityMenuOpen) {
      hideChromeTimerRef.current = window.setTimeout(() => {
        setChromeAwake(false);
      }, 2500);
    }
  }, [playing, chaptersOpen, qualityMenuOpen]);

  useEffect(() => {
    if (!playing || chaptersOpen || qualityMenuOpen || ended || streamError) {
      window.clearTimeout(hideChromeTimerRef.current);
      setChromeAwake(true);
      return;
    }
    hideChromeTimerRef.current = window.setTimeout(() => {
      setChromeAwake(false);
    }, 2500);
    return () => window.clearTimeout(hideChromeTimerRef.current);
  }, [playing, chaptersOpen, qualityMenuOpen, ended, streamError]);

  useEffect(() => {
    if (!chaptersOpen) return;
    const activeEl = drawerListRef.current?.querySelector<HTMLElement>(
      '[aria-current="step"]',
    );
    activeEl?.scrollIntoView?.({ block: "nearest" });
  }, [chaptersOpen]);

  useEffect(() => {
    return () => {
      window.clearTimeout(hideChromeTimerRef.current);
      window.clearTimeout(hudTimerRef.current);
    };
  }, []);

  // Reset state when switching to a different film.
  useEffect(() => {
    setHasStarted(autoStart);
    setPlaying(false);
    setEnded(false);
    setStreamError(false);
    setTime(0);
    setBufferedEnd(0);
    setDuration(film.durationSeconds);
    setChaptersOpen(false);
    setQualityMenuOpen(false);
    setHoverTime(null);
    lastReportedRef.current = -1;
  }, [film.slug, film.version, film.durationSeconds, autoStart]);

  // Load parsed WebVTT cues on demand when CC is enabled so subtitles render in Source Serif 4.
  useEffect(() => {
    if (!captionsOn || !film.captionsUrl || captionCues.length > 0) return;
    let cancelled = false;
    fetch(film.captionsUrl)
      .then((res) => (res.ok ? res.text() : ""))
      .then((vtt) => {
        if (!cancelled && vtt) setCaptionCues(parseWebVtt(vtt));
      })
      .catch(() => {
        if (!cancelled) setCaptionCues([]);
      });
    return () => {
      cancelled = true;
    };
  }, [captionsOn, film.captionsUrl, captionCues.length]);

  useEffect(() => {
    setCaptionCues([]);
  }, [film.captionsUrl]);

  useEffect(() => {
    setFullscreenAvailable(
      typeof shellRef.current?.requestFullscreen === "function" &&
        document.fullscreenEnabled !== false,
    );
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Keep native browser <track> hidden so our custom editorial subtitle overlay renders cleanly without double captions.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !video.textTracks) return;
    for (let i = 0; i < video.textTracks.length; i += 1) {
      video.textTracks[i].mode = "hidden";
    }
  }, [captionsOn, hasStarted, streamUrl]);

  // Pause when tab is hidden or scrolled out of view (outside fullscreen).
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    const el = shellRef.current;
    if (!playing || !el || typeof IntersectionObserver === "undefined") return;
    let timer = 0;
    const observer = new IntersectionObserver(([entry]) => {
      window.clearTimeout(timer);
      if (entry && !entry.isIntersecting && !document.fullscreenElement) {
        timer = window.setTimeout(() => {
          videoRef.current?.pause();
        }, 600);
      }
    });
    observer.observe(el);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [playing]);

  const startOrResume = useCallback(
    (seekSeconds?: number) => {
      setStreamError(false);
      setEnded(false);
      setChaptersOpen(false);
      setQualityMenuOpen(false);
      const video = videoRef.current;
      if (!video) {
        pendingSeekRef.current = {
          seconds: seekSeconds ?? 0,
          play: true,
        };
        setHasStarted(true);
        return;
      }
      if (typeof seekSeconds === "number") {
        video.currentTime = Math.max(0, Math.min(duration, seekSeconds));
        setTime(video.currentTime);
      }
      video.volume = volume;
      video.muted = muted;
      void video.play().catch(() => {
        setPlaying(false);
      });
    },
    [duration, muted, volume],
  );

  // Apply autoStart or deferred seek once <video> mounts.
  useEffect(() => {
    if (!hasStarted) return;
    const video = videoRef.current;
    if (!video) return;
    video.volume = volume;
    video.muted = muted;
    const pending = pendingSeekRef.current;
    if (pending) {
      pendingSeekRef.current = null;
      const apply = () => {
        if (pending.seconds > 0) {
          video.currentTime = Math.max(
            0,
            Math.min(video.duration || duration, pending.seconds),
          );
          setTime(video.currentTime);
        }
        if (pending.play) {
          void video.play().catch(() => setPlaying(false));
        }
      };
      if (video.readyState >= 1) apply();
      else video.addEventListener("loadedmetadata", apply, { once: true });
      return;
    }
    if (autoStart && video.paused && time === 0 && !ended) {
      void video.play().catch(() => setPlaying(false));
    }
  }, [hasStarted, autoStart, duration, ended, muted, time, volume]);

  // Handle external chapter or transcript seek commands.
  useEffect(() => {
    if (!seekRequest) return;
    const clamped = Math.max(0, Math.min(duration, seekRequest.seconds));
    setTime(clamped);
    setEnded(false);
    setChaptersOpen(false);
    onTimeUpdate?.(clamped);
    const video = videoRef.current;
    if (!hasStarted || !video) {
      pendingSeekRef.current = {
        seconds: clamped,
        play: seekRequest.autoplay !== false,
      };
      setHasStarted(true);
      return;
    }
    if (video.readyState >= 1) {
      video.currentTime = clamped;
    } else {
      pendingSeekRef.current = {
        seconds: clamped,
        play: seekRequest.autoplay !== false,
      };
    }
    if (seekRequest.autoplay !== false) {
      void video.play().catch(() => setPlaying(false));
    }
  }, [seekRequest, duration, hasStarted, onTimeUpdate]);

  const togglePlay = (withFeedback = false) => {
    wakeChrome();
    if (!hasStarted) {
      pendingSeekRef.current = { seconds: time, play: true };
      setHasStarted(true);
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    if (ended || video.currentTime >= duration - 0.15) {
      startOrResume(0);
      return;
    }
    if (video.paused) {
      if (withFeedback) flashHud("Play");
      void video.play().catch(() => setPlaying(false));
    } else {
      if (withFeedback) flashHud("Pause");
      video.pause();
    }
  };

  const seekTo = (nextSeconds: number, feedback?: string) => {
    wakeChrome();
    const clamped = Math.max(0, Math.min(duration, nextSeconds));
    setTime(clamped);
    setEnded(false);
    if (feedback) flashHud(feedback);
    onTimeUpdate?.(clamped);
    if (!hasStarted) {
      pendingSeekRef.current = { seconds: clamped, play: false };
      setHasStarted(true);
      return;
    }
    if (videoRef.current && videoRef.current.readyState >= 1) {
      videoRef.current.currentTime = clamped;
    } else {
      pendingSeekRef.current = { seconds: clamped, play: playing };
    }
  };

  const restart = () => {
    startOrResume(0);
  };

  const activeChapter = activeChapterAt(film.chapters, time);
  const hoverChapter =
    hoverTime !== null ? activeChapterAt(film.chapters, hoverTime) : null;

  const activeCue = useMemo(() => {
    if (!captionsOn || !captionCues.length) return null;
    return (
      captionCues.find((cue) => time >= cue.start && time <= cue.end + 0.08) ??
      null
    );
  }, [captionsOn, captionCues, time]);

  const previousChapter = () => {
    if (!activeChapter) return;
    const current = film.chapters[activeChapter.index];
    const target =
      time - current.start > 2
        ? current.start
        : (film.chapters[activeChapter.index - 1]?.start ?? 0);
    startOrResume(target);
  };

  const nextChapter = () => {
    if (!activeChapter) return;
    const next = film.chapters[activeChapter.index + 1];
    if (!next) return;
    startOrResume(next.start);
  };

  const toggleMute = () => {
    wakeChrome();
    const next = !muted;
    setMuted(next);
    if (!next && volume === 0) {
      setVolume(0.75);
      if (videoRef.current) videoRef.current.volume = 0.75;
    }
    if (videoRef.current) videoRef.current.muted = next;
  };

  const changeVolume = (nextVol: number) => {
    wakeChrome();
    const clamped = Math.max(0, Math.min(1, nextVol));
    setVolume(clamped);
    const shouldMute = clamped === 0;
    setMuted(shouldMute);
    if (videoRef.current) {
      videoRef.current.volume = clamped;
      videoRef.current.muted = shouldMute;
    }
  };

  const selectQuality = (next: StreamQuality) => {
    setQualityMenuOpen(false);
    if (next === quality) return;
    const resumeAt = videoRef.current?.currentTime ?? time;
    const wasPlaying = Boolean(videoRef.current && !videoRef.current.paused);
    pendingSeekRef.current = { seconds: resumeAt, play: wasPlaying };
    setQuality(next);
  };

  const toggleFullscreen = () => {
    const el = shellRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
    } else {
      void el.requestFullscreen?.();
    }
  };

  const handleScrubberPointerMove = (
    event: React.PointerEvent<HTMLDivElement>,
  ) => {
    const el = scrubberRef.current;
    if (!el || duration <= 0) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(
      0,
      Math.min(1, (event.clientX - rect.left) / rect.width),
    );
    setHoverRatio(ratio);
    setHoverTime(ratio * duration);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable)
    ) {
      if (target.classList.contains("cinema-slider")) {
        wakeChrome();
      }
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;

    switch (event.key) {
      case " ":
      case "k":
      case "K":
        if (target?.tagName === "BUTTON" || target?.tagName === "A") return;
        event.preventDefault();
        togglePlay(true);
        break;
      case "ArrowLeft":
      case "j":
      case "J":
        event.preventDefault();
        seekTo(time - 10, "−10s");
        break;
      case "ArrowRight":
      case "l":
      case "L":
        event.preventDefault();
        seekTo(time + 10, "+10s");
        break;
      case "ArrowUp":
        event.preventDefault();
        changeVolume(volume + 0.1);
        break;
      case "ArrowDown":
        event.preventDefault();
        changeVolume(volume - 0.1);
        break;
      case "m":
      case "M":
        event.preventDefault();
        toggleMute();
        break;
      case "c":
      case "C":
        if (film.captionsUrl) {
          event.preventDefault();
          setCaptionsOn((prev) => !prev);
        }
        break;
      case "f":
      case "F":
        if (fullscreenAvailable) {
          event.preventDefault();
          toggleFullscreen();
        }
        break;
      case "Escape":
        if (chaptersOpen || qualityMenuOpen) {
          event.stopPropagation();
          setChaptersOpen(false);
          setQualityMenuOpen(false);
        }
        break;
      default:
        break;
    }
  };

  const progressRatio =
    duration > 0 ? Math.min(1, Math.max(0, time / duration)) : 0;
  const durationLabel = formatDuration(duration);
  const spokenPosition = activeChapter
    ? `${formatTimecode(time)} of ${formatTimecode(duration)} · ${activeChapter.chapter.number} ${activeChapter.chapter.title}`
    : `${formatTimecode(time)} of ${formatTimecode(duration)}`;

  const segments: readonly CinemaChapter[] = useMemo(() => {
    if (film.chapters.length > 0) return film.chapters;
    return [
      {
        id: "full",
        number: "01",
        title: film.title,
        start: 0,
        end: Math.max(1, duration),
      },
    ];
  }, [film.chapters, film.title, duration]);

  const controlsHidden =
    hasStarted &&
    playing &&
    !chromeAwake &&
    !ended &&
    !streamError &&
    !chaptersOpen &&
    !qualityMenuOpen;

  const lazyVideoAttr = belowFold
    ? ({ loading: "lazy" } as Record<string, string>)
    : {};

  const clampedLensPct = Math.min(90, Math.max(10, hoverRatio * 100));

  return (
    <div
      ref={shellRef}
      tabIndex={0}
      aria-label={`${film.title} cinema player`}
      data-cinema-surface={film.surface}
      data-cinema-state={
        !hasStarted
          ? "curtain"
          : ended
            ? "ended"
            : playing
              ? "playing"
              : "paused"
      }
      data-chrome={controlsHidden ? "hidden" : "visible"}
      className={`cinema-player ${wide ? "cinema-player--wide" : ""} ${className}`.trim()}
      onPointerMove={wakeChrome}
      onFocus={wakeChrome}
      onKeyDown={handleKeyDown}
    >
      <div
        className="cinema-stage"
        style={{ aspectRatio: `${film.width} / ${film.height}` }}
        onClick={(event) => {
          if (
            (event.target as HTMLElement).closest(
              "button, a, input, .cinema-deck, .cinema-drawer, .cinema-quality-popover",
            )
          ) {
            return;
          }
          if (chaptersOpen || qualityMenuOpen) {
            setChaptersOpen(false);
            setQualityMenuOpen(false);
            return;
          }
          togglePlay(true);
        }}
      >
        {!hasStarted && (
          <img
            src={film.posterUrl}
            alt={film.posterAlt}
            width={film.width}
            height={film.height}
            loading={belowFold ? "lazy" : undefined}
            decoding="async"
            className="cinema-poster"
          />
        )}

        {hasStarted && (
          <video
            ref={videoRef}
            key={streamUrl}
            src={streamUrl}
            poster={film.posterUrl}
            width={film.width}
            height={film.height}
            playsInline
            muted={muted}
            preload="metadata"
            className="cinema-video"
            {...lazyVideoAttr}
            onPlay={() => {
              setPlaying(true);
              setEnded(false);
              setStreamError(false);
            }}
            onPause={() => setPlaying(false)}
            onProgress={(event) => {
              const v = event.currentTarget;
              if (v.buffered && v.buffered.length > 0) {
                setBufferedEnd(v.buffered.end(v.buffered.length - 1));
              }
            }}
            onLoadedMetadata={(event) => {
              const v = event.currentTarget;
              if (Number.isFinite(v.duration) && v.duration > 0) {
                setDuration(v.duration);
              }
              const pending = pendingSeekRef.current;
              if (pending) {
                pendingSeekRef.current = null;
                if (pending.seconds > 0) {
                  v.currentTime = Math.max(
                    0,
                    Math.min(v.duration || duration, pending.seconds),
                  );
                  setTime(v.currentTime);
                }
                if (pending.play) {
                  void v.play().catch(() => setPlaying(false));
                }
              }
            }}
            onTimeUpdate={(event) => {
              const v = event.currentTarget;
              const current = v.currentTime;
              setTime(current);
              if (v.buffered && v.buffered.length > 0) {
                setBufferedEnd(v.buffered.end(v.buffered.length - 1));
              }
              if (Math.abs(current - lastReportedRef.current) >= 0.25) {
                lastReportedRef.current = current;
                onTimeUpdate?.(current);
              }
            }}
            onEnded={() => {
              setPlaying(false);
              setEnded(true);
              setChromeAwake(true);
              onTimeUpdate?.(duration);
            }}
            onError={() => {
              setPlaying(false);
              setStreamError(true);
              setChromeAwake(true);
            }}
          >
            {film.captionsUrl && (
              <track
                kind="captions"
                srcLang="en"
                label="English"
                src={film.captionsUrl}
              />
            )}
            {film.chaptersVttUrl && (
              <track
                kind="chapters"
                srcLang="en"
                label="Chapters"
                src={film.chaptersVttUrl}
              />
            )}
          </video>
        )}

        {/* Top ambient watermark bar (auto-hides during playback) */}
        {!ended && !streamError && (
          <div className="cinema-topbar" aria-hidden="true">
            <div className="cinema-topbar-brand">
              <CinemaEmblem surface={film.surface} />
              <span className="cinema-topbar-kicker">
                {film.kind}
                {film.chapters.length > 0
                  ? ` · ${film.chapters.length} chapters`
                  : ""}
              </span>
            </div>
            <span className="cinema-topbar-badge">HD · First-party</span>
          </div>
        )}

        {/* Pre-screening editorial poster curtain */}
        {!hasStarted && !streamError && (
          <div className="cinema-curtain">
            <button
              type="button"
              className="cinema-medallion"
              onClick={(event) => {
                event.stopPropagation();
                startOrResume(0);
              }}
              aria-label={`Play ${film.title} (${durationLabel})`}
            >
              <span className="cinema-medallion-ring" aria-hidden="true">
                <Play className="cinema-medallion-icon fill-current" />
              </span>
            </button>

            <div className="cinema-curtain-foot" aria-hidden="true">
              <div className="cinema-curtain-meta">
                <span className="cinema-curtain-pill">
                  <Play className="h-3 w-3 fill-current" />
                  <span>Play · {durationLabel}</span>
                </span>
                {film.captionsUrl && (
                  <span className="cinema-curtain-tag">Subtitles</span>
                )}
                <span className="cinema-curtain-tag">No tracking</span>
              </div>
            </div>
          </div>
        )}

        {/* Tactile micro-HUD feedback */}
        {hudLabel && (
          <div className="cinema-hud" aria-hidden="true">
            <span>{hudLabel}</span>
          </div>
        )}

        {/* Custom Criterion-grade Source Serif 4 subtitle overlay */}
        {hasStarted && captionsOn && activeCue && !ended && (
          <div className="cinema-subtitle-stage" aria-live="off">
            <p className="cinema-subtitle-pill">{activeCue.text}</p>
          </div>
        )}

        {/* In-frame translucent Chapter Drawer (works in Fullscreen & Theater Modal!) */}
        {chaptersOpen && film.chapters.length > 0 && (
          <div
            className="cinema-drawer"
            role="region"
            aria-label="Film chapters"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cinema-drawer-head">
              <span className="cinema-drawer-label">
                Chapters · {film.chapters.length}
              </span>
              <button
                type="button"
                className="cinema-drawer-close"
                onClick={() => setChaptersOpen(false)}
                aria-label="Close chapters"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <ol ref={drawerListRef} className="cinema-drawer-list">
              {film.chapters.map((ch) => {
                const current = activeChapter?.chapter.id === ch.id;
                return (
                  <li key={ch.id}>
                    <button
                      type="button"
                      aria-current={current ? "step" : undefined}
                      className="cinema-drawer-item"
                      onClick={() => startOrResume(ch.start)}
                    >
                      <span className="cinema-drawer-num">{ch.number}</span>
                      <span className="cinema-drawer-body">
                        <span className="cinema-drawer-title">{ch.title}</span>
                        {ch.subtitle && (
                          <span className="cinema-drawer-sub">
                            {ch.subtitle}
                          </span>
                        )}
                      </span>
                      <span className="cinema-drawer-time">
                        {formatTimecode(ch.start)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {/* Law L2: Natural completion — finite ending, zero autoplay-next or recommendation feed */}
        {ended && !streamError && (
          <div
            className="cinema-completion"
            role="region"
            aria-label="Film completed"
          >
            <div className="cinema-completion-card">
              <div className="cinema-completion-brand">
                <CinemaEmblem surface={film.surface} />
                <p className="cinema-completion-eyebrow">End of film</p>
              </div>
              <p className="cinema-completion-title">{film.title}</p>
              <p className="cinema-completion-lead">{film.lead}</p>
              <div className="cinema-completion-actions">
                {film.nextActions.map((action) => (
                  <Link
                    key={action.to + action.label}
                    to={action.to}
                    className={
                      action.primary
                        ? "cinema-completion-link cinema-completion-link--primary"
                        : "cinema-completion-link"
                    }
                  >
                    {action.label}
                  </Link>
                ))}
                <button
                  type="button"
                  className="cinema-completion-replay"
                  onClick={restart}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Replay from 0:00</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {streamError && (
          <div className="cinema-fallback" role="status">
            <div className="cinema-completion-card">
              <p className="cinema-completion-eyebrow">Stream unavailable</p>
              <p className="cinema-fallback-copy">
                This film’s streaming master could not be reached from{" "}
                <code>media.dotheory.org</code> right now. Its chapters, cited
                sources, and transcript remain available below.
              </p>
              <div className="cinema-completion-actions">
                <button
                  type="button"
                  className="cinema-completion-replay"
                  onClick={() => startOrResume(time)}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Try again</span>
                </button>
                {film.youtubeUrl && (
                  <a
                    href={film.youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cinema-completion-link"
                  >
                    <span>Watch on @dotheory (YouTube)</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Floating Obsidian-Glass Control Deck */}
        <div
          className="cinema-deck"
          onClick={(event) => event.stopPropagation()}
        >
          {/* Chapter-Segmented Scrubber with Hover Timecode & Chapter Lens */}
          <div
            ref={scrubberRef}
            className="cinema-scrubber"
            onPointerMove={handleScrubberPointerMove}
            onPointerLeave={() => setHoverTime(null)}
          >
            {hoverTime !== null && (
              <div
                className="cinema-hover-lens"
                style={{ left: `${clampedLensPct}%` }}
                aria-hidden="true"
              >
                {hoverChapter && film.chapters.length > 0 && (
                  <span className="cinema-hover-chapter">
                    {hoverChapter.chapter.number} · {hoverChapter.chapter.title}
                  </span>
                )}
                <span className="cinema-hover-time">
                  {formatTimecode(hoverTime)}
                </span>
              </div>
            )}

            <div className="cinema-segments" aria-hidden="true">
              {segments.map((seg) => {
                const segSpan = Math.max(0.1, seg.end - seg.start);
                const weight = segSpan / Math.max(1, duration);
                const watched =
                  time <= seg.start
                    ? 0
                    : time >= seg.end
                      ? 1
                      : (time - seg.start) / segSpan;
                const buffered =
                  bufferedEnd <= seg.start
                    ? 0
                    : bufferedEnd >= seg.end
                      ? 1
                      : (bufferedEnd - seg.start) / segSpan;
                const hovered =
                  hoverTime !== null &&
                  hoverTime >= seg.start &&
                  hoverTime <= seg.end;

                return (
                  <div
                    key={seg.id}
                    data-hovered={hovered || undefined}
                    className="cinema-segment"
                    style={{ flexGrow: weight, flexBasis: 0 }}
                  >
                    <div
                      className="cinema-segment-buffer"
                      style={{ width: `${buffered * 100}%` }}
                    />
                    <div
                      className="cinema-segment-fill"
                      style={{ width: `${watched * 100}%` }}
                    />
                  </div>
                );
              })}

              <span
                className="cinema-playhead"
                style={{ left: `${progressRatio * 100}%` }}
              />
            </div>

            <input
              type="range"
              min={0}
              max={Math.max(1, duration)}
              step={0.25}
              value={Math.min(duration, time)}
              aria-label="Seek timeline in seconds"
              aria-valuetext={spokenPosition}
              className="cinema-slider"
              onChange={(event) => seekTo(Number(event.target.value))}
            />
          </div>

          {/* Transport Bar */}
          <div className="cinema-bar">
            <div className="cinema-bar-left">
              <button
                type="button"
                className="cinema-btn cinema-btn--play"
                onClick={() => togglePlay(false)}
                aria-label={playing ? "Pause film" : "Play film"}
              >
                {playing ? (
                  <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                )}
              </button>

              {film.chapters.length > 0 && (
                <>
                  <button
                    type="button"
                    className="cinema-btn cinema-btn--icon"
                    onClick={previousChapter}
                    aria-label="Previous chapter"
                    title="Previous chapter"
                  >
                    <SkipBack className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="cinema-btn cinema-btn--icon"
                    onClick={nextChapter}
                    disabled={
                      !activeChapter ||
                      activeChapter.index >= film.chapters.length - 1
                    }
                    aria-label="Next chapter"
                    title="Next chapter"
                  >
                    <SkipForward className="h-4 w-4" aria-hidden="true" />
                  </button>
                </>
              )}

              <button
                type="button"
                className="cinema-btn cinema-btn--icon"
                onClick={restart}
                aria-label="Restart film from 0:00"
                title="Restart from 0:00"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              {/* Expandable Volume Fader */}
              <div className="cinema-volume-group">
                <button
                  type="button"
                  className="cinema-btn cinema-btn--icon"
                  onClick={toggleMute}
                  aria-pressed={muted}
                  aria-label={muted ? "Unmute sound" : "Mute sound"}
                  title={muted ? "Unmute (M)" : "Mute (M)"}
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="h-4 w-4" aria-hidden="true" />
                  ) : volume < 0.5 ? (
                    <Volume1 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
                <div className="cinema-volume-fader">
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={muted ? 0 : volume}
                    aria-label="Volume"
                    className="cinema-volume-input"
                    onChange={(event) =>
                      changeVolume(Number(event.target.value))
                    }
                  />
                </div>
              </div>

              <span className="cinema-timecode" aria-live="off">
                <span className="cinema-timecode-now">
                  {formatTimecode(time)}
                </span>
                <span className="cinema-timecode-sep" aria-hidden="true">
                  /
                </span>
                <span>{formatTimecode(duration)}</span>
              </span>

              {activeChapter && film.chapters.length > 0 && (
                <button
                  type="button"
                  aria-expanded={chaptersOpen}
                  className="cinema-chapter-pill"
                  onClick={() => {
                    setQualityMenuOpen(false);
                    setChaptersOpen((prev) => !prev);
                  }}
                  title="Browse chapters"
                >
                  <span className="cinema-chapter-pill-num">
                    {activeChapter.chapter.number}
                  </span>
                  <span className="cinema-chapter-pill-title">
                    {activeChapter.chapter.title}
                  </span>
                  <ChevronUp
                    className="h-3.5 w-3.5 cinema-chapter-pill-chevron"
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>

            <div className="cinema-bar-right">
              {film.captionsUrl && (
                <button
                  type="button"
                  className="cinema-btn cinema-btn--icon"
                  onClick={() => setCaptionsOn((prev) => !prev)}
                  aria-pressed={captionsOn}
                  aria-label="Subtitles"
                  title={captionsOn ? "Hide subtitles (C)" : "Show subtitles (C)"}
                >
                  <Captions className="h-4 w-4" aria-hidden="true" />
                </button>
              )}

              {film.chapters.length > 0 && (
                <button
                  type="button"
                  className="cinema-btn cinema-btn--icon"
                  onClick={() => {
                    setQualityMenuOpen(false);
                    setChaptersOpen((prev) => !prev);
                  }}
                  aria-pressed={chaptersOpen}
                  aria-label="Chapters"
                  title="Chapters"
                >
                  <ListVideo className="h-4 w-4" aria-hidden="true" />
                </button>
              )}

              {/* Resolution Popover */}
              <div className="cinema-quality-wrap">
                <button
                  type="button"
                  aria-expanded={qualityMenuOpen}
                  className="cinema-btn cinema-btn--pill"
                  onClick={() => {
                    setChaptersOpen(false);
                    setQualityMenuOpen((prev) => !prev);
                  }}
                  aria-label={`Video quality: ${quality === "auto" ? "Auto HD" : quality}`}
                  title="Stream resolution"
                >
                  <span className="cinema-quality-dot" aria-hidden="true" />
                  <span>{quality === "auto" ? "Auto" : quality}</span>
                </button>

                {qualityMenuOpen && (
                  <div
                    className="cinema-quality-popover"
                    role="menu"
                    aria-label="Stream resolution"
                  >
                    {(
                      [
                        ["auto", "Auto · Adaptive"],
                        ["1080p", "1080p · Full HD"],
                        ["720p", "720p · Data saver"],
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        role="menuitemradio"
                        aria-checked={quality === value}
                        className="cinema-quality-option"
                        onClick={() => selectQuality(value)}
                      >
                        <span>{label}</span>
                        {quality === value && (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {onToggleWide && !isFullscreen && (
                <button
                  type="button"
                  className="cinema-btn cinema-btn--icon cinema-btn--wide-toggle"
                  onClick={onToggleWide}
                  aria-pressed={Boolean(wide)}
                  aria-label={wide ? "Standard width" : "Cinema width"}
                  title={wide ? "Standard width" : "Cinema width"}
                >
                  <RectangleHorizontal className="h-4 w-4" aria-hidden="true" />
                </button>
              )}

              {fullscreenAvailable && (
                <button
                  type="button"
                  className="cinema-btn cinema-btn--icon"
                  onClick={toggleFullscreen}
                  aria-label={
                    isFullscreen ? "Exit fullscreen" : "Enter fullscreen"
                  }
                  title={
                    isFullscreen ? "Exit fullscreen (F)" : "Fullscreen (F)"
                  }
                >
                  {isFullscreen ? (
                    <Minimize2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Maximize2 className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
