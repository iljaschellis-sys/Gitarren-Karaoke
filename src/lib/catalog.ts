import { tracks, type Track } from "@/data/tracks";

export const CHANNEL_URL = "https://www.youtube.com/@PoyPodBoy/videos";
export const CHANNEL_NAME = "PoyPodBoy";
export const CATALOG_NOTE = "Stand 20. November 2026";

export type BrowseKind = "song" | "fav";
export type BrowseSort = "new" | "pop" | "az";
export type BrowseView = "list" | "bands";

export type BrowseFilters = {
  q: string;
  kind: BrowseKind;
  sort: BrowseSort;
  artist: string;
  view: BrowseView;
};

const DE: Record<string, string> = {
  а: "a", б: "b", в: "w", г: "g", д: "d", е: "e", ё: "jo", ж: "sch", з: "z",
  и: "i", й: "j", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r",
  с: "s", т: "t", у: "u", ф: "f", х: "ch", ц: "z", ч: "tsch", ш: "sch",
  щ: "schtsch", ъ: "", ы: "y", ь: "", э: "e", ю: "ju", я: "ja",
};

const EN: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "zh", з: "z",
  и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r",
  с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh",
  щ: "shch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
};

const ALT: Record<string, string> = { ...EN, й: "i", х: "h", ц: "c", ж: "j", ё: "e", ю: "u", я: "a" };
const TSOI: Record<string, string> = { ...EN, й: "i", ё: "e" };
const MAPS = [DE, EN, ALT, TSOI];

const EXTRAS: Array<[RegExp, string]> = [
  [/кукушк/i, "kuckuck cuckoo kukushka kukuschka"],
  [/кино|цой/i, "kino tsoi tsoy zoi zoj zoy viktor coy"],
  [/сектор газа/i, "sektor gaza gasa sector"],
  [/король и шут/i, "korol shut kish"],
  [/сплин/i, "splin spleen"],
  [/ддт/i, "ddt shevchuk schewtschuk"],
  [/агата кристи/i, "agata kristi agatha christie"],
  [/порнофильмы/i, "pornofilmy pornofilmi"],
  [/гражданская/i, "grazhdanskaya grazhdanskaja oborona"],
  [/ленинград/i, "leningrad shnurov schnurow"],
  [/земфира/i, "zemfira semfira"],
  [/би-2|би 2/i, "bi2 bi-2"],
  [/пугач/i, "pugacheva pugatschowa pugatschowa alla"],
  [/бремен/i, "bremen musiker byaki bucky"],
  [/катюша/i, "katjuscha katyusha katusha"],
  [/ёлочк|елочк/i, "yolochka jolochka tannenbaum weihnachten"],
  [/yesterday/i, "beatles gestern"],
  [/smells like|nirvana/i, "nirvana teen spirit"],
  [/ievan|полька евы|polkka/i, "ievan polkka loituma leekspin"],
  [/ärzte|aerzte|deine schuld|schrei nach/i, "aerzte arzte die arzte"],
  [/науменко|зоопарк/i, "naumenko zoopark zoo mikhail mike"],
  [/визбор/i, "vizbor wisbor"],
  [/крематор/i, "krematorij krematory"],
  [/мельница/i, "melnitsa melniza"],
  [/гречка/i, "grechka buchweizen"],
  [/чиж/i, "chizh tschisch"],
  [/осин/i, "osin jewgeni evgeny"],
  [/янк/i, "yanka janka dyagileva"],
  [/кукрыникс/i, "kukryniksy"],
  [/5nizza|пятниц/i, "5nizza pyatnitsa pjatnica soldat"],
  [/паровоз/i, "parovoz nikulin operation y"],
  [/бандито|врунгел/i, "bandito gangsterito wrungel vrungel"],
  [/любoч|любоч/i, "lyubochka ljubochka"],
];

export type IndexedTrack = Track & {
  key: string;
  artistKey: string;
  songVars: string[];
  artistVars: string[];
  blob: string;
};

export function fold(value: string) {
  return value
    .toLowerCase()
    .normalize("NFC")
    .replace(/ё/g, "е")
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9а-я\s]+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function translit(input: string, map: Record<string, string>) {
  let out = "";
  for (const ch of input) out += map[ch] ?? ch;
  return out;
}

function variants(text: string) {
  const lowered = text.toLowerCase().normalize("NFC");
  const list = [fold(lowered)];
  for (const map of MAPS) list.push(fold(translit(lowered, map)));
  for (const value of [...list]) {
    if (value.includes("z")) list.push(value.replaceAll("z", "s"));
  }
  return [...new Set(list.filter(Boolean))];
}

function buildBlob(track: Track, songVars: string[], artistVars: string[]) {
  const raw = `${track.artist} ${track.song} ${track.title}`;
  let extra = "";
  for (const [pattern, add] of EXTRAS) {
    if (pattern.test(raw)) extra += ` ${add}`;
  }
  return fold(`${songVars.join(" ")} ${artistVars.join(" ")} ${variants(track.title).join(" ")} ${extra}`);
}

export function indexTracks(list: Track[]): IndexedTrack[] {
  return list.map((raw) => {
    const track =
      raw.artist.toLowerCase().includes("паровоз") && raw.song.includes("кинофильма")
        ? { ...raw, artist: "Юрий Никулин", song: "Постой, паровоз" }
        : raw;
    const songVars = variants(track.song);
    const artistVars = variants(track.artist);
    const artistKey = fold(track.artist);
    return {
      ...track,
      key: `${artistKey}|${fold(track.song)}`,
      artistKey,
      songVars,
      artistVars,
      blob: buildBlob(track, songVars, artistVars),
    };
  });
}

export const catalog: IndexedTrack[] = indexTracks(tracks);

export function titleMatchesQuery(title: string, query: string) {
  const blob = variants(title).join(" ");
  const tokens = query
    .toLowerCase()
    .normalize("NFC")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((token) => token.length >= 2);
  if (!tokens.length) return false;
  return tokens.every((token) => variants(token).some((variant) => variant.length >= 2 && blob.includes(variant)));
}

export function findTrack(id: string, list: IndexedTrack[] = catalog) {
  return list.find((track) => track.id === id);
}

export function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

export function formatViews(views: number, locale: "de" | "en" | "ru" = "de") {
  const tag = locale === "de" ? "de-DE" : locale === "ru" ? "ru-RU" : "en-US";
  const value = new Intl.NumberFormat(tag).format(views);
  if (locale === "en") return `${value} ${views === 1 ? "view" : "views"}`;
  if (locale === "ru") {
    const abs = Math.abs(Math.trunc(views));
    const n10 = abs % 10;
    const n100 = abs % 100;
    const word =
      n10 === 1 && n100 !== 11 ? "просмотр" : n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14) ? "просмотра" : "просмотров";
    return `${value} ${word}`;
  }
  return `${value} Aufrufe`;
}

export type BrowseSearch = {
  q?: string;
  kind?: "fav";
  sort?: "new" | "az";
  artist?: string;
  view?: "bands";
};

export function parseBrowseSearch(search: Record<string, unknown>): BrowseSearch {
  const q = typeof search.q === "string" ? search.q.slice(0, 80) : "";
  const artist = typeof search.artist === "string" ? search.artist.slice(0, 80) : "";
  return {
    q: q || undefined,
    kind: search.kind === "fav" ? "fav" : undefined,
    sort: search.sort === "new" || search.sort === "az" ? search.sort : undefined,
    artist: artist || undefined,
    view: search.view === "bands" ? "bands" : undefined,
  };
}

export function browseFilters(search: BrowseSearch): BrowseFilters {
  return {
    q: search.q ?? "",
    kind: search.kind ?? "song",
    sort: search.sort ?? "pop",
    artist: search.artist ?? "",
    view: search.view ?? "list",
  };
}

export function toBrowseSearch(filters: BrowseFilters): BrowseSearch {
  return {
    q: filters.q || undefined,
    kind: filters.kind === "song" ? undefined : filters.kind,
    sort: filters.sort === "pop" ? undefined : filters.sort,
    artist: filters.artist || undefined,
    view: filters.view === "bands" ? "bands" : undefined,
  };
}

export type ArtistGroup = { key: string; label: string; songs: IndexedTrack[] };

export function groupByArtist(items: IndexedTrack[], classic: string, locale: "de" | "en" | "ru"): ArtistGroup[] {
  const map = new Map<string, ArtistGroup>();
  for (const track of items) {
    if (track.kind !== "song") continue;
    const key = track.artist ? track.artistKey : "";
    const label = track.artist || classic;
    const current = map.get(key);
    if (!current) {
      map.set(key, { key, label, songs: [track] });
      continue;
    }
    current.songs.push(track);
    if (key && track.artist.length > current.label.length) current.label = track.artist;
  }
  const loc = locale === "en" ? "en" : locale === "de" ? "de" : "ru";
  for (const group of map.values()) {
    group.songs.sort((a, b) => a.song.localeCompare(b.song, loc) || b.views - a.views);
  }
  return [...map.values()].sort((a, b) => {
    if (!a.key) return 1;
    if (!b.key) return -1;
    return a.label.localeCompare(b.label, loc);
  });
}

export type ArtistChip = { key: string; label: string; count: number };

export function topArtists(list: IndexedTrack[] = catalog): ArtistChip[] {
  const map = new Map<string, ArtistChip>();
  for (const track of list) {
    if (track.kind !== "song" || !track.artist) continue;
    const current = map.get(track.artistKey);
    if (!current) {
      map.set(track.artistKey, { key: track.artistKey, label: track.artist, count: 1 });
      continue;
    }
    current.count += 1;
    if (track.artist.length > current.label.length) current.label = track.artist;
  }
  return [...map.values()]
    .filter((artist) => artist.count >= 2)
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "ru"));
}

function levenshtein(a: string, b: string, max: number) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev = new Array<number>(b.length + 1);
  const cur = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    cur[0] = i;
    let rowMin = cur[0] ?? i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const del = (prev[j] ?? 0) + 1;
      const ins = (cur[j - 1] ?? 0) + 1;
      const sub = (prev[j - 1] ?? 0) + cost;
      const next = Math.min(del, ins, sub);
      cur[j] = next;
      if (next < rowMin) rowMin = next;
    }
    if (rowMin > max) return max + 1;
    for (let j = 0; j <= b.length; j += 1) prev[j] = cur[j] ?? 0;
  }
  return prev[b.length] ?? max + 1;
}

function tokenCandidates(token: string) {
  const lowered = token.toLowerCase().normalize("NFC");
  const list = [fold(lowered)];
  for (const map of MAPS) list.push(fold(translit(lowered, map)));
  return [...new Set(list.filter(Boolean))];
}

function tokenScore(track: IndexedTrack, token: string) {
  let best = 0;
  const words = track.blob.split(" ");
  for (const cand of tokenCandidates(token)) {
    if (!cand) continue;
    if (track.songVars.some((value) => value === cand) || track.artistVars.some((value) => value === cand)) {
      best = Math.max(best, 100);
      continue;
    }
    if (
      cand.length >= 3 &&
      (track.songVars.some((value) => value.startsWith(cand)) ||
        track.artistVars.some((value) => value.startsWith(cand)))
    ) {
      best = Math.max(best, 72);
      continue;
    }
    const whole = cand.length <= 2 ? words.some((word) => word === cand) : track.blob.includes(cand);
    if (whole) {
      best = Math.max(best, 44);
      continue;
    }
    if (cand.length < 5) continue;
    for (const word of words) {
      if (word.length < 5 || Math.abs(word.length - cand.length) > 2) continue;
      if (word.slice(0, 2) !== cand.slice(0, 2)) continue;
      const distance = levenshtein(word, cand, 2);
      if (distance === 1) best = Math.max(best, 26);
      else if (distance === 2 && cand.length >= 7 && word.slice(0, 3) === cand.slice(0, 3)) best = Math.max(best, 12);
    }
  }
  return best;
}

function scoreTrack(track: IndexedTrack, query: string) {
  const tokens = fold(query).split(" ").filter(Boolean);
  if (!tokens.length) return 1;
  let score = 0;
  for (const token of tokens) {
    const part = tokenScore(track, token);
    if (part === 0) return 0;
    score += part;
  }
  if (track.kind === "song") score += 4;
  score += Math.min(track.views, 80000) / 20000;
  return score;
}

function sortTracks(items: Array<{ track: IndexedTrack; score: number }>, sort: BrowseSort, queried: boolean) {
  const copy = [...items];
  if (queried) {
    copy.sort((a, b) => b.score - a.score || b.track.views - a.track.views);
    return copy;
  }
  if (sort === "pop") copy.sort((a, b) => b.track.views - a.track.views);
  else if (sort === "az") {
    copy.sort((a, b) => a.track.song.localeCompare(b.track.song, "ru") || a.track.artist.localeCompare(b.track.artist, "ru"));
  }
  return copy;
}

function collect(filters: BrowseFilters, favs: string[], list: IndexedTrack[]) {
  const queried = fold(filters.q).length > 0;
  const rows = list
    .filter((track) => {
      if (track.kind !== "song") return false;
      if (filters.artist && track.artistKey !== filters.artist) return false;
      if (filters.kind === "fav" && !favs.includes(track.id)) return false;
      return true;
    })
    .map((track) => ({ track, score: scoreTrack(track, filters.q) }))
    .filter((row) => row.score > 0);
  return sortTracks(rows, filters.sort, queried).map((row) => row.track);
}

export function queryTracks(filters: BrowseFilters, favs: string[], list: IndexedTrack[] = catalog) {
  return collect(filters, favs, list);
}

export function relatedTracks(track: IndexedTrack, list: IndexedTrack[] = catalog) {
  if (!track.artistKey) return [];
  return list
    .filter((item) => item.id !== track.id && item.kind === "song" && item.artistKey === track.artistKey)
    .sort((a, b) => b.views - a.views)
    .slice(0, 6);
}

export function tvSearchPhrase(track: Track) {
  return `${[track.artist, track.song].filter(Boolean).join(" ")} караоке гитара`;
}

export const songCount = catalog.filter((track) => track.kind === "song").length;
export const shortCount = catalog.filter((track) => track.kind === "short").length;
