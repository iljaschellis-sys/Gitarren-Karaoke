import { createServerFn } from "@tanstack/react-start";

export type ChannelProfileResult = {
  title: string;
  handle: string;
  subscribers: number;
  subscribersLabel: string;
  videoCount: number | null;
  avatar: string;
};

export type VideoFactsResult = {
  id: string;
  views: number;
  published: string;
  owner: string;
};

export type ChannelSyncResult = {
  ok: boolean;
  fetchedAt?: string;
  reported?: number | null;
  error?: string;
  channel?: ChannelProfileResult | null;
  tracks?: Array<{
    id: string;
    title: string;
    artist: string;
    song: string;
    kind: "song" | "short";
    seconds: number;
    views: number;
    age: string;
  }>;
};

function flag(input: unknown) {
  return {
    force: Boolean(input && typeof input === "object" && "force" in input && (input as { force?: unknown }).force),
  };
}

function videoId(input: unknown) {
  const id =
    input && typeof input === "object" && "id" in input ? String((input as { id?: unknown }).id ?? "") : "";
  return { id: /^[\w-]{6,20}$/.test(id) ? id : "" };
}

function queryText(input: unknown) {
  const q =
    input && typeof input === "object" && "q" in input ? String((input as { q?: unknown }).q ?? "") : "";
  return { q: q.replace(/\s+/g, " ").trim().slice(0, 80) };
}

export const syncChannel = createServerFn({ method: "POST" })
  .validator(flag)
  .handler(async ({ data }): Promise<ChannelSyncResult> => {
    const { loadChannel } = await import("./youtube-channel.server");
    const result = await loadChannel(data.force);
    if (!result.ok) return { ok: false, error: result.error };
    return {
      ok: true,
      fetchedAt: result.fetchedAt,
      reported: result.reported,
      channel: result.channel,
      tracks: result.tracks,
    };
  });

export const videoFacts = createServerFn({ method: "POST" })
  .validator(videoId)
  .handler(async ({ data }): Promise<{ ok: boolean; facts?: VideoFactsResult; error?: string }> => {
    if (!data.id) return { ok: false, error: "Ungültige Video-ID" };
    const { loadVideoFacts } = await import("./youtube-channel.server");
    return loadVideoFacts(data.id);
  });

export const searchChannel = createServerFn({ method: "POST" })
  .validator(queryText)
  .handler(async ({ data }): Promise<ChannelSyncResult> => {
    const { searchUploads } = await import("./youtube-channel.server");
    const result = await searchUploads(data.q);
    if (!result.ok) return { ok: false, error: result.error };
    return { ok: true, tracks: result.tracks };
  });
