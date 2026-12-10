import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  Download,
  ExternalLink,
  Heart,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Search,
  Tv,
  WifiOff,
  X,
} from "lucide-react";
import {
  CHANNEL_URL,
  findTrack,
  groupByArtist,
  queryTracks,
  type BrowseFilters,
  type IndexedTrack,
} from "@/lib/catalog";
import { refreshCatalog, useChannelSearch, useLiveCatalog, useNetworkOnline } from "@/lib/live-catalog";
import { touchRecent, useLibrary } from "@/lib/library";
import { SongRow } from "@/components/song-card";
import { Wordmark } from "@/components/wordmark";
import { LangSwitch } from "@/components/lang-switch";
import { ThemeSwitch } from "@/components/theme-switch";
import { BRAND, formatStamp, useI18n } from "@/lib/i18n";
import { useTvSpatialNav } from "@/lib/tv-nav";
import {
  embedUrl,
  isFireTvWebView,
  openYouTube,
  seekYouTubeTo,
  sendYouTubeCommand,
  subscribeYouTubeEvents,
} from "@/lib/youtube";

export function Browser({
  mode,
  filters,
  onChange,
}: {
  mode: "desk" | "tv";
  filters: BrowseFilters;
  onChange: (next: BrowseFilters) => void;
}) {
  const tv = mode === "tv";
  const live = useLiveCatalog();
  const networkOnline = useNetworkOnline();
  const { copy, locale } = useI18n();
  const { favs, recent, ready, toggleFav, isFav } = useLibrary();
  const [fireTv, setFireTv] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hudVisible, setHudVisible] = useState(true);
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const videoBoxRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const playBtnRef = useRef<HTMLButtonElement>(null);
  const fsPlayBtnRef = useRef<HTMLButtonElement>(null);
  const fullscreenBtnRef = useRef<HTMLButtonElement>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const currentTimeRef = useRef(0);
  const hudTimerRef = useRef<number | null>(null);
  const songTotal = live.tracks.filter((track) => track.kind === "song").length;
  const items = queryTracks(filters, favs, live.tracks);
  const remoteOn =
    filters.kind !== "fav" && !filters.artist && items.length === 0 && filters.q.trim().length >= 3;
  const remote = useChannelSearch(filters.q, remoteOn);
  const remoteTracks = remote.tracks.filter((track) => track.kind === "song");
  const usingRemote = remoteOn && remoteTracks.length > 0;
  const shown = usingRemote ? remoteTracks : items;
  const bandView = filters.view === "bands" && !filters.q.trim() && !usingRemote;
  const grouped = bandView ? groupByArtist(shown, copy.classic, locale) : [];
  const active = activeId ? findTrack(activeId, live.tracks) ?? shown.find((track) => track.id === activeId) : undefined;
  const recentTracks = recent
    .map((id) => findTrack(id, live.tracks))
    .filter((track): track is IndexedTrack => Boolean(track && track.kind === "song"));
  const showRecent = !tv && !active && !filters.q && !filters.artist && filters.kind === "song" && filters.view === "list" && recentTracks.length > 0;
  const favCount = live.tracks.filter((track) => track.kind === "song" && favs.includes(track.id)).length;
  const modeKey = filters.kind === "fav" ? "fav" : filters.view === "bands" ? "bands" : "song";
  const artistLabel = filters.artist
    ? (live.tracks.find((track) => track.artistKey === filters.artist)?.artist ?? filters.artist)
    : "";

  const wakeHud = useCallback(() => {
    setHudVisible(true);
    if (hudTimerRef.current !== null) {
      window.clearTimeout(hudTimerRef.current);
      hudTimerRef.current = null;
    }
    if (isFullscreen && isPlaying) {
      hudTimerRef.current = window.setTimeout(() => {
        setHudVisible(false);
      }, 4500);
    }
  }, [isFullscreen, isPlaying]);

  const exitFullscreenMode = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => undefined);
    }
    setIsFullscreen(false);
    setHudVisible(true);
    window.requestAnimationFrame(() => {
      if (fullscreenBtnRef.current?.isConnected) {
        fullscreenBtnRef.current.focus({ preventScroll: true });
      }
    });
  }, []);

  const enterFullscreenMode = useCallback(() => {
    if (!isPlaying) {
      setIsPlaying(true);
      sendYouTubeCommand(iframeRef.current, "playVideo");
    }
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

  const closeActive = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => undefined);
    }
    setIsFullscreen(false);
    setActiveId(null);
    currentTimeRef.current = 0;
    window.requestAnimationFrame(() => {
      if (lastTriggerRef.current?.isConnected) {
        lastTriggerRef.current.focus({ preventScroll: true });
      }
      lastTriggerRef.current = null;
    });
  }, []);

  const openTrack = useCallback((id: string) => {
    if (document.activeElement instanceof HTMLElement) {
      lastTriggerRef.current = document.activeElement;
    }
    currentTimeRef.current = 0;
    setIsFullscreen(false);
    setIsPlaying(true);
    setActiveId(id);
  }, []);

  const togglePlayPause = useCallback(() => {
    setIsPlaying((prev) => {
      const next = !prev;
      sendYouTubeCommand(iframeRef.current, next ? "playVideo" : "pauseVideo");
      return next;
    });
    wakeHud();
  }, [wakeHud]);

  const seekBy = useCallback(
    (deltaSeconds: number) => {
      const next = Math.max(0, currentTimeRef.current + deltaSeconds);
      currentTimeRef.current = next;
      seekYouTubeTo(iframeRef.current, next);
      wakeHud();
    },
    [wakeHud],
  );

  useEffect(() => {
    if (!activeId) return;
    touchRecent(activeId);
    const node = stageRef.current;
    if (node) {
      const box = node.getBoundingClientRect();
      if (box.top < 0 || box.bottom > window.innerHeight) node.scrollIntoView({ block: "start" });
    }
    if (tv) {
      window.requestAnimationFrame(() => {
        playBtnRef.current?.focus({ preventScroll: true });
      });
    }
  }, [activeId, tv]);

  useEffect(() => {
    function onFullscreenChange() {
      if (!document.fullscreenElement && !isFireTvWebView()) {
        setIsFullscreen(false);
      }
    }
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  useEffect(() => {
    if (!isFullscreen) {
      if (hudTimerRef.current !== null) {
        window.clearTimeout(hudTimerRef.current);
        hudTimerRef.current = null;
      }
      setHudVisible(true);
      return;
    }

    wakeHud();
    function onActivity() {
      wakeHud();
    }
    window.addEventListener("keydown", onActivity, true);
    window.addEventListener("pointerdown", onActivity, true);
    window.addEventListener("mousemove", onActivity, true);
    return () => {
      window.removeEventListener("keydown", onActivity, true);
      window.removeEventListener("pointerdown", onActivity, true);
      window.removeEventListener("mousemove", onActivity, true);
      if (hudTimerRef.current !== null) {
        window.clearTimeout(hudTimerRef.current);
        hudTimerRef.current = null;
      }
    };
  }, [isFullscreen, isPlaying, wakeHud]);

  useEffect(() => {
    window.__tvHandleBack = () => {
      if (isFullscreen) {
        exitFullscreenMode();
        return true;
      }
      if (activeId) {
        closeActive();
        return true;
      }
      return false;
    };
    return () => {
      delete window.__tvHandleBack;
    };
  }, [activeId, closeActive, exitFullscreenMode, isFullscreen]);

  useEffect(() => {
    if (!activeId) return;
    function onMessage(event: MessageEvent) {
      if (typeof event.data !== "string") return;
      if (!event.origin.includes("youtube")) return;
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
        wakeHud();
      } else if (detail === "pause") {
        setIsPlaying(false);
        sendYouTubeCommand(iframeRef.current, "pauseVideo");
        wakeHud();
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
  }, [activeId, seekBy, togglePlayPause, wakeHud]);

  useTvSpatialNav(
    tv,
    isFullscreen ? stageRef : rootRef,
    isFullscreen ? exitFullscreenMode : activeId ? closeActive : undefined,
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    const first = shown[0];
    if (first) openTrack(first.id);
  }

  function setMode(next: "song" | "bands" | "fav") {
    if (next === "bands") onChange({ ...filters, kind: "song", view: "bands" });
    else if (next === "fav") onChange({ ...filters, kind: "fav", view: "list" });
    else onChange({ ...filters, kind: "song", view: "list" });
  }

  const countLabel = usingRemote ? copy.onYoutube(shown.length) : copy.songCount(shown.length);
  const subs = live.channel && live.channel.subscribers > 0 ? copy.subs(live.channel.subscribers) : "";
  const status =
    live.source === "youtube" && live.fetchedAt
      ? copy.liveNote(formatStamp(live.fetchedAt, locale))
      : live.offline
        ? copy.offlineNote
        : copy.snapshotNote;

  useEffect(() => {
    document.title = copy.appName;
  }, [copy.appName]);

  useEffect(() => {
    setFireTv(isFireTvWebView());
  }, []);

  const letters: string[] = [];
  for (const group of grouped) {
    const letter = group.label.trim().charAt(0).toLocaleUpperCase(locale === "en" ? "en" : locale === "de" ? "de" : "ru");
    if (letter && !letters.includes(letter)) letters.push(letter);
  }

  return (
    <div
      ref={rootRef}
      data-tv-root={tv ? "true" : undefined}
      className={tv ? "min-h-screen bg-night text-cream" : "min-h-screen bg-paper text-ink dark:bg-night dark:text-cream"}
    >
      <header
        data-tv-sticky={!active && !tv ? "true" : undefined}
        className={
          active || tv
            ? tv
              ? "border-b border-cream/15 bg-night"
              : "border-b border-line dark:border-cream/15"
            : "sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur-sm dark:border-cream/15 dark:bg-night/95"
        }
      >
        <div
          className={
            tv
              ? "mx-auto flex max-w-6xl flex-col gap-4 px-8 pt-6 pb-4 sm:px-14"
              : "mx-auto flex max-w-3xl flex-col gap-3 px-4 py-3"
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Wordmark tone={tv ? "dark" : "light"} to={tv ? "/tv" : "/"} />
            <div className="flex flex-wrap items-center justify-end gap-2">
              {!tv ? <ThemeSwitch /> : null}
              <LangSwitch tone={tv ? "dark" : "light"} />
              {tv ? (
                !fireTv ? (
                  <Link
                    to="/"
                    className="inline-flex h-11 items-center rounded-full border border-cream/20 px-3 text-sm font-medium text-cream"
                  >
                    {copy.normal}
                  </Link>
                ) : null
              ) : (
                <Link
                  to="/tv"
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-cream px-3 text-sm font-medium text-ink dark:border-cream/20 dark:bg-panel dark:text-cream"
                >
                  <Tv className="size-4" />
                  <span className="hidden sm:inline">{copy.tvMode}</span>
                  <span className="sm:hidden">{copy.tvShort}</span>
                </Link>
              )}
              {!fireTv ? (
                <a
                  href={CHANNEL_URL}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={copy.channel}
                  className={`inline-flex h-11 items-center gap-2 rounded-full px-3 text-sm font-medium ${
                    tv ? "border border-cream/20 text-cream" : "border border-line bg-cream text-ink dark:border-cream/20 dark:bg-panel dark:text-cream"
                  }`}
                >
                  {live.channel?.avatar ? (
                    <img src={live.channel.avatar} alt="" width={24} height={24} className="size-6 rounded-full object-cover" />
                  ) : (
                    <ExternalLink className="size-4" />
                  )}
                  <span className="hidden md:inline">{copy.channel}</span>
                </a>
              ) : null}
            </div>
          </div>
          <form onSubmit={submit}>
            <label className="sr-only" htmlFor="song-search">
              {copy.searchLabel}
            </label>
            <div className="relative">
              <Search
                className={`pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 ${tv ? "text-gold" : "text-muted dark:text-gold"}`}
              />
              <input
                id="song-search"
                data-tv="search"
                value={filters.q}
                onChange={(event) => onChange({ ...filters, q: event.target.value })}
                placeholder={copy.searchPlaceholder}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="search"
                className={`w-full rounded-2xl border pr-12 pl-12 text-base outline-none ${
                  tv
                    ? "h-12 border-cream/20 bg-panel text-cream placeholder:text-cream/45 focus-visible:border-gold"
                    : "h-12 border-line bg-cream text-ink placeholder:text-muted focus-visible:border-wood dark:border-cream/20 dark:bg-panel dark:text-cream dark:placeholder:text-cream/45 dark:focus-visible:border-gold"
                }`}
              />
              {filters.q ? (
                <button
                  type="button"
                  aria-label={copy.clearSearch}
                  onClick={() => onChange({ ...filters, q: "" })}
                  className={`absolute top-1/2 right-1 flex size-11 -translate-y-1/2 items-center justify-center rounded-full ${
                    tv ? "text-cream" : "text-ink dark:text-cream"
                  }`}
                >
                  <X className="size-5" />
                </button>
              ) : null}
            </div>
          </form>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div
              className={`flex rounded-full p-1 ${tv ? "bg-panel" : "border border-line bg-cream dark:border-cream/15 dark:bg-panel"}`}
              role="tablist"
              aria-label={copy.kindLabel}
            >
              {(
                [
                  ["song", copy.songs],
                  ["bands", copy.bands],
                  ["fav", copy.favorites],
                ] as const
              ).map(([key, label]) => {
                const selected = modeKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    data-tv="chip"
                    onClick={() => setMode(key)}
                    className={`h-11 flex-1 rounded-full px-3 text-sm font-medium sm:flex-none sm:px-4 ${
                      selected ? "bg-wood text-cream" : tv ? "text-cream" : "text-muted dark:text-cream/80"
                    }`}
                  >
                    {label}
                    {key === "fav" && favCount ? ` ${favCount}` : ""}
                  </button>
                );
              })}
            </div>
            {filters.view === "list" ? (
              <label className={`flex items-center gap-2 text-sm ${tv ? "text-cream/75" : "text-muted dark:text-cream/75"}`}>
                <span className="sr-only">{copy.sortLabel}</span>
                <select
                  value={filters.sort}
                  onChange={(event) => onChange({ ...filters, sort: event.target.value as BrowseFilters["sort"] })}
                  className={`h-11 rounded-full border px-3 text-sm font-medium ${
                    tv ? "border-cream/20 bg-panel text-cream" : "border-line bg-cream text-ink dark:border-cream/20 dark:bg-panel dark:text-cream"
                  }`}
                >
                  <option value="pop">{copy.sortPop}</option>
                  <option value="new">{copy.sortNew}</option>
                  <option value="az">{copy.sortAz}</option>
                </select>
              </label>
            ) : null}
          </div>
        </div>
      </header>

      {active && active.kind === "song" ? (
        <div
          ref={stageRef}
          data-tv-sticky={!isFullscreen && !tv ? "true" : undefined}
          className={
            isFullscreen
              ? "fixed inset-0 z-50 flex h-screen w-screen flex-col bg-black text-cream"
              : tv
                ? "relative z-20 border-b border-cream/15 bg-night"
                : "sticky top-0 z-30 border-b border-line bg-paper dark:border-cream/15 dark:bg-night"
          }
        >
          <div
            className={
              isFullscreen
                ? "relative flex h-full min-h-0 w-full flex-1 flex-col"
                : tv
                  ? "mx-auto flex max-w-6xl flex-col gap-3 px-8 py-4 sm:px-14"
                  : "mx-auto flex max-w-3xl flex-col gap-2 px-4 py-3"
            }
          >
            {!isFullscreen ? (
              <p className={`text-xs font-semibold tracking-wide ${tv ? "text-gold" : "text-wood dark:text-gold"}`}>{copy.nowPlaying}</p>
            ) : null}
            <div
              ref={videoBoxRef}
              className={
                isFullscreen
                  ? "relative h-full min-h-0 w-full flex-1 bg-transparent"
                  : tv
                    ? "bg-transparent"
                    : "overflow-hidden rounded-xl bg-night"
              }
            >
              <iframe
                ref={iframeRef}
                key={active.id}
                className={isFullscreen ? "block h-full w-full border-0" : "block aspect-video w-full border-0"}
                src={embedUrl(active.id, { autoplay: true, jsApi: true })}
                title={active.song}
                onLoad={() => subscribeYouTubeEvents(iframeRef.current)}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
            {!isFullscreen ? (
              <>
                <p className={`text-xs ${tv ? "text-cream/70" : "text-muted dark:text-cream/70"}`}>{copy.viewHint}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-xs font-semibold ${tv ? "text-gold" : "text-wood dark:text-gold"}`}>
                      {active.artist || copy.classic}
                    </p>
                    <p className="truncate font-display text-lg leading-snug">{active.song}</p>
                  </div>
                  <button
                    ref={playBtnRef}
                    type="button"
                    aria-label={isPlaying ? copy.pause : copy.play}
                    onClick={togglePlayPause}
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-wood px-4 text-sm font-medium text-cream transition-colors hover:bg-wood-deep"
                  >
                    {isPlaying ? <Pause className="size-4" /> : <Play className="size-4" />}
                    <span>{isPlaying ? copy.pause : copy.play}</span>
                  </button>
                  <button
                    ref={fullscreenBtnRef}
                    type="button"
                    aria-label={copy.fullscreen}
                    onClick={enterFullscreenMode}
                    className={`inline-flex h-11 items-center gap-2 rounded-full border px-3 text-sm font-medium ${
                      tv ? "border-cream/20 text-cream" : "border-line bg-cream text-ink dark:border-cream/20 dark:bg-panel dark:text-cream"
                    }`}
                  >
                    <Maximize2 className="size-4" />
                    <span className="hidden sm:inline">{copy.fullscreen}</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={isFav(active.id)}
                    aria-label={isFav(active.id) ? copy.removeFav : copy.addFav}
                    onClick={() => toggleFav(active.id)}
                    className={`flex size-11 items-center justify-center rounded-full border ${
                      tv ? "border-cream/20" : "border-line bg-cream dark:border-cream/20 dark:bg-panel"
                    } ${isFav(active.id) ? "text-wood dark:text-gold" : tv ? "text-cream" : "text-ink dark:text-cream"}`}
                  >
                    <Heart className="size-5" fill={isFav(active.id) ? "currentColor" : "none"} />
                  </button>
                  {!fireTv ? (
                    <button
                      type="button"
                      aria-label={copy.openYoutube}
                      onClick={() => openYouTube(active.id)}
                      className={`inline-flex h-11 items-center gap-2 rounded-full border px-3 text-sm font-medium ${
                        tv ? "border-cream/20 text-cream" : "border-line bg-cream text-ink dark:border-cream/20 dark:bg-panel dark:text-cream"
                      }`}
                    >
                      <ExternalLink className="size-4" />
                      <span className="hidden sm:inline">{copy.openYoutube}</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    aria-label={copy.closePlayer}
                    onClick={closeActive}
                    className={`flex size-11 items-center justify-center rounded-full ${tv ? "text-cream" : "text-ink dark:text-cream"}`}
                  >
                    <X className="size-5" />
                  </button>
                </div>
              </>
            ) : (
              <div
                className={`absolute inset-x-0 bottom-0 z-20 flex flex-wrap items-center gap-2.5 bg-gradient-to-t from-black/95 via-black/80 to-transparent px-8 pt-14 pb-8 transition-opacity duration-200 sm:px-14 sm:pb-10 ${
                  hudVisible || !isPlaying ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
                }`}
              >
                <div className="min-w-0 flex-1 pr-2">
                  <p className="truncate text-xs font-semibold text-gold">{active.artist || copy.classic}</p>
                  <p className="truncate font-display text-lg leading-snug text-cream sm:text-xl">{active.song}</p>
                </div>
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
                <button
                  type="button"
                  aria-pressed={isFav(active.id)}
                  aria-label={isFav(active.id) ? copy.removeFav : copy.addFav}
                  onClick={() => {
                    toggleFav(active.id);
                    wakeHud();
                  }}
                  className={`flex size-11 items-center justify-center rounded-full border border-cream/25 bg-night/90 ${
                    isFav(active.id) ? "text-gold" : "text-cream"
                  }`}
                >
                  <Heart className="size-5" fill={isFav(active.id) ? "currentColor" : "none"} />
                </button>
                <button
                  type="button"
                  aria-label={copy.exitFullscreen}
                  onClick={exitFullscreenMode}
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-cream/25 bg-night/90 px-3 text-sm font-medium text-cream"
                >
                  <Minimize2 className="size-4" />
                  <span className="hidden sm:inline">{copy.exitFullscreen}</span>
                </button>
                <button
                  type="button"
                  aria-label={copy.closePlayer}
                  onClick={closeActive}
                  className="flex size-11 items-center justify-center rounded-full border border-cream/25 bg-night/90 text-cream"
                >
                  <X className="size-5" />
                </button>
              </div>
            )}
          </div>
        </div>
      ) : null}

      <main
        className={
          tv
            ? "mx-auto flex max-w-6xl flex-col gap-5 px-8 pt-5 pb-10 sm:px-14"
            : "mx-auto flex max-w-3xl flex-col gap-4 px-4 py-4"
        }
      >
        {!networkOnline ? (
          <div
            role="status"
            aria-live="polite"
            className={`flex items-center gap-3 rounded-2xl border px-4 py-3 ${
              tv
                ? "border-gold/60 bg-panel text-base text-cream"
                : "border-wood/40 bg-cream text-sm text-ink dark:border-gold/50 dark:bg-panel dark:text-cream"
            }`}
          >
            <WifiOff className={`size-5 shrink-0 ${tv ? "text-gold" : "text-wood dark:text-gold"}`} />
            <p>{copy.offlineBanner}</p>
          </div>
        ) : null}

        {!active ? (
          <div className="flex items-center gap-3">
            <img src="/brand/badge.jpg" alt="" width={64} height={64} className="size-11 shrink-0 rounded-full object-cover" />
            <p className={tv ? "text-base text-cream/85" : "text-sm text-muted dark:text-cream/75"}>
              {tv ? copy.taglineTv : copy.taglineDesk({ name: BRAND, songs: songTotal, subs })}
            </p>
          </div>
        ) : null}

        {filters.artist ? (
          <button
            type="button"
            onClick={() => onChange({ ...filters, artist: "" })}
            className={`inline-flex h-11 w-fit items-center gap-2 rounded-full px-4 text-sm font-medium ${
              tv ? "border border-cream/20 text-cream" : "border border-line bg-cream text-ink dark:border-cream/20 dark:bg-panel dark:text-cream"
            }`}
          >
            {artistLabel}
            <X className="size-4" />
          </button>
        ) : null}

        {showRecent ? (
          <section className="flex flex-col gap-2">
            <h2 className="font-display text-lg">{copy.recent}</h2>
            <div className="edge-scroll -mx-4 flex gap-2 overflow-x-auto px-4">
              {recentTracks.slice(0, 8).map((track) => (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => openTrack(track.id)}
                  className="flex h-11 max-w-64 shrink-0 items-center rounded-full border border-line bg-cream px-4 text-sm dark:border-cream/15 dark:bg-panel dark:text-cream"
                >
                  <span className="truncate">
                    {track.artist ? `${track.artist} · ` : ""}
                    {track.song}
                  </span>
                </button>
              ))}
            </div>
          </section>
        ) : null}

        <div className="flex items-baseline justify-between gap-3">
          <h2 className={`font-display ${tv ? "text-3xl" : "text-2xl"}`}>
            {filters.kind === "fav"
              ? copy.favorites
              : filters.q
                ? copy.hits
                : filters.view === "bands" && !filters.q
                  ? copy.bandsTitle
                  : filters.sort === "new"
                    ? copy.newOnChannel
                    : filters.sort === "az"
                      ? copy.azTitle
                      : copy.popular}
          </h2>
          <p className={`text-sm tabular-nums ${tv ? "text-cream/70" : "text-muted dark:text-cream/70"}`} aria-live="polite">
            {filters.kind === "fav" && !ready ? "" : countLabel}
          </p>
        </div>

        {bandView && letters.length > 1 ? (
          <nav className="edge-scroll -mx-4 flex gap-1 overflow-x-auto px-4" aria-label={copy.bands}>
            {letters.map((letter) => (
              <a
                key={letter}
                href={`#band-${letter}`}
                className={`flex size-11 shrink-0 items-center justify-center rounded-full border text-sm font-semibold ${
                  tv ? "border-cream/20 text-cream" : "border-line bg-cream text-ink dark:border-cream/20 dark:bg-panel dark:text-cream"
                }`}
              >
                {letter}
              </a>
            ))}
          </nav>
        ) : null}

        {filters.kind === "fav" && ready && shown.length === 0 ? (
          <Empty tv={tv} title={copy.favEmptyTitle} text={copy.favEmptyText} />
        ) : null}

        {filters.kind !== "fav" && items.length === 0 ? (
          remoteOn && remote.status !== "done" ? (
            <Empty tv={tv} title={copy.searchingTitle} text={copy.searchingText(filters.q.trim())} />
          ) : remoteTracks.length === 0 ? (
            <Empty
              tv={tv}
              title={filters.q ? copy.nothingFor(filters.q) : copy.noSongs}
              text={copy.tryOther}
              action={
                filters.q || filters.artist ? (
                  <button
                    type="button"
                    onClick={() => onChange({ ...filters, q: "", artist: "" })}
                    className="inline-flex h-11 items-center rounded-full bg-wood px-4 font-medium text-cream"
                  >
                    {copy.resetFilters}
                  </button>
                ) : null
              }
            />
          ) : null
        ) : null}

        {usingRemote ? <p className={tv ? "text-cream/80" : "text-muted dark:text-cream/80"}>{copy.foundOnYoutube}</p> : null}

        {bandView ? (
          <div className="flex flex-col gap-5">
            {grouped.map((group) => {
              const letter = group.label
                .trim()
                .charAt(0)
                .toLocaleUpperCase(locale === "en" ? "en" : locale === "de" ? "de" : "ru");
              const first = grouped.find((item) => {
                const mark = item.label
                  .trim()
                  .charAt(0)
                  .toLocaleUpperCase(locale === "en" ? "en" : locale === "de" ? "de" : "ru");
                return mark === letter;
              });
              return (
                <section key={group.key || "classic"} id={first?.key === group.key ? `band-${letter}` : undefined} className="flex flex-col gap-2">
                  <h3 className="flex items-baseline justify-between gap-3 px-1">
                    <span className={tv ? "font-display text-2xl text-cream" : "font-display text-xl"}>{group.label}</span>
                    <span className={`text-sm tabular-nums ${tv ? "text-cream/65" : "text-muted dark:text-cream/60"}`}>{group.songs.length}</span>
                  </h3>
                  <div className={tv ? "grid grid-cols-1 gap-3 lg:grid-cols-2" : "flex flex-col gap-1.5"}>
                    {group.songs.map((track) => (
                      <SongRow
                        key={track.id}
                        track={track}
                        fav={favs.includes(track.id)}
                        active={activeId === track.id}
                        onPlay={openTrack}
                        onFav={toggleFav}
                        tv={tv}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className={tv ? "grid grid-cols-1 gap-3 lg:grid-cols-2" : "flex flex-col gap-1.5"}>
            {shown.map((track) => (
              <SongRow
                key={track.id}
                track={track}
                fav={favs.includes(track.id)}
                active={activeId === track.id}
                onPlay={openTrack}
                onFav={toggleFav}
                tv={tv}
              />
            ))}
          </div>
        )}

        {!tv ? (
          <section className="mt-2 flex flex-col gap-3 rounded-2xl border border-line bg-cream p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 dark:border-cream/15 dark:bg-panel">
            <div className="min-w-0 space-y-1">
              <h2 className="flex items-center gap-2 font-display text-lg text-ink dark:text-cream">
                <Tv className="size-5 shrink-0 text-wood dark:text-gold" />
                <span>{copy.fireTvTitle}</span>
              </h2>
              <p className="max-w-xl text-sm text-muted dark:text-cream/75">{copy.fireTvText}</p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <a
                href="https://github.com/iljaschellis-sys/Gitarren-Karaoke/releases/latest/download/Gitarren-Karaoke-FireTV.apk"
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full bg-wood px-4 text-sm font-medium text-cream transition-colors hover:bg-wood-deep"
              >
                <Download className="size-4 shrink-0" />
                <span>{copy.fireTvDownload}</span>
              </a>
              <a
                href="https://github.com/iljaschellis-sys/Gitarren-Karaoke/releases"
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center gap-1.5 whitespace-nowrap px-2 text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline dark:text-cream/75 dark:hover:text-cream"
              >
                <span>{copy.fireTvReleases}</span>
                <ExternalLink className="size-3.5 shrink-0" />
              </a>
            </div>
          </section>
        ) : null}

        <footer className={`flex flex-wrap items-center gap-3 pt-2 pb-6 text-sm ${tv ? "text-cream/55" : "text-muted dark:text-cream/60"}`}>
          <p>
            {status}. {copy.disclaimer}
          </p>
          <button
            type="button"
            onClick={() => void refreshCatalog(true)}
            disabled={live.refreshing}
            className={`inline-flex h-11 items-center gap-2 rounded-full border px-4 font-medium disabled:opacity-60 ${
              tv ? "border-cream/20 text-cream" : "border-line bg-cream text-ink dark:border-cream/20 dark:bg-panel dark:text-cream"
            }`}
          >
            <RefreshCw className={`size-4 ${live.refreshing ? "motion-safe:animate-spin" : ""}`} />
            {live.refreshing ? copy.refreshing : copy.refresh}
          </button>
        </footer>
      </main>
    </div>
  );
}

function Empty({
  title,
  text,
  action,
  tv,
}: {
  title: string;
  text: string;
  action?: ReactNode;
  tv: boolean;
}) {
  return (
    <div className={`rounded-2xl border px-5 py-8 ${tv ? "border-cream/15 bg-panel" : "border-line bg-cream dark:border-cream/15 dark:bg-panel"}`}>
      <h3 className="font-display text-2xl">{title}</h3>
      <p className={`mt-2 max-w-lg ${tv ? "text-cream/75" : "text-muted dark:text-cream/75"}`}>{text}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
