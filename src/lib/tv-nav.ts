import { useEffect, type RefObject } from "react";

type Direction = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not(:disabled)",
  "input:not(:disabled)",
  "select:not(:disabled)",
  "textarea:not(:disabled)",
  "[tabindex]:not([tabindex='-1'])",
].join(", ");

function isVisibleFocusable(el: HTMLElement): boolean {
  if (el.getAttribute("aria-hidden") === "true") return false;
  if (el.closest("[aria-hidden='true']")) return false;
  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function getCandidates(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter(isVisibleFocusable);
}

function findNextElement(
  current: HTMLElement,
  candidates: HTMLElement[],
  dir: Direction,
): HTMLElement | null {
  const from = current.getBoundingClientRect();
  const fromCx = from.left + from.width / 2;
  const fromCy = from.top + from.height / 2;

  let best: HTMLElement | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const el of candidates) {
    if (el === current) continue;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    const dx = cx - fromCx;
    const dy = cy - fromCy;

    let primary = 0;
    let secondary = 0;
    let overlaps = false;

    if (dir === "ArrowUp") {
      if (cy >= fromCy - 2) continue;
      primary = -dy;
      secondary = Math.abs(dx);
      overlaps = rect.right > from.left && rect.left < from.right;
    } else if (dir === "ArrowDown") {
      if (cy <= fromCy + 2) continue;
      primary = dy;
      secondary = Math.abs(dx);
      overlaps = rect.right > from.left && rect.left < from.right;
    } else if (dir === "ArrowLeft") {
      if (cx >= fromCx - 2) continue;
      primary = -dx;
      secondary = Math.abs(dy);
      overlaps = rect.bottom > from.top && rect.top < from.bottom;
    } else {
      if (cx <= fromCx + 2) continue;
      primary = dx;
      secondary = Math.abs(dy);
      overlaps = rect.bottom > from.top && rect.top < from.bottom;
    }

    // Strongly favor elements aligned on the perpendicular axis (same row/column)
    const alignmentPenalty = overlaps ? secondary * 0.4 : secondary * 3.0 + 120;
    const score = primary + alignmentPenalty;

    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }

  return best;
}

export function useTvSpatialNav(
  enabled: boolean,
  rootRef: RefObject<HTMLElement | null>,
  onEscape?: () => void,
) {
  useEffect(() => {
    if (!enabled) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented) return;

      if (event.key === "Escape" && onEscape) {
        const activeEl = document.activeElement as HTMLElement | null;
        if (activeEl?.tagName !== "INPUT") {
          event.preventDefault();
          onEscape();
          return;
        }
      }

      if (
        event.key !== "ArrowUp" &&
        event.key !== "ArrowDown" &&
        event.key !== "ArrowLeft" &&
        event.key !== "ArrowRight"
      ) {
        return;
      }

      const root = rootRef.current;
      if (!root) return;

      const candidates = getCandidates(root);
      if (!candidates.length) return;

      const activeEl = document.activeElement as HTMLElement | null;

      if (activeEl && activeEl.tagName === "INPUT" && !(activeEl as HTMLInputElement).readOnly) {
        const input = activeEl as HTMLInputElement;
        if (event.key === "ArrowLeft" && (input.selectionStart ?? 0) > 0) return;
        if (event.key === "ArrowRight" && (input.selectionEnd ?? 0) < input.value.length) return;
      }

      event.preventDefault();

      if (!activeEl || !candidates.includes(activeEl)) {
        const visibleCards = candidates.filter((el) => {
          if (el.dataset.tv !== "card") return false;
          const rect = el.getBoundingClientRect();
          return rect.bottom > 0 && rect.top < window.innerHeight;
        });
        const inViewport =
          visibleCards.find((el) => {
            const rect = el.getBoundingClientRect();
            return rect.top >= 0 && rect.bottom <= window.innerHeight;
          }) ??
          visibleCards[0] ??
          candidates.find((el) => {
            const rect = el.getBoundingClientRect();
            return rect.top >= 0 && rect.bottom <= window.innerHeight;
          }) ??
          candidates.find((el) => {
            const rect = el.getBoundingClientRect();
            return rect.bottom > 0 && rect.top < window.innerHeight;
          });
        const fallback =
          inViewport ??
          candidates.find((el) => el.dataset.tv === "search") ??
          candidates[0];
        fallback.focus({ preventScroll: true });
        fallback.scrollIntoView({ block: "nearest", inline: "nearest" });
        return;
      }

      const next = findNextElement(activeEl, candidates, event.key);
      if (!next) return;

      next.focus({ preventScroll: true });
      next.scrollIntoView({ block: "nearest", inline: "nearest" });

      const sticky = root.querySelector<HTMLElement>("[data-tv-sticky='true']");
      if (sticky && !sticky.contains(next)) {
        const stickyRect = sticky.getBoundingClientRect();
        const nextRect = next.getBoundingClientRect();
        if (stickyRect.height > 0 && nextRect.top < stickyRect.bottom && nextRect.bottom > stickyRect.top) {
          window.scrollBy({
            top: nextRect.top - stickyRect.bottom - 12,
            behavior: "auto",
          });
        }
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled, rootRef, onEscape]);
}
