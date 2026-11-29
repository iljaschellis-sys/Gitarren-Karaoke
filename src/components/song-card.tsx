import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import { formatDuration, formatViews, type IndexedTrack } from "@/lib/catalog";
import { useI18n } from "@/lib/i18n";
import { thumbUrl } from "@/lib/youtube";

export function SongCard({
  track,
  fav,
  onFav,
  tv = false,
  eager = false,
}: {
  track: IndexedTrack;
  fav: boolean;
  onFav: (id: string) => void;
  tv?: boolean;
  eager?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const { copy, locale } = useI18n();
  const label = [track.artist, track.song].filter(Boolean).join(" – ");

  return (
    <article
      className={`relative overflow-hidden rounded-2xl border ${
        tv
          ? "border-cream/15 bg-panel"
          : "border-line bg-cream hover:border-wood dark:border-cream/15 dark:bg-panel dark:hover:border-gold/60"
      }`}
    >
      <Link
        to="/song/$id"
        params={{ id: track.id }}
        search={{ tv: tv ? "1" : undefined }}
        data-tv="card"
        aria-label={`${label}, ${formatDuration(track.seconds)}`}
        className="absolute inset-0 z-10 rounded-2xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gold"
      />
      <div className="pointer-events-none">
        <div className="relative">
          {broken ? (
            <div className="flex aspect-video items-center justify-center bg-wood text-cream">
              <span className="font-display text-4xl">{track.song.slice(0, 1)}</span>
            </div>
          ) : (
            <img
              src={thumbUrl(track.id)}
              alt=""
              width={320}
              height={180}
              loading={eager ? "eager" : "lazy"}
              decoding="async"
              onError={() => setBroken(true)}
              className="aspect-video w-full object-cover"
            />
          )}
          <span className="absolute bottom-2 left-2 rounded-md bg-night px-2 py-1 text-xs font-medium text-cream tabular-nums">
            {formatDuration(track.seconds)}
          </span>
        </div>
        <div className={`flex flex-col gap-1 p-3 ${tv ? "min-h-24 p-4" : ""}`}>
          {track.artist ? (
            <p className={`text-xs font-semibold tracking-wide ${tv ? "text-gold" : "text-wood dark:text-gold"}`}>{track.artist}</p>
          ) : (
            <p className={`text-xs font-semibold tracking-wide ${tv ? "text-gold" : "text-wood dark:text-gold"}`}>{copy.classic}</p>
          )}
          <h2 className={`font-display text-lg leading-snug ${tv ? "text-2xl text-cream" : "text-ink dark:text-cream"}`}>
            {track.song}
          </h2>
          <p className={`text-sm tabular-nums ${tv ? "text-cream/70" : "text-muted dark:text-cream/70"}`}>{formatViews(track.views, locale)}</p>
        </div>
      </div>
      <button
        type="button"
        aria-pressed={fav}
        aria-label={fav ? copy.removeFav : copy.addFav}
        onClick={() => onFav(track.id)}
        className={`absolute top-2 right-2 z-20 flex size-11 items-center justify-center rounded-full ${
          fav
            ? "bg-cream text-wood dark:bg-night/90 dark:text-gold"
            : tv
              ? "bg-night/80 text-cream"
              : "bg-cream/95 text-ink dark:bg-night/85 dark:text-cream"
        }`}
      >
        <Heart className="size-5" fill={fav ? "currentColor" : "none"} />
      </button>
    </article>
  );
}

export function SongRow({
  track,
  fav,
  active,
  onPlay,
  onFav,
  tv = false,
}: {
  track: IndexedTrack;
  fav: boolean;
  active: boolean;
  onPlay: (id: string) => void;
  onFav: (id: string) => void;
  tv?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const { copy, locale } = useI18n();
  const label = [track.artist, track.song].filter(Boolean).join(" – ");
  const views = formatViews(track.views, locale);

  return (
    <div
      className={`flex items-center gap-1 rounded-xl border pr-1 ${
        active
          ? tv
            ? "border-wood bg-cream"
            : "border-wood bg-cream dark:border-gold dark:bg-panel"
          : tv
            ? "border-cream/15 bg-panel"
            : "border-line bg-cream dark:border-cream/15 dark:bg-panel"
      }`}
    >
      <button
        type="button"
        data-tv="card"
        onClick={() => onPlay(track.id)}
        aria-current={active ? "true" : undefined}
        aria-label={`${copy.play}: ${label}, ${formatDuration(track.seconds)}, ${views}`}
        className="flex min-w-0 flex-1 items-stretch gap-3 rounded-xl py-1.5 pr-1 pl-1.5 text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gold"
      >
        <span className="relative w-24 shrink-0 overflow-hidden rounded-lg sm:w-28">
          {broken ? (
            <span className="flex aspect-video items-center justify-center bg-wood text-cream">
              <span className="font-display text-xl">{track.song.slice(0, 1)}</span>
            </span>
          ) : (
            <img
              src={thumbUrl(track.id)}
              alt=""
              width={160}
              height={90}
              loading="lazy"
              decoding="async"
              onError={() => setBroken(true)}
              className="aspect-video w-full object-cover"
            />
          )}
          <span className="absolute bottom-1 left-1 rounded bg-night px-1.5 py-0.5 text-xs font-medium text-cream tabular-nums">
            {formatDuration(track.seconds)}
          </span>
        </span>
        <span className="flex min-w-0 flex-1 flex-col py-1">
          <span
            className={`block truncate text-xs font-semibold ${
              tv
                ? active
                  ? "text-wood"
                  : "text-gold"
                : "text-wood dark:text-gold"
            }`}
          >
            {track.artist || copy.classic}
          </span>
          <span
            className={`block truncate font-display text-base leading-snug ${
              tv
                ? active
                  ? "text-ink"
                  : "text-cream"
                : "text-ink dark:text-cream"
            }`}
          >
            {track.song}
          </span>
          <span
            className={`mt-auto self-end pt-1 text-xs tabular-nums ${
              tv
                ? active
                  ? "text-muted"
                  : "text-cream/70"
                : "text-muted dark:text-cream/70"
            }`}
          >
            {views}
          </span>
        </span>
      </button>
      <button
        type="button"
        aria-pressed={fav}
        aria-label={fav ? copy.removeFav : copy.addFav}
        onClick={() => onFav(track.id)}
        className={`flex size-11 shrink-0 items-center justify-center rounded-full ${
          fav
            ? tv && active
              ? "text-wood"
              : "text-wood dark:text-gold"
            : tv && !active
              ? "text-cream"
              : tv && active
                ? "text-ink"
                : "text-ink dark:text-cream"
        }`}
      >
        <Heart className="size-5" fill={fav ? "currentColor" : "none"} />
      </button>
    </div>
  );
}
