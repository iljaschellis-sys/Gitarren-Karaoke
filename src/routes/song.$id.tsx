import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Check,
  Copy,
  Heart,
  MonitorPlay,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Smartphone,
  Tv,
  WifiOff,
  X,
} from "lucide-react";
import { QrCode } from "@/components/qr-code";
import { SongCard } from "@/components/song-card";
import { LangSwitch } from "@/components/lang-switch";
import { ThemeSwitch } from "@/components/theme-switch";
import { localizeAge, useI18n } from "@/lib/i18n";
import {
  findTrack,
  formatDuration,
  formatViews,
  relatedTracks,
  tvSearchPhrase,
} from "@/lib/catalog";
import { touchRecent, useLibrary } from "@/lib/library";
import { useLiveCatalog, useNetworkOnline, useVideoFacts } from "@/lib/live-catalog";
import { useTvSpatialNav } from "@/lib/tv-nav";
import {
  copyText,
  embedUrl,
  isFireTvWebView,
  openYouTube,
  seekYouTubeTo,
  sendYouTubeCommand,
  shareYouTube,
  subscribeYouTubeEvents,
  watchUrl,
} from "@/lib/youtube";

export const Route = createFileRoute("/song/$id")({
  validateSearch: (search: Record<string, unknown>) => ({
    tv: search.tv === "1" ? ("1" as const) : undefined,
  }),
  head: ({ params }) => {
    const track = findTrack(params.id);
    const title = track
      ? `${track.artist ? `${track.artist} – ` : ""}${track.song} · Gitarren-Karaoke`
      : "Song nicht gefunden · Gitarren-Karaoke";
    return { meta: [{ title }] };
  },
  component: SongPage,
});

function SongPage() {
  const { id } = Route.useParams();
  const { tv } = Route.useSearch();
  const navigate = useNavigate();
  const live = useLiveCatalog();
  const networkOnline = useNetworkOnline();
  const facts = useVideoFacts(id);
  const track = findTrack(id, live.tracks);
  const dark = tv === "1";
  const [fireTv, setFireTv] = useState(false);
  const tvOnly = dark || fireTv;
  const playlist = live.tracks.filter((item) => item.kind === "song");
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const fsPlayBtnRef = useRef<HTMLButtonElement>(null);
  const hudBarRef = useRef<HTMLDivElement>(null);
  const fullscreenBtnRef = useRef<HTMLButtonElement>(null);
  const currentTimeRef = useRef(0);
  const hudTimerRef = useRef<number | null>(null);
  const titleHintTimerRef = useRef<number | null>(null);
  const skipToHiddenRef = useRef(false);
  const [isPlaying, setIsPlaying] = useState(dark);
  const [isFullscreen, setIsFullscreen] = useState(dark);
  const [hudVisible, setHudVisible] = useState(true);
  const [titleHintVisible, setTitleHintVisible] = useState(false);
  const [help, setHelp] = useState(false);
  const [copied, setCopied] = useState<"phrase" | "link" | "">("");
  const [shareNote, setShareNote] = useState("");
  const [mobile, setMobile] = useState(false);
  const { favs, isFav, toggleFav } = useLibrary();
  const { copy, locale } = useI18n();

  const clearHudTimers = useCallback(() => {
    if (hudTimerRef.current !== null) {
      window.clearTimeout(hudTimerRef.current);
      hudTimerRef.current = null;
    }
    if (titleHintTimerRef.current !== null) {
      window.clearTimeout(titleHintTimerRef.current);
      titleHintTimerRef.current = null;
    }
  }, []);

  const wakeHud = useCallback(
    (focusPlay = false) => {
      setTitleHintVisible(false);
      setHudVisible(true);
      if (hudTimerRef.current !== null) {
        window.clearTimeout(hudTimerRef.current);
        hudTimerRef.current = null;
      }
      if ((isFullscreen || tvOnly) && isPlaying) {
        hudTimerRef.current = window.setTimeout(() => {
          setHudVisible(false);
          const focused = document.activeElement;
          if (focused instanceof HTMLElement && hudBarRef.current?.contains(focused)) {
            focused.blur();
          }
        }, 4000);
      }
      if (focusPlay) {
        window.requestAnimationFrame(() => {
          fsPlayBtnRef.current?.focus({ preventScroll: true });
        });
      }
    },
    [isFullscreen, isPlaying, tvOnly],
  );

  const hideHud = useCallback(() => {
    if (hudTimerRef.current !== null) {
      window.clearTimeout(hudTimerRef.current);
      hudTimerRef.current = null;
    }
    setHudVisible(false);
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && hudBarRef.current?.contains(focused)) {
      focused.blur();
    }
  }, []);

  const flashTitleHint = useCallback(() => {
    setTitleHintVisible(true);
    if (titleHintTimerRef.current !== null) {
      window.clearTimeout(titleHintTimerRef.current);
    }
    titleHintTimerRef.current = window.setTimeout(() => {
      setTitleHintVisible(false);
    }, 2600);
  }, []);

  const exitFullscreenMode = useCallback(() => {
    clearHudTimers();
    setTitleHintVisible(false);
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => undefined);
    }
    if (tvOnly) {
      if (window.history.length > 1) {
        window.history.back();
      } else {
        void navigate({ to: "/tv" });
      }
      return;
    }
    setIsFullscreen(false);
    setHudVisible(true);
    window.requestAnimationFrame(() => {
      if (fullscreenBtnRef.current?.isConnected) {
        fullscreenBtnRef.current.focus({ preventScroll: true });
      }
    });
  }, [clearHudTimers, navigate, tvOnly]);

  const enterFullscreenMode = useCallback(() => {
    if (!isPlaying) {
      setIsPlaying(true);
      sendYouTubeCommand(iframeRef.current, "playVideo");
    }
    setTitleHintVisible(false);
    setHudVisible(true);
    setIsFullscreen(true);
    if (!isFireTvWebView() && stageRef.current?.requestFullscreen) {
      stageRef.current.requestFullscreen().catch(() => {
        setIsFullscreen(true);
      });
    }
    window.requestAnimationFrame(() => {
      fsPlayBtnRef.current?.focus({ preventScroll: true });
    });
  }, [isPlaying]);

  const playRelative = useCallback(
    (delta: 1 | -1, showMenuBar: boolean) => {
      if (playlist.length <= 1) return;
      const index = playlist.findIndex((item) => item.id === id);
      if (index < 0) return;
      const nextTrack = playlist[(index + delta + playlist.length) % playlist.length];
      if (!nextTrack) return;
      currentTimeRef.current = 0;
      skipToHiddenRef.current = !showMenuBar;
      setIsPlaying(true);
      if (showMenuBar) {
        wakeHud(false);
      } else {
        hideHud();
        flashTitleHint();
      }
      void navigate({
        to: "/song/$id",
        params: { id: nextTrack.id },
        search: dark ? { tv: "1" } : { tv: undefined },
        replace: true,
      });
    },
    [dark, flashTitleHint, hideHud, id, navigate, playlist, wakeHud],
  );

  const togglePlayPause = useCallback(() => {
    setIsPlaying((prev) => {
      const next = !prev;
      sendYouTubeCommand(iframeRef.current, next ? "playVideo" : "pauseVideo");
      if (!next) {
        setTitleHintVisible(false);
        setHudVisible(true);
        if (hudTimerRef.current !== null) {
          window.clearTimeout(hudTimerRef.current);
          hudTimerRef.current = null;
        }
      } else {
        wakeHud(false);
      }
      return next;
    });
  }, [wakeHud]);

  const seekBy = useCallback(
    (deltaSeconds: number) => {
      const next = Math.max(0, currentTimeRef.current + deltaSeconds);
      currentTimeRef.current = next;
      seekYouTubeTo(iframeRef.current, next);
      wakeHud(false);
    },
    [wakeHud],
  );

  useTvSpatialNav(
    dark,
    isFullscreen || tvOnly ? stageRef : rootRef,
    isFullscreen || tvOnly ? exitFullscreenMode : undefined,
  );

  useEffect(() => {
    currentTimeRef.current = 0;
    const hideNext = skipToHiddenRef.current;
    skipToHiddenRef.current = false;
    setIsFullscreen(tvOnly);
    setIsPlaying(tvOnly);
    if (hideNext) {
      setHudVisible(false);
    } else {
      setHudVisible(true);
      if (tvOnly) {
        window.requestAnimationFrame(() => {
          fsPlayBtnRef.current?.focus({ preventScroll: true });
        });
      }
    }
  }, [id, tvOnly]);

  useEffect(() => {
    function onFullscreenChange() {
      if (!document.fullscreenElement && !isFireTvWebView() && !tvOnly) {
        setIsFullscreen(false);
      }
    }
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, [tvOnly]);

  useEffect(() => {
    const activePlayer = isFullscreen || tvOnly;
    if (!activePlayer) {
      clearHudTimers();
      setHudVisible(true);
      return;
    }

    if (hudVisible && isPlaying) {
      if (hudTimerRef.current !== null) window.clearTimeout(hudTimerRef.current);
      hudTimerRef.current = window.setTimeout(() => {
        setHudVisible(false);
        const focused = document.activeElement;
        if (focused instanceof HTMLElement && hudBarRef.current?.contains(focused)) {
          focused.blur();
        }
      }, 4000);
    } else if (!isPlaying) {
      setHudVisible(true);
      if (hudTimerRef.current !== null) {
        window.clearTimeout(hudTimerRef.current);
        hudTimerRef.current = null;
      }
    }

    function onPointerActivity() {
      wakeHud(false);
    }

    function onKeyDownCapture(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        exitFullscreenMode();
        return;
      }

      if (!hudVisible) {
        if (event.key === "ArrowRight") {
          event.preventDefault();
          playRelative(1, false);
          return;
        }
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          playRelative(-1, false);
          return;
        }
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          wakeHud(true);
          return;
        }
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          togglePlayPause();
          return;
        }
      } else {
        if (event.key === "ArrowUp") {
          event.preventDefault();
          hideHud();
          return;
        }
        if (event.key === "ArrowLeft" || event.key === "ArrowRight" || event.key === "Enter" || event.key === " ") {
          wakeHud(false);
        }
      }
    }

    window.addEventListener("keydown", onKeyDownCapture, true);
    window.addEventListener("pointerdown", onPointerActivity, true);
    window.addEventListener("mousemove", onPointerActivity, true);
    return () => {
      window.removeEventListener("keydown", onKeyDownCapture, true);
      window.removeEventListener("pointerdown", onPointerActivity, true);
      window.removeEventListener("mousemove", onPointerActivity, true);
      if (hudTimerRef.current !== null) {
        window.clearTimeout(hudTimerRef.current);
        hudTimerRef.current = null;
      }
    };
  }, [clearHudTimers, exitFullscreenMode, hideHud, hudVisible, isFullscreen, isPlaying, playRelative, togglePlayPause, tvOnly, wakeHud]);

  useEffect(() => {
    window.__tvHandleBack = () => {
      if (isFullscreen || tvOnly) {
        exitFullscreenMode();
        return true;
      }
      return false;
    };
    return () => {
      delete window.__tvHandleBack;
    };
  }, [exitFullscreenMode, isFullscreen, tvOnly]);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (typeof event.data !== "string" || !event.origin.includes("youtube")) return;
      try {
        const parsed = JSON.parse(event.data) as {
          event?: string;
          info?: number | { currentTime?: number; playerState?: number };
        };
        if (parsed.event === "onStateChange" && typeof parsed.info === "number") {
          if (parsed.info === 1) setIsPlaying(true);
          else if (parsed.info === 2 || parsed.info === 0) setIsPlaying(false);
        } else if (parsed.event === "infoDelivery" && parsed.info && typeof parsed.info === "object") {
          if (typeof parsed.info.currentTime === "number") {
            currentTimeRef.current = parsed.info.currentTime;
          }
          if (typeof parsed.info.playerState === "number") {
            if (parsed.info.playerState === 1) setIsPlaying(true);
            else if (parsed.info.playerState === 2 || parsed.info.playerState === 0) setIsPlaying(false);
          }
        }
      } catch {
        // Ignore non-JSON YouTube messages
      }
    }
    function onMediaKey(event: Event) {
      const detail = (event as CustomEvent<string>).detail;
      if (detail === "play") {
        setIsPlaying(true);
        sendYouTubeCommand(iframeRef.current, "playVideo");
        wakeHud(false);
      } else if (detail === "pause") {
        setIsPlaying(false);
        sendYouTubeCommand(iframeRef.current, "pauseVideo");
        wakeHud(false);
      } else if (detail === "rewind") {
        seekBy(-10);
      } else if (detail === "forward") {
        seekBy(10);
      } else {
        togglePlayPause();
      }
    }
    window.addEventListener("message", onMessage);
    window.addEventListener("tv-media-key", onMediaKey);
    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener("tv-media-key", onMediaKey);
    };
  }, [seekBy, togglePlayPause, wakeHud]);

  useEffect(() => {
    if (track) touchRecent(track.id);
  }, [track]);

  useEffect(() => {
    setMobile(/Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
    setFireTv(isFireTvWebView());
  }, []);

  useEffect(() => {
    if (!track) {
      document.title = live.settled ? copy.notFoundTitle : copy.searchingSong;
      return;
    }
    const name = `${track.artist ? `${track.artist} – ` : ""}${track.song}`;
    document.title = `${name} · ${copy.appName}`;
  }, [track, live.settled, copy]);

  if (!track) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center gap-4 px-6 text-center bg-paper text-ink dark:bg-night dark:text-cream">
        <div className="flex items-center gap-2">
          <ThemeSwitch />
          <LangSwitch />
        </div>
        <h1 className="font-display text-4xl">{live.settled ? copy.notFoundTitle : copy.searchingSong}</h1>
        <p className="text-muted dark:text-cream/70">{live.settled ? copy.notFoundText : copy.searchingSongText}</p>
        <Link to="/" className="inline-flex h-12 items-center rounded-full bg-wood px-5 font-medium text-cream">
          {copy.backSearch}
        </Link>
      </main>
    );
  }

  const phrase = tvSearchPhrase(track);
  const related = relatedTracks(track, live.tracks);
  const youtube = watchUrl(track.id);
  const views = facts && facts.views > 0 ? facts.views : track.views;
  const when = localizeAge(facts?.published || track.age, locale);

  async function onShare() {
    const result = await shareYouTube(track!.id, track!.song);
    if (result === "copied") setShareNote(copy.linkCopied);
    else if (result === "failed") setShareNote(copy.linkFailed);
    else setShareNote("");
  }

  async function onCopy(kind: "phrase" | "link", value: string) {
    const ok = await copyText(value);
    if (!ok) return;
    setCopied(kind);
    window.setTimeout(() => setCopied(""), 1600);
  }

  if (tvOnly) {
    return (
      <div
        ref={stageRef}
        data-tv-root="true"
        className="fixed inset-0 z-50 flex h-screen w-screen flex-col bg-black text-cream"
      >
        <div className="relative h-full min-h-0 w-full flex-1 bg-transparent">
          <iframe
            ref={iframeRef}
            key={track.id}
            className="block h-full w-full border-0"
            src={embedUrl(track.id, { autoplay: true, jsApi: true })}
            title={track.song}
            onLoad={() => subscribeYouTubeEvents(iframeRef.current)}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>

        {titleHintVisible && !hudVisible ? (
          <div className="pointer-events-none absolute top-8 left-8 z-20 max-w-2xl rounded-2xl border border-cream/20 bg-night/90 px-5 py-3 sm:top-10 sm:left-14">
            <p className="truncate text-xs font-semibold text-gold">{track.artist || copy.classic}</p>
            <p className="truncate font-display text-lg text-cream sm:text-xl">{track.song}</p>
          </div>
        ) : null}

        <div
          ref={hudBarRef}
          aria-hidden={!hudVisible && isPlaying}
          className={`absolute inset-x-0 bottom-0 z-20 flex flex-wrap items-center gap-2.5 bg-gradient-to-t from-black/95 via-black/80 to-transparent px-8 pt-14 pb-8 transition-opacity duration-200 sm:px-14 sm:pb-10 ${
            hudVisible || !isPlaying ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
          }`}
        >
          <div className="min-w-0 flex-1 pr-2">
            <p className="truncate text-xs font-semibold text-gold">{track.artist || copy.classic}</p>
            <p className="truncate font-display text-lg leading-snug text-cream sm:text-xl">{track.song}</p>
          </div>
          {playlist.length > 1 ? (
            <button
              type="button"
              aria-label={copy.prevSong}
              onClick={() => playRelative(-1, true)}
              className="flex size-11 items-center justify-center rounded-full border border-cream/25 bg-night/90 text-cream"
            >
              <SkipBack className="size-4" />
            </button>
          ) : null}
          <button
            type="button"
            aria-label={copy.rewind10}
            onClick={() => seekBy(-10)}
            className="inline-flex h-11 items-center gap-1.5 rounded-full border border-cream/25 bg-night/90 px-3 text-sm font-medium text-cream"
          >
            <RotateCcw className="size-4" />
            <span>{copy.rewind10}</span>
          </button>
          <button
            ref={fsPlayBtnRef}
            type="button"
            aria-label={isPlaying ? copy.pause : copy.play}
            onClick={togglePlayPause}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-wood px-4 text-sm font-medium text-cream transition-colors hover:bg-wood-deep"
          >
            {isPlaying ? <Pause className="size-4" /> : <Play className="size-4" />}
            <span>{isPlaying ? copy.pause : copy.play}</span>
          </button>
          <button
            type="button"
            aria-label={copy.forward10}
            onClick={() => seekBy(10)}
            className="inline-flex h-11 items-center gap-1.5 rounded-full border border-cream/25 bg-night/90 px-3 text-sm font-medium text-cream"
          >
            <RotateCw className="size-4" />
            <span>{copy.forward10}</span>
          </button>
          {playlist.length > 1 ? (
            <button
              type="button"
              aria-label={copy.nextSong}
              onClick={() => playRelative(1, true)}
              className="flex size-11 items-center justify-center rounded-full border border-cream/25 bg-night/90 text-cream"
            >
              <SkipForward className="size-4" />
            </button>
          ) : null}
          <button
            type="button"
            aria-pressed={isFav(track.id)}
            aria-label={isFav(track.id) ? copy.removeFav : copy.addFav}
            onClick={() => {
              toggleFav(track.id);
              wakeHud(false);
            }}
            className={`flex size-11 items-center justify-center rounded-full border border-cream/25 bg-night/90 ${
              isFav(track.id) ? "text-gold" : "text-cream"
            }`}
          >
            <Heart className="size-5" fill={isFav(track.id) ? "currentColor" : "none"} />
          </button>
          <button
            type="button"
            aria-label={copy.closePlayer}
            onClick={exitFullscreenMode}
            className="flex size-11 items-center justify-center rounded-full border border-cream/25 bg-night/90 text-cream"
          >
            <X className="size-5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      data-tv-root={dark ? "true" : undefined}
      className={dark ? "min-h-screen bg-night text-cream" : "min-h-screen bg-paper text-ink dark:bg-night dark:text-cream"}
    >
      <main
        className={
          dark
            ? "mx-auto flex max-w-6xl flex-col gap-6 px-8 py-7 sm:px-14 sm:py-10"
            : "mx-auto flex max-w-5xl flex-col gap-6 px-4 py-5"
        }
      >
        {!networkOnline ? (
          <div
            role="status"
            aria-live="polite"
            className={`flex items-center gap-3 rounded-2xl border px-4 py-3 ${
              dark
                ? "border-gold/60 bg-panel text-base text-cream"
                : "border-wood/40 bg-cream text-sm text-ink dark:border-gold/50 dark:bg-panel dark:text-cream"
            }`}
          >
            <WifiOff className={`size-5 shrink-0 ${dark ? "text-gold" : "text-wood dark:text-gold"}`} />
            <p>{copy.offlineBanner}</p>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to={dark ? "/tv" : "/"}
            className={`inline-flex h-11 w-fit items-center gap-2 rounded-full px-3 text-sm font-medium ${
              dark ? "text-cream" : "text-ink dark:text-cream"
            }`}
          >
            <ArrowLeft className="size-4" />
            {dark ? copy.backTv : copy.backSearch}
          </Link>
          <div className="flex items-center gap-2">
            {!dark ? <ThemeSwitch /> : null}
            <LangSwitch tone={dark ? "dark" : "light"} />
          </div>
        </div>

        <div
          ref={stageRef}
          className={
            isFullscreen
              ? "fixed inset-0 z-50 flex h-screen w-screen flex-col bg-black text-cream"
              : dark
                ? "relative bg-transparent"
                : "relative overflow-hidden rounded-2xl bg-night"
          }
        >
          <div className={isFullscreen ? "relative h-full min-h-0 w-full flex-1 bg-transparent" : "bg-transparent"}>
            <iframe
              ref={iframeRef}
              key={track.id}
              className={isFullscreen ? "block h-full w-full border-0" : "block aspect-video w-full border-0"}
              src={embedUrl(track.id, { autoplay: isFullscreen, jsApi: true })}
              title={track.song}
              onLoad={() => subscribeYouTubeEvents(iframeRef.current)}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
          {isFullscreen && titleHintVisible && !hudVisible ? (
            <div className="pointer-events-none absolute top-8 left-8 z-20 max-w-2xl rounded-2xl border border-cream/20 bg-night/90 px-5 py-3 sm:top-10 sm:left-14">
              <p className="truncate text-xs font-semibold text-gold">{track.artist || copy.classic}</p>
              <p className="truncate font-display text-lg text-cream sm:text-xl">{track.song}</p>
            </div>
          ) : null}
          {isFullscreen && !hudVisible ? (
            <button
              type="button"
              aria-label={copy.nowPlaying}
              onClick={() => wakeHud(true)}
              className="absolute inset-x-0 bottom-0 z-10 h-16 bg-transparent"
            />
          ) : null}
          {isFullscreen ? (
            <div
              ref={hudBarRef}
              aria-hidden={!hudVisible && isPlaying}
              className={`absolute inset-x-0 bottom-0 z-20 flex flex-wrap items-center gap-2.5 bg-gradient-to-t from-black/95 via-black/80 to-transparent px-8 pt-14 pb-8 transition-opacity duration-200 sm:px-14 sm:pb-10 ${
                hudVisible || !isPlaying ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
              }`}
            >
              <div className="min-w-0 flex-1 pr-2">
                <p className="truncate text-xs font-semibold text-gold">{track.artist || copy.classic}</p>
                <p className="truncate font-display text-lg leading-snug text-cream sm:text-xl">{track.song}</p>
              </div>
              {playlist.length > 1 ? (
                <button
                  type="button"
                  aria-label={copy.prevSong}
                  onClick={() => playRelative(-1, true)}
                  className="flex size-11 items-center justify-center rounded-full border border-cream/25 bg-night/90 text-cream"
                >
                  <SkipBack className="size-4" />
                </button>
              ) : null}
              <button
                type="button"
                aria-label={copy.rewind10}
                onClick={() => seekBy(-10)}
                className="inline-flex h-11 items-center gap-1.5 rounded-full border border-cream/25 bg-night/90 px-3 text-sm font-medium text-cream"
              >
                <RotateCcw className="size-4" />
                <span>{copy.rewind10}</span>
              </button>
              <button
                ref={fsPlayBtnRef}
                type="button"
                aria-label={isPlaying ? copy.pause : copy.play}
                onClick={togglePlayPause}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-wood px-4 text-sm font-medium text-cream transition-colors hover:bg-wood-deep"
              >
                {isPlaying ? <Pause className="size-4" /> : <Play className="size-4" />}
                <span>{isPlaying ? copy.pause : copy.play}</span>
              </button>
              <button
                type="button"
                aria-label={copy.forward10}
                onClick={() => seekBy(10)}
                className="inline-flex h-11 items-center gap-1.5 rounded-full border border-cream/25 bg-night/90 px-3 text-sm font-medium text-cream"
              >
                <RotateCw className="size-4" />
                <span>{copy.forward10}</span>
              </button>
              {playlist.length > 1 ? (
                <button
                  type="button"
                  aria-label={copy.nextSong}
                  onClick={() => playRelative(1, true)}
                  className="flex size-11 items-center justify-center rounded-full border border-cream/25 bg-night/90 text-cream"
                >
                  <SkipForward className="size-4" />
                </button>
              ) : null}
              <button
                type="button"
                aria-pressed={isFav(track.id)}
                aria-label={isFav(track.id) ? copy.removeFav : copy.addFav}
                onClick={() => {
                  toggleFav(track.id);
                  wakeHud(false);
                }}
                className={`flex size-11 items-center justify-center rounded-full border border-cream/25 bg-night/90 ${
                  isFav(track.id) ? "text-gold" : "text-cream"
                }`}
              >
                <Heart className="size-5" fill={isFav(track.id) ? "currentColor" : "none"} />
              </button>
              <button
                type="button"
                aria-label={copy.closePlayer}
                onClick={exitFullscreenMode}
                className="flex size-11 items-center justify-center rounded-full border border-cream/25 bg-night/90 text-cream"
              >
                <X className="size-5" />
              </button>
            </div>
          ) : null}
        </div>
        <p className={`-mt-3 text-xs ${dark ? "text-cream/70" : "text-muted dark:text-cream/70"}`}>{copy.viewHint}</p>

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className={`text-sm font-semibold ${dark ? "text-gold" : "text-wood dark:text-gold"}`}>
              {track.artist || copy.classic}
              {track.kind === "short" ? " · Short" : ""}
            </p>
            <h1 className={`font-display text-4xl italic sm:text-5xl ${dark ? "text-cream" : "text-ink dark:text-cream"}`}>
              {track.song}
            </h1>
            <p className={`mt-2 text-sm tabular-nums ${dark ? "text-cream/70" : "text-muted dark:text-cream/70"}`}>
              {formatDuration(track.seconds)} · {formatViews(views, locale)}
              {when ? ` · ${when}` : ""}
              {facts?.owner ? ` · ${facts.owner}` : ""}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={togglePlayPause}
              className="inline-flex h-12 items-center gap-2 rounded-full bg-wood px-4 text-sm font-medium text-cream transition-colors hover:bg-wood-deep"
            >
              {isPlaying ? <Pause className="size-4" /> : <Play className="size-4" />}
              <span>{isPlaying ? copy.pause : copy.play}</span>
            </button>
            <button
              type="button"
              aria-pressed={isFav(track.id)}
              aria-label={isFav(track.id) ? copy.removeFav : copy.addFav}
              onClick={() => toggleFav(track.id)}
              className={`flex size-12 shrink-0 items-center justify-center rounded-full border ${
                dark ? "border-cream/20" : "border-line bg-cream dark:border-cream/20 dark:bg-panel"
              } ${isFav(track.id) ? "text-wood dark:text-gold" : dark ? "text-cream" : "text-ink dark:text-cream"}`}
            >
              <Heart className="size-5" fill={isFav(track.id) ? "currentColor" : "none"} />
            </button>
          </div>
        </div>

        <div className={fireTv ? "grid gap-3 md:grid-cols-2" : "grid gap-3 md:grid-cols-3"}>
          <Action
            buttonRef={fullscreenBtnRef}
            dark={dark}
            primary
            icon={<MonitorPlay className="size-5" />}
            title={copy.fullscreen}
            text={dark ? copy.playHereTv : copy.playHereDesk}
            onClick={enterFullscreenMode}
          />
          {!fireTv ? (
            <Action
              dark={dark}
              icon={<Smartphone className="size-5" />}
              title={mobile ? copy.ytApp : copy.openYoutube}
              text={mobile ? copy.ytAppText : copy.openYoutubeText}
              onClick={() => openYouTube(track.id)}
            />
          ) : null}
          <Action
            dark={dark}
            icon={<Tv className="size-5" />}
            title={copy.toTv}
            text={copy.toTvText}
            onClick={() => setHelp((value) => !value)}
          />
        </div>

        {help ? (
          <section className={`grid gap-5 rounded-2xl border p-4 sm:grid-cols-[12rem_1fr] sm:p-5 ${dark ? "border-cream/15 bg-panel" : "border-line bg-cream dark:border-cream/15 dark:bg-panel"}`}>
            <QrCode value={youtube} label={copy.qrLabel(track.song)} />
            <div className="flex flex-col gap-4">
              <div>
                <h2 className="font-display text-2xl">{copy.howToTv}</h2>
                <ol className={`mt-2 list-decimal space-y-1 pl-5 text-sm ${dark ? "text-cream/80" : "text-muted dark:text-cream/80"}`}>
                  <li>{copy.step1}</li>
                  <li>{copy.step2}</li>
                  <li>{copy.step3}</li>
                </ol>
              </div>
              <div className="flex flex-col gap-2">
                <p className="text-sm font-medium">{copy.searchPhrase}</p>
                <p className={`rounded-xl px-3 py-2 text-sm ${dark ? "bg-night" : "bg-paper dark:bg-night"}`}>{phrase}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onCopy("phrase", phrase)}
                    className={`inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-medium ${dark ? "bg-wood text-cream" : "bg-ink text-cream dark:bg-wood dark:text-cream"}`}
                  >
                    {copied === "phrase" ? <Check className="size-4" /> : <Copy className="size-4" />}
                    {copied === "phrase" ? copy.copied : copy.copyPhrase}
                  </button>
                  <button
                    type="button"
                    onClick={() => onCopy("link", youtube)}
                    className={`inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium ${dark ? "border-cream/20" : "border-line dark:border-cream/20"}`}
                  >
                    {copied === "link" ? <Check className="size-4" /> : <Copy className="size-4" />}
                    {copied === "link" ? copy.copied : copy.ytLink}
                  </button>
                  {!dark ? (
                    <Link
                      to="/tv"
                      className="inline-flex h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium dark:border-cream/20"
                    >
                      <MonitorPlay className="size-4" />
                      {copy.tvMode}
                    </Link>
                  ) : null}
                </div>
              </div>
            </div>
          </section>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onShare}
            className={`inline-flex h-11 items-center rounded-full border px-4 text-sm font-medium ${dark ? "border-cream/20" : "border-line bg-cream dark:border-cream/20 dark:bg-panel"}`}
          >
            {copy.share}
          </button>
          {shareNote ? <p className={`text-sm ${dark ? "text-cream/70" : "text-muted dark:text-cream/70"}`}>{shareNote}</p> : null}
          <p className={`text-sm ${dark ? "text-cream/60" : "text-muted dark:text-cream/60"}`}>
            {copy.openDirect}
          </p>
        </div>

        {related.length > 0 ? (
          <section className="flex flex-col gap-3 pb-8">
            <h2 className="font-display text-2xl">{copy.moreFrom(track.artist)}</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <SongCard key={item.id} track={item} fav={favs.includes(item.id)} onFav={toggleFav} tv={dark} />
              ))}
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}

function Action({
  title,
  text,
  icon,
  onClick,
  dark,
  primary = false,
  buttonRef,
}: {
  title: string;
  text: string;
  icon: ReactNode;
  onClick: () => void;
  dark: boolean;
  primary?: boolean;
  buttonRef?: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      className={`flex min-h-20 flex-col items-start gap-1 rounded-2xl px-4 py-3 text-left ${
        primary
          ? "bg-wood text-cream"
          : dark
            ? "border border-cream/15 bg-panel text-cream"
            : "border border-line bg-cream text-ink dark:border-cream/15 dark:bg-panel dark:text-cream"
      }`}
    >
      <span className="flex items-center gap-2 font-medium">
        {icon}
        {title}
      </span>
      <span className={`text-sm ${primary ? "text-cream/85" : dark ? "text-cream/70" : "text-muted dark:text-cream/70"}`}>{text}</span>
    </button>
  );
}
