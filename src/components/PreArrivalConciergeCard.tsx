import React, { memo, useState } from "react";
import {
  DietaryPreference,
  SavedTourBooking,
  ThemePalette,
  UserAccount,
} from "../types/tour";
import { dbService } from "../services/dbService";
import { G } from "../data/catalog";

interface PreArrivalConciergeCardProps {
  booking: SavedTourBooking;
  currentUser: UserAccount;
  palette?: ThemePalette;
  onSaved?: (updated: SavedTourBooking) => void;
}

const DIETARY_OPTIONS: { id: DietaryPreference; label: string; icon: string }[] = [
  { id: "None", label: "No Restrictions", icon: "🍽️" },
  { id: "Vegetarian", label: "Vegetarian", icon: "🥕" },
  { id: "Vegan", label: "Vegan", icon: "🌿" },
  { id: "Halal", label: "Halal", icon: "🥩" },
  { id: "Gluten-Free", label: "Gluten-Free", icon: "🌾" },
];

const SPECIAL_OCCASIONS = [
  { id: "NONE", label: "Standard Holiday / Vacation", icon: "🌴" },
  { id: "HONEYMOON", label: "Romantic Honeymoon", icon: "💍" },
  { id: "BIRTHDAY", label: "Birthday Celebration", icon: "🎂" },
  { id: "ANNIVERSARY", label: "Wedding Anniversary", icon: "🥂" },
] as const;

export const PreArrivalConciergeCard = memo(function PreArrivalConciergeCard({
  booking,
  currentUser,
  palette,
  onSaved,
}: PreArrivalConciergeCardProps) {
  const P = palette || G;
  const isCompleted = Boolean(booking.preArrivalCompleted);
  const [isOpen, setIsOpen] = useState(!isCompleted);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Form State
  const [inboundFlight, setInboundFlight] = useState(
    booking.arrivalFlightNumber || "UL 504"
  );
  const [inboundDate, setInboundDate] = useState(
    booking.arrivalDate || booking.startDate || ""
  );
  const [inboundTime, setInboundTime] = useState(
    booking.arrivalTime || "14:30"
  );

  const [outboundFlight, setOutboundFlight] = useState(
    booking.departureFlightNumber || "UL 505"
  );
  const [outboundDate, setOutboundDate] = useState(
    booking.departureDate || booking.endDate || ""
  );
  const [outboundTime, setOutboundTime] = useState(
    booking.departureTime || "18:00"
  );

  const [pagingName, setPagingName] = useState(
    booking.airportPagingName || `${booking.customerName} Party`
  );
  const [passports, setPassports] = useState(
    booking.customerPassportOrNic || ""
  );
  const [bedding, setBedding] = useState<"KING" | "TWIN">(
    booking.beddingSetup || "KING"
  );
  const [dietary, setDietary] = useState<DietaryPreference>(
    booking.customerDietaryPref || "None"
  );
  const [occasion, setOccasion] = useState<
    "NONE" | "HONEYMOON" | "BIRTHDAY" | "ANNIVERSARY"
  >(booking.specialOccasion || "NONE");
  const [specialRequests, setSpecialRequests] = useState(
    booking.specialRequests || ""
  );
  const [requestEsim, setRequestEsim] = useState(false);
  const [tipAmount, setTipAmount] = useState<number>(50);
  const [tipSuccess, setTipSuccess] = useState(false);

  const inpStyle: React.CSSProperties = {
    width: "100%",
    padding: "9px 12px",
    borderRadius: 9,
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
    fontFamily: "Inter,sans-serif",
    marginBottom: 5,
  };

  const handleSave = () => {
    setSaving(true);
    const updated = dbService.updatePreArrivalConcierge(
      booking.bookingRef,
      {
        arrivalFlightNumber: inboundFlight,
        arrivalDate: inboundDate,
        arrivalTime: inboundTime,
        departureFlightNumber: outboundFlight,
        departureDate: outboundDate,
        departureTime: outboundTime,
        airportPagingName: pagingName,
        customerPassportOrNic: passports,
        beddingSetup: bedding,
        customerDietaryPref: dietary,
        specialOccasion: occasion,
        specialRequests: specialRequests,
      },
      currentUser
    );
    setSaving(false);
    if (updated) {
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 4000);
      onSaved?.(updated);
    }
  };

  return (
    <div
      style={{
        marginTop: 14,
        background: `linear-gradient(135deg, ${P.gold}0d, ${P.glass})`,
        border: isCompleted
          ? `1.5px solid rgba(74,200,98,.5)`
          : `1.5px solid ${P.gold}66`,
        borderRadius: 16,
        padding: "16px 18px",
        boxShadow: `0 8px 24px rgba(0,0,0,.25)`,
      }}
    >
      {/* Header Strip */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 22 }}>🛎️</span>
          <div>
            <div
              style={{
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: 2,
                color: P.gold,
              }}
            >
              STAGE 4 · POST-BOOKING PRE-ARRIVAL CONCIERGE
            </div>
            <div
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: P.tx,
                fontFamily: "Inter,sans-serif",
              }}
            >
              Flight Manifest, Airport Paging, Safari Passports & Hotel Suite Setup
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span
            style={{
              padding: "4px 10px",
              borderRadius: 8,
              fontSize: 11,
              fontWeight: 800,
              background: isCompleted
                ? "rgba(74,200,98,.22)"
                : "rgba(241,196,15,.22)",
              color: isCompleted ? "#5edf78" : "#f1c40f",
              border: isCompleted
                ? "1px solid rgba(74,200,98,.45)"
                : "1px solid rgba(241,196,15,.45)",
            }}
          >
            {isCompleted
              ? "✓ MANIFEST CONFIRMED"
              : "⚠️ ACTION REQUIRED BEFORE LANDING"}
          </span>

          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            style={{
              padding: "6px 12px",
              borderRadius: 8,
              border: `1px solid ${P.gold}55`,
              background: `${P.gold}18`,
              color: P.gold,
              fontSize: 11,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            {isOpen ? "▲ HIDE CONCIERGE FORM" : "▼ OPEN CONCIERGE FORM"}
          </button>
        </div>
      </div>

      {/* Summary Row when collapsed */}
      {!isOpen && isCompleted && (
        <div
          style={{
            marginTop: 10,
            paddingTop: 10,
            borderTop: `1px solid ${P.gold}22`,
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: 10,
            fontSize: 11.5,
            color: P.dm,
          }}
        >
          <div>
            ✈️ Inbound: <strong>{inboundFlight}</strong> ({inboundDate} {inboundTime})
          </div>
          <div>
            🏷️ Paging Board: <strong>&ldquo;{pagingName}&rdquo;</strong>
          </div>
          <div>
            👑 Bedding: <strong>{bedding === "KING" ? "King Bed" : "Twin Beds"}</strong> · 🥗 {dietary}
          </div>
          <div>
            🎉 Occasion: <strong>{occasion}</strong>
          </div>
        </div>
      )}

      {/* Expanded Interactive Form */}
      {isOpen && (
        <div
          style={{
            marginTop: 14,
            paddingTop: 14,
            borderTop: `1px solid ${P.gold}22`,
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          {/* Section 1: Inbound & Outbound Flights + Airport Paging */}
          <div
            style={{
              background: `${P.gold}07`,
              border: `1px solid ${P.gold}24`,
              borderRadius: 12,
              padding: 14,
            }}
          >
            <div
              style={{
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: 1.5,
                color: P.gold,
                marginBottom: 10,
              }}
            >
              ✈️ 1. FLIGHT SCHEDULE & AIRPORT CHAUFFEUR PAGING
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: 10,
                marginBottom: 10,
              }}
            >
              <div>
                <label style={labelStyle}>INBOUND FLIGHT #</label>
                <input
                  placeholder="e.g. UL 504, EK 652, QR 668"
                  value={inboundFlight}
                  onChange={(e) => setInboundFlight(e.target.value)}
                  style={inpStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>ARRIVAL DATE</label>
                <input
                  type="date"
                  value={inboundDate}
                  onChange={(e) => setInboundDate(e.target.value)}
                  style={inpStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>TOUCHDOWN TIME</label>
                <input
                  type="time"
                  value={inboundTime}
                  onChange={(e) => setInboundTime(e.target.value)}
                  style={inpStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>AIRPORT PAGING BOARD NAME</label>
                <input
                  placeholder="e.g. Kensington Family"
                  value={pagingName}
                  onChange={(e) => setPagingName(e.target.value)}
                  style={inpStyle}
                />
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: 10,
              }}
            >
              <div>
                <label style={labelStyle}>OUTBOUND FLIGHT #</label>
                <input
                  placeholder="e.g. UL 505, EK 653"
                  value={outboundFlight}
                  onChange={(e) => setOutboundFlight(e.target.value)}
                  style={inpStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>DEPARTURE DATE</label>
                <input
                  type="date"
                  value={outboundDate}
                  onChange={(e) => setOutboundDate(e.target.value)}
                  style={inpStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>TAKEOFF TIME</label>
                <input
                  type="time"
                  value={outboundTime}
                  onChange={(e) => setOutboundTime(e.target.value)}
                  style={inpStyle}
                />
              </div>
            </div>
          </div>

          {/* Section 2: Passports for DWC Wildlife Department Permits */}
          <div
            style={{
              background: `${P.gold}07`,
              border: `1px solid ${P.gold}24`,
              borderRadius: 12,
              padding: 14,
            }}
          >
            <div
              style={{
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: 1.5,
                color: P.gold,
                marginBottom: 6,
              }}
            >
              🛂 2. DWC SAFARI & SCENIC TRAIN PERMITS (PASSPORTS & CHILD AGES)
            </div>
            <div style={{ fontSize: 11.5, color: P.dm, marginBottom: 8 }}>
              Department of Wildlife Conservation (DWC) requires passenger passport / NIC numbers and child ages in advance for VIP entry gate manifests.
            </div>
            <textarea
              rows={2}
              placeholder="e.g. Adult 1: Che-88412093 (UK), Adult 2: Che-88412094 (UK), Child 1: Age 8 (Che-991201)"
              value={passports}
              onChange={(e) => setPassports(e.target.value)}
              style={{ ...inpStyle, minHeight: 64, resize: "vertical" }}
            />
          </div>

          {/* Section 3: Bedding & Dietary & Special Occasion */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: 12,
            }}
          >
            {/* Bedding Choice */}
            <div
              style={{
                background: `${P.gold}07`,
                border: `1px solid ${P.gold}24`,
                borderRadius: 12,
                padding: 14,
              }}
            >
              <label style={labelStyle}>🛏️ HOTEL SUITE BEDDING SETUP</label>
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <button
                  type="button"
                  onClick={() => setBedding("KING")}
                  style={{
                    flex: 1,
                    padding: "9px 12px",
                    borderRadius: 9,
                    border:
                      bedding === "KING"
                        ? `1.5px solid ${P.gold}`
                        : `1px solid ${P.gold}28`,
                    background:
                      bedding === "KING" ? `${P.gold}28` : "transparent",
                    color: bedding === "KING" ? P.gold : P.dm,
                    fontSize: 11.5,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  👑 KING BED
                </button>
                <button
                  type="button"
                  onClick={() => setBedding("TWIN")}
                  style={{
                    flex: 1,
                    padding: "9px 12px",
                    borderRadius: 9,
                    border:
                      bedding === "TWIN"
                        ? `1.5px solid ${P.gold}`
                        : `1px solid ${P.gold}28`,
                    background:
                      bedding === "TWIN" ? `${P.gold}28` : "transparent",
                    color: bedding === "TWIN" ? P.gold : P.dm,
                    fontSize: 11.5,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  🛏️ TWIN BEDS
                </button>
              </div>
            </div>

            {/* Dietary Preference */}
            <div
              style={{
                background: `${P.gold}07`,
                border: `1px solid ${P.gold}24`,
                borderRadius: 12,
                padding: 14,
              }}
            >
              <label style={labelStyle}>🥗 DIETARY REQUIREMENTS</label>
              <select
                value={dietary}
                onChange={(e) => setDietary(e.target.value as DietaryPreference)}
                style={{ ...inpStyle, background: "#0b140b", marginTop: 8 }}
              >
                {DIETARY_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.icon} {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Special Occasion */}
            <div
              style={{
                background: `${P.gold}07`,
                border: `1px solid ${P.gold}24`,
                borderRadius: 12,
                padding: 14,
              }}
            >
              <label style={labelStyle}>🎉 SPECIAL CELEBRATION</label>
              <select
                value={occasion}
                onChange={(e) =>
                  setOccasion(
                    e.target.value as
                      | "NONE"
                      | "HONEYMOON"
                      | "BIRTHDAY"
                      | "ANNIVERSARY"
                  )
                }
                style={{ ...inpStyle, background: "#0b140b", marginTop: 8 }}
              >
                {SPECIAL_OCCASIONS.map((occ) => (
                  <option key={occ.id} value={occ.id}>
                    {occ.icon} {occ.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Section 4: Special Concierge Requests & eSIM Toggle */}
          <div>
            <label style={labelStyle}>
              📝 ADDITIONAL CONCIERGE REQUESTS (BABY COT, WHEELCHAIR, PHOTOGRAPHY GEAR)
            </label>
            <textarea
              rows={2}
              placeholder="Tell our concierge team any special assistance or luxury preferences..."
              value={specialRequests}
              onChange={(e) => setSpecialRequests(e.target.value)}
              style={{ ...inpStyle, minHeight: 60, resize: "vertical", marginBottom: 10 }}
            />

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: `${P.gold}08`, border: `1px solid ${P.gold}22`, borderRadius: 10, padding: "10px 14px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 18 }}>📶</span>
                <div>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: P.tx, fontFamily: "Inter,sans-serif" }}>
                    Complimentary Airport Tourist eSIM / SIM Setup
                  </div>
                  <div style={{ fontSize: 10.5, color: P.dm, fontFamily: "Inter,sans-serif" }}>
                    Chauffeur provides pre-activated 50GB Dialog 4G/5G data package upon BIA arrival.
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={requestEsim}
                onChange={(e) => setRequestEsim(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: P.gold, cursor: "pointer" }}
              />
            </div>
          </div>

          {/* Section 5: Official Sri Lanka Visa ETA Link */}
          <div
            style={{
              background: "rgba(56,189,248,0.08)",
              border: "1px solid rgba(56,189,248,0.28)",
              borderRadius: 12,
              padding: "12px 14px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: "#38bdf8", fontFamily: "Inter,sans-serif" }}>
                🛂 Sri Lanka Electronic Travel Authorization (ETA Visa)
              </div>
              <div style={{ fontSize: 10.5, color: P.dm, fontFamily: "Inter,sans-serif", marginTop: 2 }}>
                All foreign passport holders must obtain a 30-day tourist visa before departure ($50).
              </div>
            </div>
            <a
              href="https://www.eta.gov.lk"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                padding: "6px 14px",
                borderRadius: 8,
                background: "#38bdf8",
                color: "#050a05",
                fontSize: 11,
                fontWeight: 800,
                textDecoration: "none",
                fontFamily: "Inter,sans-serif",
              }}
            >
              Apply on Official ETA Portal →
            </a>
          </div>

          {/* Section 6: Assigned Chauffeur & Vehicle Profile Card */}
          <div
            style={{
              background: `${P.gold}09`,
              border: `1.5px solid ${P.gold}44`,
              borderRadius: 14,
              padding: "14px 16px",
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.5, color: P.gold, marginBottom: 10, fontFamily: "Inter,sans-serif" }}>
              🚙 ASSIGNED LUXURY CHAUFFEUR &amp; 4X4 VEHICLE
            </div>
            <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
              <img
                src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=240&q=80"
                alt="Assigned Chauffeur"
                style={{ width: 64, height: 64, borderRadius: "50%", objectFit: "cover", border: `2px solid ${P.gold}` }}
              />
              <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: P.tx, fontFamily: "Inter,sans-serif" }}>
                  Kamal Perera · Senior Naturalist &amp; Chauffeur Guide
                </div>
                <div style={{ fontSize: 11, color: P.gold, fontFamily: "Inter,sans-serif", marginTop: 2 }}>
                  SLTDA Certified Guide · 14 Years Experience · English &amp; German Fluent
                </div>
                <div style={{ fontSize: 11, color: P.dm, fontFamily: "Inter,sans-serif", marginTop: 2 }}>
                  Vehicle: <strong>Toyota Land Cruiser Prado 4x4</strong> · Plate: <code>WP CAB-8842</code>
                </div>
              </div>
              <a
                href="https://wa.me/94774128890?text=Hi%20Kamal,%20I%20am%20looking%20forward%20to%20our%20safari%20tour!"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  padding: "9px 14px",
                  borderRadius: 10,
                  background: "linear-gradient(135deg,#25D366,#128C7E)",
                  color: "#fff",
                  fontSize: 11,
                  fontWeight: 800,
                  textDecoration: "none",
                  fontFamily: "Inter,sans-serif",
                }}
              >
                💬 WhatsApp Chauffeur
              </a>
            </div>
          </div>

          {/* Section 7: 24/7 Emergency SOS Panel */}
          <div
            style={{
              background: "rgba(231,76,60,0.08)",
              border: "1.5px solid rgba(231,76,60,0.35)",
              borderRadius: 14,
              padding: "12px 16px",
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.5, color: "#ff7675", marginBottom: 8, fontFamily: "Inter,sans-serif" }}>
              🚨 24/7 TOURIST CRISIS &amp; EMERGENCY SOS
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 8 }}>
              <a
                href="tel:1912"
                style={{
                  padding: "8px 12px",
                  borderRadius: 8,
                  background: "rgba(231,76,60,0.15)",
                  color: "#ff7675",
                  textDecoration: "none",
                  fontSize: 11,
                  fontWeight: 700,
                  fontFamily: "Inter,sans-serif",
                  textAlign: "center",
                }}
              >
                👮 1912 Tourist Police Hotline
              </a>
              <a
                href="tel:1990"
                style={{
                  padding: "8px 12px",
                  borderRadius: 8,
                  background: "rgba(231,76,60,0.15)",
                  color: "#ff7675",
                  textDecoration: "none",
                  fontSize: 11,
                  fontWeight: 700,
                  fontFamily: "Inter,sans-serif",
                  textAlign: "center",
                }}
              >
                🚑 1990 Suwa Seriya Ambulance
              </a>
              <a
                href="https://wa.me/94782549500?text=EMERGENCY%20ASSISTANCE%20REQUESTED"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  padding: "8px 12px",
                  borderRadius: 8,
                  background: "rgba(231,76,60,0.22)",
                  color: "#fff",
                  textDecoration: "none",
                  fontSize: 11,
                  fontWeight: 800,
                  fontFamily: "Inter,sans-serif",
                  textAlign: "center",
                }}
              >
                ⚡ 1-Tap Pearlians Admin Dispatch
              </a>
            </div>
          </div>

          {/* Section 8: Smart Packing List Generator */}
          <div
            style={{
              background: `${P.gold}06`,
              border: `1px solid ${P.gold}24`,
              borderRadius: 14,
              padding: "12px 16px",
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.5, color: P.gold, marginBottom: 8, fontFamily: "Inter,sans-serif" }}>
              🧳 AUTOMATED ITINERARY PACKING LIST
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 8, fontSize: 11, color: P.tx, fontFamily: "Inter,sans-serif" }}>
              <div>• <strong>Safari Parks:</strong> Khaki/neutral cotton clothing, high-zoom camera/binoculars, wide-brim hat, repellent.</div>
              <div>• <strong>Sacred Temples:</strong> Modest white clothing covering shoulders and knees, slip-on shoes.</div>
              <div>• <strong>Hill Country:</strong> Light jacket or fleece for cool evenings in Ella &amp; Nuwara Eliya, trail walking shoes.</div>
              <div>• <strong>General:</strong> Universal UK 3-pin Type G plug adapter, reef-safe sunscreen, local cash for tipping.</div>
            </div>
          </div>

          {/* Section 9: Post-Tour Chauffeur Digital Tipping */}
          <div
            style={{
              background: `${P.gold}09`,
              border: `1px solid ${P.gold}33`,
              borderRadius: 14,
              padding: "14px 16px",
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.5, color: P.gold, marginBottom: 6, fontFamily: "Inter,sans-serif" }}>
              💸 LEAVE A DIGITAL TIP FOR YOUR CHAUFFEUR
            </div>
            <div style={{ fontSize: 11.5, color: P.dm, fontFamily: "Inter,sans-serif", marginBottom: 10 }}>
              Loved your safari experience? Discretionary chauffeur tips are credited 100% directly to your driver&apos;s account ledger.
            </div>
            {tipSuccess ? (
              <div style={{ padding: "8px 12px", borderRadius: 8, background: "rgba(46,204,113,0.14)", border: "1px solid #2ecc71", color: "#2ecc71", fontSize: 11.5, fontWeight: 700 }}>
                ✓ Thank you! Digital tip of ${tipAmount} credited directly to your chauffeur.
              </div>
            ) : (
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                {[20, 50, 100].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setTipAmount(amt)}
                    style={{
                      padding: "6px 14px",
                      borderRadius: 8,
                      border: tipAmount === amt ? `1.5px solid ${P.gold}` : `1px solid ${P.gold}33`,
                      background: tipAmount === amt ? `${P.gold}24` : "transparent",
                      color: tipAmount === amt ? P.gold : P.tx,
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: "pointer",
                      fontFamily: "Inter,sans-serif",
                    }}
                  >
                    ${amt}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    dbService.submitChauffeurTip(booking.bookingRef, tipAmount, currentUser);
                    setTipSuccess(true);
                  }}
                  style={{
                    padding: "8px 18px",
                    borderRadius: 8,
                    border: "none",
                    background: `linear-gradient(135deg, ${P.gold}, ${P.acc})`,
                    color: "#050a05",
                    fontSize: 11,
                    fontWeight: 800,
                    letterSpacing: 1,
                    cursor: "pointer",
                    fontFamily: "Inter,sans-serif",
                  }}
                >
                  Send ${tipAmount} Tip →
                </button>
              </div>
            )}
          </div>

          {/* Action Row */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
              paddingTop: 8,
            }}
          >
            <div style={{ fontSize: 11.5, color: savedSuccess ? "#5edf78" : P.dm }}>
              {savedSuccess
                ? "✓ Concierge manifest updated & automatically synchronized with dispatch fleet!"
                : "🔒 Information is encrypted & transmitted directly to your assigned driver & hotel hosts."}
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              style={{
                padding: "11px 24px",
                borderRadius: 10,
                border: "none",
                background: `linear-gradient(135deg, ${P.gold}, ${P.acc})`,
                color: "#050a05",
                fontSize: 12,
                fontWeight: 800,
                letterSpacing: 1.5,
                cursor: saving ? "not-allowed" : "pointer",
                boxShadow: `0 8px 24px ${P.gold}44`,
              }}
            >
              {saving
                ? "⏳ SAVING MANIFEST..."
                : "💾 SAVE & PUSH CONCIERGE MANIFEST"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
});

export default PreArrivalConciergeCard;
