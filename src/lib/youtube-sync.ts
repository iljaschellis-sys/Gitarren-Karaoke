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

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.json() as Promise<T>;
}

export async function syncChannel({ data }: { data: { force?: boolean } }): Promise<ChannelSyncResult> {
  return postJson<ChannelSyncResult>("/api/youtube/sync", flag(data));
}

export async function videoFacts({
  data,
}: {
  data: { id: string };
}): Promise<{ ok: boolean; facts?: VideoFactsResult; error?: string }> {
  const parsed = videoId(data);
  if (!parsed.id) return { ok: false, error: "Ungültige Video-ID" };
  return postJson<{ ok: boolean; facts?: VideoFactsResult; error?: string }>("/api/youtube/facts", parsed);
}

export async function searchChannel({ data }: { data: { q: string } }): Promise<ChannelSyncResult> {
  return postJson<ChannelSyncResult>("/api/youtube/search", queryText(data));
}
