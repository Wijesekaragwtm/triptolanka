import React, {
  Component,
  ErrorInfo,
  ReactNode,
  useState,
  useRef,
  useEffect,
  useCallback,
  useMemo,
  memo,
} from "react";
import {
  AppRoute,
  CarouselCardItem,
  CarouselStep,
  DestinationItem,
  FullTourState,
  MealPlanId,
  PlanMode,
  SavedTourBooking,
  ThemeMode,
  TransportId,
} from "./types/tour";
import {
  BIA,
  ci,
  createRecommendedDay,
  DEST,
  G,
  getAutoThemeMode,
  MEAL_CATALOG,
  NIGHT,
  setActiveThemePalette,
  TRANSPORT_CATALOG,
  WA,
  sortDestinationsByRoute,
  getNearbyUnselectedPlaces,
  calculateStopDaysFromHours,
} from "./data/catalog";
import { Carousel } from "./components/Carousel";
import { TourControlBar } from "./components/TourControlBar";
import { HeroVideoBackdrop } from "./components/HeroVideoBackdrop";
import { HeroQuickStart, SafariPresetId } from "./components/HeroQuickStart";
import { MapOverlay } from "./components/MapOverlay";
import { RichEntityDetailModal, RichEntityData } from "./components/RichEntityDetailModal";
import { WholeTourVehicleModal } from "./components/WholeTourVehicleModal";
import {
  Calculator,
  MobileDrawer,
  calculateTourPricing,
} from "./components/Calculator";
import { CheckoutModal } from "./components/CheckoutModal";
import {
  AuthPageView,
  PortalModal,
  RoleWorkspaceView,
} from "./components/PortalModal";
import { PublicPages } from "./components/PublicPages";
import {
  AuthProvider,
  getDefaultRouteForRole,
  useAuth,
} from "./context/AuthContext";
import {
  addDaysToDateStr,
  dbService,
  getDefaultStartDate,
  subscribeDb,
} from "./services/dbService";
import { useIsMobile, useIdleImagePreloader } from "./hooks/usePerf";

/* ── Typography loaded natively via next/font/google in _app.js ────── */
function useGoogleFonts() {
  // Plus Jakarta Sans is loaded natively via Next.js 14 font optimization
}

/* ── Lightweight Audio Hook (Eliminates CPU/AudioContext loops) ───────── */
function useAudio() {
  const [muted] = useState(true);
  const toggle = useCallback(() => {}, []);
  const playTik = useCallback(() => {}, []);
  return { muted, toggle, playTik };
}

/* ── Canvas Particles removed to eliminate mobile GPU/CPU overhead ────── */
const Particles = memo(function Particles() {
  return null;
});

/* ══════════════════════════════════════════════
   HEADER - Includes Theme Toggle (🌙/☀️), Audio & Login/Portal Button
══════════════════════════════════════════════ */
const Header = memo(function Header({
  mob,
  muted,
  themeMode,
  userRoleLabel,
  userAvatarUrl,
  onToggleTheme,
  onAudio,
  onOpenPortal,
  onNav,
  onBookSafari,
}: {
  mob: boolean;
  muted: boolean;
  themeMode: ThemeMode;
  userRoleLabel?: string | null;
  userAvatarUrl?: string;
  onToggleTheme: () => void;
  onAudio: () => void;
  onOpenPortal: () => void;
  onNav: (page: string) => void;
  onBookSafari: () => void;
}) {
  const [le, setLe] = useState(false);
  return (
    <header
      className="sticky top-0 z-50 w-full backdrop-blur-xl border-b transition-colors"
      style={{
        background: G.nav,
        borderColor: `${G.gold}20`,
        height: mob ? "64px" : "72px",
      }}
    >
      <div className="max-w-7xl mx-auto h-full px-4 md:px-8 flex items-center justify-between gap-4">
        {/* Brand Logo / Wordmark */}
        <div
          className="flex items-center gap-3 cursor-pointer select-none flex-shrink-0"
          onClick={() => onNav && onNav("HOME")}
        >
          {!le ? (
            <img
              src="Logo.png"
              alt="Pearlians Safaris"
              loading="eager"
              className="h-9 md:h-11 w-auto object-contain"
              onError={() => setLe(true)}
            />
          ) : (
            <div className="flex items-center gap-2.5">
              <span className="text-2xl">🐘</span>
              <div>
                <div className="text-lg font-bold tracking-widest text-[#d4af37]">
                  PEARLIANS
                </div>
                <div className="text-[10px] tracking-widest uppercase text-gray-400">
                  Luxury Ceylon Safaris
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Desktop Primary Navigation */}
        {!mob && (
          <nav className="flex items-center gap-6">
            {[
              { label: "Explore Safaris", key: "EXPLORE" },
              { label: "Curated Packages", key: "PACKAGES" },
              { label: "Our Fleet", key: "FLEET" },
              { label: "Guest Stories", key: "REVIEWS" },
              { label: "About", key: "ABOUT" },
            ].map((item) => (
              <a
                key={item.key}
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  if (onNav) onNav(item.key);
                }}
                className="text-xs font-semibold uppercase tracking-wider text-gray-300 hover:text-[#d4af37] transition-colors whitespace-nowrap"
              >
                {item.label}
              </a>
            ))}
          </nav>
        )}

        {/* Right Controls (Theme, Sound, Account Portal, Book CTA) */}
        <div className="flex items-center gap-2 md:gap-3 flex-shrink-0">
          {/* Dynamic Theme Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            title={
              themeMode === "NIGHT"
                ? "Switch to MISTY SUNFLARE (Day Theme)"
                : "Switch to MIDNIGHT JUNGLE (Night Theme)"
            }
            className="h-8 md:h-9 px-2.5 md:px-3 rounded-full border border-[#d4af37]/30 bg-black/30 hover:bg-[#d4af37]/10 text-xs font-bold text-[#d4af37] transition-all flex items-center gap-1.5"
          >
            <span className="text-sm">{themeMode === "NIGHT" ? "🌙" : "☀️"}</span>
            {!mob && <span className="text-[11px] tracking-wider">{themeMode}</span>}
          </button>

          {/* Sound Toggle */}
          <button
            type="button"
            onClick={onAudio}
            title={muted ? "Unmute Nature Ambience" : "Mute Sound"}
            className="w-8 h-8 md:w-9 md:h-9 rounded-full border border-white/15 bg-black/30 hover:bg-white/10 text-xs flex items-center justify-center transition-all text-[#d4af37]"
            aria-label="Toggle Sound"
          >
            {muted ? "🔇" : "🔊"}
          </button>

          {/* User Account / Multi-Role Portal */}
          <button
            type="button"
            onClick={onOpenPortal}
            className="h-8 md:h-9 px-3 rounded-full border border-[#d4af37]/40 bg-[#d4af37]/10 hover:bg-[#d4af37]/20 text-[#d4af37] text-xs font-bold transition-all flex items-center gap-2"
          >
            {userAvatarUrl ? (
              <img
                src={userAvatarUrl}
                alt="Profile"
                className="w-5 h-5 rounded-full object-cover border border-[#d4af37]"
              />
            ) : (
              <span className="text-xs">👤</span>
            )}
            <span className="whitespace-nowrap hidden sm:inline">
              {userRoleLabel || "Guest Portal"}
            </span>
          </button>

          {/* Header Primary CTA */}
          {!mob && (
            <button
              type="button"
              onClick={onBookSafari}
              className="h-8 md:h-9 px-4 rounded-full bg-[#d4af37] hover:bg-[#f3e5ab] text-[#07130a] text-xs font-bold uppercase tracking-wider transition-all shadow-md shadow-[#d4af37]/20 whitespace-nowrap"
            >
              Plan Safari
            </button>
          )}
        </div>
      </div>
    </header>
  );
});

/* ══════════════════════════════════════════════
   SAFARIS PAGE - vertical destination listing
══════════════════════════════════════════════ */
const SafarisPage = memo(function SafarisPage({
  onViewDetails,
  onBook,
}: {
  onViewDetails: (d: DestinationItem) => void;
  onBook: (d: DestinationItem) => void;
}) {
  const mob = useIsMobile();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState("ALL");

  const tags = [
    "ALL",
    "ELEPHANTS",
    "LEOPARDS",
    "FORTRESS",
    "HERITAGE",
    "OCEAN",
    "BEACHES",
  ];

  const filteredDestinations = useMemo(() => {
    return DEST.filter((d) => {
      const matchTag =
        selectedTag === "ALL" ||
        d.tag.toUpperCase().includes(selectedTag) ||
        d.d.toUpperCase().includes(selectedTag) ||
        d.n.toUpperCase().includes(selectedTag);

      const q = searchQuery.trim().toLowerCase();
      const matchQuery =
        !q ||
        d.n.toLowerCase().includes(q) ||
        d.tag.toLowerCase().includes(q) ||
        d.d.toLowerCase().includes(q) ||
        (d.recommendedPlaces &&
          d.recommendedPlaces.some((p) => p.toLowerCase().includes(q)));

      return matchTag && matchQuery;
    });
  }, [searchQuery, selectedTag]);

  const hav = (
    a: { lat: number; lng: number },
    b: { lat: number; lng: number }
  ) => {
    const R = 6371;
    const dLat = ((b.lat - a.lat) * Math.PI) / 180;
    const dLng = ((b.lng - a.lng) * Math.PI) / 180;
    const s =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((a.lat * Math.PI) / 180) *
        Math.cos((b.lat * Math.PI) / 180) *
        Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
  };
  return (
    <div
      style={{
        position: "relative",
        zIndex: 10,
        maxWidth: 960,
        margin: "0 auto",
        padding: mob ? "24px 16px 100px" : "48px 32px 80px",
        animation: "fIn .5s ease both",
      }}
    >
      <div style={{ textAlign: "center", marginBottom: mob ? 22 : 32 }}>
        <div
          style={{
            fontSize: 11,
            letterSpacing: 5,
            color: G.gold,
            marginBottom: 10,
            fontWeight: 600,
          }}
        >
          ⬡ PEARLIANS COLLECTION
        </div>
        <h1
          style={{
            margin: "0 0 8px",
            fontSize: mob ? 30 : 46,
            fontWeight: 300,
            letterSpacing: 5,
            lineHeight: 1.1,
          }}
        >
          OUR{" "}
          <em
            style={{
              background: `linear-gradient(90deg,${G.gold} 0%,${G.acc} 50%,${G.gold} 100%)`,
              backgroundSize: "600px",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              animation: "shimT 4.5s linear infinite",
            }}
          >
            Safaris
          </em>
        </h1>
        <p
          style={{
            color: G.dm,
            fontSize: 12,
            letterSpacing: 2.5,
            maxWidth: 520,
            margin: "0 auto 20px",
          }}
        >
          SIX SIGNATURE JOURNEYS · PRIVATE TRANSFERS FROM BANDARANAIKE
          INTERNATIONAL
        </p>

        {/* Search Input & Category Pills */}
        <div style={{ maxWidth: 480, margin: "0 auto 16px", position: "relative" }}>
          <input
            type="text"
            placeholder="Search wildlife, safari parks, or luxury destinations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: "100%",
              padding: "11px 18px 11px 38px",
              borderRadius: 30,
              background: "rgba(5, 12, 5, 0.8)",
              border: `1px solid ${G.bd}`,
              color: G.tx,
              fontSize: 12,
              outline: "none",
              boxShadow: "0 4px 18px rgba(0,0,0,0.35)",
            }}
          />
          <span
            style={{
              position: "absolute",
              left: 14,
              top: "50%",
              transform: "translateY(-50%)",
              fontSize: 13,
              opacity: 0.65,
            }}
          >
            🔍
          </span>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              style={{
                position: "absolute",
                right: 14,
                top: "50%",
                transform: "translateY(-50%)",
                background: "transparent",
                border: "none",
                color: G.dm,
                cursor: "pointer",
                fontSize: 13,
              }}
            >
              ✕
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            flexWrap: "wrap",
            gap: 7,
          }}
        >
          {tags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(tag)}
              style={{
                padding: "6px 13px",
                borderRadius: 20,
                border:
                  selectedTag === tag ? `1px solid ${G.gold}` : `1px solid ${G.bd}`,
                background:
                  selectedTag === tag
                    ? `linear-gradient(135deg, ${G.acc}33, ${G.gold}22)`
                    : "rgba(5, 12, 5, 0.4)",
                color: selectedTag === tag ? G.gold : G.dm,
                fontSize: 11.5,
                fontWeight: 700,
                cursor: "pointer",
                letterSpacing: 1,
                transition: "all 0.2s ease",
              }}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      {filteredDestinations.length === 0 ? (
        <div
          style={{
            textAlign: "center",
            padding: "48px 20px",
            background: G.glass,
            borderRadius: 16,
            border: `1px solid ${G.bd}`,
          }}
        >
          <div style={{ fontSize: 28, marginBottom: 8 }}>🌿</div>
          <div
            style={{
              fontSize: 14,
              fontWeight: 700,
              color: G.tx,
              marginBottom: 4,
            }}
          >
            No Expeditions Matching &ldquo;{searchQuery}&rdquo;
          </div>
          <div style={{ fontSize: 11, color: G.dm, marginBottom: 14 }}>
            Try selecting a different filter pill or clear your search term.
          </div>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setSelectedTag("ALL");
            }}
            style={{
              padding: "7px 16px",
              borderRadius: 8,
              border: `1px solid ${G.gold}`,
              background: "transparent",
              color: G.gold,
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: mob ? "1fr" : "1fr 1fr",
            gap: mob ? 18 : 24,
          }}
        >
          {filteredDestinations.map((d) => {
          const km = Math.round(hav(BIA, d) * 1.3);
          const hrs = (km / 55).toFixed(1);
          return (
            <div
              key={d.id}
              style={{
                background: G.glass,
                border: `1px solid ${G.bd}`,
                borderRadius: 18,
                overflow: "hidden",
                transition: "transform .3s ease,box-shadow .3s ease",
              }}
            >
              <div
                style={{
                  position: "relative",
                  height: mob ? 180 : 210,
                  overflow: "hidden",
                }}
              >
                <img
                  src={d.img}
                  alt={d.n}
                  loading="lazy"
                  decoding="async"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    transition: "transform .6s ease",
                  }}
                  onMouseOver={(e) =>
                    (e.currentTarget.style.transform = "scale(1.06)")
                  }
                  onMouseOut={(e) =>
                    (e.currentTarget.style.transform = "scale(1)")
                  }
                />
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background:
                      "linear-gradient(to top,rgba(0,0,0,.7) 0%,transparent 55%)",
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    top: 14,
                    left: 14,
                    display: "flex",
                    gap: 8,
                    alignItems: "center",
                  }}
                >
                  <span
                    style={{
                      fontSize: 11,
                      letterSpacing: 2,
                      background: `${G.acc}cc`,
                      color: "#fff",
                      padding: "3px 10px",
                      borderRadius: 3,
                      fontWeight: 700,
                    }}
                  >
                    {d.tag}
                  </span>
                </div>
                <div
                  style={{
                    position: "absolute",
                    bottom: 14,
                    left: 16,
                    right: 16,
                  }}
                >
                  <div
                    style={{
                      fontSize: mob ? 22 : 26,
                      fontWeight: 600,
                      letterSpacing: 2,
                      color: "#F5F0E8",
                      textShadow: "0 2px 12px rgba(0,0,0,.7)",
                    }}
                  >
                    {d.e} {d.n}
                  </div>
                </div>
              </div>

              <div
                style={{
                  padding: mob ? "16px 16px 18px" : "20px 22px 22px",
                }}
              >
                <p
                  style={{
                    fontSize: 12,
                    color: G.dm,
                    lineHeight: 1.85,
                    margin: "0 0 16px",
                  }}
                >
                  {d.d}
                </p>

                <div
                  style={{
                    display: "flex",
                    gap: mob ? 12 : 20,
                    marginBottom: 18,
                    flexWrap: "wrap",
                  }}
                >
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 7 }}
                  >
                    <span style={{ fontSize: 15 }}>📍</span>
                    <div>
                      <div
                        style={{
                          fontSize: 11,
                          letterSpacing: 2,
                          color: G.dm,
                        }}
                      >
                        DISTANCE
                      </div>
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 600,
                          color: G.gold,
                        }}
                      >
                        {km} km
                      </div>
                    </div>
                  </div>
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 7 }}
                  >
                    <span style={{ fontSize: 15 }}>🚙</span>
                    <div>
                      <div
                        style={{
                          fontSize: 11,
                          letterSpacing: 2,
                          color: G.dm,
                        }}
                      >
                        DRIVE TIME
                      </div>
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 600,
                          color: G.gold,
                        }}
                      >
                        ~{hrs} hrs
                      </div>
                    </div>
                  </div>
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 7 }}
                  >
                    <span style={{ fontSize: 15 }}>⭐</span>
                    <div>
                      <div
                        style={{
                          fontSize: 11,
                          letterSpacing: 2,
                          color: G.dm,
                        }}
                      >
                        RATING
                      </div>
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 600,
                          color: G.gold,
                        }}
                      >
                        ★★★★★
                      </div>
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", gap: 10 }}>
                  <button
                    onClick={() => onViewDetails && onViewDetails(d)}
                    style={{
                      flex: 1,
                      padding: "11px 0",
                      background: `${G.gold}12`,
                      border: `1px solid ${G.gold}44`,
                      color: G.gold,
                      borderRadius: 10,
                      cursor: "pointer",
                      fontSize: 11.5,
                      letterSpacing: 3,
                      fontWeight: 700,
                      transition: "background .2s ease",
                    }}
                    onMouseOver={(e) =>
                      (e.currentTarget.style.background = `${G.gold}28`)
                    }
                    onMouseOut={(e) =>
                      (e.currentTarget.style.background = `${G.gold}12`)
                    }
                  >
                    🗺 VIEW DETAILS
                  </button>
                  <button
                    onClick={() => onBook && onBook(d)}
                    style={{
                      flex: 1,
                      padding: "11px 0",
                      background: G.acc,
                      border: "none",
                      color: "#fff",
                      borderRadius: 10,
                      cursor: "pointer",
                      fontSize: 11.5,
                      letterSpacing: 3,
                      fontWeight: 700,
                      transition: "opacity .2s ease",
                      boxShadow: `0 4px 16px ${G.acc}44`,
                    }}
                    onMouseOver={(e) => (e.currentTarget.style.opacity = "0.85")}
                    onMouseOut={(e) => (e.currentTarget.style.opacity = "1")}
                  >
                    📱 CALCULATE PRICE
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      )}
    </div>
  );
});

/* ══════════════════════════════════════════════
   GALLERY PAGE - masonry photo grid
══════════════════════════════════════════════ */
const GAL: { src: string; cap: string; h: "tall" | "med" | "short" }[] = [
  {
    src: ci("https://images.unsplash.com/photo-1564760055775-d63b17a55c44", 1000),
    cap: "Udawalawe elephant herd at golden hour",
    h: "tall",
  },
  {
    src: ci("https://images.unsplash.com/photo-1474511320723-9a56873571b7", 800),
    cap: "Leopard on the prowl - Yala Block I",
    h: "med",
  },
  {
    src: ci("https://images.unsplash.com/photo-1596401057633-54a8fe8ef4da", 800),
    cap: "Luxury eco-lodge nestled in the canopy",
    h: "short",
  },
  {
    src: ci("https://images.unsplash.com/photo-1516426122078-c23e76319801", 1000),
    cap: "Blue whale breaching off Mirissa coast",
    h: "tall",
  },
  {
    src: ci("https://images.unsplash.com/photo-1578662996442-48f60103fc96", 800),
    cap: "Sigiriya Lion Rock at sunrise",
    h: "med",
  },
  {
    src: ci("https://images.unsplash.com/photo-1455587734955-081b22074882", 800),
    cap: "Boutique pool villa - private safari lodge",
    h: "short",
  },
  {
    src: ci("https://images.unsplash.com/photo-1547471080-7cc2caa01a7e", 800),
    cap: "Trincomalee turquoise bay from Koneswaram",
    h: "med",
  },
  {
    src: ci("https://images.unsplash.com/photo-1551649001-7a2482d98d05", 1000),
    cap: "4×4 safari jeep at dawn patrol",
    h: "tall",
  },
  {
    src: ci("https://images.unsplash.com/photo-1558618666-fcd25c85cd64", 800),
    cap: "Kandy Temple of the Tooth at dusk",
    h: "short",
  },
  {
    src: ci("https://images.unsplash.com/photo-1585970480901-90d6bb2a48b5", 800),
    cap: "Close encounter - wild Sri Lankan elephant",
    h: "med",
  },
  {
    src: ci("https://images.unsplash.com/photo-1540541338287-41700207dee6", 800),
    cap: "Infinity pool overlooking the wilderness",
    h: "short",
  },
  {
    src: ci("https://images.unsplash.com/photo-1456926631375-92c8ce872def", 1000),
    cap: "Spotted deer herd - Yala evening safari",
    h: "tall",
  },
];

const GalleryPage = memo(function GalleryPage({
  onOpenItem,
}: {
  onOpenItem?: (item: (typeof GAL)[0]) => void;
}) {
  const mob = useIsMobile();
  const [hovIdx, setHovIdx] = useState(-1);
  return (
    <div
      style={{
        position: "relative",
        zIndex: 10,
        maxWidth: 1060,
        margin: "0 auto",
        padding: mob ? "24px 14px 100px" : "48px 28px 80px",
        animation: "fIn .5s ease both",
      }}
    >
      <div style={{ textAlign: "center", marginBottom: mob ? 24 : 40 }}>
        <div
          style={{
            fontSize: 11,
            letterSpacing: 5,
            color: G.gold,
            marginBottom: 10,
            fontWeight: 600,
          }}
        >
          ⬡ PEARLIANS COLLECTION
        </div>
        <h1
          style={{
            margin: "0 0 8px",
            fontSize: mob ? 30 : 46,
            fontWeight: 300,
            letterSpacing: 5,
            lineHeight: 1.1,
          }}
        >
          THE{" "}
          <em
            style={{
              background: `linear-gradient(90deg,${G.gold} 0%,${G.acc} 50%,${G.gold} 100%)`,
              backgroundSize: "600px",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              animation: "shimT 4.5s linear infinite",
            }}
          >
            Gallery
          </em>
        </h1>
        <p
          style={{
            color: G.dm,
            fontSize: 12,
            letterSpacing: 2.5,
            maxWidth: 480,
            margin: "0 auto",
          }}
        >
          MOMENTS CAPTURED ACROSS SRI LANKA&apos;S WILD HEARTLAND
        </p>
      </div>

      <div style={{ columnCount: mob ? 2 : 3, columnGap: mob ? 10 : 16 }}>
        {GAL.map((g, i) => {
          const ht = mob
            ? { tall: 220, med: 170, short: 130 }
            : { tall: 340, med: 260, short: 190 };
          const isHov = hovIdx === i;
          return (
            <div
              key={i}
              onClick={() => {
                if (onOpenItem) onOpenItem(g);
              }}
              style={{
                breakInside: "avoid",
                marginBottom: mob ? 10 : 16,
                borderRadius: 14,
                overflow: "hidden",
                position: "relative",
                cursor: "pointer",
                height: ht[g.h],
                transition: "transform .35s ease,box-shadow .35s ease",
                transform: isHov ? "scale(1.018)" : "scale(1)",
                boxShadow: isHov
                  ? `0 8px 32px ${G.gold}30`
                  : "0 2px 12px rgba(0,0,0,.18)",
              }}
              onMouseEnter={() => setHovIdx(i)}
              onMouseLeave={() => setHovIdx(-1)}
            >
              <img
                src={g.src}
                alt={g.cap}
                loading="lazy"
                decoding="async"
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  display: "block",
                  transition: "transform .6s ease",
                  transform: isHov ? "scale(1.08)" : "scale(1)",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: isHov
                    ? "linear-gradient(to top,rgba(0,0,0,.75) 0%,rgba(0,0,0,.15) 40%,transparent 100%)"
                    : "linear-gradient(to top,rgba(0,0,0,.5) 0%,transparent 40%)",
                  transition: "background .35s ease",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  bottom: 0,
                  left: 0,
                  right: 0,
                  padding: mob ? "10px 10px" : "14px 16px",
                  transform: isHov ? "translateY(0)" : "translateY(4px)",
                  opacity: isHov ? 1 : 0.7,
                  transition: "all .35s ease",
                }}
              >
                <div
                  style={{
                    fontSize: mob ? 11 : 12,
                    color: "#F5F0E8",
                    fontWeight: 600,
                    letterSpacing: 1.5,
                    lineHeight: 1.4,
                    textShadow: "0 1px 6px rgba(0,0,0,.6)",
                  }}
                >
                  {g.cap}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});

/* ══════════════════════════════════════════════
   ABOUT & CONTACT PAGE - split layout
══════════════════════════════════════════════ */
const AboutContactPage = memo(function AboutContactPage() {
  const mob = useIsMobile();
  const [form, setForm] = useState({ name: "", email: "", msg: "" });
  const [sent, setSent] = useState(false);
  const inp = {
    width: "100%",
    padding: "10px 14px",
    background: `${G.gold}08`,
    border: `1px solid ${G.gold}22`,
    borderRadius: 8,
    color: G.tx,
    fontSize: 11,
    outline: "none",
  };
  return (
    <div
      style={{
        position: "relative",
        zIndex: 10,
        maxWidth: 1040,
        margin: "0 auto",
        padding: mob ? "24px 16px 100px" : "52px 32px 80px",
        animation: "fIn .5s ease both",
      }}
    >
      <div style={{ textAlign: "center", marginBottom: mob ? 28 : 44 }}>
        <div
          style={{
            fontSize: 11,
            letterSpacing: 5,
            color: G.gold,
            marginBottom: 10,
            fontWeight: 600,
          }}
        >
          ⬡ PEARLIANS
        </div>
        <h1
          style={{
            margin: "0 0 8px",
            fontSize: mob ? 28 : 44,
            fontWeight: 300,
            letterSpacing: 5,
            lineHeight: 1.1,
          }}
        >
          ABOUT{" "}
          <em
            style={{
              background: `linear-gradient(90deg,${G.gold} 0%,${G.acc} 50%,${G.gold} 100%)`,
              backgroundSize: "600px",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              animation: "shimT 4.5s linear infinite",
            }}
          >
            & Contact
          </em>
        </h1>
      </div>

      <div
        style={{
          display: "flex",
          gap: mob ? 28 : 44,
          flexDirection: mob ? "column" : "row",
          alignItems: "flex-start",
        }}
      >
        <div style={{ flex: "1 1 340px" }}>
          <div
            style={{
              background: G.glass,
              border: `1px solid ${G.bd}`,
              borderRadius: 18,
              padding: mob ? "22px 18px" : "30px 28px",
            }}
          >
            <div
              style={{
                fontSize: 11,
                letterSpacing: 3,
                color: G.acc,
                marginBottom: 12,
                fontWeight: 700,
              }}
            >
              OUR STORY
            </div>
            <h2
              style={{
                fontSize: 22,
                fontWeight: 400,
                letterSpacing: 2,
                margin: "0 0 14px",
                lineHeight: 1.25,
              }}
            >
              Crafted by the Island,
              <br />
              <em style={{ color: G.gold }}>Guided by Passion</em>
            </h2>
            <p
              style={{
                fontSize: 12,
                color: G.dm,
                lineHeight: 1.9,
                margin: "0 0 18px",
              }}
            >
              Founded in 2015, Pearlians was born from a deep love for Sri
              Lanka&apos;s untamed wilderness. What began as a single jeep and a
              dream has grown into the island&apos;s most trusted luxury safari
              operator - yet every journey still feels personal.
            </p>
            <p
              style={{
                fontSize: 12,
                color: G.dm,
                lineHeight: 1.9,
                margin: "0 0 22px",
              }}
            >
              Our naturalist guides hold DWC (Department of Wildlife
              Conservation) certification and average 12+ years of field
              experience. We partner exclusively with handpicked eco-lodges that
              meet our sustainability standards, ensuring your footprint is as
              light as your memories are lasting.
            </p>
            {[
              {
                i: "🌿",
                l: "DWC-Certified Naturalist Guides",
                s: "12+ years average field experience",
              },
              {
                i: "🏡",
                l: "Handpicked Eco-Lodge Partners",
                s: "Vetted for sustainability & comfort",
              },
              {
                i: "🐘",
                l: "Conservation First",
                s: "5% of revenue funds elephant corridors",
              },
              {
                i: "🏆",
                l: "Est. 2015 · Jaffna Origin",
                s: "Proudly Sri Lankan, globally recognised",
              },
            ].map(({ i, l, s }) => (
              <div
                key={l}
                style={{
                  display: "flex",
                  gap: 14,
                  alignItems: "flex-start",
                  marginBottom: 16,
                }}
              >
                <div style={{ fontSize: 22, flexShrink: 0, marginTop: 2 }}>
                  {i}
                </div>
                <div>
                  <div
                    style={{
                      fontSize: 11.5,
                      fontWeight: 700,
                      letterSpacing: 0.5,
                      marginBottom: 2,
                    }}
                  >
                    {l}
                  </div>
                  <div
                    style={{
                      fontSize: 11.5,
                      color: G.dm,
                    }}
                  >
                    {s}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ flex: "1 1 320px" }}>
          <div
            style={{
              background: G.glass,
              border: `1px solid ${G.bd}`,
              borderRadius: 18,
              padding: mob ? "22px 18px" : "30px 28px",
              marginBottom: 22,
            }}
          >
            <div
              style={{
                fontSize: 11,
                letterSpacing: 3,
                color: G.acc,
                marginBottom: 16,
                fontWeight: 700,
              }}
            >
              GET IN TOUCH
            </div>
            {[
              {
                i: "📱",
                l: "WhatsApp",
                v: "+94 70 177 5656",
                href: `https://wa.me/${WA}`,
              },
              {
                i: "✉️",
                l: "Email",
                v: "hello@pearlians.lk",
                href: "mailto:hello@pearlians.lk",
              },
              {
                i: "📍",
                l: "Colombo Office",
                v: "42 Galle Face Terrace, Colombo 03, Sri Lanka",
                href: null,
              },
              {
                i: "🕐",
                l: "Hours",
                v: "Mon - Sun · 6:00 AM - 10:00 PM IST",
                href: null,
              },
            ].map(({ i, l, v, href }) => (
              <div
                key={l}
                style={{
                  display: "flex",
                  gap: 14,
                  alignItems: "flex-start",
                  marginBottom: 18,
                }}
              >
                <div style={{ fontSize: 20, flexShrink: 0, marginTop: 1 }}>
                  {i}
                </div>
                <div>
                  <div
                    style={{
                      fontSize: 11,
                      letterSpacing: 2,
                      color: G.dm,
                      marginBottom: 2,
                    }}
                  >
                    {l}
                  </div>
                  {href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: G.gold,
                        textDecoration: "none",
                      }}
                    >
                      {v}
                    </a>
                  ) : (
                    <div
                      style={{ fontSize: 11, fontWeight: 600, lineHeight: 1.5 }}
                    >
                      {v}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div
            style={{
              background: G.glass,
              border: `1px solid ${G.bd}`,
              borderRadius: 18,
              padding: mob ? "22px 18px" : "30px 28px",
            }}
          >
            <div
              style={{
                fontSize: 11,
                letterSpacing: 3,
                color: G.acc,
                marginBottom: 16,
                fontWeight: 700,
              }}
            >
              SEND A MESSAGE
            </div>
            {sent ? (
              <div
                style={{
                  textAlign: "center",
                  padding: "32px 0",
                  animation: "fIn .4s ease both",
                }}
              >
                <div style={{ fontSize: 36, marginBottom: 10 }}>✅</div>
                <div
                  style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}
                >
                  Message Received
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: G.dm,
                  }}
                >
                  We&apos;ll get back to you within 24 hours.
                </div>
              </div>
            ) : (
              <>
                <input
                  placeholder="Your Name"
                  value={form.name}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, name: e.target.value }))
                  }
                  style={{ ...inp, marginBottom: 10 }}
                />
                <input
                  placeholder="Email Address"
                  value={form.email}
                  type="email"
                  onChange={(e) =>
                    setForm((p) => ({ ...p, email: e.target.value }))
                  }
                  style={{ ...inp, marginBottom: 10 }}
                />
                <textarea
                  placeholder="Tell us about your dream safari…"
                  value={form.msg}
                  rows={4}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, msg: e.target.value }))
                  }
                  style={{ ...inp, marginBottom: 14, resize: "vertical" }}
                />
                <button
                  onClick={() => {
                    if (form.name && form.email && form.msg) setSent(true);
                  }}
                  style={{
                    width: "100%",
                    padding: "12px 0",
                    background: G.acc,
                    border: "none",
                    color: "#fff",
                    borderRadius: 10,
                    cursor: "pointer",
                    fontSize: 11.5,
                    letterSpacing: 3,
                    fontWeight: 700,
                    boxShadow: `0 4px 16px ${G.acc}44`,
                    opacity: form.name && form.email && form.msg ? 1 : 0.5,
                    transition: "opacity .2s ease",
                  }}
                >
                  SEND MESSAGE
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

/* ══════════════════════════════════════════════
   APP ROOT - Connected to FullTourState, Theme, Auth, DB & Checkout
══════════════════════════════════════════════ */
function AppInner() {
  useGoogleFonts();
  const {
    user,
    currentRoute,
    navigate,
    requireAuthForBooking,
    consumePendingTour,
    isPortalOpen,
    setPortalOpen,
  } = useAuth();

  /* Dynamic Theme State: Auto Time-of-Day + Manual Override (🌙 / ☀️) */
  const [themeMode, setThemeMode] = useState<ThemeMode>(() =>
    getAutoThemeMode()
  );
  setActiveThemePalette(themeMode);

  const handleToggleTheme = useCallback(() => {
    setThemeMode((prev) => {
      const next = prev === "NIGHT" ? "DAY" : "NIGHT";
      setActiveThemePalette(next);
      return next;
    });
  }, []);

  const handleSetThemeMode = useCallback((mode: ThemeMode) => {
    setThemeMode(mode);
    setActiveThemePalette(mode);
  }, []);

  /* Reactive Database Catalog & Bookings State */
  const [catalogState, setCatalogState] = useState(() =>
    dbService.getCatalog()
  );
  const [tours, setTours] = useState<SavedTourBooking[]>(() =>
    dbService.getTours()
  );

  useEffect(() => {
    const refreshFromDb = () => {
      setCatalogState(dbService.getCatalog());
      setTours(dbService.getTours());
    };
    refreshFromDb();
    return subscribeDb(refreshFromDb);
  }, []);

  const { destinations, transports, meals } = catalogState;

  /* 1. Initialize FullTourState with 3-Day recommended tour:
        Day 1: Udawalawe (0), Day 2: Yala (1), Day 3: Mirissa (4) */
  const [tourState, setTourState] = useState<FullTourState>(() => ({
    airportPickup: true,
    airportDropoff: true,
    adults: 2,
    kids: 0,
    activeDayIndex: 0,
    carouselStep: "DESTINATION",
    days: [
      createRecommendedDay(1, 0), // Day 1: Udawalawe
      createRecommendedDay(2, 1), // Day 2: Yala
      createRecommendedDay(3, 4), // Day 3: Mirissa
    ],
  }));

  /* Module 1: Smart Carousel Auto-Rotation Lock State */
  const [isCarouselLocked, setIsCarouselLocked] = useState(false);

  /* Module 4: Checkout & Official QR Voucher Modal State */
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutInitialMode, setCheckoutInitialMode] = useState<
    "CHECKOUT" | "VOUCHER"
  >("CHECKOUT");
  const [activeVoucherBooking, setActiveVoucherBooking] =
    useState<SavedTourBooking | null>(null);

  const [previewItem, setPreviewItem] = useState<CarouselCardItem>(
    destinations[0] || DEST[0]
  );
  const [mapDest, setMapDest] = useState<DestinationItem | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [calcDest, setCalcDest] = useState<DestinationItem | null>(null);

  /* Restore pending tour from sessionStorage when user logs in & lands on /checkout */
  useEffect(() => {
    if (user && currentRoute === "/checkout") {
      const restored = consumePendingTour();
      if (restored) {
        setTourState(restored);
        setActiveVoucherBooking(null);
        setCheckoutInitialMode("CHECKOUT");
      }
    }
  }, [user, currentRoute, consumePendingTour]);

  /* Load draft tour plan from URL ?draft=... if present */
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const draft = params.get("draft");
      if (draft) {
        const decoded = dbService.decodeDraftTour(draft);
        if (decoded && decoded.days && decoded.days.length > 0) {
          setTourState((prev) => ({
            ...prev,
            ...decoded,
            days: decoded.days as any,
          }));
        }
      }
    }
  }, []);

  const isDedicatedPublicRoute = [
    "/packages",
    "/fleet",
    "/travel-guide",
    "/faq",
    "/reviews",
    "/track-booking",
    "/privacy",
    "/terms",
    "/refund-policy",
  ].includes(currentRoute);

  const currentPage =
    currentRoute === "/explore"
      ? "EXPLORE"
      : currentRoute === "/safaris"
        ? "SAFARIS"
        : currentRoute === "/gallery"
          ? "GALLERY"
          : currentRoute === "/about"
            ? "ABOUT"
            : currentRoute === "/contact"
              ? "CONTACT"
              : isDedicatedPublicRoute
                ? "PUBLIC_PAGE"
                : "HOME";

  const handleNavPage = useCallback(
    (page: string) => {
      const map: Record<string, AppRoute> = {
        HOME: "/",
        EXPLORE: "/explore",
        SAFARIS: "/safaris",
        PACKAGES: "/packages",
        FLEET: "/fleet",
        GALLERY: "/gallery",
        GUIDE: "/travel-guide",
        FAQ: "/faq",
        REVIEWS: "/reviews",
        TRACK: "/track-booking",
        ABOUT: "/about",
        CONTACT: "/contact",
      };
      navigate(map[page] || "/");
    },
    [navigate]
  );

  const mob = useIsMobile();
  const { muted, toggle, playTik } = useAudio();

  /* Post-Payment Lock Rule: Paid tours are locked unless Admin unlocks them */
  const isTourPaidLocked =
    tourState.tourStatus === "PAID_LOCKED" &&
    !tourState.unlockedByAdmin &&
    user?.role !== "ADMIN";

  const activeDay =
    tourState.days[tourState.activeDayIndex] || tourState.days[0];
  useIdleImagePreloader(activeDay.destinationId);

  const currentDest =
    destinations.find((d) => d.id === activeDay.destinationId) ||
    destinations[0] ||
    DEST[0];
  const currentTransport =
    transports.find((t) => t.id === activeDay.transportId) ||
    transports[0] ||
    TRANSPORT_CATALOG[0];
  const currentHotel =
    currentDest.hotels.find((h) => h.id === activeDay.hotelId) ||
    currentDest.hotels[0];

  /* Active 3D Carousel items & currently assigned ID for this step (Module 1 4-mode) */
  const carouselItems: CarouselCardItem[] = useMemo(() => {
    if (tourState.carouselStep === "DESTINATION") return destinations;
    if (tourState.carouselStep === "ATTRACTIONS") {
      return (currentDest.attractions || []).map((attr) => ({
        id: attr.id,
        n: attr.name,
        tag: attr.category,
        e: attr.emoji,
        d: attr.description,
        img: attr.img,
        priceLabel: attr.packages[0] ? `$${attr.packages[0].adultPrice}` : undefined,
      }));
    }
    if (tourState.carouselStep === "TRANSPORT") return transports;
    return currentDest.hotels;
  }, [tourState.carouselStep, destinations, transports, currentDest]);

  const selectedItemId: string | number =
    tourState.carouselStep === "DESTINATION"
      ? activeDay.destinationId
      : tourState.carouselStep === "ATTRACTIONS"
        ? (activeDay.selectedAttractionPackageIds?.[0] || activeDay.destinationId)
        : tourState.carouselStep === "TRANSPORT"
          ? activeDay.transportId
          : activeDay.hotelId;

  /* Whole-Tour Vehicle Modal State (Module 2) */
  const [wholeTourVehicleModalOpen, setWholeTourVehicleModalOpen] = useState(false);

  const handleToggleWholeTourVehicle = useCallback(() => {
    if (isTourPaidLocked) return;
    setTourState((prev) => {
      const nextVal = !prev.useWholeTourVehicle;
      return {
        ...prev,
        useWholeTourVehicle: nextVal,
        wholeTourVehicleId: prev.wholeTourVehicleId || "van",
        wholeTourVehicleQuantity: prev.wholeTourVehicleQuantity || 1,
        carouselStep:
          nextVal && prev.carouselStep === "TRANSPORT"
            ? "HOTEL_FOOD"
            : prev.carouselStep,
      };
    });
    if (!tourState.useWholeTourVehicle) {
      setWholeTourVehicleModalOpen(true);
    }
  }, [isTourPaidLocked, tourState.useWholeTourVehicle]);

  const handleSelectWholeTourVehicle = useCallback((vId: TransportId) => {
    setTourState((prev) => ({
      ...prev,
      useWholeTourVehicle: true,
      wholeTourVehicleId: vId,
    }));
  }, []);

  /* Universal Rich Entity Detail Modal State (Module 4) */
  const [richEntityModal, setRichEntityModal] = useState<RichEntityData | null>(null);

  const handleOpenEntityDetail = useCallback((entity: RichEntityData) => {
    setRichEntityModal(entity);
  }, []);

  const [activePresetId, setActivePresetId] = useState<string>("CUSTOM");

  const handleSelectPresetTour = useCallback(
    (presetId: string, destIds: number[] | null) => {
      setActivePresetId(presetId);
      if (destIds && destIds.length > 0) {
        const totalGuests = tourState.adults + tourState.kids;
        const newDays = destIds.map((id, index) => {
          const day = createRecommendedDay(index + 1, id);
          if (totalGuests >= 5) day.transportId = "van";
          return day;
        });
        setTourState((prev) => ({
          ...prev,
          days: newDays,
          activeDayIndex: 0,
        }));
        if (typeof window !== "undefined") {
          const el = document.getElementById("itinerary-summary-section");
          if (el) el.scrollIntoView({ behavior: "smooth" });
        }
      }
    },
    [tourState.adults, tourState.kids, setTourState]
  );

  const handleSelectHeroPreset = useCallback(
    (presetId: SafariPresetId) => {
      let destIds: number[] = [0, 1];
      if (presetId === "wildlife-coast") destIds = [0, 1, 3];
      if (presetId === "ceylon-loop") destIds = [4, 5, 2, 1];

      setActivePresetId(presetId);
      const newDays = destIds.map((id, index) => {
        const day = createRecommendedDay(index + 1, id);
        return day;
      });

      setTourState((prev) => ({
        ...prev,
        adults: 2,
        kids: 0,
        infants: 0,
        rooms: 1,
        days: newDays,
        activeDayIndex: 0,
        useWholeTourVehicle: true,
        wholeTourVehicleId: "van",
      }));

      if (typeof window !== "undefined") {
        const el = document.getElementById("tour-organizer-stage");
        if (el) el.scrollIntoView({ behavior: "smooth" });
      }
    },
    [setTourState]
  );



  /* Nearby Unselected Places for Suggestion Strip (Module 1) */
  const selectedDestIds = useMemo(
    () => tourState.days.map((d) => d.destinationId),
    [tourState.days]
  );

  const nearbyPlaces = useMemo(
    () =>
      getNearbyUnselectedPlaces(
        selectedDestIds,
        activeDay.destinationId,
        destinations
      ),
    [selectedDestIds, activeDay.destinationId, destinations]
  );

  /* ── TourControlBar & Active Day Handlers ──────────────────────────── */
  const handleToggleAirportPickup = useCallback(() => {
    if (isTourPaidLocked) return;
    setTourState((prev) => ({ ...prev, airportPickup: !prev.airportPickup }));
  }, [isTourPaidLocked]);

  const handleToggleAirportDropoff = useCallback(() => {
    if (isTourPaidLocked) return;
    setTourState((prev) => ({ ...prev, airportDropoff: !prev.airportDropoff }));
  }, [isTourPaidLocked]);

  const handleSelectDay = useCallback((dayIndex: number) => {
    setIsCarouselLocked(false);
    setTourState((prev) => ({
      ...prev,
      activeDayIndex: Math.max(0, Math.min(dayIndex, prev.days.length - 1)),
    }));
  }, []);

  const handleAddDay = useCallback(() => {
    if (isTourPaidLocked) return;
    setIsCarouselLocked(false);
    setTourState((prev) => {
      const usedDestIds = new Set(prev.days.map((d) => d.destinationId));
      const nextDest =
        destinations.find((d) => !usedDestIds.has(d.id)) ||
        destinations[prev.days.length % destinations.length] ||
        DEST[0];
      const newDay = createRecommendedDay(prev.days.length + 1, nextDest.id);
      const combined = [...prev.days, newDay];
      const sorted = sortDestinationsByRoute(combined, destinations).map((d, idx) => ({
        ...d,
        dayNumber: idx + 1,
      }));
      const nextActiveIdx = sorted.findIndex((d) => d.destinationId === nextDest.id);
      return {
        ...prev,
        days: sorted,
        activeDayIndex: nextActiveIdx >= 0 ? nextActiveIdx : sorted.length - 1,
        carouselStep: "DESTINATION",
      };
    });
  }, [isTourPaidLocked, destinations]);

  const handleAddPlaceDirectly = useCallback(
    (dest: DestinationItem) => {
      if (isTourPaidLocked) return;
      setIsCarouselLocked(false);
      setTourState((prev) => {
        const newDay = createRecommendedDay(prev.days.length + 1, dest.id);
        const combined = [...prev.days, newDay];
        const sorted = sortDestinationsByRoute(combined, destinations).map((d, idx) => ({
          ...d,
          dayNumber: idx + 1,
        }));
        const nextActiveIdx = sorted.findIndex((d) => d.destinationId === dest.id);
        return {
          ...prev,
          days: sorted,
          activeDayIndex: nextActiveIdx >= 0 ? nextActiveIdx : sorted.length - 1,
          carouselStep: "ATTRACTIONS",
        };
      });
    },
    [isTourPaidLocked, destinations]
  );

  const handleRemoveDay = useCallback(
    (dayIndex: number) => {
      if (isTourPaidLocked) return;
      setIsCarouselLocked(false);
      setTourState((prev) => {
        if (prev.days.length <= 1) return prev;
        const filtered = prev.days.filter((_, idx) => idx !== dayIndex);
        const sorted = sortDestinationsByRoute(filtered, destinations).map((d, idx) => ({
          ...d,
          dayNumber: idx + 1,
        }));
        const nextActiveIdx = Math.min(
          prev.activeDayIndex,
          sorted.length - 1
        );
        return {
          ...prev,
          days: sorted,
          activeDayIndex: nextActiveIdx,
        };
      });
    },
    [isTourPaidLocked, destinations]
  );

  const handleChangeStep = useCallback((step: CarouselStep) => {
    setIsCarouselLocked(false);
    setTourState((prev) => ({ ...prev, carouselStep: step }));
  }, []);

  /* Assign front card item from 3D Carousel to the active day & lock rotation */
  const handleAssignCarouselItem = useCallback(
    (item: CarouselCardItem) => {
      if (isTourPaidLocked) return;
      setIsCarouselLocked(true);
      setTourState((prev) => {
        const dayIdx = prev.activeDayIndex;
        const targetDay = prev.days[dayIdx];
        if (!targetDay) return prev;

        const updatedDays = [...prev.days];

        if (prev.carouselStep === "DESTINATION") {
          const newDestId = Number(item.id);
          const newDest =
            destinations.find((d) => d.id === newDestId) ||
            destinations[0] ||
            DEST[0];
          const defaultPkgId = newDest.attractions?.[0]?.packages?.[0]?.id;
          updatedDays[dayIdx] = {
            ...targetDay,
            destinationId: newDest.id,
            selectedPlaces: [...newDest.recommendedPlaces],
            selectedAttractionPackageIds: defaultPkgId ? [defaultPkgId] : [],
            calculatedDays: 1,
            transportId:
              targetDay.planMode === "RECOMMENDED"
                ? newDest.defaultTransportId
                : targetDay.transportId,
            hotelId: newDest.hotels[0]?.id || "udawalawe_luxury",
            roomTypeId: newDest.hotels[0]?.roomTypes?.[0]?.id,
          };
          const sorted = sortDestinationsByRoute(updatedDays, destinations).map((d, idx) => ({
            ...d,
            dayNumber: idx + 1,
          }));
          const newActiveIndex = sorted.findIndex((d) => d.destinationId === newDest.id);
          return {
            ...prev,
            days: sorted,
            activeDayIndex: newActiveIndex >= 0 ? newActiveIndex : dayIdx,
          };
        } else if (prev.carouselStep === "ATTRACTIONS") {
          const attrId = String(item.id);
          const attr = currentDest.attractions?.find((a) => a.id === attrId);
          const pkgId = attr?.packages?.[0]?.id;
          if (pkgId) {
            const currentPkgs = targetDay.selectedAttractionPackageIds || [];
            const nextPkgs = currentPkgs.includes(pkgId)
              ? currentPkgs.filter((id) => id !== pkgId)
              : [...currentPkgs, pkgId];
            const calculatedDays = calculateStopDaysFromHours(nextPkgs, currentDest.attractions);
            updatedDays[dayIdx] = {
              ...targetDay,
              selectedAttractionPackageIds: nextPkgs,
              calculatedDays,
            };
          }
        } else if (prev.carouselStep === "TRANSPORT") {
          const newTransportId = String(item.id) as TransportId;
          const dest =
            destinations.find((d) => d.id === targetDay.destinationId) ||
            destinations[0] ||
            DEST[0];
          updatedDays[dayIdx] = {
            ...targetDay,
            transportId: newTransportId,
            planMode:
              newTransportId !== dest.defaultTransportId
                ? "CUSTOM"
                : targetDay.planMode,
          };
        } else if (prev.carouselStep === "HOTEL_FOOD") {
          const newHotelId = String(item.id);
          const dest =
            destinations.find((d) => d.id === targetDay.destinationId) ||
            destinations[0] ||
            DEST[0];
          const newHotel = dest.hotels.find((h) => h.id === newHotelId) || dest.hotels[0];
          updatedDays[dayIdx] = {
            ...targetDay,
            hotelId: newHotelId,
            roomTypeId: newHotel?.roomTypes?.[0]?.id,
            planMode:
              newHotelId !== dest.hotels[0]?.id ? "CUSTOM" : targetDay.planMode,
          };
        }

        return { ...prev, days: updatedDays };
      });
    },
    [isTourPaidLocked, destinations, currentDest]
  );

  const handleCarouselCardClick = useCallback(
    (item: CarouselCardItem) => {
      const dest = DEST.find((d) => d.id === Number(item.id));
      if (!dest) return;
      handleOpenEntityDetail({
        type: "destination",
        id: dest.id,
        title: dest.n,
        emoji: dest.e,
        tag: dest.tag,
        primaryImage: dest.img,
        galleryImages: dest.galleryImages || [dest.img],
        description: dest.d,
        actionLabel: "+ Add to My Trip",
        onAction: () => handleAssignCarouselItem(dest),
      });
    },
    [handleOpenEntityDetail, handleAssignCarouselItem]
  );

  /* Set Plan Mode: RECOMMENDED vs CUSTOM */
  const handleSetPlanMode = useCallback(
    (mode: PlanMode) => {
      if (isTourPaidLocked) return;
      setIsCarouselLocked(true);
      setTourState((prev) => {
        const dayIdx = prev.activeDayIndex;
        const targetDay = prev.days[dayIdx];
        if (!targetDay) return prev;

        const updatedDays = [...prev.days];
        if (mode === "RECOMMENDED") {
          updatedDays[dayIdx] = createRecommendedDay(
            targetDay.dayNumber,
            targetDay.destinationId
          );
        } else {
          updatedDays[dayIdx] = {
            ...targetDay,
            planMode: "CUSTOM",
          };
        }
        return { ...prev, days: updatedDays };
      });
    },
    [isTourPaidLocked]
  );

  /* Toggle a place chip in activeDay.selectedPlaces */
  const handleTogglePlace = useCallback(
    (place: string) => {
      if (isTourPaidLocked) return;
      setIsCarouselLocked(true);
      setTourState((prev) => {
        const dayIdx = prev.activeDayIndex;
        const targetDay = prev.days[dayIdx];
        if (!targetDay) return prev;

        const exists = targetDay.selectedPlaces.includes(place);
        const nextPlaces = exists
          ? targetDay.selectedPlaces.filter((p) => p !== place)
          : [...targetDay.selectedPlaces, place];

        const updatedDays = [...prev.days];
        updatedDays[dayIdx] = {
          ...targetDay,
          planMode: "CUSTOM",
          selectedPlaces: nextPlaces,
        };
        return { ...prev, days: updatedDays };
      });
    },
    [isTourPaidLocked]
  );

  /* Update customPlaceText for active day */
  const handleCustomPlaceTextChange = useCallback(
    (text: string) => {
      if (isTourPaidLocked) return;
      setIsCarouselLocked(true);
      setTourState((prev) => {
        const dayIdx = prev.activeDayIndex;
        const targetDay = prev.days[dayIdx];
        if (!targetDay) return prev;

        const updatedDays = [...prev.days];
        updatedDays[dayIdx] = {
          ...targetDay,
          planMode: text.trim().length > 0 ? "CUSTOM" : targetDay.planMode,
          customPlaceText: text,
        };
        return { ...prev, days: updatedDays };
      });
    },
    [isTourPaidLocked]
  );

  /* Commit customPlaceText into selectedPlaces chips when user clicks + ADD or presses Enter */
  const handleAddCustomStop = useCallback(() => {
    if (isTourPaidLocked) return;
    setIsCarouselLocked(true);
    setTourState((prev) => {
      const dayIdx = prev.activeDayIndex;
      const targetDay = prev.days[dayIdx];
      if (!targetDay) return prev;
      const trimmed = targetDay.customPlaceText.trim();
      if (!trimmed) return prev;

      const nextPlaces = targetDay.selectedPlaces.includes(trimmed)
        ? targetDay.selectedPlaces
        : [...targetDay.selectedPlaces, trimmed];

      const updatedDays = [...prev.days];
      updatedDays[dayIdx] = {
        ...targetDay,
        planMode: "CUSTOM",
        selectedPlaces: nextPlaces,
        customPlaceText: "",
      };
      return { ...prev, days: updatedDays };
    });
  }, [isTourPaidLocked]);

  /* Change mealPlanId for active day */
  const handleSelectMealPlan = useCallback(
    (mealPlanId: MealPlanId) => {
      if (isTourPaidLocked) return;
      setIsCarouselLocked(true);
      setTourState((prev) => {
        const dayIdx = prev.activeDayIndex;
        const targetDay = prev.days[dayIdx];
        if (!targetDay) return prev;

        const updatedDays = [...prev.days];
        updatedDays[dayIdx] = {
          ...targetDay,
          mealPlanId,
          planMode: mealPlanId !== "hb" ? "CUSTOM" : targetDay.planMode,
        };
        return { ...prev, days: updatedDays };
      });
    },
    [isTourPaidLocked]
  );

  /* Combine destination recommendedPlaces + any custom stops added to selectedPlaces */
  const allDayPlaces = useMemo(
    () =>
      Array.from(
        new Set([...currentDest.recommendedPlaces, ...activeDay.selectedPlaces])
      ),
    [currentDest.recommendedPlaces, activeDay.selectedPlaces]
  );

  /* Memoize mobile sticky bar estimated total */
  const estimatedTotal = useMemo(
    () => calculateTourPricing(tourState).estimatedTotal,
    [tourState]
  );

  /* Stabilize UI callbacks for memoized child components */
  const handleOpenBookSafari = useCallback(() => {
    setCalcDest(null);
    setDrawer(true);
  }, []);

  const handleCarouselMapClick = useCallback(
    (item: CarouselCardItem) => {
      const found = DEST.find((d) => d.id === Number(item.id));
      setMapDest(found || currentDest);
    },
    [currentDest]
  );

  const handleEditDayAndScroll = useCallback(
    (dayIdx: number) => {
      handleSelectDay(dayIdx);
      const el = document.getElementById("tour-organizer-stage");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    [handleSelectDay]
  );

  const handleOpenFullMap = useCallback(() => {
    setMapDest(currentDest);
  }, [currentDest]);

  const handleDrawerOpenFullMap = useCallback(() => {
    setDrawer(false);
    setMapDest(currentDest);
  }, [currentDest]);

  const handleCloseDrawer = useCallback(() => {
    setDrawer(false);
    setCalcDest(null);
  }, []);

  const handleCloseMap = useCallback(() => {
    setMapDest(null);
  }, []);

  const handleBookDestination = useCallback((d: DestinationItem) => {
    setCalcDest(d);
    setDrawer(true);
  }, []);

  const handleOpenPortal = useCallback(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    navigate(getDefaultRouteForRole(user.role));
  }, [user, navigate]);

  const handleClosePortal = useCallback(() => {
    setPortalOpen(false);
  }, [setPortalOpen]);

  /* Module 1: Mandatory Auth Gate on Booking ("💳 PROCEED TO CHECKOUT & BOOK TOUR") */
  const handleOpenCheckout = useCallback(() => {
    if (!requireAuthForBooking(tourState)) {
      return;
    }
    const existing = tourState.bookingRef
      ? tours.find((t) => t.bookingRef === tourState.bookingRef) || null
      : null;
    setActiveVoucherBooking(existing);
    setCheckoutInitialMode("CHECKOUT");
    navigate("/checkout");
  }, [requireAuthForBooking, tourState, tours, navigate]);

  /* Module 1: Mandatory Auth Gate on Saving Draft ("💾 SAVE MY TOUR DRAFT") */
  const handleSaveDraft = useCallback(() => {
    if (!requireAuthForBooking(tourState)) {
      return;
    }
    const ref =
      tourState.bookingRef ||
      `PRL-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const startDate = tourState.startDate || getDefaultStartDate();
    const endDate = addDaysToDateStr(
      startDate,
      Math.max(0, tourState.days.length - 1)
    );
    const pricing = calculateTourPricing(tourState);
    const draftState: FullTourState = {
      ...tourState,
      bookingRef: ref,
      tourStatus: "DRAFT",
      paymentStatus: "UNPAID",
      startDate,
    };
    const draftBooking: SavedTourBooking = {
      id: "tour-draft-" + Date.now(),
      bookingRef: ref,
      customerId: user?.id || "usr-cust-01",
      customerName: user?.fullName || "Pearlians Guest",
      customerEmail: user?.email || "guest@pearlians.lk",
      customerPhone: user?.phone || "+94 70 177 5656",
      customerNationality: user?.nationality,
      customerPassportOrNic: user?.passportOrNic,
      customerDietaryPref: user?.dietaryPref,
      customerEmergencyContact: user?.emergencyContact,
      status: "DRAFT",
      paymentStatus: "UNPAID",
      paymentOption: "FULL_100",
      paymentGateway: "STRIPE",
      currency: user?.preferredCurrency || "USD",
      startDate,
      endDate,
      arrivalFlightNumber: "TBD",
      arrivalDate: startDate,
      arrivalTime: "09:00",
      pickupLocation: "Bandaranaike International Airport (BIA)",
      departureFlightNumber: "TBD",
      departureDate: endDate,
      departureTime: "21:00",
      dropoffLocation: "Bandaranaike International Airport (BIA)",
      specialRequests: "Saved draft itinerary from 3D Carousel.",
      driverBattaTotal: pricing.totalDriverBatta,
      estimatedTotalUsd: pricing.estimatedTotal,
      amountPaidUsd: 0,
      balanceDueUsd: pricing.estimatedTotal,
      unlockedByAdmin: false,
      createdAt: new Date().toISOString(),
      tourState: draftState,
      dayStatuses: tourState.days.map((d, idx) => ({
        dayNumber: d.dayNumber,
        dayDate: addDaysToDateStr(startDate, idx),
        destinationId: d.destinationId,
        hotelId: d.hotelId,
        transportId: String(d.transportId),
        mealPlanId: d.mealPlanId,
        roomsBooked: Math.max(1, Math.ceil(tourState.adults / 2)),
        vehiclesBooked: 1,
        driverBattaFee: 0,
        hotelStatus: "PENDING",
        vehicleStatus: "PENDING",
      })),
    };
    setTourState(draftState);
    dbService.saveTourBooking(draftBooking, user);
    navigate("/customer/bookings");
  }, [requireAuthForBooking, tourState, user, navigate]);

  const handleOpenVoucher = useCallback(() => {
    const existing = tourState.bookingRef
      ? tours.find((t) => t.bookingRef === tourState.bookingRef) ||
        tours[0] ||
        null
      : tours[0] || null;
    setActiveVoucherBooking(existing);
    setCheckoutInitialMode("VOUCHER");
    setCheckoutOpen(true);
  }, [tourState.bookingRef, tours]);

  const handleLoadTourFromPortal = useCallback(
    (loadedState: FullTourState) => {
      setTourState(loadedState);
      setIsCarouselLocked(true);
      navigate("/");
    },
    [navigate]
  );

  const handleOpenCheckoutForTour = useCallback(
    (booking: SavedTourBooking) => {
      setTourState(booking.tourState);
      setActiveVoucherBooking(booking);
      setPortalOpen(false);
      setCheckoutInitialMode("CHECKOUT");
      navigate("/checkout");
    },
    [setPortalOpen, navigate]
  );

  const handleOpenVoucherForTour = useCallback(
    (booking: SavedTourBooking) => {
      setTourState(booking.tourState);
      setActiveVoucherBooking(booking);
      setPortalOpen(false);
      setCheckoutInitialMode("VOUCHER");
      setCheckoutOpen(true);
    },
    [setPortalOpen]
  );

  const handleBookingConfirmed = useCallback(
    (confirmed: SavedTourBooking) => {
      setTourState(confirmed.tourState);
      setActiveVoucherBooking(confirmed);
      setIsCarouselLocked(true);
    },
    []
  );

  const userRoleLabel = user
    ? user.role === "ADMIN"
      ? `👑 ${user.fullName.split(" ")[0].toUpperCase()} · ADMIN`
      : user.role === "CUSTOMER"
        ? `🧳 ${user.fullName.split(" ")[0].toUpperCase()} · PORTAL`
        : user.role === "HOTEL_OWNER"
          ? "🏨 HOTEL PORTAL"
          : "🚙 JEEP DISPATCH"
    : null;

  const isRoleWorkspaceRoute =
    currentRoute.startsWith("/admin") ||
    currentRoute.startsWith("/manager") ||
    currentRoute.startsWith("/customer") ||
    currentRoute.startsWith("/partner/");
  const isPublicRoute =
    !isRoleWorkspaceRoute &&
    currentRoute !== "/auth" &&
    currentRoute !== "/checkout";

  const approvedReviews = useMemo(
    () => tours.filter((t) => t.review && t.review.approved),
    [tours]
  );

  const infoCard = previewItem || currentDest;

  return (
    <div
      style={{
        minHeight: "100vh",
        color: G.tx,
        overflow: "hidden",
        userSelect: "none",
        background:
          themeMode === "NIGHT"
            ? `radial-gradient(ellipse 100% 65% at 50% 0%,#162216 0%,${G.bg} 62%)`
            : `radial-gradient(ellipse 120% 55% at 65% -5%,#f0dfa0 0%,${G.bg} 58%)`,
      }}
    >
      <style>{`
        @keyframes pFlt{0%{opacity:0;transform:translateY(0)scale(1)}44%{opacity:.85}100%{opacity:0;transform:translateY(-44px)scale(1.9)}}
        @keyframes pRing{0%,100%{box-shadow:0 0 20px ${G.gold}28,0 0 60px transparent}50%{box-shadow:0 0 52px ${G.gold}58,0 0 100px ${G.gold}1a}}
        @keyframes shimT{0%{background-position:-600px 0}100%{background-position:600px 0}}
        @keyframes brth{0%,100%{opacity:.38}50%{opacity:1}}
        @keyframes fIn{from{opacity:0}to{opacity:1}}
        @keyframes eZoom{from{opacity:0;transform:scale(.76)translateY(24px)}to{opacity:1;transform:scale(1)translateY(0)}}
        @keyframes sp360{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
        @keyframes fUp{from{opacity:0;transform:translateY(13px)}to{opacity:1;transform:translateY(0)}}
        @keyframes glw{0%,100%{opacity:.45}50%{opacity:1}}
        @keyframes spinA{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
        *{box-sizing:border-box}
        a:hover{color:${G.gold}!important}
      `}</style>

      <Particles />
      <Header
        mob={mob}
        muted={muted}
        themeMode={themeMode}
        userRoleLabel={userRoleLabel}
        userAvatarUrl={user?.avatarUrl}
        onToggleTheme={handleToggleTheme}
        onAudio={toggle}
        onOpenPortal={handleOpenPortal}
        onNav={handleNavPage}
        onBookSafari={handleOpenBookSafari}
      />

      {/* Dedicated /auth Page */}
      {currentRoute === "/auth" && <AuthPageView />}

      {/* Dedicated /checkout Page */}
      {currentRoute === "/checkout" && (
        <CheckoutModal
          open={true}
          inlinePage={true}
          initialMode={checkoutInitialMode}
          tourState={tourState}
          activeBooking={activeVoucherBooking}
          onClose={() => navigate("/")}
          onBookingConfirmed={handleBookingConfirmed}
        />
      )}

      {/* Dedicated Role-Isolated Workspaces (/admin/*, /customer/*, /partner/*) */}
      {isRoleWorkspaceRoute && (
        <RoleWorkspaceView
          destinations={destinations}
          transports={transports}
          meals={meals}
          tours={tours}
          onLoadTourIntoOrganizer={handleLoadTourFromPortal}
          onOpenCheckoutForTour={handleOpenCheckoutForTour}
          onOpenVoucherForTour={handleOpenVoucherForTour}
          onThemeModeChange={handleSetThemeMode}
        />
      )}

      {isPublicRoute && currentPage === "HOME" && (
        <>
          {/* Hero Section with Cinematic Background Video & Modern Quick-Start */}
          <div className="relative w-full overflow-hidden">
            <HeroVideoBackdrop videoSrc="/videos/e_vid.mp4" />
            <HeroQuickStart
              activePresetId={activePresetId as SafariPresetId}
              onSelectPreset={handleSelectHeroPreset}
              onCustomizeSafari={() => {
                const el = document.getElementById("tour-organizer-stage");
                if (el) el.scrollIntoView({ behavior: "smooth" });
              }}
              onExplorePackages={() => handleNavPage("PACKAGES")}
            />
          </div>

          {/* Curated Tour Quick-Start Segmented Bar */}
          <div className="w-full max-w-5xl mx-auto px-4 mb-6">
            <div className="flex flex-col items-center text-center mb-3">
              <h2 className="text-xl md:text-2xl font-bold text-white mb-1">
                Plan Your Journey
              </h2>
              <p className="text-xs text-safari-goldLight/70">
                Choose a curated signature route or design your day-by-day expedition.
              </p>
            </div>

            <div className="flex justify-center">
              <div className="inline-flex items-center bg-[#0D2214] border border-[#d4af37]/30 rounded-full p-1 gap-1 overflow-x-auto max-w-full shadow-lg no-scrollbar">
                {[
                  {
                    id: "WILDLIFE_COAST",
                    label: "5-Day Wildlife & Coast",
                    icon: "🌊",
                    destIds: [0, 1, 3],
                  },
                  {
                    id: "BIG_CATS",
                    label: "3-Day Big Cats & Elephants",
                    icon: "🐆",
                    destIds: [0, 1],
                  },
                  {
                    id: "CLASSIC_LOOP",
                    label: "7-Day Classic Ceylon Loop",
                    icon: "🛕",
                    destIds: [4, 5, 2, 1],
                  },
                  {
                    id: "CUSTOM",
                    label: "Custom Builder",
                    icon: "🧭",
                    destIds: null,
                  },
                ].map((preset) => {
                  const isSelected = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPresetTour(preset.id, preset.destIds)}
                      className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                        isSelected
                          ? "bg-[#d4af37] text-[#07140B] font-bold shadow-md shadow-[#d4af37]/20"
                          : "text-gray-300 hover:text-white"
                      }`}
                    >
                      <span>{preset.icon}</span>
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Main Organizer Stage */}
          <div id="tour-organizer-stage" className="space-y-4">
            <TourControlBar
              tourState={tourState}
              setTourState={setTourState}
              mob={mob}
              destinations={destinations}
              transports={transports}
              isTourPaidLocked={isTourPaidLocked}
              onToggleAirportPickup={handleToggleAirportPickup}
              onToggleAirportDropoff={handleToggleAirportDropoff}
              onSelectDay={handleSelectDay}
              onAddDay={handleAddDay}
              onRemoveDay={handleRemoveDay}
              onAddDestination={handleAddPlaceDirectly}
              onChangeStep={handleChangeStep}
              onOpenVoucher={handleOpenVoucher}
              onToggleWholeTourVehicle={handleToggleWholeTourVehicle}
              onOpenWholeTourVehicleModal={() => setWholeTourVehicleModalOpen(true)}
            />

            <Carousel
              items={carouselItems}
              selectedItemId={selectedItemId}
              assignedItemIds={tourState.days.map((d) => d.destinationId)}
              activeDayNumber={activeDay.dayNumber}
              carouselStep={tourState.carouselStep}
              isLocked={isCarouselLocked}
              onLockChange={setIsCarouselLocked}
              isTourPaidLocked={isTourPaidLocked}
              onActiveChange={setPreviewItem}
              onAssignItem={handleAssignCarouselItem}
              onCardClick={(item) => handleCarouselCardClick(item)}
              onMapClick={handleCarouselMapClick}
              playTik={playTik}
              externalPaused={
                Boolean(mapDest) ||
                drawer ||
                isPortalOpen ||
                checkoutOpen ||
                currentPage !== "HOME"
              }
            />
          </div>

          {/* Itinerary Summary & Transparent Pricing Card */}
          <div id="itinerary-summary-section" className="max-w-7xl mx-auto px-4 md:px-8 my-8 md:my-12">
            <Calculator
              tourState={tourState}
              setTourState={setTourState}
              isTourPaidLocked={isTourPaidLocked}
              onEditDay={handleEditDayAndScroll}
              onOpenFullMap={handleOpenFullMap}
              onOpenCheckout={handleOpenCheckout}
              onSaveDraft={handleSaveDraft}
              onOpenVoucher={handleOpenVoucher}
            />
          </div>

          {/* Post-Tour Verified Guest Reviews */}
          {approvedReviews.length > 0 && (
            <section className="max-w-7xl mx-auto px-4 md:px-8 my-12 md:my-16">
              <div className="flex flex-col items-center text-center mb-8">
                <span className="text-xs uppercase tracking-wider text-[#d4af37] font-semibold mb-1">
                  Verified Traveler Feedback
                </span>
                <h2 className="text-2xl md:text-3xl font-bold text-white">
                  Expedition Guest Stories
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {approvedReviews.slice(0, 3).map((t) => (
                  <div
                    key={t.bookingRef}
                    className="p-6 rounded-2xl bg-[#0c1a0e]/80 border border-white/10 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="text-[#d4af37] text-sm">
                          {"★".repeat(t.review?.rating || 5)}
                        </div>
                        <span className="text-[11px] text-gray-500 font-mono">
                          Ref: {t.bookingRef}
                        </span>
                      </div>
                      <p className="text-xs md:text-sm text-gray-300 leading-relaxed italic mb-4">
                        &ldquo;{t.review?.comment}&rdquo;
                      </p>
                    </div>
                    <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">
                        {t.customerName}
                      </span>
                      <span className="text-[#d4af37]">
                        {t.customerNationality || "Verified Guest"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {isPublicRoute && currentPage === "EXPLORE" && (
        <SafarisPage
          onViewDetails={(d) => {
            handleOpenEntityDetail({
              type: "destination",
              id: d.id,
              title: d.n,
              tag: d.tag,
              emoji: d.e,
              primaryImage: d.img,
              galleryImages: d.galleryImages || [d.img],
              description: d.d,
              fullStory: d.fullStory,
              bestSeason: d.bestSeason,
              durationHours: d.recommendedMinHours,
              lat: d.lat,
              lng: d.lng,
              actionLabel: `+ Add ${d.n} to My Tour`,
              onAction: () => handleAddPlaceDirectly(d),
            });
          }}
          onBook={handleAddPlaceDirectly}
        />
      )}
      {isPublicRoute && currentPage === "SAFARIS" && (
        <SafarisPage
          onViewDetails={(d) => {
            handleOpenEntityDetail({
              type: "destination",
              id: d.id,
              title: d.n,
              tag: d.tag,
              emoji: d.e,
              primaryImage: d.img,
              galleryImages: d.galleryImages || [d.img],
              description: d.d,
              fullStory: d.fullStory,
              bestSeason: d.bestSeason,
              durationHours: d.recommendedMinHours,
              lat: d.lat,
              lng: d.lng,
              actionLabel: `+ Add ${d.n} to My Tour`,
              onAction: () => handleAddPlaceDirectly(d),
            });
          }}
          onBook={handleAddPlaceDirectly}
        />
      )}
      {isPublicRoute && currentPage === "GALLERY" && (
        <GalleryPage
          onOpenItem={(g) => {
            handleOpenEntityDetail({
              type: "gallery",
              id: g.src,
              title: g.cap,
              primaryImage: g.src,
              galleryImages: [g.src],
              description: `${g.cap} - Photographed exclusively on Pearlians Luxury Expeditions across Sri Lanka's wildlife sanctuaries.`,
              actionLabel: "+ Plan a Safari to this Region",
              onAction: () => handleNavPage("EXPLORE"),
            });
          }}
        />
      )}
      {isPublicRoute && currentPage === "ABOUT" && <AboutContactPage />}
      {isPublicRoute && currentPage === "CONTACT" && <AboutContactPage />}
      {isPublicRoute && isDedicatedPublicRoute && (
        <PublicPages
          route={currentRoute}
          navigate={navigate}
          onLoadTourIntoOrganizer={handleLoadTourFromPortal}
        />
      )}

      {/* Footer */}
      <footer className="w-full border-t border-white/10 bg-[#07130a]/95 backdrop-blur-xl py-6 px-4 md:px-8 pb-20 md:pb-6 text-xs text-gray-400">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-gray-400">
            <span className="text-[#d4af37] font-bold tracking-wider">PEARLIANS</span>
            <span>· © 2026 Luxury Sri Lanka Safaris</span>
          </div>

          {/* Footer Navigation & Legal Links */}
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs">
            <a
              href="/packages"
              onClick={(e) => {
                e.preventDefault();
                navigate("/packages");
              }}
              className="hover:text-[#d4af37] transition-colors"
            >
              Packages
            </a>
            <a
              href="/fleet"
              onClick={(e) => {
                e.preventDefault();
                navigate("/fleet");
              }}
              className="hover:text-[#d4af37] transition-colors"
            >
              Fleet
            </a>
            <a
              href="/travel-guide"
              onClick={(e) => {
                e.preventDefault();
                navigate("/travel-guide");
              }}
              className="hover:text-[#d4af37] transition-colors"
            >
              Travel Guide
            </a>
            <a
              href="/faq"
              onClick={(e) => {
                e.preventDefault();
                navigate("/faq");
              }}
              className="hover:text-[#d4af37] transition-colors"
            >
              FAQ
            </a>
            <a
              href="/reviews"
              onClick={(e) => {
                e.preventDefault();
                navigate("/reviews");
              }}
              className="hover:text-[#d4af37] transition-colors"
            >
              Reviews
            </a>
            <a
              href="/track-booking"
              onClick={(e) => {
                e.preventDefault();
                navigate("/track-booking");
              }}
              className="text-[#d4af37] font-semibold hover:underline"
            >
              Track Booking
            </a>
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                navigate("/privacy");
              }}
              className="hover:text-[#d4af37] transition-colors"
            >
              Privacy
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                navigate("/terms");
              }}
              className="hover:text-[#d4af37] transition-colors"
            >
              Terms
            </a>
            <a
              href="/refund-policy"
              onClick={(e) => {
                e.preventDefault();
                navigate("/refund-policy");
              }}
              className="hover:text-[#d4af37] transition-colors"
            >
              Refund Policy
            </a>
          </div>

          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              Sanctuary Safaris Available
            </span>
          </div>
        </div>
      </footer>

      {/* Mobile sticky bar */}
      {mob && isPublicRoute && currentPage === "HOME" && (
        <div className="fixed bottom-0 left-0 right-0 z-40 px-4 py-3 bg-[#0D2214]/95 backdrop-blur-xl border-t border-[#d4af37]/30 flex items-center justify-between gap-3 shadow-2xl pb-[max(12px,env(safe-area-inset-bottom))]">
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">
              Day {activeDay.dayNumber}: {currentDest.e} {currentDest.n}
            </div>
            <div className="text-[11px] text-[#d4af37] font-semibold tabular-nums">
              {tourState.days.length} Days · Est. ${estimatedTotal}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDrawer(true)}
            className="px-4 py-2 rounded-full bg-[#d4af37] text-[#07140B] text-xs font-bold whitespace-nowrap shadow-md shadow-[#d4af37]/20"
          >
            Review & Price
          </button>
        </div>
      )}

      <MobileDrawer
        open={drawer}
        onClose={handleCloseDrawer}
        tourState={tourState}
        setTourState={setTourState}
        isTourPaidLocked={isTourPaidLocked}
        dest={calcDest || currentDest}
        onEditDay={handleEditDayAndScroll}
        onOpenFullMap={handleDrawerOpenFullMap}
        onOpenCheckout={handleOpenCheckout}
        onSaveDraft={handleSaveDraft}
        onOpenVoucher={handleOpenVoucher}
      />
      {mapDest && (
        <MapOverlay
          dest={mapDest}
          tourState={tourState}
          onClose={handleCloseMap}
        />
      )}
      <PortalModal
        open={isPortalOpen}
        onClose={handleClosePortal}
        destinations={destinations}
        transports={transports}
        meals={meals}
        tours={tours}
        onLoadTourIntoOrganizer={handleLoadTourFromPortal}
        onOpenCheckoutForTour={handleOpenCheckoutForTour}
        onOpenVoucherForTour={handleOpenVoucherForTour}
      />
      <CheckoutModal
        open={checkoutOpen}
        initialMode={checkoutInitialMode}
        tourState={tourState}
        activeBooking={activeVoucherBooking}
        onClose={() => setCheckoutOpen(false)}
        onBookingConfirmed={handleBookingConfirmed}
      />
      {/* Module 2: Whole Tour Vehicle Selection Modal */}
      <WholeTourVehicleModal
        open={wholeTourVehicleModalOpen}
        onClose={() => setWholeTourVehicleModalOpen(false)}
        selectedVehicleId={tourState.wholeTourVehicleId || "van"}
        onSelectVehicle={handleSelectWholeTourVehicle}
        transports={transports}
        totalPax={tourState.adults + tourState.kids + (tourState.infants || 0)}
        onOpenDetails={(v) => {
          handleOpenEntityDetail({
            type: "vehicle",
            id: v.id,
            title: v.n,
            tag: v.tag,
            emoji: v.e,
            primaryImage: v.img,
            galleryImages: v.galleryImages || [v.img],
            description: v.d,
            maxSeats: v.maxSeats,
            maxSuitcases: v.maxSuitcases,
            maxCabinBags: v.maxCabinBags,
            features: v.features,
            driverName: v.driverName,
            actionLabel: `+ Assign ${v.n} to Tour`,
            onAction: () => handleSelectWholeTourVehicle(v.id),
          });
        }}
      />
      {/* Module 4: Universal Rich Entity Detail Modal */}
      <RichEntityDetailModal
        entity={richEntityModal}
        onClose={() => setRichEntityModal(null)}
      />
      <CookieConsentBanner />
    </div>
  );
}

const CookieConsentBanner = memo(function CookieConsentBanner() {
  const [consentGiven, setConsentGiven] = useState(true);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("pearlians_cookie_consent");
      if (!stored) {
        setConsentGiven(false);
      }
    } catch {
      /* ignore */
    }
  }, []);

  if (consentGiven) return null;

  const handleConsent = (choice: "accepted" | "essential_only") => {
    try {
      localStorage.setItem("pearlians_cookie_consent", choice);
    } catch {
      /* ignore */
    }
    setConsentGiven(true);
  };

  return (
    <div
      style={{
        position: "fixed",
        bottom: 20,
        left: "50%",
        transform: "translateX(-50%)",
        width: "calc(100% - 32px)",
        maxWidth: 580,
        zIndex: 99999,
        background: "rgba(5, 12, 5, 0.96)",
        border: `1px solid ${G.gold}44`,
        borderRadius: 16,
        padding: "16px 20px",
        boxShadow: "0 12px 40px rgba(0, 0, 0, 0.8)",
        backdropFilter: "blur(12px)",
        display: "flex",
        flexDirection: "column",
        gap: 12,
        animation: "fIn .4s ease both",
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
        <span style={{ fontSize: 18 }}>🍪</span>
        <div
          style={{
            fontSize: 11,
            color: "rgba(245, 240, 232, 0.85)",
            lineHeight: 1.5,
          }}
        >
          We use strictly essential cookies for secure booking sessions and privacy-compliant anonymous telemetry.
          Read our{" "}
          <a
            href="/privacy"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: G.gold, textDecoration: "underline" }}
          >
            Privacy Policy
          </a>{" "}
          and{" "}
          <a
            href="/terms"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: G.gold, textDecoration: "underline" }}
          >
            Terms
          </a>
          .
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
        <button
          type="button"
          onClick={() => handleConsent("essential_only")}
          style={{
            padding: "8px 14px",
            borderRadius: 8,
            border: `1px solid ${G.bd}`,
            background: "transparent",
            color: G.dm,
            fontSize: 12,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Essential Only
        </button>
        <button
          type="button"
          onClick={() => handleConsent("accepted")}
          style={{
            padding: "8px 16px",
            borderRadius: 8,
            border: "none",
            background: `linear-gradient(135deg, ${G.acc}, ${G.gold})`,
            color: "#fff",
            fontSize: 12,
            fontWeight: 700,
            cursor: "pointer",
            boxShadow: `0 4px 14px ${G.acc}44`,
          }}
        >
          Accept All
        </button>
      </div>
    </div>
  );
});

class PearliansErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; errorMessage: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      errorMessage: error?.message || "Unexpected rendering error",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Pearlians UI Error Boundary caught:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: "100vh",
            background: "#0B130B",
            color: "#F5F0E8",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
          }}
        >
          <div
            style={{
              maxWidth: 480,
              padding: 28,
              borderRadius: 18,
              background: "rgba(4,9,4,0.94)",
              border: "1.5px solid #D4AF37",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 34, marginBottom: 10 }}>🐘</div>
            <h2
              style={{
                margin: "0 0 8px",
                color: "#D4AF37",
              }}
            >
              Pearlians Session Recovery
            </h2>
            <p style={{ fontSize: 11, color: "rgba(245,240,232,0.7)", lineHeight: 1.6 }}>
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => {
                try {
                  window.sessionStorage.clear();
                } catch {
                  /* ignore */
                }
                this.setState({ hasError: false, errorMessage: "" });
                window.location.href = "/";
              }}
              style={{
                marginTop: 12,
                padding: "10px 20px",
                borderRadius: 10,
                border: "none",
                background: "#D4AF37",
                color: "#050a05",
                fontWeight: 800,
                fontSize: 12,
                letterSpacing: 1.5,
                cursor: "pointer",
              }}
            >
              ↻ RELOAD PEARLIANS WORKSPACE
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <PearliansErrorBoundary>
      <AuthProvider>
        <AppInner />
      </AuthProvider>
    </PearliansErrorBoundary>
  );
}


