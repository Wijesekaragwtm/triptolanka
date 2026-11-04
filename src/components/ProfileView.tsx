import React, { useState, ChangeEvent, memo } from "react";
import {
  CurrencyCode,
  DietaryPreference,
  PreferredTheme,
  ThemeMode,
} from "../types/tour";
import { G } from "../data/catalog";
import { useAuth } from "../context/AuthContext";
import {
  dbService,
  PRESET_AVATARS,
  validatePasswordStrength,
} from "../services/dbService";

export interface ProfileViewProps {
  onThemeModeChange?: (mode: ThemeMode) => void;
}

export const SelfServiceProfileView = memo(function SelfServiceProfileView({
  onThemeModeChange,
}: ProfileViewProps) {
  const { user, updateCurrentUserProfile, logout } = useAuth();

  const [fullName, setFullName] = useState(user?.fullName || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || "");
  const [preferredCurrency, setPreferredCurrency] = useState<CurrencyCode>(
    user?.preferredCurrency || "USD"
  );
  const [preferredTheme, setPreferredTheme] = useState<PreferredTheme>(
    user?.preferredTheme || "AUTO"
  );

  // Customer-specific fields
  const [nationality, setNationality] = useState(user?.nationality || "");
  const [passportOrNic, setPassportOrNic] = useState(user?.passportOrNic || "");
  const [showPassport, setShowPassport] = useState(false);
  const [dietaryPref, setDietaryPref] = useState<DietaryPreference>(
    user?.dietaryPref || "None"
  );
  const [emergencyContact, setEmergencyContact] = useState(
    user?.emergencyContact || ""
  );

  // Hotel Owner-specific fields
  const [hotelContactPerson, setHotelContactPerson] = useState(
    user?.hotelContactPerson || ""
  );
  const [receptionHotline, setReceptionHotline] = useState(
    user?.receptionHotline || ""
  );
  const [checkInPolicyNotes, setCheckInPolicyNotes] = useState(
    user?.checkInPolicyNotes || ""
  );

  // Vehicle Owner-specific fields
  const [driverLicenseNo, setDriverLicenseNo] = useState(
    user?.driverLicenseNo || ""
  );
  const [vehiclePlateNo, setVehiclePlateNo] = useState(
    user?.vehiclePlateNo || ""
  );
  const [roadsideEmergencyContact, setRoadsideEmergencyContact] = useState(
    user?.roadsideEmergencyContact || ""
  );

  // Security & Password State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [profileNotice, setProfileNotice] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [pwNotice, setPwNotice] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  if (!user) return null;

  const pwStrength = validatePasswordStrength(newPassword);

  const handleAvatarFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      setProfileNotice({
        type: "err",
        text: "Please select a valid image file (JPG, PNG, or WebP).",
      });
      return;
    }

    if (file.size > 1.5 * 1024 * 1024) {
      setProfileNotice({
        type: "err",
        text: "Image file is too large (max 1.5MB allowed). Please select a smaller photo.",
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAvatarUrl(reader.result);
        setProfileNotice({
          type: "ok",
          text: "Avatar image uploaded successfully. Click Save Changes to apply.",
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = () => {
    const updated = updateCurrentUserProfile({
      fullName: fullName.trim() || user.fullName,
      email: email.trim() || user.email,
      phone: phone.trim() || user.phone,
      avatarUrl: avatarUrl.trim() || undefined,
      preferredCurrency,
      preferredTheme,
      nationality: nationality.trim(),
      passportOrNic: passportOrNic.trim(),
      dietaryPref,
      emergencyContact: emergencyContact.trim(),
      hotelContactPerson: hotelContactPerson.trim(),
      receptionHotline: receptionHotline.trim(),
      checkInPolicyNotes: checkInPolicyNotes.trim(),
      driverLicenseNo: driverLicenseNo.trim(),
      vehiclePlateNo: vehiclePlateNo.trim(),
      roadsideEmergencyContact: roadsideEmergencyContact.trim(),
    });

    if (onThemeModeChange && preferredTheme !== "AUTO") {
      onThemeModeChange(preferredTheme);
    }

    if (updated) {
      setProfileNotice({
        type: "ok",
        text: "✓ Profile details, avatar, and preferences saved and synced across your workspace.",
      });
    }
  };

  const handleChangePassword = () => {
    if (!currentPassword) {
      setPwNotice({
        type: "err",
        text: "Please enter your current account password.",
      });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwNotice({
        type: "err",
        text: "New password and confirmation do not match.",
      });
      return;
    }
    const res = dbService.changeUserPassword(
      user.id,
      currentPassword,
      newPassword
    );
    if (!res.ok) {
      setPwNotice({ type: "err", text: res.message });
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setConfirmNewPassword("");
    setPwNotice({
      type: "ok",
      text: "✓ Password updated and verified with strong security policy.",
    });
  };

  const inpStyle = {
    width: "100%",
    padding: "9px 12px",
    borderRadius: 10,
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
    letterSpacing: 1.8,
    color: G.gold,
    fontFamily: "Inter,sans-serif",
    marginBottom: 5,
  };

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
        gap: 20,
        fontFamily: "Inter,sans-serif",
      }}
    >
      {/* LEFT COLUMN: Profile Picture Upload + Personal & Role-Specific Details */}
      <div
        style={{
          background: `${G.gold}06`,
          border: `1px solid ${G.gold}24`,
          borderRadius: 18,
          padding: 20,
        }}
      >
        <div
          style={{
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: 2.2,
            color: G.gold,
            marginBottom: 14,
          }}
        >
          1. PROFILE PICTURE & LIVE AVATAR PREVIEW
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            flexWrap: "wrap",
            marginBottom: 16,
            paddingBottom: 16,
            borderBottom: `1px solid ${G.gold}18`,
          }}
        >
          {/* Circular Crop Live Preview */}
          <div
            style={{
              width: 82,
              height: 82,
              borderRadius: "50%",
              border: `2.5px solid ${G.gold}`,
              overflow: "hidden",
              background: `${G.gold}18`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: `0 0 28px ${G.gold}44`,
              flexShrink: 0,
            }}
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={fullName}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              <span style={{ fontSize: 32 }}>👤</span>
            )}
          </div>

          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: G.tx }}>
              {fullName || user.fullName}
            </div>
            <div
              style={{
                fontSize: 11,
                color: G.gold,
                letterSpacing: 1.5,
                fontWeight: 700,
                marginBottom: 8,
              }}
            >
              ROLE: {user.role} · STATUS: {user.status || "ACTIVE"}
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <label
                style={{
                  padding: "6px 12px",
                  borderRadius: 8,
                  background: `linear-gradient(135deg, ${G.gold}, ${G.acc})`,
                  color: "#050a05",
                  fontSize: 11,
                  fontWeight: 800,
                  letterSpacing: 1.2,
                  cursor: "pointer",
                }}
              >
                📷 Upload Custom Photo
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarFileUpload}
                  style={{ display: "none" }}
                />
              </label>

              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl("")}
                  style={{
                    padding: "6px 12px",
                    borderRadius: 8,
                    border: "1px solid rgba(231,76,60,.5)",
                    background: "rgba(231,76,60,.14)",
                    color: "#ff7675",
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  ✕ Remove Photo
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Preset Luxury Safari Avatars */}
        <div style={{ marginBottom: 16 }}>
          <label style={labelStyle}>
            OR CHOOSE A LUXURY SAFARI PRESET AVATAR
          </label>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {PRESET_AVATARS.map((url, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setAvatarUrl(url)}
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: "50%",
                  padding: 0,
                  overflow: "hidden",
                  cursor: "pointer",
                  border:
                    avatarUrl === url
                      ? `2.5px solid ${G.gold}`
                      : `1px solid ${G.gold}33`,
                  boxShadow:
                    avatarUrl === url ? `0 0 14px ${G.gold}66` : "none",
                }}
              >
                <img
                  src={url}
                  alt={`Preset ${idx + 1}`}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              </button>
            ))}
          </div>
        </div>

        {/* Common Personal Fields */}
        <div
          style={{
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: 2.2,
            color: G.gold,
            marginBottom: 10,
          }}
        >
          2. PERSONAL & ROLE-SPECIFIC DETAILS
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 10,
            marginBottom: 10,
          }}
        >
          <div>
            <label style={labelStyle}>FULL NAME</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              style={inpStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>PHONE / WHATSAPP NUMBER</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              style={inpStyle}
            />
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1.2fr 0.8fr 0.8fr",
            gap: 10,
            marginBottom: 12,
          }}
        >
          <div>
            <label style={labelStyle}>EMAIL ADDRESS</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={inpStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>PREFERRED CURRENCY</label>
            <select
              value={preferredCurrency}
              onChange={(e) =>
                setPreferredCurrency(e.target.value as CurrencyCode)
              }
              style={{ ...inpStyle, background: "#0b140b" }}
            >
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="LKR">LKR (Rs.)</option>
            </select>
          </div>
          <div>
            <label style={labelStyle}>PREFERRED THEME</label>
            <select
              value={preferredTheme}
              onChange={(e) =>
                setPreferredTheme(e.target.value as PreferredTheme)
              }
              style={{ ...inpStyle, background: "#0b140b" }}
            >
              <option value="AUTO">Auto (SL Time)</option>
              <option value="NIGHT">Midnight Jungle</option>
              <option value="DAY">Misty Sunflare</option>
            </select>
          </div>
        </div>

        {/* Customer-Specific Fields */}
        {user.role === "CUSTOMER" && (
          <div
            style={{
              padding: 12,
              borderRadius: 12,
              background: `${G.gold}08`,
              border: `1px solid ${G.gold}22`,
              marginBottom: 12,
            }}
          >
            <div style={{ ...labelStyle, marginBottom: 8 }}>
              🛂 SRI LANKA DWC PERMIT & LODGE CHECK-IN CREDENTIALS
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 10,
                marginBottom: 10,
              }}
            >
              <div>
                <label style={labelStyle}>NATIONALITY</label>
                <input
                  placeholder="e.g., British / Swiss / Australian"
                  value={nationality}
                  onChange={(e) => setNationality(e.target.value)}
                  style={inpStyle}
                />
              </div>
              <div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                  }}
                >
                  <label style={labelStyle}>PASSPORT / NIC NUMBER</label>
                  <button
                    type="button"
                    onClick={() => setShowPassport((s) => !s)}
                    style={{
                      background: "none",
                      border: "none",
                      color: G.gold,
                      fontSize: 11,
                      cursor: "pointer",
                    }}
                  >
                    {showPassport ? "🔒 Mask" : "👁️ Show"}
                  </button>
                </div>
                <input
                  type={showPassport ? "text" : "password"}
                  value={passportOrNic}
                  onChange={(e) => setPassportOrNic(e.target.value)}
                  style={inpStyle}
                />
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "0.9fr 1.1fr",
                gap: 10,
              }}
            >
              <div>
                <label style={labelStyle}>DIETARY PREFERENCES</label>
                <select
                  value={dietaryPref}
                  onChange={(e) =>
                    setDietaryPref(e.target.value as DietaryPreference)
                  }
                  style={{ ...inpStyle, background: "#0b140b" }}
                >
                  <option value="None">None</option>
                  <option value="Vegetarian">Vegetarian</option>
                  <option value="Vegan">Vegan</option>
                  <option value="Halal">Halal</option>
                  <option value="Gluten-Free">Gluten-Free</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>EMERGENCY CONTACT NAME & PHONE</label>
                <input
                  placeholder="Next-of-Kin Name & Phone"
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  style={inpStyle}
                />
              </div>
            </div>
          </div>
        )}

        {/* Hotel Owner-Specific Fields */}
        {user.role === "HOTEL_OWNER" && (
          <div
            style={{
              padding: 12,
              borderRadius: 12,
              background: `${G.gold}08`,
              border: `1px solid ${G.gold}22`,
              marginBottom: 12,
            }}
          >
            <div style={{ ...labelStyle, marginBottom: 8 }}>
              🏨 HOTEL OPERATIONS & RECEPTION DETAILS
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 10,
                marginBottom: 10,
              }}
            >
              <div>
                <label style={labelStyle}>HOTEL CONTACT PERSON</label>
                <input
                  value={hotelContactPerson}
                  onChange={(e) => setHotelContactPerson(e.target.value)}
                  style={inpStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>24/7 RECEPTION HOTLINE</label>
                <input
                  value={receptionHotline}
                  onChange={(e) => setReceptionHotline(e.target.value)}
                  style={inpStyle}
                />
              </div>
            </div>
            <div>
              <label style={labelStyle}>CHECK-IN / CHECK-OUT POLICY NOTES</label>
              <textarea
                rows={2}
                value={checkInPolicyNotes}
                onChange={(e) => setCheckInPolicyNotes(e.target.value)}
                style={inpStyle}
              />
            </div>
          </div>
        )}

        {/* Vehicle Owner-Specific Fields */}
        {user.role === "VEHICLE_OWNER" && (
          <div
            style={{
              padding: 12,
              borderRadius: 12,
              background: `${G.gold}08`,
              border: `1px solid ${G.gold}22`,
              marginBottom: 12,
            }}
          >
            <div style={{ ...labelStyle, marginBottom: 8 }}>
              🚙 SLTDA CHAUFFEUR & FLEET REGISTRATION DETAILS
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 10,
                marginBottom: 10,
              }}
            >
              <div>
                <label style={labelStyle}>
                  DRIVER LICENSE / SLTDA GUIDE REG NO.
                </label>
                <input
                  value={driverLicenseNo}
                  onChange={(e) => setDriverLicenseNo(e.target.value)}
                  style={inpStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>VEHICLE PLATE NUMBER</label>
                <input
                  value={vehiclePlateNo}
                  onChange={(e) => setVehiclePlateNo(e.target.value)}
                  style={inpStyle}
                />
              </div>
            </div>
            <div>
              <label style={labelStyle}>EMERGENCY ROADSIDE CONTACT</label>
              <input
                value={roadsideEmergencyContact}
                onChange={(e) => setRoadsideEmergencyContact(e.target.value)}
                style={inpStyle}
              />
            </div>
          </div>
        )}

        {profileNotice && (
          <div
            style={{
              marginBottom: 10,
              padding: "8px 12px",
              borderRadius: 9,
              background:
                profileNotice.type === "ok"
                  ? "rgba(74,200,98,.14)"
                  : "rgba(231,76,60,.16)",
              border:
                profileNotice.type === "ok"
                  ? "1px solid rgba(74,200,98,.4)"
                  : "1px solid rgba(231,76,60,.45)",
              color: profileNotice.type === "ok" ? "#5edf78" : "#ff7675",
              fontSize: 11.5,
            }}
          >
            {profileNotice.text}
          </div>
        )}

        <button
          type="button"
          onClick={handleSaveProfile}
          style={{
            width: "100%",
            padding: "12px 0",
            borderRadius: 11,
            border: "none",
            background: `linear-gradient(135deg, ${G.gold}, ${G.acc})`,
            color: "#050a05",
            fontSize: 11.5,
            fontWeight: 800,
            letterSpacing: 2,
            cursor: "pointer",
          }}
        >
          💾 SAVE PROFILE & ACCOUNT PREFERENCES
        </button>
      </div>

      {/* RIGHT COLUMN: Security & Password Management + Active Session Control */}
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div
          style={{
            background: `${G.gold}06`,
            border: `1px solid ${G.gold}24`,
            borderRadius: 18,
            padding: 20,
          }}
        >
          <div
            style={{
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: 2.2,
              color: G.gold,
              marginBottom: 12,
            }}
          >
            3. SECURITY & PASSWORD MANAGEMENT
          </div>

          <div style={{ marginBottom: 10 }}>
            <label style={labelStyle}>
              CURRENT ACCOUNT PASSWORD
            </label>
            <input
              type="password"
              placeholder="Enter current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              style={inpStyle}
            />
          </div>

          <div style={{ marginBottom: 10 }}>
            <label style={labelStyle}>
              NEW STRONG PASSWORD (MIN 8 CHARS, 1 NUMBER, 1 SYMBOL)
            </label>
            <input
              type="password"
              placeholder="e.g., Safari#2026!"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              style={inpStyle}
            />

            {/* Live Password Strength Meter */}
            {newPassword.length > 0 && (
              <div style={{ marginTop: 6 }}>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(4, 1fr)",
                    gap: 5,
                    marginBottom: 4,
                  }}
                >
                  {[1, 2, 3, 4].map((bar) => (
                    <div
                      key={bar}
                      style={{
                        height: 4,
                        borderRadius: 3,
                        background:
                          pwStrength.score >= bar
                            ? pwStrength.valid
                              ? "#5edf78"
                              : G.gold
                            : "rgba(255,255,255,.12)",
                      }}
                    />
                  ))}
                </div>
                <div
                  style={{
                    fontSize: 11,
                    color: pwStrength.valid ? "#5edf78" : G.gold,
                  }}
                >
                  Strength: <strong>{pwStrength.label}</strong>
                  {pwStrength.errors.length > 0 &&
                    ` · Missing: ${pwStrength.errors.join(", ")}`}
                </div>
              </div>
            )}
          </div>

          <div style={{ marginBottom: 12 }}>
            <label style={labelStyle}>CONFIRM NEW PASSWORD</label>
            <input
              type="password"
              placeholder="Re-enter new password"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              style={inpStyle}
            />
          </div>

          {pwNotice && (
            <div
              style={{
                marginBottom: 10,
                padding: "8px 12px",
                borderRadius: 9,
                background:
                  pwNotice.type === "ok"
                    ? "rgba(74,200,98,.14)"
                    : "rgba(231,76,60,.16)",
                border:
                  pwNotice.type === "ok"
                    ? "1px solid rgba(74,200,98,.4)"
                    : "1px solid rgba(231,76,60,.45)",
                color: pwNotice.type === "ok" ? "#5edf78" : "#ff7675",
                fontSize: 11.5,
              }}
            >
              {pwNotice.text}
            </div>
          )}

          <button
            type="button"
            onClick={handleChangePassword}
            style={{
              width: "100%",
              padding: "11px 0",
              borderRadius: 10,
              border: `1px solid ${G.gold}`,
              background: `${G.gold}1c`,
              color: G.gold,
              fontSize: 11.5,
              fontWeight: 800,
              letterSpacing: 1.8,
              cursor: "pointer",
            }}
          >
            🔐 UPDATE PASSWORD
          </button>
        </div>

        {/* Active Session Control Box */}
        <div
          style={{
            background: "rgba(231,76,60,.07)",
            border: "1px solid rgba(231,76,60,.3)",
            borderRadius: 18,
            padding: 20,
          }}
        >
          <div
            style={{
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: 2.2,
              color: "#ff7675",
              marginBottom: 6,
            }}
          >
            4. ACTIVE SESSION CONTROL & PRIVACY SCOPE
          </div>
          <p
            style={{
              fontSize: 11.5,
              color: G.dm,
              lineHeight: 1.6,
              margin: "0 0 12px",
            }}
          >
            Signed in as <strong>{user.email}</strong> ({user.role}). Your
            session is strictly isolated to your role scope. Logging out clears
            active session tokens and returns to the public homepage.
          </p>
          <button
            type="button"
            onClick={logout}
            style={{
              width: "100%",
              padding: "11px 0",
              borderRadius: 10,
              border: "1px solid rgba(231,76,60,.6)",
              background: "rgba(231,76,60,.2)",
              color: "#ff7675",
              fontSize: 11.5,
              fontWeight: 800,
              letterSpacing: 2,
              cursor: "pointer",
            }}
          >
            🚪 LOG OUT OF ACCOUNT
          </button>
        </div>
      </div>
    </div>
  );
});

