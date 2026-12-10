export function watchUrl(id: string) {
  return `https://www.youtube.com/watch?v=${id}`;
}

export function thumbUrl(id: string) {
  return `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
}

export function embedUrl(
  id: string,
  options: { autoplay?: boolean; jsApi?: boolean } = {},
) {
  const params = new URLSearchParams({
    rel: "0",
    modestbranding: "1",
    playsinline: "1",
  });
  if (options.autoplay) {
    params.set("autoplay", "1");
  }
  if (options.jsApi !== false) {
    params.set("enablejsapi", "1");
    if (typeof window !== "undefined" && window.location.origin.startsWith("http")) {
      params.set("origin", window.location.origin);
    }
  }
  return `https://www.youtube.com/embed/${id}?${params.toString()}`;
}

export function subscribeYouTubeEvents(iframe: HTMLIFrameElement | null) {
  if (!iframe?.contentWindow) return;
  iframe.contentWindow.postMessage(
    JSON.stringify({ event: "listening" }),
    "*",
  );
}

export function sendYouTubeCommand(
  iframe: HTMLIFrameElement | null,
  func: "playVideo" | "pauseVideo",
) {
  if (!iframe?.contentWindow) return;
  iframe.contentWindow.postMessage(
    JSON.stringify({ event: "command", func, args: [] }),
    "*",
  );
}

export function seekYouTubeTo(
  iframe: HTMLIFrameElement | null,
  seconds: number,
) {
  if (!iframe?.contentWindow) return;
  const target = Math.max(0, Math.floor(seconds));
  iframe.contentWindow.postMessage(
    JSON.stringify({ event: "command", func: "seekTo", args: [target, true] }),
    "*",
  );
}

declare global {
  interface Window {
    __tvHandleBack?: () => boolean;
  }
}

export function isFireTvWebView() {
  if (typeof navigator === "undefined") return false;
  return navigator.userAgent.includes("GitarrenKaraokeFireTV");
}

export function getFireTvAppVersion(): string | null {
  if (typeof navigator === "undefined") return null;
  const match = navigator.userAgent.match(/GitarrenKaraokeFireTV\/([^\s]+)/);
  return match?.[1] ?? null;
}

export function openYouTube(id: string) {
  const web = watchUrl(id);
  if (isFireTvWebView()) {
    return;
  }
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) {
    window.location.href = `youtube://www.youtube.com/watch?v=${id}`;
    window.setTimeout(() => {
      if (!document.hidden) window.location.href = web;
    }, 800);
    return;
  }
  if (/Android/i.test(ua)) {
    window.location.href = `intent://www.youtube.com/watch?v=${id}#Intent;package=com.google.android.youtube;scheme=https;S.browser_fallback_url=${encodeURIComponent(web)};end`;
    return;
  }
  window.open(web, "_blank", "noopener,noreferrer");
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export async function shareYouTube(id: string, title: string) {
  const url = watchUrl(id);
  const data = { title, url };
  if (typeof navigator.share === "function") {
    try {
      await navigator.share(data);
      return "shared" as const;
    } catch {
      return "cancelled" as const;
    }
  }
  const ok = await copyText(url);
  return ok ? ("copied" as const) : ("failed" as const);
}
