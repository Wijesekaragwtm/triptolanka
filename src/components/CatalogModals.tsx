import React, { memo, useState } from "react";
import {
  AttractionItem,
  AttractionPackage,
  DestinationItem,
  HotelOption,
  HotelRoomType,
  RouteMatrixLeg,
  ThemePalette,
  TransportId,
  TransportOption,
  UserAccount,
} from "../types/tour";
import { G } from "../data/catalog";
import { dbService } from "../services/dbService";

// Shared Modal Container
interface ModalWrapperProps {
  title: string;
  subtitle: string;
  onClose: () => void;
  children: React.ReactNode;
  palette?: ThemePalette;
}

const ModalWrapper = ({
  title,
  subtitle,
  onClose,
  children,
  palette,
}: ModalWrapperProps) => {
  const P = palette || G;
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1100,
        background: "rgba(0,0,0,0.85)",
        backdropFilter: "blur(14px)",
        overflowY: "auto",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 16px",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 820,
          background: P.nav || "#081008",
          border: `1.5px solid ${P.gold}66`,
          borderRadius: 20,
          boxShadow: `0 24px 72px rgba(0,0,0,0.8)`,
          padding: "24px 28px",
          color: P.tx,
          maxHeight: "90vh",
          overflowY: "auto",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            borderBottom: `1px solid ${P.gold}28`,
            paddingBottom: 14,
            marginBottom: 18,
          }}
        >
          <div>
            <div
              style={{
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: 2,
                color: P.gold,
              }}
            >
              {subtitle}
            </div>
            <h2
              style={{
                margin: "4px 0 0",
                fontSize: 22,
                fontWeight: 600,
                fontFamily: "Playfair Display,serif",
                color: P.tx,
              }}
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "6px 14px",
              borderRadius: 20,
              border: `1px solid ${P.gold}55`,
              background: "transparent",
              color: P.gold,
              fontSize: 12,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            ✕ Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

/* ── 1. PLACE MODAL (Add / Edit Destination) ─────────────────────────── */
interface PlaceModalProps {
  place?: DestinationItem | null;
  destinations: DestinationItem[];
  currentUser: UserAccount;
  palette?: ThemePalette;
  onClose: () => void;
  onSaved: (nextDestinations: DestinationItem[]) => void;
}

export const PlaceModal = memo(function PlaceModal({
  place,
  destinations,
  currentUser,
  palette,
  onClose,
  onSaved,
}: PlaceModalProps) {
  const P = palette || G;
  const isEdit = Boolean(place && place.id);

  const [name, setName] = useState(place?.n || "");
  const [routeOrder, setRouteOrder] = useState(
    place?.route_order_index ?? (destinations.length + 1) * 10
  );
  const [tag, setTag] = useState(place?.tag || "WILDLIFE & NATURE");
  const [emoji, setEmoji] = useState(place?.e || "📍");
  const [lat, setLat] = useState(place?.lat ?? 6.47);
  const [lng, setLng] = useState(place?.lng ?? 80.89);
  const [img, setImg] = useState(
    place?.img ||
      "https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=900&q=75"
  );
  const [galleryUrls, setGalleryUrls] = useState(
    (place?.galleryImages || []).join(", ")
  );
  const [summary, setSummary] = useState(
    place?.d || "Vibrant sanctuary home to wild Asian elephants and untamed bush."
  );
  const [story, setStory] = useState(
    place?.fullStory ||
      "Nestled along the southern reservoir basin, this destination offers unparalleled wildlife viewing."
  );
  const [bestSeason, setBestSeason] = useState(
    place?.bestSeason || "May - September (Dry Season)"
  );
  const [minHours, setMinHours] = useState(place?.recommendedMinHours ?? 8);
  const [entryFee, setEntryFee] = useState(place?.entryTicketFee ?? 35);
  const [placesStr, setPlacesStr] = useState(
    (place?.recommendedPlaces || []).join(", ")
  );

  const inpStyle: React.CSSProperties = {
    width: "100%",
    padding: "8px 12px",
    borderRadius: 8,
    border: `1px solid ${P.gold}44`,
    background: `${P.gold}0c`,
    color: P.tx,
    fontSize: 12,
    fontFamily: "Inter,sans-serif",
    outline: "none",
    boxSizing: "border-box",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: 1.5,
    color: P.gold,
    marginBottom: 4,
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextId = isEdit && place ? place.id : Math.max(0, ...destinations.map((d) => d.id)) + 1;
    const destObj: DestinationItem = {
      id: nextId,
      route_order_index: Number(routeOrder),
      n: name,
      tag,
      e: emoji,
      lat: Number(lat),
      lng: Number(lng),
      img,
      galleryImages: galleryUrls
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      d: summary,
      fullStory: story,
      bestSeason,
      recommendedMinHours: Number(minHours),
      entryTicketFee: Number(entryFee),
      recommendedPlaces: placesStr
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      defaultTransportId: place?.defaultTransportId || "jeep",
      hotels: place?.hotels || [],
      attractions: place?.attractions || [],
    };
    const updated = dbService.saveDestination(destObj, currentUser);
    onSaved(updated);
    onClose();
  };

  return (
    <ModalWrapper
      title={isEdit ? `Edit Place: ${place?.n}` : "Add New Place to Catalog"}
      subtitle="MODULE 1 & 6 · PLACE & ROUTE CATALOG"
      onClose={onClose}
      palette={P}
    >
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 10 }}>
          <div>
            <label style={labelStyle}>PLACE NAME</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} style={inpStyle} />
          </div>
          <div>
            <label style={labelStyle}>ROUTE ORDER #</label>
            <input
              type="number"
              required
              value={routeOrder}
              onChange={(e) => setRouteOrder(Number(e.target.value))}
              style={inpStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>EMOJI</label>
            <input value={emoji} onChange={(e) => setEmoji(e.target.value)} style={inpStyle} />
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
          <div>
            <label style={labelStyle}>TAGLINE / BADGE</label>
            <input value={tag} onChange={(e) => setTag(e.target.value)} style={inpStyle} />
          </div>
          <div>
            <label style={labelStyle}>LATITUDE</label>
            <input type="number" step="0.0001" value={lat} onChange={(e) => setLat(Number(e.target.value))} style={inpStyle} />
          </div>
          <div>
            <label style={labelStyle}>LONGITUDE</label>
            <input type="number" step="0.0001" value={lng} onChange={(e) => setLng(Number(e.target.value))} style={inpStyle} />
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <div>
            <label style={labelStyle}>PRIMARY COVER IMAGE URL</label>
            <input value={img} onChange={(e) => setImg(e.target.value)} style={inpStyle} />
          </div>
          <div>
            <label style={labelStyle}>PARK ENTRY FEE ($ USD)</label>
            <input type="number" value={entryFee} onChange={(e) => setEntryFee(Number(e.target.value))} style={inpStyle} />
          </div>
        </div>

        <div>
          <label style={labelStyle}>GALLERY IMAGE URLS (COMMA SEPARATED)</label>
          <input
            placeholder="https://images.unsplash.com/..., https://..."
            value={galleryUrls}
            onChange={(e) => setGalleryUrls(e.target.value)}
            style={inpStyle}
          />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <div>
            <label style={labelStyle}>BEST MONTHS TO VISIT</label>
            <input value={bestSeason} onChange={(e) => setBestSeason(e.target.value)} style={inpStyle} />
          </div>
          <div>
            <label style={labelStyle}>RECOMMENDED MINIMUM HOURS</label>
            <input type="number" value={minHours} onChange={(e) => setMinHours(Number(e.target.value))} style={inpStyle} />
          </div>
        </div>

        <div>
          <label style={labelStyle}>SHORT SUMMARY</label>
          <input value={summary} onChange={(e) => setSummary(e.target.value)} style={inpStyle} />
        </div>

        <div>
          <label style={labelStyle}>FULL DETAILED STORY (UNIVERSAL MODAL CONTENT)</label>
          <textarea
            rows={3}
            value={story}
            onChange={(e) => setStory(e.target.value)}
            style={{ ...inpStyle, minHeight: 65, resize: "vertical" }}
          />
        </div>

        <div>
          <label style={labelStyle}>RECOMMENDED HIGHLIGHTS (COMMA SEPARATED)</label>
          <input value={placesStr} onChange={(e) => setPlacesStr(e.target.value)} style={inpStyle} />
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 10 }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "10px 18px",
              borderRadius: 8,
              border: `1px solid ${P.gold}44`,
              background: "transparent",
              color: P.gold,
              fontSize: 12,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            type="submit"
            style={{
              padding: "10px 22px",
              borderRadius: 8,
              border: "none",
              background: `linear-gradient(135deg, ${P.gold}, ${P.acc})`,
              color: "#050a05",
              fontSize: 12,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            💾 {isEdit ? "Save Place Changes" : "Create Place"}
          </button>
        </div>
      </form>
    </ModalWrapper>
  );
});

/* ── 2. ATTRACTION & PACKAGES MODAL ──────────────────────────────────── */
interface AttractionModalProps {
  attraction?: AttractionItem | null;
  destinations: DestinationItem[];
  defaultDestId?: number;
  currentUser: UserAccount;
  palette?: ThemePalette;
  onClose: () => void;
  onSaved: (nextDestinations: DestinationItem[]) => void;
}

export const AttractionModal = memo(function AttractionModal({
  attraction,
  destinations,
  defaultDestId,
  currentUser,
  palette,
  onClose,
  onSaved,
}: AttractionModalProps) {
  const P = palette || G;
  const isEdit = Boolean(attraction && attraction.id);

  const [destId, setDestId] = useState<number>(
    attraction?.destinationId || defaultDestId || destinations[0]?.id || 1
  );
  const [name, setName] = useState(attraction?.name || "");
  const [category, setCategory] = useState(
    attraction?.category || "Safari Game Drive"
  );
  const [emoji, setEmoji] = useState(attraction?.emoji || "🎟️");
  const [difficulty, setDifficulty] = useState<"Easy" | "Moderate" | "Strenuous">(
    attraction?.difficulty || "Easy"
  );
  const [img, setImg] = useState(
    attraction?.img ||
      "https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=800&q=75"
  );
  const [galleryUrls, setGalleryUrls] = useState(
    (attraction?.galleryImages || []).join(", ")
  );
  const [description, setDescription] = useState(
    attraction?.description ||
      "Experience majestic wildlife up close in their natural jungle sanctuary."
  );

  // Dynamic Packages Repeater
  const [packages, setPackages] = useState<AttractionPackage[]>(
    attraction?.packages && attraction.packages.length > 0
      ? attraction.packages
      : [
          {
            id: "pkg_half_morning",
            name: "Morning Half-Day Safari",
            durationHours: 4.5,
            adultPrice: 45,
            childPrice: 25,
            includesTicket: true,
          },
          {
            id: "pkg_full_day",
            name: "Full-Day All-Access Safari + Bush Picnic",
            durationHours: 10,
            adultPrice: 95,
            childPrice: 50,
            includesTicket: true,
          },
        ]
  );

  const inpStyle: React.CSSProperties = {
    width: "100%",
    padding: "8px 12px",
    borderRadius: 8,
    border: `1px solid ${P.gold}44`,
    background: `${P.gold}0c`,
    color: P.tx,
    fontSize: 12,
    fontFamily: "Inter,sans-serif",
    outline: "none",
    boxSizing: "border-box",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: 1.5,
    color: P.gold,
    marginBottom: 4,
  };

  const handleAddPackage = () => {
    setPackages([
      ...packages,
      {
        id: `pkg_${Date.now()}`,
        name: "New Custom Experience",
        durationHours: 4,
        adultPrice: 40,
        childPrice: 20,
        includesTicket: true,
      },
    ]);
  };

  const handlePackageChange = (
    index: number,
    field: keyof AttractionPackage,
    val: unknown
  ) => {
    const next = [...packages];
    next[index] = { ...next[index], [field]: val };
    setPackages(next);
  };

  const handleRemovePackage = (index: number) => {
    if (packages.length <= 1) return;
    setPackages(packages.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const attrId = isEdit && attraction ? attraction.id : `attr_${Date.now()}`;
    const typicalHours = packages[0]?.durationHours || 4;
    const attrObj: AttractionItem = {
      id: attrId,
      destinationId: Number(destId),
      name,
      category,
      emoji,
      img,
      galleryImages: galleryUrls
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      description,
      difficulty,
      typicalHours,
      packages,
    };
    const updated = dbService.saveAttraction(Number(destId), attrObj, currentUser);
    onSaved(updated);
    onClose();
  };

  return (
    <ModalWrapper
      title={isEdit ? `Edit Attraction: ${attraction?.name}` : "Add New Attraction & Packages"}
      subtitle="MODULE 1 & 6 · ATTRACTION PACKAGES & AUTOMATED DAY SIZING"
      onClose={onClose}
      palette={P}
    >
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1.5fr 1fr", gap: 10 }}>
          <div>
            <label style={labelStyle}>PARENT DESTINATION</label>
            <select
              value={destId}
              onChange={(e) => setDestId(Number(e.target.value))}
              style={{ ...inpStyle, background: "#0b140b" }}
            >
              {destinations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.e} {d.n}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label style={labelStyle}>ATTRACTION NAME</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} style={inpStyle} />
          </div>
          <div>
            <label style={labelStyle}>CATEGORY</label>
            <input value={category} onChange={(e) => setCategory(e.target.value)} style={inpStyle} />
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 2fr", gap: 10 }}>
          <div>
            <label style={labelStyle}>EMOJI</label>
            <input value={emoji} onChange={(e) => setEmoji(e.target.value)} style={inpStyle} />
          </div>
          <div>
            <label style={labelStyle}>PHYSICAL DIFFICULTY</label>
            <select
              value={difficulty}
              onChange={(e) =>
                setDifficulty(e.target.value as "Easy" | "Moderate" | "Strenuous")
              }
              style={{ ...inpStyle, background: "#0b140b" }}
            >
              <option value="Easy">Easy (All Ages)</option>
              <option value="Moderate">Moderate (Some Walking)</option>
              <option value="Strenuous">Strenuous (Hike / Trek)</option>
            </select>
          </div>
          <div>
            <label style={labelStyle}>COVER IMAGE URL</label>
            <input value={img} onChange={(e) => setImg(e.target.value)} style={inpStyle} />
          </div>
        </div>

        <div>
          <label style={labelStyle}>GALLERY IMAGE URLS (COMMA SEPARATED)</label>
          <input
            placeholder="https://images.unsplash.com/..., https://..."
            value={galleryUrls}
            onChange={(e) => setGalleryUrls(e.target.value)}
            style={inpStyle}
          />
        </div>

        <div>
          <label style={labelStyle}>DESCRIPTION</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            style={{ ...inpStyle, minHeight: 50, resize: "vertical" }}
          />
        </div>

        {/* Dynamic Packages Repeater */}
        <div
          style={{
            background: `${P.gold}07`,
            border: `1px solid ${P.gold}24`,
            borderRadius: 12,
            padding: 12,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 8,
            }}
          >
            <div>
              <span style={labelStyle}>SELECTABLE PACKAGES / TIERS</span>
              <div style={{ fontSize: 11, color: P.dm }}>
                Activity hours directly drive the automated stop day formula: Max(1, ceil(Hours/8))
              </div>
            </div>
            <button
              type="button"
              onClick={handleAddPackage}
              style={{
                padding: "4px 10px",
                borderRadius: 7,
                border: `1px solid ${P.gold}`,
                background: `${P.gold}1c`,
                color: P.gold,
                fontSize: 11,
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              + Add Package Tier
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {packages.map((pkg, idx) => (
              <div
                key={pkg.id || idx}
                style={{
                  display: "grid",
                  gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr auto",
                  gap: 8,
                  alignItems: "center",
                  background: `${P.gold}0c`,
                  padding: 8,
                  borderRadius: 8,
                }}
              >
                <div>
                  <input
                    placeholder="Package Tier Name"
                    value={pkg.name}
                    onChange={(e) => handlePackageChange(idx, "name", e.target.value)}
                    style={inpStyle}
                  />
                </div>
                <div>
                  <input
                    type="number"
                    step="0.5"
                    title="Duration in Hours"
                    placeholder="Hours"
                    value={pkg.durationHours}
                    onChange={(e) =>
                      handlePackageChange(idx, "durationHours", Number(e.target.value))
                    }
                    style={inpStyle}
                  />
                </div>
                <div>
                  <input
                    type="number"
                    title="Adult Price ($)"
                    placeholder="Adult $"
                    value={pkg.adultPrice}
                    onChange={(e) =>
                      handlePackageChange(idx, "adultPrice", Number(e.target.value))
                    }
                    style={inpStyle}
                  />
                </div>
                <div>
                  <input
                    type="number"
                    title="Child Price ($)"
                    placeholder="Child $"
                    value={pkg.childPrice}
                    onChange={(e) =>
                      handlePackageChange(idx, "childPrice", Number(e.target.value))
                    }
                    style={inpStyle}
                  />
                </div>
                <div>
                  <select
                    value={pkg.includesTicket !== false ? "YES" : "NO"}
                    onChange={(e) =>
                      handlePackageChange(idx, "includesTicket", e.target.value === "YES")
                    }
                    style={{ ...inpStyle, background: "#0b140b", padding: "6px" }}
                  >
                    <option value="YES">Includes Ticket</option>
                    <option value="NO">Permit Extra</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemovePackage(idx)}
                  style={{
                    padding: "6px 9px",
                    borderRadius: 6,
                    border: "none",
                    background: "rgba(231,76,60,.2)",
                    color: "#ff7675",
                    cursor: "pointer",
                    fontSize: 11,
                  }}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 10 }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "10px 18px",
              borderRadius: 8,
              border: `1px solid ${P.gold}44`,
              background: "transparent",
              color: P.gold,
              fontSize: 12,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            type="submit"
            style={{
              padding: "10px 22px",
              borderRadius: 8,
              border: "none",
              background: `linear-gradient(135deg, ${P.gold}, ${P.acc})`,
              color: "#050a05",
              fontSize: 12,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            💾 {isEdit ? "Save Attraction Changes" : "Create Attraction"}
          </button>
        </div>
      </form>
    </ModalWrapper>
  );
});

/* ── 3. HOTEL & ROOMS MODAL ──────────────────────────────────────────── */
interface HotelModalProps {
  hotel?: HotelOption | null;
  destinations: DestinationItem[];
  defaultDestId?: number;
  currentUser: UserAccount;
  palette?: ThemePalette;
  onClose: () => void;
  onSaved: (nextDestinations: DestinationItem[]) => void;
}

export const HotelModal = memo(function HotelModal({
  hotel,
  destinations,
  defaultDestId,
  currentUser,
  palette,
  onClose,
  onSaved,
}: HotelModalProps) {
  const P = palette || G;
  const isEdit = Boolean(hotel && hotel.id);

  const [destId, setDestId] = useState<number>(
    hotel?.destinationId || defaultDestId || destinations[0]?.id || 1
  );
  const [name, setName] = useState(hotel?.n || "");
  const [tag, setTag] = useState(hotel?.tag || "5-STAR LUXURY RESORT");
  const [ownerEmail, setOwnerEmail] = useState(
    hotel?.ownerEmail || "partner@luxuryresort.lk"
  );
  const [ratePerNight, setRatePerNight] = useState(hotel?.ratePerNight ?? 240);
  const [totalInventory, setTotalInventory] = useState(
    hotel?.totalRoomInventory ?? 8
  );
  const [driverQuarters, setDriverQuarters] = useState(
    hotel?.hasFreeDriverQuarters !== false
  );
  const [bbRate, setBbRate] = useState(hotel?.bbRate ?? 15);
  const [hbRate, setHbRate] = useState(hotel?.hbRate ?? 35);
  const [fbRate, setFbRate] = useState(hotel?.fbRate ?? 55);
  const [img, setImg] = useState(
    hotel?.img ||
      "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=900&q=78"
  );
  const [galleryUrls, setGalleryUrls] = useState(
    (hotel?.galleryImages || []).join(", ")
  );
  const [checkInTime, setCheckInTime] = useState(hotel?.checkInTime || "14:00");
  const [checkOutTime, setCheckOutTime] = useState(hotel?.checkOutTime || "11:00");
  const [description, setDescription] = useState(
    hotel?.d ||
      "Private plunge pools, open-air jungle dining and views of the surrounding wild range."
  );

  // Dynamic Room Types Repeater
  const [roomTypes, setRoomTypes] = useState<HotelRoomType[]>(
    hotel?.roomTypes && hotel.roomTypes.length > 0
      ? hotel.roomTypes
      : [
          {
            id: "room_deluxe",
            name: "Deluxe Chalet (King)",
            maxBedsPerRoom: 2,
            nightlyRate: 240,
            totalAvailable: 6,
            amenities: ["King Bed", "Private Balcony", "Air Conditioning", "Wi-Fi"],
          },
          {
            id: "room_family",
            name: "Family Wilderness Suite",
            maxBedsPerRoom: 4,
            nightlyRate: 380,
            totalAvailable: 3,
            amenities: ["King Bed + 2 Single Beds", "Plunge Pool", "Lounge"],
          },
        ]
  );

  const inpStyle: React.CSSProperties = {
    width: "100%",
    padding: "8px 12px",
    borderRadius: 8,
    border: `1px solid ${P.gold}44`,
    background: `${P.gold}0c`,
    color: P.tx,
    fontSize: 12,
    fontFamily: "Inter,sans-serif",
    outline: "none",
    boxSizing: "border-box",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: 1.5,
    color: P.gold,
    marginBottom: 4,
  };

  const handleAddRoom = () => {
    setRoomTypes([
      ...roomTypes,
      {
        id: `room_${Date.now()}`,
        name: "Superior Double Room",
        maxBedsPerRoom: 2,
        nightlyRate: 200,
        totalAvailable: 4,
        amenities: ["Double Bed", "A/C", "Wi-Fi"],
      },
    ]);
  };

  const handleRoomChange = (
    index: number,
    field: keyof HotelRoomType,
    val: unknown
  ) => {
    const next = [...roomTypes];
    next[index] = { ...next[index], [field]: val };
    setRoomTypes(next);
  };

  const handleRemoveRoom = (index: number) => {
    if (roomTypes.length <= 1) return;
    setRoomTypes(roomTypes.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const hotelId = isEdit && hotel ? hotel.id : `hotel_${Date.now()}`;
    const hotelObj: HotelOption = {
      id: hotelId,
      destinationId: Number(destId),
      n: name,
      tag,
      ownerEmail,
      ratePerNight: Number(ratePerNight),
      priceLabel: `$${ratePerNight}/night`,
      e: "🏰",
      d: description,
      img,
      galleryImages: galleryUrls
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      totalRoomInventory: Number(totalInventory),
      hasFreeDriverQuarters: driverQuarters,
      bbRate: Number(bbRate),
      hbRate: Number(hbRate),
      fbRate: Number(fbRate),
      checkInTime,
      checkOutTime,
      roomTypes,
    };
    const updated = dbService.saveHotel(Number(destId), hotelObj, currentUser);
    onSaved(updated);
    onClose();
  };

  return (
    <ModalWrapper
      title={isEdit ? `Edit Hotel: ${hotel?.n}` : "Add New Hotel & Room Suites"}
      subtitle="MODULE 3 & 6 · HOTEL SUITES & BED CAPACITY CONTROL"
      onClose={onClose}
      palette={P}
    >
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1.5fr 2fr 1.5fr", gap: 10 }}>
          <div>
            <label style={labelStyle}>PARENT DESTINATION</label>
            <select
              value={destId}
              onChange={(e) => setDestId(Number(e.target.value))}
              style={{ ...inpStyle, background: "#0b140b" }}
            >
              {destinations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.e} {d.n}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label style={labelStyle}>HOTEL NAME</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} style={inpStyle} />
          </div>
          <div>
            <label style={labelStyle}>STAR TIER / TAG</label>
            <input value={tag} onChange={(e) => setTag(e.target.value)} style={inpStyle} />
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 1fr", gap: 10 }}>
          <div>
            <label style={labelStyle}>HOTEL OWNER EMAIL</label>
            <input value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} style={inpStyle} />
          </div>
          <div>
            <label style={labelStyle}>BASE NIGHTLY RATE ($)</label>
            <input
              type="number"
              value={ratePerNight}
              onChange={(e) => setRatePerNight(Number(e.target.value))}
              style={inpStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>TOTAL INVENTORY</label>
            <input
              type="number"
              value={totalInventory}
              onChange={(e) => setTotalInventory(Number(e.target.value))}
              style={inpStyle}
            />
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 10 }}>
          <div>
            <label style={labelStyle}>DRIVER QUARTERS</label>
            <select
              value={driverQuarters ? "YES" : "NO"}
              onChange={(e) => setDriverQuarters(e.target.value === "YES")}
              style={{ ...inpStyle, background: "#0b140b" }}
            >
              <option value="YES">✓ Free ($0 Batta)</option>
              <option value="NO">⚠ None (+$15 Batta)</option>
            </select>
          </div>
          <div>
            <label style={labelStyle}>B&B RATE ($/PAX)</label>
            <input type="number" value={bbRate} onChange={(e) => setBbRate(Number(e.target.value))} style={inpStyle} />
          </div>
          <div>
            <label style={labelStyle}>HALF BOARD ($/PAX)</label>
            <input type="number" value={hbRate} onChange={(e) => setHbRate(Number(e.target.value))} style={inpStyle} />
          </div>
          <div>
            <label style={labelStyle}>FULL BOARD ($/PAX)</label>
            <input type="number" value={fbRate} onChange={(e) => setFbRate(Number(e.target.value))} style={inpStyle} />
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 10 }}>
          <div>
            <label style={labelStyle}>PRIMARY IMAGE URL</label>
            <input value={img} onChange={(e) => setImg(e.target.value)} style={inpStyle} />
          </div>
          <div>
            <label style={labelStyle}>CHECK-IN TIME</label>
            <input value={checkInTime} onChange={(e) => setCheckInTime(e.target.value)} style={inpStyle} />
          </div>
          <div>
            <label style={labelStyle}>CHECK-OUT TIME</label>
            <input value={checkOutTime} onChange={(e) => setCheckOutTime(e.target.value)} style={inpStyle} />
          </div>
        </div>

        <div>
          <label style={labelStyle}>GALLERY IMAGE URLS (COMMA SEPARATED)</label>
          <input
            placeholder="https://images.unsplash.com/..., https://..."
            value={galleryUrls}
            onChange={(e) => setGalleryUrls(e.target.value)}
            style={inpStyle}
          />
        </div>

        {/* Dynamic Room Types Repeater */}
        <div
          style={{
            background: `${P.gold}07`,
            border: `1px solid ${P.gold}24`,
            borderRadius: 12,
            padding: 12,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 8,
            }}
          >
            <div>
              <span style={labelStyle}>ROOM SUITES & MAX BED CAPACITIES</span>
              <div style={{ fontSize: 11, color: P.dm }}>
                Drives the hard capacity blocker: RequiredBeds = Adults + Kids &le; TotalBedsProvided
              </div>
            </div>
            <button
              type="button"
              onClick={handleAddRoom}
              style={{
                padding: "4px 10px",
                borderRadius: 7,
                border: `1px solid ${P.gold}`,
                background: `${P.gold}1c`,
                color: P.gold,
                fontSize: 11,
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              + Add Room Suite
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {roomTypes.map((rt, idx) => (
              <div
                key={rt.id || idx}
                style={{
                  display: "grid",
                  gridTemplateColumns: "2.5fr 1fr 1fr 1fr auto",
                  gap: 8,
                  alignItems: "center",
                  background: `${P.gold}0c`,
                  padding: 8,
                  borderRadius: 8,
                }}
              >
                <div>
                  <input
                    placeholder="Room Suite Name"
                    value={rt.name}
                    onChange={(e) => handleRoomChange(idx, "name", e.target.value)}
                    style={inpStyle}
                  />
                </div>
                <div>
                  <input
                    type="number"
                    title="Max Beds / Guests Per Room"
                    placeholder="Max Beds"
                    value={rt.maxBedsPerRoom}
                    onChange={(e) =>
                      handleRoomChange(idx, "maxBedsPerRoom", Number(e.target.value))
                    }
                    style={inpStyle}
                  />
                </div>
                <div>
                  <input
                    type="number"
                    title="Nightly Rate ($)"
                    placeholder="Rate $"
                    value={rt.nightlyRate}
                    onChange={(e) =>
                      handleRoomChange(idx, "nightlyRate", Number(e.target.value))
                    }
                    style={inpStyle}
                  />
                </div>
                <div>
                  <input
                    type="number"
                    title="Available Rooms"
                    placeholder="Inventory"
                    value={rt.totalAvailable}
                    onChange={(e) =>
                      handleRoomChange(idx, "totalAvailable", Number(e.target.value))
                    }
                    style={inpStyle}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveRoom(idx)}
                  style={{
                    padding: "6px 9px",
                    borderRadius: 6,
                    border: "none",
                    background: "rgba(231,76,60,.2)",
                    color: "#ff7675",
                    cursor: "pointer",
                    fontSize: 11,
                  }}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 10 }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "10px 18px",
              borderRadius: 8,
              border: `1px solid ${P.gold}44`,
              background: "transparent",
              color: P.gold,
              fontSize: 12,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            type="submit"
            style={{
              padding: "10px 22px",
              borderRadius: 8,
              border: "none",
              background: `linear-gradient(135deg, ${P.gold}, ${P.acc})`,
              color: "#050a05",
              fontSize: 12,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            💾 {isEdit ? "Save Hotel Changes" : "Create Hotel"}
          </button>
        </div>
      </form>
    </ModalWrapper>
  );
});

/* ── 4. VEHICLE MODAL ────────────────────────────────────────────────── */
interface VehicleModalProps {
  vehicle?: TransportOption | null;
  transports: TransportOption[];
  currentUser: UserAccount;
  palette?: ThemePalette;
  onClose: () => void;
  onSaved: (nextTransports: TransportOption[]) => void;
}

export const VehicleModal = memo(function VehicleModal({
  vehicle,
  transports,
  currentUser,
  palette,
  onClose,
  onSaved,
}: VehicleModalProps) {
  const P = palette || G;
  const isEdit = Boolean(vehicle && vehicle.id);

  const [name, setName] = useState(vehicle?.n || "");
  const [vehicleId, setVehicleId] = useState<TransportId>(vehicle?.id || "jeep");
  const [ownerEmail, setOwnerEmail] = useState(
    vehicle?.ownerEmail || "fleet@safarijeeps.lk"
  );
  const [maxSeats, setMaxSeats] = useState(vehicle?.maxSeats ?? 6);
  const [maxSuitcases, setMaxSuitcases] = useState(vehicle?.maxSuitcases ?? 4);
  const [maxCabinBags, setMaxCabinBags] = useState(vehicle?.maxCabinBags ?? 4);
  const [ratePerDay, setRatePerDay] = useState(vehicle?.ratePerDay ?? 85);
  const [fleetInventory, setFleetInventory] = useState(
    vehicle?.totalFleetInventory ?? 5
  );
  const [img, setImg] = useState(
    vehicle?.img ||
      "https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?w=900&q=75"
  );
  const [galleryUrls, setGalleryUrls] = useState(
    (vehicle?.galleryImages || []).join(", ")
  );
  const [featuresStr, setFeaturesStr] = useState(
    (vehicle?.features || ["Pop-up Safari Roof", "A/C", "USB Ports", "Cooler Box"]).join(", ")
  );
  const [driverName, setDriverName] = useState(
    vehicle?.driverName || "DWC Licensed Senior Chauffeur"
  );
  const [driverContact, setDriverContact] = useState(
    vehicle?.driverContact || "+94 70 177 5656"
  );
  const [description, setDescription] = useState(
    vehicle?.d || "Custom-engineered open-sided 4x4 with elevated high-clearance game viewing."
  );

  const inpStyle: React.CSSProperties = {
    width: "100%",
    padding: "8px 12px",
    borderRadius: 8,
    border: `1px solid ${P.gold}44`,
    background: `${P.gold}0c`,
    color: P.tx,
    fontSize: 12,
    fontFamily: "Inter,sans-serif",
    outline: "none",
    boxSizing: "border-box",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: 1.5,
    color: P.gold,
    marginBottom: 4,
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const vObj: TransportOption = {
      id: vehicleId,
      n: name,
      tag: `${maxSeats} PASSENGERS · ${maxSuitcases} SUITCASES`,
      priceLabel: `$${ratePerDay}/day`,
      e: vehicleId === "jeep" ? "🚙" : vehicleId === "van" ? "🚐" : "🚗",
      d: description,
      img,
      galleryImages: galleryUrls
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      ratePerDay: Number(ratePerDay),
      maxPax: Number(maxSeats),
      maxSeats: Number(maxSeats),
      maxSuitcases: Number(maxSuitcases),
      maxCabinBags: Number(maxCabinBags),
      totalFleetInventory: Number(fleetInventory),
      driverName,
      driverContact,
      ownerEmail,
      features: featuresStr
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    };
    const updated = dbService.saveVehicle(vObj, currentUser);
    onSaved(updated);
    onClose();
  };

  return (
    <ModalWrapper
      title={isEdit ? `Edit Vehicle: ${vehicle?.n}` : "Add Fleet Vehicle"}
      subtitle="MODULE 2 & 6 · SAFARI FLEET & VEHICLE CAPACITY"
      onClose={onClose}
      palette={P}
    >
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1.5fr 1fr", gap: 10 }}>
          <div>
            <label style={labelStyle}>VEHICLE MODEL NAME</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} style={inpStyle} />
          </div>
          <div>
            <label style={labelStyle}>CATEGORY TYPE</label>
            <select
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value as TransportId)}
              style={{ ...inpStyle, background: "#0b140b" }}
            >
              <option value="jeep">🚙 Luxury Safari 4x4 Jeep</option>
              <option value="van">🚐 Luxury A/C Tourist Van</option>
              <option value="car">🚗 Private Sedan Car</option>
              <option value="bus">🚌 Mini Coach Bus</option>
              <option value="train">🚂 1st Class Scenic Train</option>
              <option value="own">🚶 Own Transport</option>
            </select>
          </div>
          <div>
            <label style={labelStyle}>FLEET UNITS</label>
            <input
              type="number"
              value={fleetInventory}
              onChange={(e) => setFleetInventory(Number(e.target.value))}
              style={inpStyle}
            />
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 10 }}>
          <div>
            <label style={labelStyle}>MAX SEATS (HARD LIMIT)</label>
            <input
              type="number"
              value={maxSeats}
              onChange={(e) => setMaxSeats(Number(e.target.value))}
              style={inpStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>MAX SUITCASES (🧳)</label>
            <input
              type="number"
              value={maxSuitcases}
              onChange={(e) => setMaxSuitcases(Number(e.target.value))}
              style={inpStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>MAX CABIN BAGS</label>
            <input
              type="number"
              value={maxCabinBags}
              onChange={(e) => setMaxCabinBags(Number(e.target.value))}
              style={inpStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>DAY RATE ($ USD)</label>
            <input
              type="number"
              value={ratePerDay}
              onChange={(e) => setRatePerDay(Number(e.target.value))}
              style={inpStyle}
            />
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
          <div>
            <label style={labelStyle}>VEHICLE OWNER EMAIL</label>
            <input value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} style={inpStyle} />
          </div>
          <div>
            <label style={labelStyle}>CHAUFFEUR NAME</label>
            <input value={driverName} onChange={(e) => setDriverName(e.target.value)} style={inpStyle} />
          </div>
          <div>
            <label style={labelStyle}>DRIVER WHATSAPP PHONE</label>
            <input value={driverContact} onChange={(e) => setDriverContact(e.target.value)} style={inpStyle} />
          </div>
        </div>

        <div>
          <label style={labelStyle}>PRIMARY COVER IMAGE URL</label>
          <input value={img} onChange={(e) => setImg(e.target.value)} style={inpStyle} />
        </div>

        <div>
          <label style={labelStyle}>GALLERY IMAGE URLS (COMMA SEPARATED)</label>
          <input
            placeholder="https://images.unsplash.com/..., https://..."
            value={galleryUrls}
            onChange={(e) => setGalleryUrls(e.target.value)}
            style={inpStyle}
          />
        </div>

        <div>
          <label style={labelStyle}>COMFORT FEATURES (COMMA SEPARATED)</label>
          <input value={featuresStr} onChange={(e) => setFeaturesStr(e.target.value)} style={inpStyle} />
        </div>

        <div>
          <label style={labelStyle}>DESCRIPTION</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            style={{ ...inpStyle, minHeight: 50, resize: "vertical" }}
          />
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 10 }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "10px 18px",
              borderRadius: 8,
              border: `1px solid ${P.gold}44`,
              background: "transparent",
              color: P.gold,
              fontSize: 12,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            type="submit"
            style={{
              padding: "10px 22px",
              borderRadius: 8,
              border: "none",
              background: `linear-gradient(135deg, ${P.gold}, ${P.acc})`,
              color: "#050a05",
              fontSize: 12,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            💾 {isEdit ? "Save Vehicle Changes" : "Create Vehicle"}
          </button>
        </div>
      </form>
    </ModalWrapper>
  );
});

/* ── 5. ROUTE PRICING MATRIX SPREADSHEET EDITOR ──────────────────────── */
interface RouteMatrixEditorProps {
  currentUser: UserAccount;
  palette?: ThemePalette;
}

export const RouteMatrixEditor = memo(function RouteMatrixEditor({
  currentUser,
  palette,
}: RouteMatrixEditorProps) {
  const P = palette || G;
  const [matrix, setMatrix] = useState<RouteMatrixLeg[]>(() =>
    dbService.getRouteMatrix()
  );
  const [savedLegId, setSavedLegId] = useState<string | null>(null);

  const inpNumStyle: React.CSSProperties = {
    width: "100%",
    minWidth: 65,
    padding: "6px 8px",
    borderRadius: 6,
    border: `1px solid ${P.gold}44`,
    background: `${P.gold}0c`,
    color: P.tx,
    fontSize: 12,
    textAlign: "right",
    fontFamily: "Inter,sans-serif",
    outline: "none",
  };

  const handleRateChange = (
    legIndex: number,
    vehicleType: string,
    val: number
  ) => {
    const next = [...matrix];
    next[legIndex] = {
      ...next[legIndex],
      rates: {
        ...next[legIndex].rates,
        [vehicleType]: val,
      },
    };
    setMatrix(next);
  };

  const handleLocalDayRateChange = (legIndex: number, val: number) => {
    const next = [...matrix];
    next[legIndex] = {
      ...next[legIndex],
      localDayRate: val,
    };
    setMatrix(next);
  };

  const handleSaveLeg = (leg: RouteMatrixLeg) => {
    dbService.saveRouteMatrixLeg(leg, currentUser);
    setSavedLegId(leg.id);
    setTimeout(() => setSavedLegId(null), 2500);
  };

  return (
    <div
      style={{
        background: P.glass,
        border: `1px solid ${P.gold}33`,
        borderRadius: 18,
        padding: 20,
        boxShadow: `0 12px 36px rgba(0,0,0,.3)`,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div>
          <div
            style={{
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: 2,
              color: P.gold,
            }}
          >
            MODULE 2 & 6 · POINT-TO-POINT ROUTE MATRIX PRICING
          </div>
          <h2
            style={{
              margin: "3px 0 0",
              fontSize: 20,
              fontWeight: 600,
              color: P.tx,
              fontFamily: "Playfair Display,serif",
            }}
          >
            City-to-City Transfer Leg Rates & Local Day Retention Rates
          </h2>
          <div style={{ fontSize: 11.5, color: P.dm, marginTop: 2 }}>
            Prices sum dynamically when whole-tour vehicle is active: Rate(Leg 1) + Rate(Leg 2) + ... + (LocalDays &times; LocalDayRate)
          </div>
        </div>

        {savedLegId && (
          <span
            style={{
              padding: "6px 12px",
              borderRadius: 8,
              background: "rgba(74,200,98,.2)",
              color: "#5edf78",
              fontSize: 11.5,
              fontWeight: 800,
              border: "1px solid rgba(74,200,98,.4)",
            }}
          >
            ✓ Route Leg Saved & Synchronized!
          </span>
        )}
      </div>

      <div style={{ overflowX: "auto" }}>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 12,
            fontFamily: "Inter,sans-serif",
            color: P.tx,
          }}
        >
          <thead>
            <tr
              style={{
                borderBottom: `1.5px solid ${P.gold}44`,
                background: `${P.gold}12`,
                textAlign: "left",
              }}
            >
              <th style={{ padding: "10px 12px", fontWeight: 800, color: P.gold }}>
                ROUTE LEG (ORIGIN &rarr; DESTINATION)
              </th>
              <th style={{ padding: "10px 8px", fontWeight: 800, color: P.gold, textAlign: "right" }}>
                LOCAL DAY ($)
              </th>
              <th style={{ padding: "10px 8px", fontWeight: 800, color: P.gold, textAlign: "right" }}>
                CAR ($)
              </th>
              <th style={{ padding: "10px 8px", fontWeight: 800, color: P.gold, textAlign: "right" }}>
                VAN ($)
              </th>
              <th style={{ padding: "10px 8px", fontWeight: 800, color: P.gold, textAlign: "right" }}>
                JEEP ($)
              </th>
              <th style={{ padding: "10px 8px", fontWeight: 800, color: P.gold, textAlign: "right" }}>
                MINI BUS ($)
              </th>
              <th style={{ padding: "10px 8px", fontWeight: 800, color: P.gold, textAlign: "right" }}>
                TRAIN ($)
              </th>
              <th style={{ padding: "10px 12px", fontWeight: 800, color: P.gold, textAlign: "center" }}>
                ACTION
              </th>
            </tr>
          </thead>
          <tbody>
            {matrix.map((leg, idx) => (
              <tr
                key={leg.id}
                style={{
                  borderBottom: `1px solid ${P.gold}18`,
                  background: idx % 2 === 0 ? "transparent" : `${P.gold}04`,
                }}
              >
                <td style={{ padding: "8px 12px", fontWeight: 600 }}>
                  <div style={{ color: P.tx }}>
                    {leg.originName} &rarr; {leg.destinationName}
                  </div>
                  <div style={{ fontSize: 10.5, color: P.dm }}>ID: {leg.id}</div>
                </td>
                <td style={{ padding: "6px 8px" }}>
                  <input
                    type="number"
                    value={leg.localDayRate ?? 45}
                    onChange={(e) =>
                      handleLocalDayRateChange(idx, Number(e.target.value))
                    }
                    style={inpNumStyle}
                  />
                </td>
                <td style={{ padding: "6px 8px" }}>
                  <input
                    type="number"
                    value={leg.rates.car ?? 90}
                    onChange={(e) =>
                      handleRateChange(idx, "car", Number(e.target.value))
                    }
                    style={inpNumStyle}
                  />
                </td>
                <td style={{ padding: "6px 8px" }}>
                  <input
                    type="number"
                    value={leg.rates.van ?? 120}
                    onChange={(e) =>
                      handleRateChange(idx, "van", Number(e.target.value))
                    }
                    style={inpNumStyle}
                  />
                </td>
                <td style={{ padding: "6px 8px" }}>
                  <input
                    type="number"
                    value={leg.rates.jeep ?? 135}
                    onChange={(e) =>
                      handleRateChange(idx, "jeep", Number(e.target.value))
                    }
                    style={inpNumStyle}
                  />
                </td>
                <td style={{ padding: "6px 8px" }}>
                  <input
                    type="number"
                    value={leg.rates.bus ?? 180}
                    onChange={(e) =>
                      handleRateChange(idx, "bus", Number(e.target.value))
                    }
                    style={inpNumStyle}
                  />
                </td>
                <td style={{ padding: "6px 8px" }}>
                  <input
                    type="number"
                    value={leg.rates.train ?? 40}
                    onChange={(e) =>
                      handleRateChange(idx, "train", Number(e.target.value))
                    }
                    style={inpNumStyle}
                  />
                </td>
                <td style={{ padding: "6px 12px", textAlign: "center" }}>
                  <button
                    type="button"
                    onClick={() => handleSaveLeg(leg)}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 7,
                      border: "none",
                      background: P.gold,
                      color: "#050a05",
                      fontSize: 11,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    💾 Save
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});
