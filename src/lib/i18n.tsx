import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from "react";

export type Locale = "en" | "ru" | "de";

const KEY = "ppb-lang";

export const BRAND = "PayPodBoy";

type Intro = { name: string; songs: number; subs: string };

export type Copy = {
  langLabel: string;
  appName: string;
  taglineTv: string;
  taglineDesk: (intro: Intro) => string;
  searchLabel: string;
  searchPlaceholder: string;
  clearSearch: string;
  normal: string;
  tvMode: string;
  tvShort: string;
  channel: string;
  kindLabel: string;
  songs: string;
  shorts: string;
  favorites: string;
  bands: string;
  bandsTitle: string;
  nowPlaying: string;
  closePlayer: string;
  viewHint: string;
  sortLabel: string;
  sortPop: string;
  sortNew: string;
  sortAz: string;
  allBands: string;
  recent: string;
  hits: string;
  newOnChannel: string;
  azTitle: string;
  popular: string;
  favEmptyTitle: string;
  favEmptyText: string;
  searchingTitle: string;
  searchingText: (q: string) => string;
  nothingFor: (q: string) => string;
  noSongs: string;
  tryOther: string;
  resetFilters: string;
  shortsInstead: string;
  foundOnYoutube: string;
  alsoShort: string;
  disclaimer: string;
  refreshing: string;
  refresh: string;
  songCount: (n: number) => string;
  shortCount: (n: number) => string;
  onYoutube: (n: number) => string;
  subs: (n: number) => string;
  snapshotNote: string;
  offlineNote: string;
  liveNote: (when: string) => string;
  notFoundTitle: string;
  searchingSong: string;
  notFoundText: string;
  searchingSongText: string;
  backSearch: string;
  backTv: string;
  play: string;
  pause: string;
  prevSong: string;
  nextSong: string;
  rewind10: string;
  forward10: string;
  exitFullscreen: string;
  keyboardOpen: string;
  keyboardClose: string;
  keyboardSpace: string;
  keyboardBackspace: string;
  keyboardClear: string;
  keyboardSwitchToEn: string;
  keyboardSwitchToRu: string;
  classic: string;
  removeFav: string;
  addFav: string;
  fullscreen: string;
  playHere: string;
  playHereTv: string;
  playHereDesk: string;
  ytApp: string;
  openYoutube: string;
  ytAppText: string;
  openYoutubeText: string;
  toTv: string;
  toTvText: string;
  howToTv: string;
  step1: string;
  step2: string;
  step3: string;
  searchPhrase: string;
  copied: string;
  copyPhrase: string;
  ytLink: string;
  share: string;
  linkCopied: string;
  linkFailed: string;
  openDirect: string;
  moreFrom: (artist: string) => string;
  qrLabel: (song: string) => string;
  themeDark: string;
  themeLight: string;
  darkTheme: string;
  lightTheme: string;
  fireTvTitle: string;
  fireTvText: string;
  fireTvDownload: string;
  fireTvReleases: string;
  offlineBanner: string;
  langName: Record<Locale, string>;
};

const nf: Record<Locale, Intl.NumberFormat> = {
  de: new Intl.NumberFormat("de-DE"),
  en: new Intl.NumberFormat("en-US"),
  ru: new Intl.NumberFormat("ru-RU"),
};

function ruPlural(n: number, one: string, few: string, many: string) {
  const abs = Math.abs(Math.trunc(n));
  const n10 = abs % 10;
  const n100 = abs % 100;
  if (n10 === 1 && n100 !== 11) return one;
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
  return many;
}

function num(locale: Locale, n: number) {
  return nf[locale].format(n);
}

const AGE: Record<string, { en: [string, string]; ru: [string, string, string] }> = {
  minute: { en: ["minute", "minutes"], ru: ["минуту", "минуты", "минут"] },
  hour: { en: ["hour", "hours"], ru: ["час", "часа", "часов"] },
  day: { en: ["day", "days"], ru: ["день", "дня", "дней"] },
  week: { en: ["week", "weeks"], ru: ["неделю", "недели", "недель"] },
  month: { en: ["month", "months"], ru: ["месяц", "месяца", "месяцев"] },
  year: { en: ["year", "years"], ru: ["год", "года", "лет"] },
};

function ageKey(word: string) {
  const value = word.toLowerCase();
  if (value.startsWith("minut")) return "minute";
  if (value.startsWith("stund")) return "hour";
  if (value.startsWith("tag")) return "day";
  if (value.startsWith("woch")) return "week";
  if (value.startsWith("monat")) return "month";
  if (value.startsWith("jahr")) return "year";
  return "";
}

export function localizeAge(age: string, locale: Locale) {
  if (!age || locale === "de") return age;
  const dated = age.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (dated) {
    const date = new Date(Number(dated[3]), Number(dated[2]) - 1, Number(dated[1]));
    if (!Number.isNaN(date.getTime())) {
      const formatted = new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-US", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(date);
      if (/premiere/i.test(age)) return locale === "ru" ? `Премьера ${formatted}` : `Premiered ${formatted}`;
      return formatted;
    }
  }
  const match = age.match(/^vor\s+(\d+|einem|einer)\s+(\p{L}+)/iu);
  if (!match) return age;
  const count = match[1] === "einem" || match[1] === "einer" ? 1 : Number(match[1]);
  const unit = AGE[ageKey(match[2])];
  if (!unit || !Number.isFinite(count)) return age;
  if (locale === "en") return count === 1 ? `1 ${unit.en[0]} ago` : `${count} ${unit.en[1]} ago`;
  return `${count} ${ruPlural(count, unit.ru[0], unit.ru[1], unit.ru[2])} назад`;
}

export function formatStamp(iso: string, locale: Locale) {
  const tag = locale === "de" ? "de-DE" : locale === "ru" ? "ru-RU" : "en-US";
  return new Intl.DateTimeFormat(tag, {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function songCount(locale: Locale, n: number) {
  const value = num(locale, n);
  if (locale === "en") return `${value} ${n === 1 ? "song" : "songs"}`;
  if (locale === "ru") return `${value} ${ruPlural(n, "песня", "песни", "песен")}`;
  return `${value} ${n === 1 ? "Song" : "Songs"}`;
}

function shortCount(locale: Locale, n: number) {
  return `${num(locale, n)} ${n === 1 ? "Short" : "Shorts"}`;
}

function subs(locale: Locale, n: number) {
  const value = num(locale, n);
  if (locale === "en") return `${value} ${n === 1 ? "subscriber" : "subscribers"}`;
  if (locale === "ru") return `${value} ${ruPlural(n, "подписчик", "подписчика", "подписчиков")}`;
  return `${value} Abonnenten`;
}

const langName: Record<Locale, string> = { en: "English", ru: "Русский", de: "Deutsch" };

const copy: Record<Locale, Copy> = {
  de: {
    langLabel: "Sprache",
    appName: "Gitarren-Karaoke",
    taglineTv: "Pfeiltasten bewegen, OK spielt den Song hier ab.",
    taglineDesk: ({ name, songs, subs: sub }) =>
      `${songCount("de", songs)} von ${name}${sub ? ` · ${sub}` : ""}. Antippen spielt hier ab.`,
    searchLabel: "Song oder Band suchen",
    searchPlaceholder: "Song oder Band, z. B. Kukushka, Kino, Sektor",
    clearSearch: "Suche leeren",
    normal: "Normal",
    tvMode: "TV-Modus",
    tvShort: "TV",
    channel: "Kanal",
    kindLabel: "Art",
    songs: "Songs",
    shorts: "Shorts",
    favorites: "Favoriten",
    bands: "Bands",
    bandsTitle: "Bands von A bis Z",
    nowPlaying: "Läuft gerade",
    closePlayer: "Player schließen",
    viewHint: "Play im Video zählt als Aufruf auf YouTube.",
    sortLabel: "Sortierung",
    sortPop: "Beliebt",
    sortNew: "Neueste",
    sortAz: "A–Z",
    allBands: "Alle Bands",
    recent: "Zuletzt geöffnet",
    hits: "Treffer",
    newOnChannel: "Neu auf dem Kanal",
    azTitle: "Von A bis Z",
    popular: "Beliebte Songs",
    favEmptyTitle: "Noch keine Favoriten",
    favEmptyText: "Das Herz an einem Song merkt ihn sich auf diesem Gerät.",
    searchingTitle: "YouTube sucht im Kanal",
    searchingText: (q) => `„${q}“ steht nicht im gespeicherten Katalog. Die Kanalsuche von YouTube läuft.`,
    nothingFor: (q) => `Nichts für „${q}“`,
    noSongs: "Keine Songs in dieser Auswahl",
    tryOther: "Anderen Namen versuchen — Kyrillisch, deutsche oder englische Schreibweise funktionieren.",
    resetFilters: "Filter zurücksetzen",
    shortsInstead: "Keine volle Version, aber diese Shorts:",
    foundOnYoutube: "Direkt in der YouTube-Suche des Kanals gefunden:",
    alsoShort: "Auch als Short",
    disclaimer: "Videos bleiben auf YouTube, dies ist keine offizielle App des Kanals.",
    refreshing: "YouTube wird abgefragt",
    refresh: "Aktualisieren",
    songCount: (n) => songCount("de", n),
    shortCount: (n) => shortCount("de", n),
    onYoutube: (n) => `${num("de", n)} auf YouTube`,
    subs: (n) => subs("de", n),
    snapshotNote: "Gespeicherter Stand, 20. November 2026",
    offlineNote: "YouTube gerade nicht erreichbar · gespeicherter Stand",
    liveNote: (when) => `Live von YouTube · ${when}`,
    notFoundTitle: "Diesen Song gibt es hier nicht",
    searchingSong: "Song wird bei YouTube gesucht",
    notFoundText: "Der Link ist unvollständig oder das Video ist nicht mehr im Katalog.",
    searchingSongText: "Der Kanal wird gerade abgefragt.",
    backSearch: "Zur Suche",
    backTv: "Zur TV-Übersicht",
    play: "Abspielen",
    pause: "Pause",
    prevSong: "Vorheriger Song",
    nextSong: "Nächster Song",
    rewind10: "-10s",
    forward10: "+10s",
    exitFullscreen: "Vollbild beenden",
    keyboardOpen: "Tastatur ein- oder ausblenden",
    keyboardClose: "Fertig",
    keyboardSpace: "Leertaste",
    keyboardBackspace: "Zeichen löschen",
    keyboardClear: "Alles löschen",
    keyboardSwitchToEn: "EN",
    keyboardSwitchToRu: "RU",
    classic: "Klassiker",
    removeFav: "Favorit entfernen",
    addFav: "Als Favorit speichern",
    fullscreen: "Vollbild",
    playHere: "Hier abspielen",
    playHereTv: "Direkt im Browser dieses Geräts.",
    playHereDesk: "Läuft hier im Browser, auch auf dem Handy.",
    ytApp: "YouTube-App",
    openYoutube: "YouTube öffnen",
    ytAppText: "App öffnen und von dort auf den TV casten.",
    openYoutubeText: "Neuer Tab — vom Handy aus casten.",
    toTv: "Auf den Fernseher",
    toTvText: "QR-Code scannen oder den Suchbegriff in der TV-App eintippen.",
    howToTv: "So kommt der Song auf den Fernseher",
    step1: "QR-Code mit dem Handy scannen. YouTube öffnet genau diesen Song.",
    step2: "In der YouTube-App auf das Cast-Symbol tippen und den Fernseher wählen.",
    step3: "Oder diese Seite im Browser von Samsung, LG oder Android TV öffnen und Abspielen drücken.",
    searchPhrase: "Suchbegriff für die YouTube-App am TV",
    copied: "Kopiert",
    copyPhrase: "Suchbegriff kopieren",
    ytLink: "YouTube-Link",
    share: "Teilen",
    linkCopied: "YouTube-Link kopiert",
    linkFailed: "Link konnte nicht kopiert werden",
    openDirect: "Startet das Video hier nicht, öffne es direkt in YouTube.",
    moreFrom: (artist) => `Mehr von ${artist}`,
    qrLabel: (song) => `QR-Code für ${song} auf YouTube`,
    themeDark: "Dunkel",
    themeLight: "Hell",
    darkTheme: "Dunkles Design aktivieren",
    lightTheme: "Helles Design aktivieren",
    fireTvTitle: "Fire TV App (APK)",
    fireTvText: "Für Amazon Fire TV & Android TV mit Fernbedienung und Vollbild. Direkt über GitHub herunterladen und z. B. mit der Downloader-App installieren.",
    fireTvDownload: "Fire TV APK herunterladen",
    fireTvReleases: "GitHub Releases",
    offlineBanner: "Keine Internetverbindung – Videos lassen sich erst wieder abspielen, sobald dein Gerät online ist.",
    langName,
  },
  en: {
    langLabel: "Language",
    appName: "Guitar Karaoke",
    taglineTv: "Arrow keys move, OK plays the song here.",
    taglineDesk: ({ name, songs, subs: sub }) =>
      `${songCount("en", songs)} from ${name}${sub ? ` · ${sub}` : ""}. Tap a row to play it here.`,
    searchLabel: "Search for a song or band",
    searchPlaceholder: "Song or band, e.g. Kukushka, Kino, Sektor",
    clearSearch: "Clear search",
    normal: "Normal",
    tvMode: "TV mode",
    tvShort: "TV",
    channel: "Channel",
    kindLabel: "Type",
    songs: "Songs",
    shorts: "Shorts",
    favorites: "Favorites",
    bands: "Bands",
    bandsTitle: "Bands A to Z",
    nowPlaying: "Now playing",
    closePlayer: "Close player",
    viewHint: "Play on the video counts as a view on YouTube.",
    sortLabel: "Sort",
    sortPop: "Popular",
    sortNew: "Newest",
    sortAz: "A–Z",
    allBands: "All bands",
    recent: "Opened recently",
    hits: "Results",
    newOnChannel: "New on the channel",
    azTitle: "A to Z",
    popular: "Popular songs",
    favEmptyTitle: "No favorites yet",
    favEmptyText: "The heart on a song saves it on this device.",
    searchingTitle: "YouTube is searching the channel",
    searchingText: (q) => `“${q}” is not in the saved catalog. YouTube channel search is running.`,
    nothingFor: (q) => `Nothing for “${q}”`,
    noSongs: "No songs in this selection",
    tryOther: "Try another spelling — Cyrillic, English, and German transliteration all work.",
    resetFilters: "Reset filters",
    shortsInstead: "No full version, but these Shorts:",
    foundOnYoutube: "Found directly in the channel’s YouTube search:",
    alsoShort: "Also as a Short",
    disclaimer: "Videos stay on YouTube. This is not an official app of the channel.",
    refreshing: "Asking YouTube",
    refresh: "Refresh",
    songCount: (n) => songCount("en", n),
    shortCount: (n) => shortCount("en", n),
    onYoutube: (n) => `${num("en", n)} on YouTube`,
    subs: (n) => subs("en", n),
    snapshotNote: "Saved catalog, 20 November 2026",
    offlineNote: "YouTube is unreachable right now · saved catalog",
    liveNote: (when) => `Live from YouTube · ${when}`,
    notFoundTitle: "This song is not here",
    searchingSong: "Looking up the song on YouTube",
    notFoundText: "The link is incomplete, or the video is no longer in the catalog.",
    searchingSongText: "The channel is being checked right now.",
    backSearch: "Back to search",
    backTv: "Back to TV list",
    play: "Play",
    pause: "Pause",
    prevSong: "Previous song",
    nextSong: "Next song",
    rewind10: "-10s",
    forward10: "+10s",
    exitFullscreen: "Exit fullscreen",
    keyboardOpen: "Show or hide keyboard",
    keyboardClose: "Done",
    keyboardSpace: "Space",
    keyboardBackspace: "Backspace",
    keyboardClear: "Clear",
    keyboardSwitchToEn: "EN",
    keyboardSwitchToRu: "RU",
    classic: "Classic",
    removeFav: "Remove favorite",
    addFav: "Save as favorite",
    fullscreen: "Fullscreen",
    playHere: "Play here",
    playHereTv: "Right in this device’s browser.",
    playHereDesk: "Plays here in the browser, including on a phone.",
    ytApp: "YouTube app",
    openYoutube: "Open YouTube",
    ytAppText: "Open the app and cast to the TV from there.",
    openYoutubeText: "New tab — cast from your phone.",
    toTv: "On the TV",
    toTvText: "Scan the QR code or type the search phrase in the TV app.",
    howToTv: "How to get the song onto the TV",
    step1: "Scan the QR code with your phone. YouTube opens this exact song.",
    step2: "In the YouTube app, tap the cast icon and choose the TV.",
    step3: "Or open this page in the browser on a Samsung, LG, or Android TV and press play.",
    searchPhrase: "Search phrase for the YouTube app on TV",
    copied: "Copied",
    copyPhrase: "Copy search phrase",
    ytLink: "YouTube link",
    share: "Share",
    linkCopied: "YouTube link copied",
    linkFailed: "Could not copy the link",
    openDirect: "If the video does not start here, open it directly on YouTube.",
    moreFrom: (artist) => `More from ${artist}`,
    qrLabel: (song) => `QR code for ${song} on YouTube`,
    themeDark: "Dark",
    themeLight: "Light",
    darkTheme: "Switch to dark theme",
    lightTheme: "Switch to light theme",
    fireTvTitle: "Fire TV App (APK)",
    fireTvText: "Built for Amazon Fire TV & Android TV with remote control navigation and fullscreen playback. Download directly via GitHub.",
    fireTvDownload: "Download Fire TV APK",
    fireTvReleases: "GitHub Releases",
    offlineBanner: "No internet connection – videos will play again as soon as your device is back online.",
    langName,
  },
  ru: {
    langLabel: "Язык",
    appName: "Гитарное караоке",
    taglineTv: "Стрелки двигают выбор, OK включает песню здесь.",
    taglineDesk: ({ name, songs, subs: sub }) =>
      `${songCount("ru", songs)} канала ${name}${sub ? ` · ${sub}` : ""}. Нажатие включает песню здесь.`,
    searchLabel: "Найти песню или группу",
    searchPlaceholder: "Песня или группа, например Кукушка, Кино, Сектор",
    clearSearch: "Очистить поиск",
    normal: "Обычный",
    tvMode: "Режим ТВ",
    tvShort: "ТВ",
    channel: "Канал",
    kindLabel: "Тип",
    songs: "Песни",
    shorts: "Shorts",
    favorites: "Избранное",
    bands: "Группы",
    bandsTitle: "Группы от А до Я",
    nowPlaying: "Сейчас играет",
    closePlayer: "Закрыть плеер",
    viewHint: "Play в видео считается просмотром на YouTube.",
    sortLabel: "Сортировка",
    sortPop: "Популярные",
    sortNew: "Новые",
    sortAz: "А–Я",
    allBands: "Все группы",
    recent: "Недавно открытые",
    hits: "Результаты",
    newOnChannel: "Новое на канале",
    azTitle: "От А до Я",
    popular: "Популярные песни",
    favEmptyTitle: "Пока нет избранного",
    favEmptyText: "Сердечко у песни сохранит её на этом устройстве.",
    searchingTitle: "YouTube ищет на канале",
    searchingText: (q) => `«${q}» нет в сохранённом каталоге. Идёт поиск по каналу на YouTube.`,
    nothingFor: (q) => `Ничего по запросу «${q}»`,
    noSongs: "В этой подборке нет песен",
    tryOther: "Попробуйте другое написание — кириллица, английская или немецкая транслитерация.",
    resetFilters: "Сбросить фильтры",
    shortsInstead: "Полной версии нет, но есть эти Shorts:",
    foundOnYoutube: "Найдено прямо в поиске канала на YouTube:",
    alsoShort: "Ещё как Short",
    disclaimer: "Видео остаются на YouTube. Это не официальное приложение канала.",
    refreshing: "Запрос к YouTube",
    refresh: "Обновить",
    songCount: (n) => songCount("ru", n),
    shortCount: (n) => shortCount("ru", n),
    onYoutube: (n) => `${num("ru", n)} на YouTube`,
    subs: (n) => subs("ru", n),
    snapshotNote: "Сохранённый каталог, 20 ноября 2026",
    offlineNote: "YouTube сейчас недоступен · сохранённый каталог",
    liveNote: (when) => `Напрямую с YouTube · ${when}`,
    notFoundTitle: "Такой песни здесь нет",
    searchingSong: "Ищем песню на YouTube",
    notFoundText: "Ссылка неполная или видео больше нет в каталоге.",
    searchingSongText: "Канал сейчас обновляется.",
    backSearch: "К поиску",
    backTv: "К списку на ТВ",
    play: "Воспроизвести",
    pause: "Пауза",
    prevSong: "Предыдущая песня",
    nextSong: "Следующая песня",
    rewind10: "-10с",
    forward10: "+10с",
    exitFullscreen: "Выйти из полного экрана",
    keyboardOpen: "Показать или скрыть клавиатуру",
    keyboardClose: "Готово",
    keyboardSpace: "Пробел",
    keyboardBackspace: "Стереть",
    keyboardClear: "Очистить",
    keyboardSwitchToEn: "EN",
    keyboardSwitchToRu: "RU",
    classic: "Классика",
    removeFav: "Убрать из избранного",
    addFav: "В избранное",
    fullscreen: "На весь экран",
    playHere: "Смотреть здесь",
    playHereTv: "Прямо в браузере этого устройства.",
    playHereDesk: "Играет здесь в браузере, в том числе на телефоне.",
    ytApp: "Приложение YouTube",
    openYoutube: "Открыть YouTube",
    ytAppText: "Откройте приложение и оттуда включите трансляцию на ТВ.",
    openYoutubeText: "Новая вкладка — с телефона можно включить трансляцию.",
    toTv: "На телевизор",
    toTvText: "Сканируйте QR-код или введите запрос в приложении на ТВ.",
    howToTv: "Как включить песню на телевизоре",
    step1: "Сканируйте QR-код телефоном. YouTube откроет именно эту песню.",
    step2: "В приложении YouTube нажмите значок трансляции и выберите телевизор.",
    step3: "Или откройте эту страницу в браузере Samsung, LG или Android TV и нажмите воспроизведение.",
    searchPhrase: "Запрос для приложения YouTube на ТВ",
    copied: "Скопировано",
    copyPhrase: "Копировать запрос",
    ytLink: "Ссылка YouTube",
    share: "Поделиться",
    linkCopied: "Ссылка YouTube скопирована",
    linkFailed: "Не удалось скопировать ссылку",
    openDirect: "Если видео здесь не запускается, откройте его прямо в YouTube.",
    moreFrom: (artist) => `Ещё от ${artist}`,
    qrLabel: (song) => `QR-код для ${song} на YouTube`,
    themeDark: "Тёмная",
    themeLight: "Светлая",
    darkTheme: "Включить тёмную тему",
    lightTheme: "Включить светлую тему",
    fireTvTitle: "Приложение для Fire TV (APK)",
    fireTvText: "Оптимизировано для Amazon Fire TV и Android TV с управлением пультом и полным экраном. Скачать напрямую с GitHub.",
    fireTvDownload: "Скачать Fire TV APK",
    fireTvReleases: "Релизы на GitHub",
    offlineBanner: "Нет подключения к интернету — видео снова заработает, когда устройство будет в сети.",
    langName,
  },
};

type I18nValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  copy: Copy;
};

const I18nContext = createContext<I18nValue | null>(null);

function readSaved(): Locale | null {
  if (typeof window === "undefined") return null;
  const saved = window.localStorage.getItem(KEY);
  return saved === "en" || saved === "ru" || saved === "de" ? saved : null;
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>("de");
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const saved = readSaved();
    if (saved) setLocale(saved);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.lang = locale;
    window.localStorage.setItem(KEY, locale);
  }, [locale, ready]);

  const value = useMemo<I18nValue>(() => ({ locale, setLocale, copy: copy[locale] }), [locale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n outside provider");
  return value;
}
