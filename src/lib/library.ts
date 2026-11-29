import { useCallback, useEffect, useState } from "react";

const FAV_KEY = "gk:favs";
const RECENT_KEY = "gk:recent";
const EVENT = "gk-library";

function readList(key: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => typeof item === "string");
  } catch {
    return [];
  }
}

function writeList(key: string, ids: string[]) {
  localStorage.setItem(key, JSON.stringify(ids));
  window.dispatchEvent(new Event(EVENT));
}

export function touchRecent(id: string) {
  if (typeof window === "undefined") return;
  const next = [id, ...readList(RECENT_KEY).filter((item) => item !== id)].slice(0, 12);
  writeList(RECENT_KEY, next);
}

export function useLibrary() {
  const [favs, setFavs] = useState<string[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => {
      setFavs(readList(FAV_KEY));
      setRecent(readList(RECENT_KEY));
      setReady(true);
    };
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const toggleFav = useCallback((id: string) => {
    const current = readList(FAV_KEY);
    const next = current.includes(id) ? current.filter((item) => item !== id) : [id, ...current];
    writeList(FAV_KEY, next);
  }, []);

  return { favs, recent, ready, toggleFav, isFav: (id: string) => favs.includes(id) };
}
