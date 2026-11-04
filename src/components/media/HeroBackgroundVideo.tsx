"use client";

import React, { useEffect, useState, useRef } from "react";
import { Play, Pause } from "lucide-react";

interface HeroBackgroundVideoProps {
  videoSrc?: string;
  posterSrc?: string;
  className?: string;
  children?: React.ReactNode;
}

export function HeroBackgroundVideo({
  videoSrc = "/media/hero-video.mp4",
  posterSrc,
  className = "",
  children,
}: HeroBackgroundVideoProps) {
  const [canPlayVideo, setCanPlayVideo] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [videoLoaded, setVideoLoaded] = useState<boolean>(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    // 1. Check prefers-reduced-motion
    if (typeof window !== "undefined") {
      const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (prefersReducedMotion) {
        setCanPlayVideo(false);
        return;
      }

      // 2. Check Network Connection (saveData or slow 2G/3G)
      const nav = navigator as unknown as {
        connection?: {
          saveData?: boolean;
          effectiveType?: string;
        };
      };

      if (nav.connection) {
        if (nav.connection.saveData) {
          setCanPlayVideo(false);
          return;
        }
        const slowTypes = ["slow-2g", "2g", "3g"];
        if (nav.connection.effectiveType && slowTypes.includes(nav.connection.effectiveType)) {
          setCanPlayVideo(false);
          return;
        }
      }

      // Capable device and fast connection
      setCanPlayVideo(true);
    }
  }, []);

  const togglePlay = () => {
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
    <div className={`relative overflow-hidden ${className}`}>
      {/* Background Video Layer */}
      {canPlayVideo && (
        <video
          ref={videoRef}
          autoPlay
          loop
          muted
          playsInline
          poster={posterSrc}
          onLoadedData={() => setVideoLoaded(true)}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${
            videoLoaded ? "opacity-35 dark:opacity-25" : "opacity-0"
          }`}
          aria-hidden="true"
        >
          <source src={videoSrc} type="video/mp4" />
        </video>
      )}

      {/* Decorative Luxury Pearl Gradient Overlays for Readability */}
      <div
        className="absolute inset-0 pointer-events-none bg-gradient-to-b from-pearl/90 via-pearl/70 to-pearl dark:from-pearl/90 dark:via-pearl/80 dark:to-pearl"
        aria-hidden="true"
      />

      {/* Video Play/Pause Control (Accessibility requirement) */}
      {canPlayVideo && videoLoaded && (
        <button
          type="button"
          onClick={togglePlay}
          aria-label={isPlaying ? "Pause background video" : "Play background video"}
          className="absolute bottom-4 right-4 z-20 p-2 rounded-full bg-surface/80 backdrop-blur-md border border-muted/20 text-ink/70 hover:text-ink shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-ocean"
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
        </button>
      )}

      {/* Foreground Content */}
      <div className="relative z-10">{children}</div>
    </div>
  );
}
