import React, { memo, useState, useRef, useEffect } from "react";

export interface HeroVideoBackdropProps {
  /**
   * Primary video source URL (MP4 / WebM).
   * Can be a local path like "/videos/hero-safari.mp4" or an external CDN URL.
   */
  videoSrc?: string;
  /**
   * High-resolution poster image displayed before video loads or when reduced motion is enabled.
   */
  posterSrc?: string;
  /**
   * Whether to display the ambient motion graphic light rays and atmospheric mist.
   */
  enableMotionGraphics?: boolean;
}

export const HeroVideoBackdrop = memo(function HeroVideoBackdrop({
  videoSrc = "/videos/e_vid.mp4",
  posterSrc = "https://images.unsplash.com/photo-1564760055775-d63b17a55c44?auto=format&fit=crop&w=2000&q=80",
  enableMotionGraphics = true,
}: HeroVideoBackdropProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasReducedMotion, setHasReducedMotion] = useState(false);

  // Check user prefers-reduced-motion preference
  useEffect(() => {
    if (typeof window !== "undefined") {
      const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      setHasReducedMotion(mediaQuery.matches);

      const handleChange = (e: MediaQueryListEvent) => {
        setHasReducedMotion(e.matches);
        if (e.matches && videoRef.current) {
          videoRef.current.pause();
          setIsPlaying(false);
        }
      };

      mediaQuery.addEventListener("change", handleChange);
      return () => mediaQuery.removeEventListener("change", handleChange);
    }
  }, []);

  const togglePlayback = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none select-none z-0"
    >
      {/* ── High-Resolution Poster Image (Always renders underneath for instant paint) ── */}
      <img
        src={posterSrc}
        alt=""
        loading="eager"
        decoding="async"
        className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-1000 ${
          isLoaded && !hasReducedMotion ? "opacity-35" : "opacity-60 scale-105"
        }`}
      />

      {/* ── Background Video Loop (Autoplay, Muted, PlaysInline) ── */}
      {!hasReducedMotion && videoSrc && (
        <video
          ref={videoRef}
          src={videoSrc}
          poster={posterSrc}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          onLoadedData={() => setIsLoaded(true)}
          className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-1000 ${
            isLoaded ? "opacity-45" : "opacity-0"
          }`}
        />
      )}

      {/* ── Motion Graphic Layer 1: Ambient Golden Mist & Atmospheric Drift ── */}
      {enableMotionGraphics && !hasReducedMotion && (
        <div className="absolute inset-0 overflow-hidden mix-blend-screen opacity-40 pointer-events-none">
          <div className="absolute -top-1/4 -left-1/4 w-[150%] h-[150%] bg-[radial-gradient(ellipse_at_center,rgba(212,175,55,0.12)_0%,transparent_60%)] animate-[spinA_60s_linear_infinite]" />
          <div className="absolute top-1/3 -right-1/4 w-[100%] h-[100%] bg-[radial-gradient(circle,rgba(230,126,34,0.08)_0%,transparent_50%)] animate-[glw_8s_ease-in-out_infinite]" />
        </div>
      )}

      {/* ── Motion Graphic Layer 2: Subtle Geometric Canopy Grid / Vignette ── */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,rgba(5,13,6,0.85)_80%,#050d06_100%)] pointer-events-none" />

      {/* ── High-Contrast Luxury Dark Scrim Overlay (Guarantees WCAG AA Text Contrast) ── */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#050d06]/75 via-[#050d06]/55 to-[#050d06] pointer-events-none" />

      {/* ── Subtle Play/Pause Ambient Toggle (Discreet in Bottom Right Corner) ── */}
      {!hasReducedMotion && videoSrc && (
        <div className="absolute bottom-4 right-4 z-20 pointer-events-auto">
          <button
            type="button"
            onClick={togglePlayback}
            title={isPlaying ? "Pause background safari video" : "Play background safari video"}
            aria-label={isPlaying ? "Pause ambient video" : "Play ambient video"}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/60 hover:bg-black/80 backdrop-blur-md border border-white/15 text-[11px] font-medium text-gray-300 hover:text-white transition-all shadow-lg"
          >
            <span className="text-[#d4af37]">{isPlaying ? "⏸" : "▶"}</span>
            <span className="hidden sm:inline">
              {isPlaying ? "Pause Motion" : "Play Motion"}
            </span>
          </button>
        </div>
      )}
    </div>
  );
});

export default HeroVideoBackdrop;
