import { useState, useEffect } from "react";
import { DEST, TRANSPORT_CATALOG } from "../data/catalog";

/* ── Shared Debounced Mobile Breakpoint Hook (< 640px) ───────────────── */
export function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mql = window.matchMedia("(max-width: 639px)");
    setIsMobile(mql.matches);

    let timer: ReturnType<typeof setTimeout> | null = null;
    const onChange = (e: MediaQueryListEvent | MediaQueryList) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        setIsMobile(e.matches);
      }, 60);
    };

    if (typeof mql.addEventListener === "function") {
      mql.addEventListener("change", onChange);
      return () => {
        if (timer) clearTimeout(timer);
        mql.removeEventListener("change", onChange);
      };
    } else {
      // Fallback for older browsers
      mql.addListener(onChange);
      return () => {
        if (timer) clearTimeout(timer);
        mql.removeListener(onChange);
      };
    }
  }, []);

  return isMobile;
}

/* ── Smart Idle Image Preloader for Instant Carousel Step Switching ──── */
const preloadedUrls = new Set<string>();

function preloadImageUrl(url: string) {
  if (!url || preloadedUrls.has(url) || typeof window === "undefined") return;
  preloadedUrls.add(url);
  const img = new Image();
  img.decoding = "async";
  img.src = url;
}

export function useIdleImagePreloader(activeDestinationId: number) {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const runPreload = () => {
      // Preload active destination hotels first (both 400w card & 800w front)
      const activeDest =
        DEST.find((d) => d.id === activeDestinationId) || DEST[0];
      activeDest.hotels.forEach((h) => {
        preloadImageUrl(h.img.replace("&w=800", "&w=400").replace("&q=85", "&q=75"));
        preloadImageUrl(h.img);
      });

      // Preload transport catalog images
      TRANSPORT_CATALOG.forEach((tr) => {
        preloadImageUrl(tr.img.replace("&w=800", "&w=400").replace("&q=85", "&q=75"));
        preloadImageUrl(tr.img);
      });

      // Preload remaining destination card thumbnails
      DEST.forEach((d) => {
        preloadImageUrl(d.img.replace("&w=800", "&w=400").replace("&q=85", "&q=75"));
      });
    };

    const ric = (
      window as unknown as {
        requestIdleCallback?: (
          cb: () => void,
          opts?: { timeout: number }
        ) => number;
        cancelIdleCallback?: (id: number) => void;
      }
    ).requestIdleCallback;

    if (typeof ric === "function") {
      const id = ric(runPreload, { timeout: 1500 });
      return () => {
        const cic = (
          window as unknown as { cancelIdleCallback?: (id: number) => void }
        ).cancelIdleCallback;
        if (typeof cic === "function") cic(id);
      };
    } else {
      const timer = setTimeout(runPreload, 1000);
      return () => clearTimeout(timer);
    }
  }, [activeDestinationId]);
}

