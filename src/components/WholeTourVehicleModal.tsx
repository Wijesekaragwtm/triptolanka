import React from "react";
import { TransportId, TransportOption } from "../types/tour";
import { G, NIGHT } from "../data/catalog";

interface WholeTourVehicleModalProps {
  open: boolean;
  onClose: () => void;
  selectedVehicleId: TransportId;
  onSelectVehicle: (vehicleId: TransportId) => void;
  transports: TransportOption[];
  totalPax: number;
  onOpenDetails?: (vehicle: TransportOption) => void;
}

export const WholeTourVehicleModal: React.FC<WholeTourVehicleModalProps> = ({
  open,
  onClose,
  selectedVehicleId,
  onSelectVehicle,
  transports,
  totalPax,
  onOpenDetails,
}) => {
  if (!open) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9990,
        background: "rgba(0, 0, 0, 0.85)",
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        overflowY: "auto",
        animation: "pFadeIn 0.25s ease-out",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "880px",
          maxHeight: "90vh",
          background: G.glass,
          border: `1.5px solid ${G.bd}`,
          borderRadius: 20,
          boxShadow: `0 24px 60px rgba(0,0,0,0.7), 0 0 32px ${G.gold}22`,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          color: G.tx,
          fontFamily: "'Inter', sans-serif",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "18px 24px",
            borderBottom: `1px solid ${G.bd}`,
            background: G.nav,
          }}
        >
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
              MODULE 2: EXPEDITION LOGISTICS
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
              🚐 Whole-Tour Vehicle Selection
            </h2>
            <div style={{ fontSize: 11.5, color: G.dm, marginTop: 2 }}>
              Dedicated private vehicle & professional chauffeur retained for your entire itinerary.
            </div>
          </div>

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
            }}
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        {/* Body Cards Grid */}
        <div
          style={{
            flex: 1,
            overflowY: "auto",
            padding: "20px 24px",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: 16,
          }}
        >
          {transports.map((vehicle) => {
            const isSelected = vehicle.id === selectedVehicleId;
            const maxSeats = vehicle.maxSeats || vehicle.maxPax || 7;
            const isUndersized = totalPax > maxSeats && vehicle.id !== "own";

            return (
              <div
                key={vehicle.id}
                style={{
                  background: isSelected
                    ? `linear-gradient(135deg, ${G.gold}1f, ${G.acc}18)`
                    : NIGHT
                      ? "rgba(255,255,255,0.03)"
                      : "rgba(0,0,0,0.03)",
                  border: isSelected
                    ? `2px solid ${G.gold}`
                    : `1px solid ${G.bd}`,
                  borderRadius: 14,
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                  transition: "all 0.2s ease",
                  boxShadow: isSelected
                    ? `0 8px 24px ${G.gold}24`
                    : "0 4px 12px rgba(0,0,0,0.2)",
                  position: "relative",
                }}
              >
                {/* Vehicle Photo */}
                <div style={{ position: "relative", height: 140, overflow: "hidden" }}>
                  <img
                    src={vehicle.img}
                    alt={vehicle.n}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      top: 8,
                      left: 8,
                      background: G.acc,
                      color: "#fff",
                      fontSize: 11,
                      fontWeight: 700,
                      padding: "2px 8px",
                      borderRadius: 4,
                      letterSpacing: "0.08em",
                    }}
                  >
                    {vehicle.tag}
                  </div>
                  <div
                    style={{
                      position: "absolute",
                      top: 8,
                      right: 8,
                      fontSize: 18,
                    }}
                  >
                    {vehicle.e}
                  </div>
                </div>

                {/* Content */}
                <div
                  style={{
                    padding: "14px",
                    flex: 1,
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  <div
                    style={{
                      fontSize: 15,
                      fontWeight: 700,
                      fontFamily: "'Playfair Display', serif",
                      color: G.tx,
                    }}
                  >
                    {vehicle.n}
                  </div>

                  <p
                    style={{
                      margin: 0,
                      fontSize: 11.5,
                      color: G.dm,
                      lineHeight: 1.5,
                    }}
                  >
                    {vehicle.d}
                  </p>

                  {/* Specs & Capacity */}
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: 6,
                      marginTop: 4,
                    }}
                  >
                    <span
                      style={{
                        background: isUndersized ? "rgba(231,76,60,0.2)" : `${G.gold}18`,
                        border: isUndersized
                          ? "1px solid #e74c3c"
                          : `1px solid ${G.gold}33`,
                        color: isUndersized ? "#ff7675" : G.tx,
                        fontSize: 11,
                        fontWeight: 600,
                        padding: "3px 8px",
                        borderRadius: 6,
                      }}
                    >
                      👥 {maxSeats} Seats {isUndersized ? `(Group has ${totalPax})` : ""}
                    </span>

                    {vehicle.maxSuitcases !== undefined && (
                      <span
                        style={{
                          background: `${G.gold}14`,
                          border: `1px solid ${G.gold}28`,
                          color: G.tx,
                          fontSize: 11,
                          fontWeight: 500,
                          padding: "3px 8px",
                          borderRadius: 6,
                        }}
                      >
                        🧳 {vehicle.maxSuitcases} Bags
                      </span>
                    )}

                    {vehicle.features?.[0] && (
                      <span
                        style={{
                          background: `${G.gold}14`,
                          border: `1px solid ${G.gold}28`,
                          color: G.tx,
                          fontSize: 11,
                          fontWeight: 500,
                          padding: "3px 8px",
                          borderRadius: 6,
                        }}
                      >
                        ✓ {vehicle.features[0]}
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div
                  style={{
                    padding: "10px 14px",
                    borderTop: `1px solid ${G.bd}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    background: NIGHT ? "rgba(0,0,0,0.2)" : "rgba(0,0,0,0.03)",
                  }}
                >
                  {onOpenDetails && (
                    <button
                      type="button"
                      onClick={() => onOpenDetails(vehicle)}
                      style={{
                        background: "transparent",
                        border: `1px solid ${G.bd}`,
                        color: G.dm,
                        padding: "6px 10px",
                        borderRadius: 8,
                        fontSize: 11,
                        cursor: "pointer",
                      }}
                    >
                      🔍 Details
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onSelectVehicle(vehicle.id);
                      onClose();
                    }}
                    style={{
                      flex: 1,
                      background: isSelected
                        ? G.gold
                        : `linear-gradient(135deg, ${G.acc}, ${G.gold})`,
                      color: isSelected ? "#050a05" : "#fff",
                      border: "none",
                      padding: "7px 12px",
                      borderRadius: 8,
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: "pointer",
                      textAlign: "center",
                    }}
                  >
                    {isSelected ? "✓ Assigned to Tour" : "+ Select for Tour"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Modal Footer */}
        <div
          style={{
            padding: "14px 24px",
            borderTop: `1px solid ${G.bd}`,
            background: G.nav,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ fontSize: 11.5, color: G.dm }}>
            💡 Point-to-point transfer pricing is computed dynamically using our Route Matrix.
          </div>
          <button
            onClick={onClose}
            style={{
              background: `linear-gradient(135deg, ${G.gold}, ${G.acc})`,
              color: "#050a05",
              border: "none",
              padding: "8px 18px",
              borderRadius: 8,
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

