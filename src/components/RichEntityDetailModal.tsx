import React, { useState } from "react";
import { G, NIGHT } from "../data/catalog";
import { AttractionPackage, HotelRoomType } from "../types/tour";

export type RichEntityCategory =
  | "destination"
  | "attraction"
  | "hotel"
  | "vehicle"
  | "gallery";

export interface RichEntityData {
  type: RichEntityCategory;
  id: string | number;
  title: string;
  tag?: string;
  emoji?: string;
  primaryImage: string;
  galleryImages: string[];
  description: string;
  fullStory?: string;
  destinationId?: number;
  destinationName?: string;

  // Place / Attraction specs
  bestSeason?: string;
  difficulty?: "Easy" | "Moderate" | "Strenuous";
  durationHours?: number;
  packages?: AttractionPackage[];
  advisories?: string[];
  lat?: number;
  lng?: number;

  // Hotel specs
  starTier?: number;
  checkInTime?: string;
  checkOutTime?: string;
  hasFreeDriverQuarters?: boolean;
  roomTypes?: HotelRoomType[];
  bbRate?: number;
  hbRate?: number;
  fbRate?: number;

  // Vehicle specs
  categoryType?: string;
  maxSeats?: number;
  maxSuitcases?: number;
  maxCabinBags?: number;
  features?: string[];
  driverName?: string;
  languages?: string[];

  // Optional custom action CTA
  actionLabel?: string;
  onAction?: () => void;
}

interface RichEntityDetailModalProps {
  entity: RichEntityData | null;
  onClose: () => void;
  onAddToTour?: (entity: RichEntityData) => void;
}

export const RichEntityDetailModal: React.FC<RichEntityDetailModalProps> = ({
  entity,
  onClose,
  onAddToTour,
}) => {
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);

  if (!entity) return null;

  const allImages = [
    entity.primaryImage,
    ...(entity.galleryImages || []).filter((img) => img !== entity.primaryImage),
  ];
  const activeImage = allImages[selectedImageIndex] || entity.primaryImage;

  const handleShare = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard?.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const handleAdd = () => {
    if (entity.onAction) {
      entity.onAction();
    } else if (onAddToTour) {
      onAddToTour(entity);
    }
    onClose();
  };

  const getCategoryTitle = () => {
    switch (entity.type) {
      case "destination":
        return "📍 DESTINATION & SANCTUARY";
      case "attraction":
        return "🎟️ CURATED WILDLIFE EXPERIENCE";
      case "hotel":
        return "🏨 LUXURY LODGING & RESORT";
      case "vehicle":
        return "🚐 PRIVATE EXPEDITION TRANSPORT";
      default:
        return "💎 PEARLIANS EXCLUSIVE";
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "rgba(0, 0, 0, 0.86)",
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        overflowY: "auto",
        animation: "pFadeIn 0.28s ease-out",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "920px",
          maxHeight: "92vh",
          background: G.glass,
          border: `1.5px solid ${G.bd}`,
          borderRadius: 20,
          boxShadow: `0 24px 60px rgba(0,0,0,0.7), 0 0 32px ${G.gold}22`,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          position: "relative",
          color: G.tx,
          fontFamily: "'Inter', sans-serif",
        }}
      >
        {/* Top Header Bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "16px 24px",
            borderBottom: `1px solid ${G.bd}`,
            background: G.nav,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 22 }}>{entity.emoji || "✨"}</span>
            <div>
              <span
                style={{
                  fontSize: 11,
                  letterSpacing: "0.15em",
                  textTransform: "uppercase",
                  color: G.gold,
                  fontWeight: 700,
                }}
              >
                {getCategoryTitle()}
              </span>
              <h2
                style={{
                  margin: 0,
                  fontSize: 20,
                  fontFamily: "'Playfair Display', serif",
                  fontWeight: 700,
                  color: G.tx,
                }}
              >
                {entity.title}
              </h2>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button
              onClick={handleShare}
              style={{
                background: "transparent",
                border: `1px solid ${G.bd}`,
                color: G.dm,
                padding: "6px 12px",
                borderRadius: 8,
                cursor: "pointer",
                fontSize: 11.5,
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
              title="Share Link"
            >
              {copiedLink ? "✓ Copied!" : "🔗 Share"}
            </button>
            <button
              onClick={onClose}
              style={{
                background: "transparent",
                border: "none",
                color: G.dm,
                fontSize: 24,
                cursor: "pointer",
                lineHeight: 1,
                padding: "4px 8px",
                borderRadius: 8,
              }}
              aria-label="Close modal"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Scrollable Body Content */}
        <div
          style={{
            flex: 1,
            overflowY: "auto",
            padding: "24px",
            display: "flex",
            flexDirection: "column",
            gap: 22,
          }}
        >
          {/* Main Photo & Thumbnail Gallery Strip */}
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div
              style={{
                position: "relative",
                width: "100%",
                height: "380px",
                borderRadius: 14,
                overflow: "hidden",
                border: `1px solid ${G.bd}`,
                background: "#050805",
              }}
            >
              <img
                src={activeImage}
                alt={entity.title}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  transition: "transform 0.4s ease",
                }}
              />
              {entity.tag && (
                <div
                  style={{
                    position: "absolute",
                    top: 14,
                    left: 14,
                    background: "rgba(0,0,0,0.72)",
                    backdropFilter: "blur(6px)",
                    border: `1px solid ${G.gold}`,
                    color: G.gold,
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: "0.1em",
                    padding: "4px 10px",
                    borderRadius: 6,
                    textTransform: "uppercase",
                  }}
                >
                  {entity.tag}
                </div>
              )}
            </div>

            {/* Thumbnail Strip */}
            {allImages.length > 1 && (
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  overflowX: "auto",
                  paddingBottom: 4,
                }}
              >
                {allImages.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedImageIndex(idx)}
                    style={{
                      width: 76,
                      height: 52,
                      flexShrink: 0,
                      borderRadius: 8,
                      overflow: "hidden",
                      border:
                        selectedImageIndex === idx
                          ? `2px solid ${G.gold}`
                          : `1px solid ${G.bd}`,
                      opacity: selectedImageIndex === idx ? 1 : 0.65,
                      cursor: "pointer",
                      padding: 0,
                      background: "#000",
                    }}
                  >
                    <img
                      src={img}
                      alt={`Thumbnail ${idx + 1}`}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quick Specs Badges Grid */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: 12,
              background: NIGHT ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)",
              border: `1px solid ${G.bd}`,
              borderRadius: 12,
              padding: "14px 18px",
            }}
          >
            {entity.bestSeason && (
              <div>
                <span style={{ fontSize: 11, color: G.dm, textTransform: "uppercase" }}>
                  🗓️ Best Season
                </span>
                <div style={{ fontSize: 13, fontWeight: 600, color: G.tx, marginTop: 2 }}>
                  {entity.bestSeason}
                </div>
              </div>
            )}
            {entity.difficulty && (
              <div>
                <span style={{ fontSize: 11, color: G.dm, textTransform: "uppercase" }}>
                  🏃 Difficulty Rating
                </span>
                <div style={{ fontSize: 13, fontWeight: 600, color: G.tx, marginTop: 2 }}>
                  {entity.difficulty}
                </div>
              </div>
            )}
            {entity.durationHours && (
              <div>
                <span style={{ fontSize: 11, color: G.dm, textTransform: "uppercase" }}>
                  ⏱️ Typical Duration
                </span>
                <div style={{ fontSize: 13, fontWeight: 600, color: G.tx, marginTop: 2 }}>
                  {entity.durationHours} Hours
                </div>
              </div>
            )}
            {entity.starTier && (
              <div>
                <span style={{ fontSize: 11, color: G.dm, textTransform: "uppercase" }}>
                  ⭐ Hotel Star Rating
                </span>
                <div style={{ fontSize: 13, fontWeight: 600, color: G.gold, marginTop: 2 }}>
                  {"★".repeat(entity.starTier)} {entity.starTier}-Star Luxury
                </div>
              </div>
            )}
            {entity.maxSeats && (
              <div>
                <span style={{ fontSize: 11, color: G.dm, textTransform: "uppercase" }}>
                  👥 Passenger Capacity
                </span>
                <div style={{ fontSize: 13, fontWeight: 600, color: G.tx, marginTop: 2 }}>
                  {entity.maxSeats} Dedicated Seats
                </div>
              </div>
            )}
            {entity.maxSuitcases !== undefined && (
              <div>
                <span style={{ fontSize: 11, color: G.dm, textTransform: "uppercase" }}>
                  🧳 Luggage Capacity
                </span>
                <div style={{ fontSize: 13, fontWeight: 600, color: G.tx, marginTop: 2 }}>
                  {entity.maxSuitcases} Checked + {entity.maxCabinBags || 0} Cabin
                </div>
              </div>
            )}
            {entity.hasFreeDriverQuarters !== undefined && (
              <div>
                <span style={{ fontSize: 11, color: G.dm, textTransform: "uppercase" }}>
                  🛌 Driver Quarters
                </span>
                <div style={{ fontSize: 13, fontWeight: 600, color: G.tx, marginTop: 2 }}>
                  {entity.hasFreeDriverQuarters ? "✓ Free Included" : "$15 / Night Batta"}
                </div>
              </div>
            )}
          </div>

          {/* Description & Full Narrative Story */}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <h3
              style={{
                margin: 0,
                fontSize: 16,
                fontFamily: "'Playfair Display', serif",
                color: G.gold,
              }}
            >
              Overview & Signature Highlights
            </h3>
            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.68, color: G.tx }}>
              {entity.description}
            </p>
            {entity.fullStory && (
              <p style={{ margin: "6px 0 0", fontSize: 13, lineHeight: 1.65, color: G.dm }}>
                {entity.fullStory}
              </p>
            )}
          </div>

          {/* Packages Repeater (If Attraction) */}
          {entity.packages && entity.packages.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <h3
                style={{
                  margin: 0,
                  fontSize: 15,
                  fontFamily: "'Playfair Display', serif",
                  color: G.gold,
                }}
              >
                Available Experience Packages & Tickets
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {entity.packages.map((pkg) => (
                  <div
                    key={pkg.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      background: NIGHT ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
                      border: `1px solid ${G.bd}`,
                      borderRadius: 10,
                      padding: "10px 16px",
                      flexWrap: "wrap",
                      gap: 8,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 600, color: G.tx }}>
                        {pkg.name}
                      </div>
                      <div style={{ fontSize: 11.5, color: G.dm, marginTop: 2 }}>
                        ⏱️ {pkg.durationHours} hrs duration{" "}
                        {pkg.includesTicket ? "• Includes Sanctuary Entry Ticket" : ""}
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: G.gold }}>
                        ${pkg.adultPrice}{" "}
                        <span style={{ fontSize: 11, color: G.dm }}>/ Adult</span>
                      </div>
                      <div style={{ fontSize: 11.5, color: G.dm }}>
                        ${pkg.childPrice} / Child
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Room Types Repeater (If Hotel) */}
          {entity.roomTypes && entity.roomTypes.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <h3
                style={{
                  margin: 0,
                  fontSize: 15,
                  fontFamily: "'Playfair Display', serif",
                  color: G.gold,
                }}
              >
                Luxury Room Suites & Chalets
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {entity.roomTypes.map((room) => (
                  <div
                    key={room.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      background: NIGHT ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
                      border: `1px solid ${G.bd}`,
                      borderRadius: 10,
                      padding: "10px 16px",
                      flexWrap: "wrap",
                      gap: 8,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 600, color: G.tx }}>
                        {room.name}
                      </div>
                      <div style={{ fontSize: 11.5, color: G.dm, marginTop: 2 }}>
                        🛏️ Up to {room.maxBedsPerRoom} Beds / Guests{" "}
                        {room.roomSizeM2 ? `• ${room.roomSizeM2} m²` : ""}
                        {room.amenities ? ` • ${room.amenities.join(", ")}` : ""}
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: G.gold }}>
                        ${room.nightlyRate}{" "}
                        <span style={{ fontSize: 11, color: G.dm }}>/ Night</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Vehicle Features Pills (If Vehicle) */}
          {entity.features && entity.features.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <h3
                style={{
                  margin: 0,
                  fontSize: 14.5,
                  fontFamily: "'Playfair Display', serif",
                  color: G.gold,
                }}
              >
                Expedition & Comfort Amenities
              </h3>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {entity.features.map((feat, i) => (
                  <span
                    key={i}
                    style={{
                      background: `${G.gold}15`,
                      border: `1px solid ${G.gold}44`,
                      color: G.tx,
                      fontSize: 11.5,
                      fontWeight: 500,
                      padding: "4px 10px",
                      borderRadius: 20,
                    }}
                  >
                    ✓ {feat}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer with Action CTA */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "16px 24px",
            borderTop: `1px solid ${G.bd}`,
            background: G.nav,
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <button
            onClick={onClose}
            style={{
              background: "transparent",
              border: `1px solid ${G.bd}`,
              color: G.dm,
              padding: "10px 18px",
              borderRadius: 10,
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            ← Close Window
          </button>

          <button
            onClick={handleAdd}
            style={{
              background: `linear-gradient(135deg, ${G.gold}, ${G.acc})`,
              color: "#050a05",
              border: "none",
              padding: "10px 24px",
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 700,
              cursor: "pointer",
              boxShadow: `0 4px 18px ${G.gold}44`,
              display: "flex",
              alignItems: "center",
              gap: 8,
              transition: "transform 0.2s ease",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "translateY(-1px)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "translateY(0)";
            }}
          >
            {entity.actionLabel || `+ Add ${entity.title} to My Tour`}
          </button>
        </div>
      </div>
    </div>
  );
};

