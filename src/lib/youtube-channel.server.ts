import type { Track } from "../data/tracks";

const UPLOADS = "VLUUi03t6vjM9XqbW4Vgg1kzzg";
const CHANNEL = "UCi03t6vjM9XqbW4Vgg1kzzg";
const SEARCH_PARAMS = "EgZzZWFyY2jyBgQKAloA";
const TTL_MS = 15 * 60 * 1000;
const SEARCH_TTL_MS = 5 * 60 * 1000;

export type ChannelProfile = {
  title: string;
  handle: string;
  subscribers: number;
  subscribersLabel: string;
  videoCount: number | null;
  avatar: string;
};

export type VideoFacts = {
  id: string;
  views: number;
  published: string;
  owner: string;
};

export type ChannelSync =
  | {
      ok: true;
      fetchedAt: string;
      tracks: Track[];
      reported: number | null;
      channel: ChannelProfile | null;
    }
  | { ok: false; error: string };

type RawVideo = { id: string; title: string; a11y: string; meta: string };

let cache: { at: number; value: Extract<ChannelSync, { ok: true }> } | null = null;

export async function loadChannel(force = false): Promise<ChannelSync> {
  if (!force && cache && Date.now() - cache.at < TTL_MS) return cache.value;
  try {
    const value = await fetchUploads();
    cache = { at: Date.now(), value };
    return value;
  } catch (error) {
    const message = error instanceof Error ? error.message : "YouTube nicht erreichbar";
    return { ok: false, error: message };
  }
}

async function fetchUploads(): Promise<Extract<ChannelSync, { ok: true }>> {
  const homePromise = postInnertube("browse", { browseId: CHANNEL }).catch(() => null);
  const first = await postInnertube("browse", { browseId: UPLOADS });
  const seen = new Map<string, RawVideo>();
  let token = take(first, seen);
  let guard = 0;
  while (token && guard < 6) {
    guard += 1;
    const page = await postInnertube("browse", { continuation: token });
    const next = take(page, seen);
    if (next === token) break;
    token = next;
  }
  if (seen.size < 20) throw new Error("Zu wenige Videos von YouTube");
  const tracks = [...seen.values()].map(toTrack).filter((track): track is Track => track !== null);
  if (tracks.length < 20) throw new Error("Videos konnten nicht gelesen werden");
  const home = await homePromise;
  const channel = home ? readChannel(home) : null;
  return {
    ok: true,
    fetchedAt: new Date().toISOString(),
    tracks,
    reported: channel?.videoCount ?? reportedCount(first),
    channel,
  };
}

const factCache = new Map<string, { at: number; value: VideoFacts }>();
const searchCache = new Map<string, { at: number; tracks: Track[] }>();

export async function loadVideoFacts(
  id: string,
): Promise<{ ok: true; facts: VideoFacts } | { ok: false; error: string }> {
  if (!/^[\w-]{6,20}$/.test(id)) return { ok: false, error: "Ungültige Video-ID" };
  const hit = factCache.get(id);
  if (hit && Date.now() - hit.at < TTL_MS) return { ok: true, facts: hit.value };
  try {
    const data = await postInnertube("next", { videoId: id });
    const facts = readFacts(id, data);
    if (!facts) return { ok: false, error: "Keine Video-Daten" };
    factCache.set(id, { at: Date.now(), value: facts });
    trimCache(factCache, 60);
    return { ok: true, facts };
  } catch (error) {
    const message = error instanceof Error ? error.message : "YouTube nicht erreichbar";
    return { ok: false, error: message };
  }
}

export async function searchUploads(
  query: string,
): Promise<{ ok: true; tracks: Track[] } | { ok: false; error: string }> {
  const q = query.replace(/\s+/g, " ").trim().slice(0, 80);
  if (q.length < 3) return { ok: true, tracks: [] };
  const key = q.toLocaleLowerCase("de");
  const hit = searchCache.get(key);
  if (hit && Date.now() - hit.at < SEARCH_TTL_MS) return { ok: true, tracks: hit.tracks };
  try {
    const data = await postInnertube("browse", {
      browseId: CHANNEL,
      params: SEARCH_PARAMS,
      query: q,
    });
    const tracks = readSearch(data);
    searchCache.set(key, { at: Date.now(), tracks });
    trimCache(searchCache, 40);
    return { ok: true, tracks };
  } catch (error) {
    const message = error instanceof Error ? error.message : "YouTube nicht erreichbar";
    return { ok: false, error: message };
  }
}

function trimCache<T>(cache: Map<string, { at: number } & T>, max: number) {
  if (cache.size <= max) return;
  const oldest = [...cache.entries()].sort((a, b) => a[1].at - b[1].at)[0];
  if (oldest) cache.delete(oldest[0]);
}

async function postInnertube(path: "browse" | "next", extra: Record<string, unknown>) {
  const response = await fetch(`https://www.youtube.com/youtubei/v1/${path}?prettyPrint=false`, {
    method: "POST",
    signal: AbortSignal.timeout(12_000),
    headers: {
      "Content-Type": "application/json",
      "Accept-Language": "de-DE,de;q=0.9",
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    },
    body: JSON.stringify({
      context: { client: { clientName: "WEB", clientVersion: "2.20241126.01.00", hl: "de", gl: "DE" } },
      ...extra,
    }),
  });
  if (!response.ok) throw new Error(`YouTube antwortet mit ${response.status}`);
  return response.json() as Promise<unknown>;
}

function take(data: unknown, seen: Map<string, RawVideo>) {
  let token: string | null = null;
  const visited = new WeakSet<object>();
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object" || visited.has(node)) return;
    visited.add(node);
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    const record = node as Record<string, unknown>;
    const lock = record.lockupViewModel as
      | {
          contentId?: string;
          contentType?: string;
          metadata?: {
            lockupMetadataViewModel?: {
              title?: { content?: string };
              metadata?: { contentMetadataViewModel?: { metadataRows?: unknown[] } };
            };
          };
          rendererContext?: { accessibilityContext?: { label?: string } };
        }
      | undefined;
    if (lock?.contentId && lock.contentType === "LOCKUP_CONTENT_TYPE_VIDEO" && !seen.has(lock.contentId)) {
      const rows = lock.metadata?.lockupMetadataViewModel?.metadata?.contentMetadataViewModel?.metadataRows ?? [];
      seen.set(lock.contentId, {
        id: lock.contentId,
        title: lock.metadata?.lockupMetadataViewModel?.title?.content ?? "",
        a11y: lock.rendererContext?.accessibilityContext?.label ?? "",
        meta: rows.map(rowText).filter(Boolean).join(" · "),
      });
    }
    if (record.continuationItemViewModel) {
      const found = findToken(record.continuationItemViewModel);
      if (found) token = found;
    }
    for (const value of Object.values(record)) walk(value);
  };
  walk(data);
  return token;
}

function rowText(row: unknown) {
  if (!row || typeof row !== "object") return "";
  const parts = (row as { metadataParts?: unknown[] }).metadataParts ?? [];
  return parts
    .map((part) => {
      if (!part || typeof part !== "object") return "";
      const text = (part as { text?: { content?: string; simpleText?: string } }).text;
      return text?.content || text?.simpleText || "";
    })
    .filter(Boolean)
    .join(" ");
}

function findToken(node: unknown, depth = 0): string | null {
  if (!node || typeof node !== "object" || depth > 8) return null;
  if (!Array.isArray(node) && typeof (node as { token?: unknown }).token === "string") {
    const token = (node as { token: string }).token;
    if (token.length > 20) return token;
  }
  const values = Array.isArray(node) ? node : Object.values(node);
  for (const value of values) {
    const found = findToken(value, depth + 1);
    if (found) return found;
  }
  return null;
}

function reportedCount(data: unknown) {
  const text = JSON.stringify(data).match(/"simpleText":"(\d+)\s+Videos"/);
  return text ? Number(text[1]) : null;
}

function readChannel(data: unknown): ChannelProfile | null {
  const root = data as {
    metadata?: {
      channelMetadataRenderer?: {
        title?: string;
        vanityChannelUrl?: string;
        avatar?: { thumbnails?: Array<{ url?: string; width?: number }> };
      };
    };
    header?: {
      pageHeaderRenderer?: {
        content?: {
          pageHeaderViewModel?: {
            metadata?: { contentMetadataViewModel?: { metadataRows?: unknown[] } };
          };
        };
      };
    };
  };
  const meta = root.metadata?.channelMetadataRenderer;
  if (!meta?.title) return null;
  const avatar = (meta.avatar?.thumbnails?.slice().sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0]?.url ?? "").replace(
    /=s\d+/,
    "=s96",
  );
  const rows = root.header?.pageHeaderRenderer?.content?.pageHeaderViewModel?.metadata?.contentMetadataViewModel
    ?.metadataRows;
  const line = Array.isArray(rows) ? rows.map(rowText).filter(Boolean).join(" · ") : "";
  const subs = line.match(/([\d.,]+)\s*Abonnenten/i);
  const videos = line.match(/([\d.]+)\s*Videos/i);
  const handleRaw = (meta.vanityChannelUrl ?? "").split("/").filter(Boolean).pop() ?? "PoyPodBoy";
  return {
    title: meta.title,
    handle: handleRaw.startsWith("@") ? handleRaw : `@${handleRaw}`,
    subscribers: subs ? Number(subs[1].replace(/\./g, "").replace(",", ".")) || 0 : 0,
    subscribersLabel: subs ? `${subs[1]} Abonnenten` : "",
    videoCount: videos ? Number(videos[1].replace(/\./g, "")) || null : null,
    avatar,
  };
}

function readFacts(id: string, data: unknown): VideoFacts | null {
  const primary = findByKey(data, "videoPrimaryInfoRenderer") as {
    viewCount?: { videoViewCountRenderer?: { viewCount?: unknown } };
    dateText?: unknown;
    relativeDateText?: unknown;
  } | null;
  if (!primary) return null;
  const secondary = findByKey(data, "videoSecondaryInfoRenderer") as {
    owner?: { videoOwnerRenderer?: { title?: unknown } };
  } | null;
  const views = parseViews(plainText(primary.viewCount?.videoViewCountRenderer?.viewCount));
  const published = plainText(primary.dateText) || plainText(primary.relativeDateText);
  const owner = plainText(secondary?.owner?.videoOwnerRenderer?.title);
  if (!published && views <= 0) return null;
  return { id, views, published, owner };
}

function readSearch(data: unknown): Track[] {
  const out: Track[] = [];
  const seenIds = new Set<string>();
  const seen = new WeakSet<object>();
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object" || seen.has(node) || out.length >= 24) return;
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    const record = node as Record<string, unknown>;
    const video = record.videoRenderer as
      | {
          videoId?: string;
          title?: unknown;
          lengthText?: unknown;
          viewCountText?: unknown;
          publishedTimeText?: unknown;
        }
      | undefined;
    if (video?.videoId && !seenIds.has(video.videoId)) {
      seenIds.add(video.videoId);
      const title = plainText(video.title);
      const seconds = parseClock(plainText(video.lengthText));
      const track = toTrack({
        id: video.videoId,
        title,
        a11y: "",
        meta: [plainText(video.viewCountText), plainText(video.publishedTimeText)].filter(Boolean).join(" · "),
      });
      if (track) {
        if (seconds !== null) {
          track.seconds = seconds;
          track.kind = seconds < 60 ? "short" : "song";
        }
        out.push(track);
      }
    }
    for (const value of Object.values(record)) walk(value);
  };
  walk(data);
  return out;
}

function findByKey(node: unknown, key: string) {
  const seen = new WeakSet<object>();
  let found: unknown = null;
  const walk = (current: unknown) => {
    if (found || !current || typeof current !== "object" || seen.has(current)) return;
    seen.add(current);
    if (Array.isArray(current)) {
      for (const item of current) walk(item);
      return;
    }
    const record = current as Record<string, unknown>;
    if (record[key]) {
      found = record[key];
      return;
    }
    for (const value of Object.values(record)) walk(value);
  };
  walk(node);
  return found;
}

function plainText(node: unknown): string {
  if (!node) return "";
  if (typeof node === "string") return node;
  if (typeof node !== "object") return "";
  const record = node as {
    simpleText?: string;
    content?: string;
    runs?: Array<{ text?: string }>;
    accessibility?: { accessibilityData?: { label?: string } };
  };
  if (record.simpleText) return record.simpleText;
  if (record.runs?.length) return record.runs.map((run) => run.text || "").join("");
  if (record.content) return record.content;
  return record.accessibility?.accessibilityData?.label ?? "";
}

function parseClock(value: string) {
  const match = value.match(/(\d+):(\d{2})(?::(\d{2}))?/);
  if (!match) return null;
  if (match[3]) return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
  return Number(match[1]) * 60 + Number(match[2]);
}

function toTrack(raw: RawVideo): Track | null {
  if (!raw.id || !raw.title) return null;
  const seconds = parseDuration(raw.a11y);
  const { artist, song } = splitTitle(raw.title);
  return {
    id: raw.id,
    title: raw.title.normalize("NFC"),
    artist,
    song,
    kind: seconds !== null && seconds < 60 ? "short" : "song",
    seconds: seconds ?? 0,
    views: parseViews(raw.meta),
    age: parseAge(raw.meta),
  };
}

function parseDuration(label: string) {
  const hours = label.match(/(\d+)\s*Stunde[n]?(?:,\s*(\d+)\s*Minute[n]?)?(?:,\s*(\d+)\s*Sekunde[n]?)?\s*$/i);
  if (hours && /Stunde/i.test(label.slice(-40))) {
    return Number(hours[1]) * 3600 + Number(hours[2] ?? 0) * 60 + Number(hours[3] ?? 0);
  }
  const minutes = label.match(/(\d+)\s*Minute[n]?(?:,\s*(\d+)\s*Sekunde[n]?)?\s*$/i);
  if (minutes) return Number(minutes[1]) * 60 + Number(minutes[2] ?? 0);
  const seconds = label.match(/(\d+)\s*Sekunde[n]?\s*$/i);
  if (seconds) return Number(seconds[1]);
  return null;
}

function parseViews(meta: string) {
  const text = meta.replace(/\u00a0/g, " ");
  if (/keine aufrufe/i.test(text)) return 0;
  const scaled = text.match(/([\d.,]+)\s*(Mio|Tsd)/i);
  if (scaled) {
    const unit = scaled[2].toLowerCase() === "mio" ? 1_000_000 : 1_000;
    return Math.round(parseDecimal(scaled[1]) * unit);
  }
  const plain = text.match(/([\d.]+)\s*Aufruf/i);
  if (!plain) return 0;
  return Number(plain[1].replace(/\./g, "")) || 0;
}

function parseDecimal(value: string) {
  if (value.includes(",") && value.includes(".")) return Number(value.replace(/\./g, "").replace(",", "."));
  if (value.includes(",")) return Number(value.replace(",", "."));
  return Number(value);
}

function parseAge(meta: string) {
  const parts = meta.split("·").map((part) => part.trim());
  const dated = parts.find((part) => /vor\s+\d|vor\s+einem/i.test(part));
  if (!dated) return "";
  const match = dated.match(/(vor\s+.+)$/i);
  return match?.[1]?.trim() ?? "";
}

function splitTitle(title: string) {
  const base = title
    .replace(/\s*[-–—]\s*Guitar Karaoke\b.*$/i, "")
    .replace(/\s*\/\s*Караоке под гитар.*$/i, "")
    .replace(/\s*Караоке под гитар.*$/i, "")
    .trim()
    .replace(/[\s\-–—]+$/g, "")
    .trim();
  const parts = base
    .split(/\s+[-–—]\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    return { artist: parts[0].normalize("NFC"), song: parts.slice(1).join(" — ").normalize("NFC") };
  }
  return { artist: "", song: (parts[0] || base || title).normalize("NFC") };
}
