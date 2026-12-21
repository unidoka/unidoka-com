"use client";

import { useEffect } from "react";

// 1×1 transparent GIF: replacing a failed src with this removes the
// browser's broken-image glyph while the element keeps its box, so the
// themed background in globals.css shows through.
const TRANSPARENT_PIXEL =
  "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";

function sourceOf(img: HTMLImageElement) {
  return img.currentSrc || img.getAttribute("src") || "";
}

function markBroken(img: HTMLImageElement) {
  if (img.hasAttribute("data-image-fallback")) return;

  // Never mutate the live editor's DOM: ProseMirror owns those nodes and
  // would restore the failed src, which starts an infinite retry loop.
  // Editable galleries already render their own placeholder.
  if (img.closest(".ProseMirror[contenteditable='true']")) return;

  const src = sourceOf(img);
  if (!src) return;
  // SVG without intrinsic dimensions reports naturalWidth 0 even when
  // it rendered fine; never treat those as broken. Next.js optimizer
  // URLs encode the path, so decode before testing.
  let decoded = src;
  try {
    decoded = decodeURIComponent(src);
  } catch {}
  if (/\.svg(?:[?#&]|$)/i.test(decoded) || src.startsWith("data:image/svg")) {
    return;
  }

  img.setAttribute("data-image-fallback", "");
  // Remember what failed so a genuinely new src can clear the surface.
  img.setAttribute("data-image-fallback-src", src);
  img.removeAttribute("srcset");
  img.removeAttribute("sizes");
  img.src = TRANSPARENT_PIXEL;
}

/**
 * Catches broken images everywhere, including ones outside React trees
 * (MDX, dangerouslySetInnerHTML, read-only article content) and turns
 * them into the flat placeholder defined in globals.css. Mounted once in
 * the root layout; renders nothing.
 */
export function ImageFallback() {
  useEffect(() => {
    const onError = (event: Event) => {
      if (event.target instanceof HTMLImageElement) markBroken(event.target);
    };

    // If a new, valid source is assigned later (editor replacement,
    // refetch), let the image win and drop the placeholder surface.
    const onLoad = (event: Event) => {
      if (!(event.target instanceof HTMLImageElement)) return;
      const img = event.target;
      const failedSrc = img.getAttribute("data-image-fallback-src");
      if (!failedSrc) return;

      const current = sourceOf(img);
      if (current === TRANSPARENT_PIXEL || current === failedSrc) return;

      img.removeAttribute("data-image-fallback");
      img.removeAttribute("data-image-fallback-src");
    };

    // Images that failed before hydration never emit an event we can
    // hear, so sweep the document once. markBroken is idempotent and
    // skips editor-managed nodes, so this cannot loop.
    const sweep = () => {
      document.querySelectorAll<HTMLImageElement>("img").forEach((img) => {
        if (img.complete && img.naturalWidth === 0) markBroken(img);
      });
    };

    window.addEventListener("error", onError, true);
    window.addEventListener("load", onLoad, true);
    sweep();

    return () => {
      window.removeEventListener("error", onError, true);
      window.removeEventListener("load", onLoad, true);
    };
  }, []);

  return null;
}
