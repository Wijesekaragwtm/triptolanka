import React, { useState, useMemo, memo } from "react";
import {
  DestinationItem,
  SavedTourBooking,
  TransportOption,
  UserAccount,
  UserRole,
  UserStatus,
} from "../types/tour";
import { G } from "../data/catalog";
import { useAuth } from "../context/AuthContext";
import { dbService } from "../services/dbService";

export interface AdminUserDirectoryProps {
  destinations: DestinationItem[];
  transports: TransportOption[];
  tours: SavedTourBooking[];
}

export const AdminUserDirectory = memo(function AdminUserDirectory({
  destinations,
  transports,
  tours,
}: AdminUserDirectoryProps) {
  const { user: adminUser } = useAuth();
  const [roleFilter, setRoleFilter] = useState<"ALL" | UserRole>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | UserStatus>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [inspectingUserId, setInspectingUserId] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Create User State
  const [newFullName, setNewFullName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("+94 77 ");
  const [newPassword, setNewPassword] = useState("Pearlians@2026");
  const [newRole, setNewRole] = useState<UserRole>("HOTEL_OWNER");
  const [newStatus, setNewStatus] = useState<UserStatus>("ACTIVE");
  const [newLinkedHotelId, setNewLinkedHotelId] = useState("udawalawe_luxury");
  const [newLinkedVehicleId, setNewLinkedVehicleId] = useState("jeep");
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [resetPwText, setResetPwText] = useState("Pearlians@2026");

  const allUsers = dbService.getUsers();
  const allHotels = useMemo(
    () =>
      destinations.flatMap((d) =>
        d.hotels
          .filter((h) => !h.id.endsWith("_own"))
          .map((h) => ({ ...h, destName: d.n }))
      ),
    [destinations]
  );

  // Strict Admin Privacy Guard
  if (!adminUser || adminUser.role !== "ADMIN") {
    return null;
  }

  const filteredUsers = allUsers.filter((u) => {
    if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
    const st = u.status || "ACTIVE";
    if (statusFilter !== "ALL" && st !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const match =
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone || "").toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  const inspectedUser = inspectingUserId
    ? allUsers.find((u) => u.id === inspectingUserId) || null
    : null;

  const getLinkedEntityLabel = (u: UserAccount): string => {
    const hId = u.linkedHotelId || u.assignedHotelId;
    const vId = u.linkedVehicleId || u.assignedVehicleId;
    if (u.role === "HOTEL_OWNER") {
      const foundHotel = allHotels.find((h) => h.id === hId);
      return foundHotel
        ? `🏨 Linked to: ${foundHotel.n} (${foundHotel.destName})`
        : hId
          ? `🏨 Linked to: ${hId}`
          : "⚠️ Unlinked Hotel Partner";
    }
    if (u.role === "VEHICLE_OWNER") {
      const foundVehicle = transports.find((t) => String(t.id) === vId);
      return foundVehicle
        ? `🚙 Linked to: ${foundVehicle.n}`
        : vId
          ? `🚙 Linked to: ${vId}`
          : "⚠️ Unlinked Fleet Partner";
    }
    if (u.role === "ADMIN") return "👑 Master ERP Command";
    return "🧳 Pearlians Traveller";
  };

  const getUserBookings = (u: UserAccount) =>
    tours.filter(
      (t) =>
        t.customerId === u.id ||
        t.customerEmail.toLowerCase() === u.email.toLowerCase()
    );

  const handleCreateUser = () => {
    const res = dbService.adminCreateUser(
      {
        email: newEmail,
        fullName: newFullName,
        phone: newPhone,
        password: newPassword,
        role: newRole,
        status: newStatus,
        linkedHotelId: newRole === "HOTEL_OWNER" ? newLinkedHotelId : undefined,
        linkedVehicleId:
          newRole === "VEHICLE_OWNER" ? newLinkedVehicleId : undefined,
      },
      adminUser
    );
    if (!res.ok) {
      setActionBanner(`⚠️ ${res.error}`);
      return;
    }
    setActionBanner(
      `✓ Created ${res.user?.role} account for ${res.user?.fullName}.`
    );
    setNewFullName("");
    setNewEmail("");
    setShowCreateForm(false);
  };

  const inpStyle = {
    width: "100%",
    padding: "8px 11px",
    borderRadius: 9,
    border: `1px solid ${G.gold}33`,
    background: `${G.gold}08`,
    color: G.tx,
    fontSize: 12,
    fontFamily: "Inter,sans-serif",
    outline: "none",
  };

  const labelStyle = {
    display: "block",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: 1.6,
    color: G.gold,
    fontFamily: "Inter,sans-serif",
    marginBottom: 4,
  };

  return (
    <div style={{ fontFamily: "Inter,sans-serif" }}>
      {/* Top Bar: Filters + Search + Create New User Button */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          marginBottom: 14,
          padding: 14,
          borderRadius: 14,
          background: `${G.gold}07`,
          border: `1px solid ${G.gold}22`,
        }}
      >
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {(
            ["ALL", "CUSTOMER", "HOTEL_OWNER", "VEHICLE_OWNER", "ADMIN"] as const
          ).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              style={{
                padding: "6px 11px",
                borderRadius: 8,
                border:
                  roleFilter === r
                    ? `1.5px solid ${G.gold}`
                    : `1px solid ${G.gold}22`,
                background: roleFilter === r ? `${G.gold}24` : "transparent",
                color: roleFilter === r ? G.gold : G.dm,
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: 1.2,
                cursor: "pointer",
              }}
            >
              {r === "ALL" ? `ALL ROLES (${allUsers.length})` : r}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {(["ALL", "ACTIVE", "PENDING_APPROVAL", "SUSPENDED"] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                style={{
                  padding: "6px 10px",
                  borderRadius: 8,
                  border:
                    statusFilter === st
                      ? `1px solid ${G.acc}`
                      : `1px solid ${G.gold}1c`,
                  background:
                    statusFilter === st ? `${G.acc}28` : "transparent",
                  color: statusFilter === st ? G.tx : G.dm,
                  fontSize: 11,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                {st.replace("_", " ")}
              </button>
            )
          )}
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input
            placeholder="🔍 Search name, email, phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ ...inpStyle, width: 210 }}
          />
          <button
            type="button"
            onClick={() => setShowCreateForm((s) => !s)}
            style={{
              padding: "8px 14px",
              borderRadius: 9,
              border: "none",
              background: `linear-gradient(135deg, ${G.gold}, ${G.acc})`,
              color: "#050a05",
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: 1.3,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {showCreateForm ? "✕ CLOSE FORM" : "+ CREATE USER / PARTNER"}
          </button>
        </div>
      </div>

      {actionBanner && (
        <div
          style={{
            marginBottom: 12,
            padding: "9px 14px",
            borderRadius: 10,
            background: "rgba(74,200,98,.13)",
            border: "1px solid rgba(74,200,98,.38)",
            color: "#5edf78",
            fontSize: 11.5,
            display: "flex",
            justifyContent: "space-between",
          }}
        >
          <span>{actionBanner}</span>
          <button
            type="button"
            onClick={() => setActionBanner(null)}
            style={{
              background: "none",
              border: "none",
              color: "#5edf78",
              cursor: "pointer",
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Create New User / Partner Account Drawer */}
      {showCreateForm && (
        <div
          style={{
            marginBottom: 16,
            padding: 16,
            borderRadius: 14,
            background: `${G.gold}0b`,
            border: `1.5px solid ${G.gold}55`,
          }}
        >
          <div
            style={{
              fontSize: 11.5,
              fontWeight: 800,
              letterSpacing: 2,
              color: G.gold,
              marginBottom: 12,
            }}
          >
            ➕ CREATE NEW USER OR PARTNER ACCOUNT & LINK CATALOG ASSET
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: 10,
              marginBottom: 12,
            }}
          >
            <div>
              <label style={labelStyle}>FULL NAME / PARTNER TITLE</label>
              <input
                placeholder="e.g., Cinnamon Wild Yala GM"
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                style={inpStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>EMAIL ADDRESS</label>
              <input
                type="email"
                placeholder="partner@lodge.lk"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                style={inpStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>WHATSAPP / PHONE</label>
              <input
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                style={inpStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>INITIAL PASSWORD</label>
              <input
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                style={inpStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>ASSIGN ROLE</label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
                style={{ ...inpStyle, background: "#0b140b" }}
              >
                <option value="CUSTOMER">CUSTOMER</option>
                <option value="HOTEL_OWNER">HOTEL_OWNER</option>
                <option value="VEHICLE_OWNER">VEHICLE_OWNER</option>
                <option value="ADMIN">ADMIN (Co-Admin)</option>
              </select>
            </div>
            <div>
              <label style={labelStyle}>INITIAL ACCOUNT STATUS</label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as UserStatus)}
                style={{ ...inpStyle, background: "#0b140b" }}
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="PENDING_APPROVAL">PENDING_APPROVAL</option>
                <option value="SUSPENDED">SUSPENDED</option>
              </select>
            </div>

            {newRole === "HOTEL_OWNER" && (
              <div>
                <label style={labelStyle}>LINK TO HOTEL ENTITY</label>
                <select
                  value={newLinkedHotelId}
                  onChange={(e) => setNewLinkedHotelId(e.target.value)}
                  style={{ ...inpStyle, background: "#0b140b" }}
                >
                  {allHotels.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.n} ({h.destName})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {newRole === "VEHICLE_OWNER" && (
              <div>
                <label style={labelStyle}>LINK TO FLEET VEHICLE</label>
                <select
                  value={newLinkedVehicleId}
                  onChange={(e) => setNewLinkedVehicleId(e.target.value)}
                  style={{ ...inpStyle, background: "#0b140b" }}
                >
                  {transports
                    .filter((t) => t.id !== "own")
                    .map((t) => (
                      <option key={String(t.id)} value={String(t.id)}>
                        {t.n}
                      </option>
                    ))}
                </select>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleCreateUser}
            style={{
              padding: "9px 18px",
              borderRadius: 9,
              border: "none",
              background: G.gold,
              color: "#050a05",
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: 1.5,
              cursor: "pointer",
            }}
          >
            ✓ CREATE & ACTIVATE ACCOUNT
          </button>
        </div>
      )}

      {/* Master User Directory Table */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        {filteredUsers.map((u) => {
          const userBookings = getUserBookings(u);
          const st = u.status || "ACTIVE";
          const isInspected = inspectingUserId === u.id;
          return (
            <div
              key={u.id}
              style={{
                padding: "13px 16px",
                borderRadius: 14,
                background:
                  st === "PENDING_APPROVAL"
                    ? "rgba(241,196,15,.09)"
                    : st === "SUSPENDED"
                      ? "rgba(231,76,60,.08)"
                      : `${G.gold}06`,
                border:
                  st === "PENDING_APPROVAL"
                    ? "1.5px solid #f1c40f"
                    : st === "SUSPENDED"
                      ? "1px solid rgba(231,76,60,.45)"
                      : `1px solid ${G.gold}22`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 12,
                }}
              >
                {/* Avatar + Name + Email + Role */}
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div
                    style={{
                      width: 46,
                      height: 46,
                      borderRadius: "50%",
                      border: `2px solid ${G.gold}`,
                      overflow: "hidden",
                      background: `${G.gold}18`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {u.avatarUrl ? (
                      <img
                        src={u.avatarUrl}
                        alt={u.fullName}
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                        }}
                      />
                    ) : (
                      <span style={{ fontSize: 20 }}>👤</span>
                    )}
                  </div>

                  <div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        flexWrap: "wrap",
                      }}
                    >
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          color: G.tx,
                        }}
                      >
                        {u.fullName}
                      </span>
                      <span
                        style={{
                          padding: "2px 8px",
                          borderRadius: 6,
                          fontSize: 11,
                          fontWeight: 800,
                          letterSpacing: 1.1,
                          background: `${G.gold}22`,
                          color: G.gold,
                          border: `1px solid ${G.gold}44`,
                        }}
                      >
                        {u.role}
                      </span>
                      <span
                        style={{
                          padding: "2px 8px",
                          borderRadius: 6,
                          fontSize: 11,
                          fontWeight: 800,
                          background:
                            st === "ACTIVE"
                              ? "rgba(74,200,98,.16)"
                              : st === "PENDING_APPROVAL"
                                ? "rgba(241,196,15,.22)"
                                : "rgba(231,76,60,.22)",
                          color:
                            st === "ACTIVE"
                              ? "#5edf78"
                              : st === "PENDING_APPROVAL"
                                ? "#f1c40f"
                                : "#ff7675",
                        }}
                      >
                        {st}
                      </span>
                    </div>

                    <div
                      style={{
                        fontSize: 11.5,
                        color: G.dm,
                        marginTop: 3,
                      }}
                    >
                      ✉️ {u.email} · 📱 {u.phone} · 📅 Joined{" "}
                      {(u.createdAt || "2025-01-15").split("T")[0]}
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        color: G.gold,
                        marginTop: 2,
                        fontWeight: 600,
                      }}
                    >
                      {getLinkedEntityLabel(u)}
                      {u.role === "CUSTOMER" &&
                        ` · ${userBookings.length} Booking(s)`}
                    </div>
                  </div>
                </div>

                {/* Quick Admin Action Buttons */}
                <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                  {st === "PENDING_APPROVAL" && (
                    <button
                      type="button"
                      onClick={() => {
                        dbService.adminUpdateUser(
                          u.id,
                          { status: "ACTIVE" },
                          adminUser
                        );
                        setActionBanner(
                          `✓ Approved partner account ${u.fullName} (${u.email}).`
                        );
                      }}
                      style={{
                        padding: "6px 11px",
                        borderRadius: 8,
                        border: "1px solid #5edf78",
                        background: "rgba(74,200,98,.18)",
                        color: "#5edf78",
                        fontSize: 11,
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      ✓ APPROVE PARTNER
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setInspectingUserId(isInspected ? null : u.id)
                    }
                    style={{
                      padding: "6px 12px",
                      borderRadius: 8,
                      border: `1px solid ${G.gold}66`,
                      background: isInspected ? G.gold : `${G.gold}16`,
                      color: isInspected ? "#050a05" : G.gold,
                      fontSize: 11,
                      fontWeight: 800,
                      letterSpacing: 1,
                      cursor: "pointer",
                    }}
                  >
                    {isInspected
                      ? "✕ CLOSE INSPECTOR"
                      : "🔍 INSPECT / EDIT PRIVILEGES"}
                  </button>

                  {u.id !== adminUser.id && (
                    <button
                      type="button"
                      onClick={() => {
                        const nextSt: UserStatus =
                          st === "SUSPENDED" ? "ACTIVE" : "SUSPENDED";
                        dbService.adminUpdateUser(
                          u.id,
                          { status: nextSt },
                          adminUser
                        );
                        setActionBanner(
                          `Account ${u.email} status changed to ${nextSt}.`
                        );
                      }}
                      style={{
                        padding: "6px 11px",
                        borderRadius: 8,
                        border:
                          st === "SUSPENDED"
                            ? "1px solid #5edf78"
                            : "1px solid rgba(231,76,60,.5)",
                        background:
                          st === "SUSPENDED"
                            ? "rgba(74,200,98,.15)"
                            : "rgba(231,76,60,.15)",
                        color: st === "SUSPENDED" ? "#5edf78" : "#ff7675",
                        fontSize: 11,
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      {st === "SUSPENDED" ? "🔓 ACTIVATE" : "⛔ SUSPEND"}
                    </button>
                  )}
                </div>
              </div>

              {/* Admin User Inspector & Privilege Drawer */}
              {isInspected && inspectedUser && (
                <div
                  style={{
                    marginTop: 12,
                    paddingTop: 12,
                    borderTop: `1px solid ${G.gold}28`,
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                    gap: 14,
                  }}
                >
                  {/* Column 1: Full DWC / Partner Profile Inspection */}
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 11,
                      background: "rgba(0,0,0,.28)",
                      border: `1px solid ${G.gold}1c`,
                    }}
                  >
                    <div style={{ ...labelStyle, marginBottom: 6 }}>
                      🛂 FULL PROFILE & DWC VERIFICATION RECORD
                    </div>
                    <div style={{ fontSize: 11.5, color: G.tx, lineHeight: 1.7 }}>
                      <div>
                        <strong>User ID:</strong> {inspectedUser.id}
                      </div>
                      <div>
                        <strong>Nationality:</strong>{" "}
                        {inspectedUser.nationality || "Not provided"}
                      </div>
                      <div>
                        <strong>Passport / NIC:</strong>{" "}
                        {inspectedUser.passportOrNic || "Not provided"}
                      </div>
                      <div>
                        <strong>Dietary Preference:</strong>{" "}
                        {inspectedUser.dietaryPref || "None"}
                      </div>
                      <div>
                        <strong>Emergency Contact:</strong>{" "}
                        {inspectedUser.emergencyContact || "Not provided"}
                      </div>
                      {inspectedUser.role === "HOTEL_OWNER" && (
                        <div>
                          <strong>Reception Hotline:</strong>{" "}
                          {inspectedUser.receptionHotline || "N/A"}
                        </div>
                      )}
                      {inspectedUser.role === "VEHICLE_OWNER" && (
                        <div>
                          <strong>SLTDA License / Plate:</strong>{" "}
                          {inspectedUser.driverLicenseNo || "N/A"} ·{" "}
                          {inspectedUser.vehiclePlateNo || "N/A"}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Column 2: Edit Role, Link Hotel/Vehicle & Reset Password */}
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 11,
                      background: "rgba(0,0,0,.28)",
                      border: `1px solid ${G.gold}1c`,
                    }}
                  >
                    <div style={{ ...labelStyle, marginBottom: 6 }}>
                      ⚙️ CHANGE ROLE, LINK CATALOG ENTITY & RESET PASSWORD
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: 8,
                        marginBottom: 8,
                      }}
                    >
                      <div>
                        <label style={labelStyle}>USER ROLE</label>
                        <select
                          value={inspectedUser.role}
                          onChange={(e) => {
                            dbService.adminUpdateUser(
                              inspectedUser.id,
                              { role: e.target.value as UserRole },
                              adminUser
                            );
                          }}
                          style={{ ...inpStyle, background: "#0b140b" }}
                        >
                          <option value="CUSTOMER">CUSTOMER</option>
                          <option value="HOTEL_OWNER">HOTEL_OWNER</option>
                          <option value="VEHICLE_OWNER">VEHICLE_OWNER</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      </div>

                      <div>
                        <label style={labelStyle}>ACCOUNT STATUS</label>
                        <select
                          value={inspectedUser.status || "ACTIVE"}
                          onChange={(e) => {
                            dbService.adminUpdateUser(
                              inspectedUser.id,
                              { status: e.target.value as UserStatus },
                              adminUser
                            );
                          }}
                          style={{ ...inpStyle, background: "#0b140b" }}
                        >
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="PENDING_APPROVAL">
                            PENDING_APPROVAL
                          </option>
                          <option value="SUSPENDED">SUSPENDED</option>
                        </select>
                      </div>
                    </div>

                    {inspectedUser.role === "HOTEL_OWNER" && (
                      <div style={{ marginBottom: 8 }}>
                        <label style={labelStyle}>
                          LINKED HOTEL ENTITY (HOTEL_CATALOG)
                        </label>
                        <select
                          value={
                            inspectedUser.linkedHotelId ||
                            inspectedUser.assignedHotelId ||
                            ""
                          }
                          onChange={(e) => {
                            dbService.adminUpdateUser(
                              inspectedUser.id,
                              { linkedHotelId: e.target.value },
                              adminUser
                            );
                          }}
                          style={{ ...inpStyle, background: "#0b140b" }}
                        >
                          {allHotels.map((h) => (
                            <option key={h.id} value={h.id}>
                              {h.n} ({h.destName})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {inspectedUser.role === "VEHICLE_OWNER" && (
                      <div style={{ marginBottom: 8 }}>
                        <label style={labelStyle}>
                          LINKED VEHICLE ENTITY (TRANSPORT_CATALOG)
                        </label>
                        <select
                          value={
                            inspectedUser.linkedVehicleId ||
                            inspectedUser.assignedVehicleId ||
                            ""
                          }
                          onChange={(e) => {
                            dbService.adminUpdateUser(
                              inspectedUser.id,
                              { linkedVehicleId: e.target.value },
                              adminUser
                            );
                          }}
                          style={{ ...inpStyle, background: "#0b140b" }}
                        >
                          {transports
                            .filter((t) => t.id !== "own")
                            .map((t) => (
                              <option key={String(t.id)} value={String(t.id)}>
                                {t.n}
                              </option>
                            ))}
                        </select>
                      </div>
                    )}

                    <div style={{ display: "flex", gap: 6 }}>
                      <input
                        value={resetPwText}
                        onChange={(e) => setResetPwText(e.target.value)}
                        placeholder="New password"
                        style={inpStyle}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          dbService.adminResetUserPassword(
                            inspectedUser.id,
                            resetPwText,
                            adminUser
                          );
                          setActionBanner(
                            `✓ Password reset for ${inspectedUser.email}.`
                          );
                        }}
                        style={{
                          padding: "0 12px",
                          borderRadius: 8,
                          border: `1px solid ${G.gold}`,
                          background: `${G.gold}22`,
                          color: G.gold,
                          fontSize: 11,
                          fontWeight: 800,
                          whiteSpace: "nowrap",
                          cursor: "pointer",
                        }}
                      >
                        🔑 RESET PW
                      </button>
                    </div>
                  </div>

                  {/* Column 3: User's Booking History */}
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 11,
                      background: "rgba(0,0,0,.28)",
                      border: `1px solid ${G.gold}1c`,
                    }}
                  >
                    <div style={{ ...labelStyle, marginBottom: 6 }}>
                      🧳 BOOKING HISTORY ({userBookings.length})
                    </div>
                    {userBookings.length === 0 ? (
                      <div style={{ fontSize: 11, color: G.dm }}>
                        No bookings linked to this account yet.
                      </div>
                    ) : (
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 6,
                        }}
                      >
                        {userBookings.map((b) => (
                          <div
                            key={b.bookingRef}
                            style={{
                              padding: "6px 9px",
                              borderRadius: 7,
                              background: `${G.gold}0c`,
                              fontSize: 11,
                              display: "flex",
                              justifyContent: "space-between",
                            }}
                          >
                            <span>
                              <strong>{b.bookingRef}</strong> ({b.startDate})
                            </span>
                            <span style={{ color: G.gold, fontWeight: 700 }}>
                              {b.paymentStatus} · ${b.estimatedTotalUsd}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
});

