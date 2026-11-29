export function watchUrl(id: string) {
  return `https://www.youtube.com/watch?v=${id}`;
}

export function thumbUrl(id: string) {
  return `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
}

export function embedUrl(id: string) {
  // No autoplay: YouTube does not count a view when an embed starts by itself.
  // Playback has to begin from the player's own play control.
  const params = new URLSearchParams({
    rel: "0",
    modestbranding: "1",
    playsinline: "1",
  });
  return `https://www.youtube.com/embed/${id}?${params.toString()}`;
}

export function openYouTube(id: string) {
  const web = watchUrl(id);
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
