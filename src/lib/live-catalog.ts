import { useEffect, useState, useSyncExternalStore } from "react";
import { catalog, indexTracks, titleMatchesQuery, type IndexedTrack } from "@/lib/catalog";
import { searchChannel, syncChannel, videoFacts, type ChannelProfileResult, type VideoFactsResult } from "@/lib/youtube-sync";

export type LiveCatalog = {
  tracks: IndexedTrack[];
  source: "snapshot" | "youtube";
  fetchedAt: string | null;
  offline: boolean;
  refreshing: boolean;
  settled: boolean;
  channel: ChannelProfileResult | null;
};

let current: LiveCatalog = {
  tracks: catalog,
  source: "snapshot",
  fetchedAt: null,
  offline: false,
  refreshing: false,
  settled: false,
  channel: null,
};

const listeners = new Set<() => void>();
let inflight: Promise<void> | null = null;
let generation = 0;

function emit(next: LiveCatalog) {
  current = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function refreshCatalog(force = false) {
  if (inflight && !force) return inflight;
  const ticket = ++generation;
  emit({ ...current, refreshing: true });
  const job = syncChannel({ data: { force } })
    .then((result) => {
      if (ticket !== generation) return;
      if (!result.ok || !result.tracks?.length || !result.fetchedAt) {
        emit({
          ...current,
          refreshing: false,
          settled: true,
          offline: current.source !== "youtube",
        });
        return;
      }
      emit({
        tracks: indexTracks(result.tracks),
        source: "youtube",
        fetchedAt: result.fetchedAt,
        offline: false,
        refreshing: false,
        settled: true,
        channel: result.channel ?? current.channel,
      });
    })
    .catch(() => {
      if (ticket !== generation) return;
      emit({
        ...current,
        refreshing: false,
        settled: true,
        offline: current.source !== "youtube",
      });
    })
    .finally(() => {
      if (ticket === generation) inflight = null;
    });
  inflight = job;
  return job;
}

export function useLiveCatalog() {
  const value = useSyncExternalStore(subscribe, () => current, () => current);
  useEffect(() => {
    void refreshCatalog(false);
  }, []);
  return value;
}

export function useVideoFacts(id: string) {
  const [facts, setFacts] = useState<VideoFactsResult | null>(null);
  useEffect(() => {
    let cancel = false;
    setFacts(null);
    void videoFacts({ data: { id } })
      .then((result) => {
        if (!cancel && result.ok && result.facts) setFacts(result.facts);
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, [id]);
  return facts;
}

export function useChannelSearch(query: string, enabled: boolean) {
  const [state, setState] = useState<{ q: string; tracks: IndexedTrack[]; status: "idle" | "loading" | "done" }>({
    q: "",
    tracks: [],
    status: "idle",
  });
  useEffect(() => {
    const q = query.trim();
    if (!enabled || q.length < 3) {
      setState({ q, tracks: [], status: "idle" });
      return;
    }
    let cancel = false;
    setState({ q, tracks: [], status: "loading" });
    const timer = window.setTimeout(() => {
      void searchChannel({ data: { q } })
        .then((result) => {
          if (cancel) return;
          const tracks = result.ok
            ? indexTracks(result.tracks ?? []).filter((track) => titleMatchesQuery(track.title, q))
            : [];
          setState({ q, tracks, status: "done" });
        })
        .catch(() => {
          if (!cancel) setState({ q, tracks: [], status: "done" });
        });
    }, 400);
    return () => {
      cancel = true;
      window.clearTimeout(timer);
    };
  }, [query, enabled]);
  return state;
}
