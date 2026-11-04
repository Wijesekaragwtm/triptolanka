import React, { useState, memo, useMemo } from "react";
import {
  AppRoute,
  AttractionItem,
  CurrencyCode,
  DestinationItem,
  DietaryPreference,
  FullTourState,
  HotelOption,
  MealOption,
  SavedTourBooking,
  ThemeMode,
  TourStatus,
  TransportOption,
  UserRole,
} from "../types/tour";
import { ADMIN_EMAIL, ADMIN_WA, G } from "../data/catalog";
import { useAuth } from "../context/AuthContext";
import {
  addDaysToDateStr,
  dbService,
  DEMO_USERS,
  getDefaultStartDate,
  validatePasswordStrength,
} from "../services/dbService";
import { SelfServiceProfileView } from "./ProfileView";
import { AdminUserDirectory } from "./AdminUserDirectory";
import {
  PlaceModal,
  AttractionModal,
  HotelModal,
  VehicleModal,
  RouteMatrixEditor,
} from "./CatalogModals";
import { PreArrivalConciergeCard } from "./PreArrivalConciergeCard";

export interface RoleWorkspaceProps {
  destinations: DestinationItem[];
  transports: TransportOption[];
  meals: MealOption[];
  tours: SavedTourBooking[];
  onLoadTourIntoOrganizer: (tourState: FullTourState) => void;
  onOpenCheckoutForTour: (booking: SavedTourBooking) => void;
  onOpenVoucherForTour: (booking: SavedTourBooking) => void;
  onThemeModeChange?: (mode: ThemeMode) => void;
}

export interface PortalModalProps extends RoleWorkspaceProps {
  open: boolean;
  onClose: () => void;
}

/* Helper: Mask guest full name to First Name / Title only for Partner Privacy */
function maskGuestNameForPartner(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return fullName;
  if (parts[0].toLowerCase() === "lord" || parts[0].toLowerCase() === "dr.") {
    return `${parts[0]} ${parts[1]} (Private Guest)`;
  }
  return `${parts[0]} ${parts[1]?.[0] || ""}.`;
}

/* ══════════════════════════════════════════════════════════════════════════
   1. DEDICATED AUTHENTICATION PAGE (/auth)
   Includes Mandatory Booking Gate Banner, Sign In, Sign Up & 4 Demo Logins
══════════════════════════════════════════════════════════════════════════ */
export const AuthPageView = memo(function AuthPageView() {
  const {
    user,
    navigate,
    pendingAuthBanner,
    loginAsDemoRole,
    loginWithEmail,
    registerAccount,
  } = useAuth();

  const [authTab, setAuthTab] = useState<
    "LOGIN" | "REGISTER" | "MAGIC_LINK" | "PARTNER_APPLY" | "FORGOT_PASSWORD"
  >("LOGIN");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [countryCode, setCountryCode] = useState("+94");
  const [phone, setPhone] = useState("70 177 5656");
  const [rememberMe, setRememberMe] = useState(true);
  const [role, setRole] = useState<UserRole>("CUSTOMER");
  const [nationality, setNationality] = useState("United Kingdom (British)");
  const [passportOrNic, setPassportOrNic] = useState("");
  const [dietaryPref, setDietaryPref] = useState<DietaryPreference>("None");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [preferredCurrency, setPreferredCurrency] =
    useState<CurrencyCode>("USD");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // WhatsApp OTP Verification Gate state
  const [otpStage, setOtpStage] = useState<"FORM" | "VERIFY_OTP">("FORM");
  const [simulatedOtpCode, setSimulatedOtpCode] = useState("");
  const [enteredOtp, setEnteredOtp] = useState("");

  // Guest Magic Link state
  const [magicRef, setMagicRef] = useState("");
  const [magicEmail, setMagicEmail] = useState("");
  const [magicResult, setMagicResult] = useState<SavedTourBooking | null>(null);
  const [magicError, setMagicError] = useState<string | null>(null);

  // Forgot password state
  const [resetEmail, setResetEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [resetStage, setResetStage] = useState<"REQUEST" | "CONFIRM">("REQUEST");
  const [resetSuccessMsg, setResetSuccessMsg] = useState("");

  // Partner application state
  const [partnerEntityName, setPartnerEntityName] = useState("");
  const [partnerRole, setPartnerRole] = useState<"HOTEL_OWNER" | "VEHICLE_OWNER">("HOTEL_OWNER");
  const [partnerSltda, setPartnerSltda] = useState("");
  const [partnerPlateOrBrn, setPartnerPlateOrBrn] = useState("");
  const [partnerSuccessMsg, setPartnerSuccessMsg] = useState("");

  const pwStrength = validatePasswordStrength(password);

  const handleLoginSubmit = () => {
    setErrorMsg(null);
    const res = loginWithEmail(email || DEMO_USERS.CUSTOMER.email, password);
    if (!res.ok) {
      setErrorMsg(res.error || "Sign in failed.");
    }
  };

  const handleRequestOtpAndRegister = () => {
    setErrorMsg(null);
    if (!fullName.trim() || !email.trim()) {
      setErrorMsg("Full name and email are required.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Password and Confirm Password do not match.");
      return;
    }
    if (!pwStrength.valid) {
      setErrorMsg("Please choose a stronger password (at least 8 chars, 1 number, 1 symbol).");
      return;
    }
    const fullPhone = `${countryCode} ${phone.trim()}`;
    const otpRes = dbService.requestOtp(fullPhone);
    setSimulatedOtpCode(otpRes.code);
    setOtpStage("VERIFY_OTP");
  };

  const handleVerifyOtpAndCreate = () => {
    setErrorMsg(null);
    const fullPhone = `${countryCode} ${phone.trim()}`;
    const verifyRes = dbService.verifyOtp(fullPhone, enteredOtp.trim());
    if (!verifyRes.ok) {
      setErrorMsg(verifyRes.message);
      return;
    }
    const res = registerAccount({
      email,
      password,
      fullName,
      phone: fullPhone,
      role,
      nationality,
      passportOrNic,
      dietaryPref,
      emergencyContact,
      preferredCurrency,
    });
    if (!res.ok) {
      setErrorMsg(res.error || "Account creation failed.");
    }
  };

  const handleLookupMagicLink = () => {
    setMagicError(null);
    setMagicResult(null);
    if (!magicRef.trim()) {
      setMagicError("Please enter your Booking Reference (e.g. PRL-2026-XXXX).");
      return;
    }
    const found = dbService.lookupBooking(magicRef, magicEmail);
    if (!found) {
      setMagicError("No booking found with this reference and email address. Please check your spelling.");
      return;
    }
    setMagicResult(found);
  };

  const handleRequestPasswordReset = () => {
    setErrorMsg(null);
    if (!resetEmail.trim()) {
      setErrorMsg("Please enter your registered email address.");
      return;
    }
    const res = dbService.requestPasswordReset(resetEmail);
    setResetToken(res.token);
    setResetStage("CONFIRM");
  };

  const handleConfirmPasswordReset = () => {
    setErrorMsg(null);
    if (newPassword !== confirmNewPassword) {
      setErrorMsg("New password and confirmation do not match.");
      return;
    }
    const res = dbService.resetPasswordWithToken(resetToken, newPassword);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    setResetSuccessMsg(res.message);
    setTimeout(() => {
      setAuthTab("LOGIN");
      setResetSuccessMsg("");
      setResetStage("REQUEST");
    }, 2000);
  };

  const handlePartnerApplySubmit = () => {
    setErrorMsg(null);
    if (!fullName.trim() || !email.trim() || !partnerEntityName.trim()) {
      setErrorMsg("Please provide your name, entity name, and email.");
      return;
    }
    const res = dbService.applyAsPartner({
      email,
      fullName,
      phone: `${countryCode} ${phone.trim()}`,
      role: partnerRole,
      entityName: partnerEntityName,
      sltdaRegNumber: partnerSltda,
      vehiclePlateNumber: partnerRole === "VEHICLE_OWNER" ? partnerPlateOrBrn : undefined,
      businessRegNumber: partnerRole === "HOTEL_OWNER" ? partnerPlateOrBrn : undefined,
    });
    if (!res.ok) {
      setErrorMsg(res.error || "Application failed.");
      return;
    }
    setPartnerSuccessMsg(`✅ Application Submitted! Your partner accreditation for ${partnerEntityName} has been recorded with status PENDING_APPROVAL. Pearlians Administration will review your credentials shortly.`);
  };

  const inpStyle = {
    width: "100%",
    padding: "10px 12px",
    borderRadius: 10,
    border: `1px solid ${G.gold}38`,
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
    letterSpacing: 1.7,
    color: G.gold,
    fontFamily: "Inter,sans-serif",
    marginBottom: 4,
  };

  return (
    <div
      style={{
        position: "relative",
        zIndex: 20,
        maxWidth: 920,
        margin: "0 auto",
        padding: "28px 18px 80px",
        fontFamily: "Inter,sans-serif",
        animation: "fIn .35s ease both",
      }}
    >
      {/* Top Back to Carousel Bar */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 18,
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <div>
          <div
            style={{
              fontSize: 11,
              letterSpacing: 4,
              color: G.gold,
              fontWeight: 800,
              marginBottom: 4,
            }}
          >
            ⬡ PEARLIANS IDENTITY & ROLE-ISOLATED GATEWAY
          </div>
          <h1
            style={{
              margin: 0,
              fontSize: 28,
              fontWeight: 400,
              fontFamily: "Playfair Display,serif",
              color: G.tx,
            }}
          >
            Sign In or Create Your Pearlians Account
          </h1>
        </div>

        <button
          type="button"
          onClick={() => navigate("/")}
          style={{
            padding: "9px 16px",
            borderRadius: 10,
            border: `1px solid ${G.gold}55`,
            background: `${G.gold}14`,
            color: G.gold,
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: 1.5,
            cursor: "pointer",
          }}
        >
          ← BACK TO 3D CAROUSEL TOUR BUILDER
        </button>
      </div>

      {/* Mandatory Booking Auth Gate Banner (Preserves pendingTourState in sessionStorage) */}
      {pendingAuthBanner && (
        <div
          style={{
            marginBottom: 18,
            padding: "14px 18px",
            borderRadius: 14,
            background: `linear-gradient(135deg, ${G.gold}28, ${G.acc}20)`,
            border: `1.5px solid ${G.gold}`,
            color: G.tx,
            fontSize: 11,
            fontWeight: 600,
            lineHeight: 1.6,
            boxShadow: `0 12px 36px rgba(0,0,0,.4)`,
          }}
        >
          {pendingAuthBanner}
          <div style={{ fontSize: 11.5, color: G.gold, marginTop: 4 }}>
            🔒 Your customized itinerary is safely preserved in session storage
            and will open directly in Checkout as soon as you sign in!
          </div>
        </div>
      )}

      {/* Sign In / Create Account Form Container */}
      <div
        style={{
          background: G.glass,
          border: `1px solid ${G.gold}33`,
          borderRadius: 20,
          padding: 24,
        }}
      >
        {/* Multi-Tab Navigation */}
        <div
          style={{
            display: "flex",
            gap: 8,
            marginBottom: 18,
            borderBottom: `1px solid ${G.gold}1c`,
            paddingBottom: 12,
            flexWrap: "wrap",
          }}
        >
          {[
            { id: "LOGIN", label: "🔐 SIGN IN" },
            { id: "REGISTER", label: "✨ CREATE ACCOUNT" },
            { id: "MAGIC_LINK", label: "🔍 LOOKUP BOOKING (GUEST LINK)" },
            { id: "PARTNER_APPLY", label: "🤝 BECOME A PARTNER" },
          ].map((tab) => {
            const isTabActive = authTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setAuthTab(tab.id as any);
                  setErrorMsg(null);
                  setOtpStage("FORM");
                }}
                style={{
                  padding: "9px 16px",
                  borderRadius: 10,
                  border: isTabActive ? `1.5px solid ${G.gold}` : `1px solid transparent`,
                  background: isTabActive ? `${G.gold}24` : "transparent",
                  color: isTabActive ? G.gold : G.dm,
                  fontSize: 11.5,
                  fontWeight: 800,
                  letterSpacing: 1.2,
                  cursor: "pointer",
                  fontFamily: "Inter,sans-serif",
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {errorMsg && (
          <div
            style={{
              marginBottom: 14,
              padding: "10px 14px",
              borderRadius: 10,
              background: "rgba(231,76,60,.16)",
              border: "1px solid rgba(231,76,60,.45)",
              color: "#ff7675",
              fontSize: 11.5,
              fontFamily: "Inter,sans-serif",
            }}
          >
            ⚠️ {errorMsg}
          </div>
        )}

        {/* TAB 1: LOGIN */}
        {authTab === "LOGIN" && (
          <div style={{ maxWidth: 480 }}>
            {/* 1-Click Social OAuth Buttons */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
              <button
                type="button"
                onClick={() => loginAsDemoRole("CUSTOMER")}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: "1px solid rgba(255,255,255,0.18)",
                  background: "rgba(255,255,255,0.06)",
                  color: "#fff",
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: "pointer",
                  fontFamily: "Inter,sans-serif",
                }}
              >
                <span>🌐</span> Continue with Google
              </button>
              <button
                type="button"
                onClick={() => loginAsDemoRole("CUSTOMER")}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: "1px solid rgba(255,255,255,0.18)",
                  background: "rgba(255,255,255,0.06)",
                  color: "#fff",
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: "pointer",
                  fontFamily: "Inter,sans-serif",
                }}
              >
                <span></span> Continue with Apple
              </button>
            </div>

            <div style={{ textAlign: "center", margin: "10px 0 16px", color: G.dm, fontSize: 11, letterSpacing: 1 }}>
              ── OR SIGN IN WITH EMAIL ──
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={labelStyle}>EMAIL ADDRESS</label>
              <input
                type="email"
                placeholder="guest@pearlians.lk / admin@pearlians.lk"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={inpStyle}
              />
            </div>
            <div style={{ marginBottom: 12, position: "relative" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <label style={labelStyle}>PASSWORD</label>
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  style={{
                    background: "none",
                    border: "none",
                    color: G.gold,
                    fontSize: 11,
                    cursor: "pointer",
                    padding: 0,
                    fontFamily: "Inter,sans-serif",
                  }}
                >
                  {showPassword ? "🙈 Hide" : "👁️ Show"}
                </button>
              </div>
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={inpStyle}
              />
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, color: G.tx, cursor: "pointer", fontFamily: "Inter,sans-serif" }}>
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  style={{ accentColor: G.gold }}
                />
                Remember Me for 30 Days
              </label>
              <button
                type="button"
                onClick={() => setAuthTab("FORGOT_PASSWORD")}
                style={{
                  background: "none",
                  border: "none",
                  color: G.gold,
                  fontSize: 11,
                  cursor: "pointer",
                  fontFamily: "Inter,sans-serif",
                }}
              >
                Forgot Password?
              </button>
            </div>

            <button
              type="button"
              onClick={handleLoginSubmit}
              style={{
                width: "100%",
                padding: "13px 0",
                borderRadius: 11,
                border: "none",
                background: `linear-gradient(135deg, ${G.gold}, ${G.acc})`,
                color: "#050a05",
                fontSize: 12,
                fontWeight: 800,
                letterSpacing: 2,
                cursor: "pointer",
                fontFamily: "Inter,sans-serif",
              }}
            >
              SIGN IN & CONTINUE →
            </button>

            {/* 1-Click Instant Demo Role Logins */}
            <div
              style={{
                marginTop: 18,
                paddingTop: 14,
                borderTop: `1px solid ${G.gold}24`,
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  letterSpacing: 1.5,
                  color: G.gold,
                  marginBottom: 8,
                }}
              >
                ⚡ 1-CLICK INSTANT DEMO ROLE LOGINS
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
                  gap: 8,
                }}
              >
                <button
                  type="button"
                  onClick={() => loginAsDemoRole("CUSTOMER")}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 8,
                    border: `1px solid ${G.gold}44`,
                    background: `${G.gold}14`,
                    color: G.gold,
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  👤 Guest / Customer
                </button>
                <button
                  type="button"
                  onClick={() => loginAsDemoRole("WEBSITE_MANAGER")}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 8,
                    border: `1px solid ${G.gold}44`,
                    background: `${G.gold}14`,
                    color: G.gold,
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  🗂️ Website Manager
                </button>
                <button
                  type="button"
                  onClick={() => loginAsDemoRole("ADMIN")}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 8,
                    border: `1px solid ${G.gold}44`,
                    background: `${G.gold}14`,
                    color: G.gold,
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  👑 Super Admin
                </button>
                <button
                  type="button"
                  onClick={() => loginAsDemoRole("HOTEL_OWNER")}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 8,
                    border: `1px solid ${G.gold}44`,
                    background: `${G.gold}14`,
                    color: G.gold,
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  🏨 Hotel Partner
                </button>
                <button
                  type="button"
                  onClick={() => loginAsDemoRole("VEHICLE_OWNER")}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 8,
                    border: `1px solid ${G.gold}44`,
                    background: `${G.gold}14`,
                    color: G.gold,
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  🚙 Fleet Partner
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: REGISTER (WITH WHATSAPP OTP VERIFICATION) */}
        {authTab === "REGISTER" && (
          <div>
            {otpStage === "FORM" ? (
              <div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: 12,
                    marginBottom: 12,
                  }}
                >
                  <div>
                    <label style={labelStyle}>FULL NAME</label>
                    <input
                      placeholder="Lord & Lady Kensington"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      style={inpStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>EMAIL ADDRESS</label>
                    <input
                      type="email"
                      placeholder="traveller@domain.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      style={inpStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>WHATSAPP PHONE NUMBER</label>
                    <div style={{ display: "flex", gap: 6 }}>
                      <select
                        value={countryCode}
                        onChange={(e) => setCountryCode(e.target.value)}
                        style={{ ...inpStyle, width: 90, background: "#0c150c", flexShrink: 0 }}
                      >
                        <option value="+44">🇬🇧 +44</option>
                        <option value="+1">🇺🇸 +1</option>
                        <option value="+49">🇩🇪 +49</option>
                        <option value="+61">🇦🇺 +61</option>
                        <option value="+33">🇫🇷 +33</option>
                        <option value="+41">🇨🇭 +41</option>
                        <option value="+94">🇱🇰 +94</option>
                      </select>
                      <input
                        placeholder="70 177 5656"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        style={inpStyle}
                      />
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 12,
                    marginBottom: 14,
                  }}
                >
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <label style={labelStyle}>PASSWORD (MIN 8 CHARS, 1 NUM, 1 SYM)</label>
                      <button
                        type="button"
                        onClick={() => setShowPassword((p) => !p)}
                        style={{ background: "none", border: "none", color: G.gold, fontSize: 11, cursor: "pointer", fontFamily: "Inter,sans-serif" }}
                      >
                        {showPassword ? "🙈 Hide" : "👁️ Show"}
                      </button>
                    </div>
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      style={inpStyle}
                    />
                    <div
                      style={{
                        fontSize: 11,
                        marginTop: 4,
                        color: pwStrength.valid ? "#5edf78" : G.gold,
                        fontFamily: "Inter,sans-serif",
                      }}
                    >
                      Strength: <strong>{pwStrength.label}</strong>
                    </div>
                  </div>

                  <div>
                    <label style={labelStyle}>CONFIRM PASSWORD</label>
                    <input
                      type={showPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      style={{
                        ...inpStyle,
                        borderColor:
                          confirmPassword && password !== confirmPassword
                            ? "#e74c3c"
                            : confirmPassword && password === confirmPassword
                              ? "#2ecc71"
                              : `${G.gold}38`,
                      }}
                    />
                    {confirmPassword && (
                      <div
                        style={{
                          fontSize: 11,
                          marginTop: 4,
                          color: password === confirmPassword ? "#5edf78" : "#ff7675",
                          fontFamily: "Inter,sans-serif",
                        }}
                      >
                        {password === confirmPassword ? "✓ Passwords Match" : "✕ Passwords do not match"}
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRequestOtpAndRegister}
                  style={{
                    width: "100%",
                    padding: "13px 0",
                    borderRadius: 11,
                    border: "none",
                    background: `linear-gradient(135deg, ${G.acc}, ${G.gold})`,
                    color: "#fff",
                    fontSize: 12,
                    fontWeight: 800,
                    letterSpacing: 2,
                    cursor: "pointer",
                    fontFamily: "Inter,sans-serif",
                  }}
                >
                  VERIFY WHATSAPP PHONE &amp; CONTINUE →
                </button>
              </div>
            ) : (
              /* OTP VERIFICATION STEP */
              <div style={{ maxWidth: 460, margin: "0 auto", textAlign: "center" }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>💬</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: G.gold, fontFamily: "Playfair Display,serif", marginBottom: 6 }}>
                  Verify Your WhatsApp Phone
                </div>
                <div style={{ fontSize: 12, color: G.tx, fontFamily: "Inter,sans-serif", lineHeight: 1.5, marginBottom: 14 }}>
                  We sent a 6-digit verification code to <strong>{countryCode} {phone}</strong> via WhatsApp API.
                </div>

                {/* Simulated Local OTP Banner */}
                <div
                  style={{
                    padding: "10px 14px",
                    borderRadius: 10,
                    background: "rgba(56,189,248,0.12)",
                    border: "1px solid rgba(56,189,248,0.35)",
                    color: "#38bdf8",
                    fontSize: 11.5,
                    fontFamily: "Inter,sans-serif",
                    fontWeight: 700,
                    marginBottom: 16,
                  }}
                >
                  🧪 [Dev Mode Active] WhatsApp Simulated OTP: <code>{simulatedOtpCode || "849201"}</code>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label style={{ ...labelStyle, textAlign: "center" }}>ENTER 6-DIGIT CODE</label>
                  <input
                    placeholder="849201"
                    maxLength={6}
                    value={enteredOtp}
                    onChange={(e) => setEnteredOtp(e.target.value)}
                    style={{
                      ...inpStyle,
                      fontSize: 22,
                      letterSpacing: 8,
                      textAlign: "center",
                      fontWeight: 800,
                      maxWidth: 220,
                      margin: "0 auto",
                    }}
                  />
                </div>

                <div style={{ display: "flex", gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => setOtpStage("FORM")}
                    style={{
                      flex: 1,
                      padding: "12px 0",
                      borderRadius: 10,
                      border: `1px solid ${G.gold}44`,
                      background: "transparent",
                      color: G.gold,
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: "pointer",
                      fontFamily: "Inter,sans-serif",
                    }}
                  >
                    ← Change Phone
                  </button>
                  <button
                    type="button"
                    onClick={handleVerifyOtpAndCreate}
                    style={{
                      flex: 2,
                      padding: "12px 0",
                      borderRadius: 10,
                      border: "none",
                      background: `linear-gradient(135deg, ${G.gold}, ${G.acc})`,
                      color: "#050a05",
                      fontSize: 12,
                      fontWeight: 800,
                      letterSpacing: 1.5,
                      cursor: "pointer",
                      fontFamily: "Inter,sans-serif",
                    }}
                  >
                    VERIFY &amp; UNLOCK CHECKOUT →
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: GUEST MAGIC LINK LOOKUP */}
        {authTab === "MAGIC_LINK" && (
          <div style={{ maxWidth: 540 }}>
            <div style={{ fontSize: 13, color: G.tx, fontFamily: "Inter,sans-serif", lineHeight: 1.6, marginBottom: 14 }}>
              Enter your booking reference and email address below to access your itinerary, download your QR voucher, or pay your remaining 70% balance without needing an account password.
            </div>

            {magicError && (
              <div style={{ marginBottom: 12, padding: "10px 14px", borderRadius: 10, background: "rgba(231,76,60,.16)", border: "1px solid #e74c3c", color: "#ff7675", fontSize: 11.5 }}>
                ⚠️ {magicError}
              </div>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
              <div>
                <label style={labelStyle}>BOOKING REFERENCE</label>
                <input
                  placeholder="e.g. PRL-2026-8492"
                  value={magicRef}
                  onChange={(e) => setMagicRef(e.target.value)}
                  style={{ ...inpStyle, textTransform: "uppercase" }}
                />
              </div>
              <div>
                <label style={labelStyle}>GUEST EMAIL</label>
                <input
                  type="email"
                  placeholder="guest@domain.com"
                  value={magicEmail}
                  onChange={(e) => setMagicEmail(e.target.value)}
                  style={inpStyle}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleLookupMagicLink}
              style={{
                width: "100%",
                padding: "12px 0",
                borderRadius: 11,
                border: "none",
                background: `linear-gradient(135deg, ${G.gold}, ${G.acc})`,
                color: "#050a05",
                fontSize: 12,
                fontWeight: 800,
                letterSpacing: 1.8,
                cursor: "pointer",
                fontFamily: "Inter,sans-serif",
                marginBottom: 16,
              }}
            >
              FIND MY ITINERARY &amp; VOUCHER →
            </button>

            {magicResult && (
              <div
                style={{
                  padding: 16,
                  borderRadius: 14,
                  background: `${G.gold}10`,
                  border: `1.5px solid ${G.gold}`,
                  fontFamily: "Inter,sans-serif",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: G.gold }}>
                    Booking Ref: {magicResult.bookingRef}
                  </div>
                  <span style={{ padding: "3px 8px", borderRadius: 6, fontSize: 11, fontWeight: 700, background: "rgba(46,204,113,0.18)", color: "#2ecc71" }}>
                    {magicResult.paymentStatus}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: G.tx, marginBottom: 4 }}>
                  <strong>Guest:</strong> {magicResult.customerName} · <strong>Dates:</strong> {magicResult.startDate} → {magicResult.endDate}
                </div>
                <div style={{ fontSize: 12, color: G.dm, marginBottom: 12 }}>
                  Total: ${magicResult.estimatedTotalUsd} · Paid: ${magicResult.amountPaidUsd} · Balance Due: ${magicResult.balanceDueUsd}
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => {
                      loginAsDemoRole("CUSTOMER");
                      navigate("/customer/bookings");
                    }}
                    style={{
                      flex: 1,
                      padding: "9px 0",
                      borderRadius: 8,
                      border: `1px solid ${G.gold}`,
                      background: G.gold,
                      color: "#050a05",
                      fontSize: 11,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    🎫 View Voucher &amp; QR
                  </button>
                  {magicResult.balanceDueUsd > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        loginAsDemoRole("CUSTOMER");
                        navigate("/checkout");
                      }}
                      style={{
                        flex: 1,
                        padding: "9px 0",
                        borderRadius: 8,
                        border: "1px solid #2ecc71",
                        background: "#2ecc71",
                        color: "#fff",
                        fontSize: 11,
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      💳 Pay Remaining 70% Balance
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: PARTNER ACCREDITATION APPLICATION */}
        {authTab === "PARTNER_APPLY" && (
          <div style={{ maxWidth: 640 }}>
            <div style={{ fontSize: 12, color: G.tx, fontFamily: "Inter,sans-serif", lineHeight: 1.6, marginBottom: 14 }}>
              Register your luxury safari lodge or certified 4x4 tourist vehicle fleet with Pearlians. All partners receive verified booking dispatches directly to their isolated Partner Portal.
            </div>

            {partnerSuccessMsg && (
              <div style={{ marginBottom: 14, padding: "12px 16px", borderRadius: 10, background: "rgba(46,204,113,0.14)", border: "1px solid #2ecc71", color: "#2ecc71", fontSize: 11.5, fontFamily: "Inter,sans-serif" }}>
                {partnerSuccessMsg}
              </div>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
              <div>
                <label style={labelStyle}>PARTNER TYPE</label>
                <select
                  value={partnerRole}
                  onChange={(e) => setPartnerRole(e.target.value as any)}
                  style={{ ...inpStyle, background: "#0c150c" }}
                >
                  <option value="HOTEL_OWNER">🏨 Hotel / Eco Lodge Owner</option>
                  <option value="VEHICLE_OWNER">🚙 4x4 Jeep / Transport Fleet Owner</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>BUSINESS / LODGE NAME</label>
                <input
                  placeholder="e.g. Udawalawe Tented Wilderness Lodge"
                  value={partnerEntityName}
                  onChange={(e) => setPartnerEntityName(e.target.value)}
                  style={inpStyle}
                />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
              <div>
                <label style={labelStyle}>CONTACT PERSON NAME</label>
                <input
                  placeholder="e.g. Nalin Jayawardena"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  style={inpStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>BUSINESS EMAIL ADDRESS</label>
                <input
                  type="email"
                  placeholder="reservations@lodge.lk"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={inpStyle}
                />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
              <div>
                <label style={labelStyle}>SLTDA REGISTRATION NUMBER</label>
                <input
                  placeholder="SLTDA/SQA/APP/2026/894"
                  value={partnerSltda}
                  onChange={(e) => setPartnerSltda(e.target.value)}
                  style={inpStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>
                  {partnerRole === "VEHICLE_OWNER"
                    ? "DWC JEEP PERMIT / VEHICLE PLATE NO."
                    : "BUSINESS REGISTRATION NUMBER (BRN)"}
                </label>
                <input
                  placeholder={partnerRole === "VEHICLE_OWNER" ? "WP CAB-8842 / DWC-YALA-09" : "PV-98241"}
                  value={partnerPlateOrBrn}
                  onChange={(e) => setPartnerPlateOrBrn(e.target.value)}
                  style={inpStyle}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handlePartnerApplySubmit}
              style={{
                width: "100%",
                padding: "13px 0",
                borderRadius: 11,
                border: "none",
                background: `linear-gradient(135deg, ${G.gold}, ${G.acc})`,
                color: "#050a05",
                fontSize: 12,
                fontWeight: 800,
                letterSpacing: 2,
                cursor: "pointer",
                fontFamily: "Inter,sans-serif",
              }}
            >
              SUBMIT ACCREDITATION APPLICATION →
            </button>
          </div>
        )}

        {/* TAB 5: FORGOT PASSWORD */}
        {authTab === "FORGOT_PASSWORD" && (
          <div style={{ maxWidth: 440 }}>
            <div style={{ fontSize: 12, color: G.tx, fontFamily: "Inter,sans-serif", lineHeight: 1.6, marginBottom: 14 }}>
              {resetStage === "REQUEST"
                ? "Enter your account email to generate a password reset authorization token."
                : "Enter your authorization token and choose a new password."}
            </div>

            {resetSuccessMsg && (
              <div style={{ marginBottom: 12, padding: "10px 14px", borderRadius: 10, background: "rgba(46,204,113,0.14)", border: "1px solid #2ecc71", color: "#2ecc71", fontSize: 11.5 }}>
                {resetSuccessMsg}
              </div>
            )}

            {resetStage === "REQUEST" ? (
              <div>
                <div style={{ marginBottom: 14 }}>
                  <label style={labelStyle}>ACCOUNT EMAIL</label>
                  <input
                    type="email"
                    placeholder="guest@pearlians.lk"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    style={inpStyle}
                  />
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => setAuthTab("LOGIN")}
                    style={{ flex: 1, padding: "11px 0", borderRadius: 10, border: `1px solid ${G.gold}44`, background: "transparent", color: G.gold, fontSize: 11.5, cursor: "pointer", fontFamily: "Inter,sans-serif" }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleRequestPasswordReset}
                    style={{ flex: 2, padding: "11px 0", borderRadius: 10, border: "none", background: `linear-gradient(135deg, ${G.gold}, ${G.acc})`, color: "#050a05", fontSize: 11.5, fontWeight: 800, cursor: "pointer", fontFamily: "Inter,sans-serif" }}
                  >
                    SEND RESET TOKEN →
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div style={{ padding: "8px 12px", borderRadius: 8, background: "rgba(56,189,248,0.12)", border: "1px solid rgba(56,189,248,0.35)", color: "#38bdf8", fontSize: 11, marginBottom: 12 }}>
                  🧪 Token generated for {resetEmail}: <strong>{resetToken}</strong>
                </div>
                <div style={{ marginBottom: 10 }}>
                  <label style={labelStyle}>RESET TOKEN</label>
                  <input
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    style={inpStyle}
                  />
                </div>
                <div style={{ marginBottom: 10 }}>
                  <label style={labelStyle}>NEW PASSWORD</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    style={inpStyle}
                  />
                </div>
                <div style={{ marginBottom: 14 }}>
                  <label style={labelStyle}>CONFIRM NEW PASSWORD</label>
                  <input
                    type="password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    style={inpStyle}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleConfirmPasswordReset}
                  style={{ width: "100%", padding: "12px 0", borderRadius: 10, border: "none", background: `linear-gradient(135deg, ${G.gold}, ${G.acc})`, color: "#050a05", fontSize: 12, fontWeight: 800, cursor: "pointer", fontFamily: "Inter,sans-serif" }}
                >
                  SAVE NEW PASSWORD &amp; LOGIN →
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

/* ══════════════════════════════════════════════════════════════════════════
   2. DEDICATED ROLE-BASED WORKSPACE ROUTER
   Renders Customer Portal, Admin Command Center, Hotel Portal, or Vehicle Portal
══════════════════════════════════════════════════════════════════════════ */
export const RoleWorkspaceView = memo(function RoleWorkspaceView({
  destinations,
  transports,
  meals,
  tours,
  onLoadTourIntoOrganizer,
  onOpenCheckoutForTour,
  onOpenVoucherForTour,
  onThemeModeChange,
}: RoleWorkspaceProps) {
  const { user, currentRoute, navigate, loginAsDemoRole, logout } = useAuth();

  // Customer Portal State
  const [changeReqText, setChangeReqText] = useState<Record<string, string>>(
    {}
  );
  const [reviewForm, setReviewForm] = useState<
    Record<string, { rating: number; comment: string; photoUrl: string }>
  >({});
  const [opToast, setOpToast] = useState<string | null>(null);

  const railwayTicketReminders = useMemo(
    () => dbService.getRailwayTicketReminders(),
    [tours]
  );

  const supplierFinancials = useMemo(() => {
    let customerTotal = 0;
    let supplierPayouts = 0;
    tours.forEach((t) => {
      customerTotal += t.amountPaidUsd || 0;
      supplierPayouts += Math.round((t.estimatedTotalUsd || 0) * 0.72);
    });
    const netProfit = customerTotal - supplierPayouts;
    return {
      customerTotal,
      supplierPayouts,
      netProfit,
      marginPct: customerTotal > 0 ? Math.round((netProfit / customerTotal) * 100) : 28,
    };
  }, [tours]);

  // Partner Blackout Calendar State
  const [blackoutDateInput, setBlackoutDateInput] = useState(
    addDaysToDateStr(getDefaultStartDate(), 5)
  );
  const [blackoutReasonInput, setBlackoutReasonInput] = useState(
    "Scheduled Maintenance / Private Group Buyout"
  );

  // Catalog Modal Popup State (Module 6)
  const [activeCatalogModal, setActiveCatalogModal] = useState<
    "NONE" | "PLACE" | "ATTRACTION" | "HOTEL" | "VEHICLE"
  >("NONE");
  const [editingPlace, setEditingPlace] = useState<DestinationItem | null>(null);
  const [editingAttraction, setEditingAttraction] = useState<AttractionItem | null>(null);
  const [editingHotel, setEditingHotel] = useState<HotelOption | null>(null);
  const [editingVehicle, setEditingVehicle] = useState<TransportOption | null>(null);
  const [selectedCatalogDestId, setSelectedCatalogDestId] = useState<number>(
    destinations[0]?.id || 1
  );

  // Admin & Manager Catalog SubTabs
  const [catalogSubTab, setCatalogSubTab] = useState<
    "PLACES" | "ATTRACTIONS" | "HOTELS" | "VEHICLES" | "MATRIX"
  >("PLACES");
  const [editDest, setEditDest] = useState<DestinationItem>(
    () => destinations[0]
  );
  const [placesInput, setPlacesInput] = useState(() =>
    (destinations[0]?.recommendedPlaces || []).join(", ")
  );
  const [selectedHotelDestId, setSelectedHotelDestId] = useState<number>(
    destinations[0]?.id || 0
  );
  const currentAdminHotelDest =
    destinations.find((d) => d.id === selectedHotelDestId) || destinations[0];
  const [editHotel, setEditHotel] = useState<HotelOption>(
    () =>
      currentAdminHotelDest?.hotels[0] || {
        id: "new_hotel",
        n: "Luxury Safari Resort",
        tag: "5-STAR LUXURY LODGE",
        priceLabel: "$240/night",
        e: "🏰",
        d: "Private plunge pools & panoramic wilderness views.",
        img: "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=900&q=78",
        ratePerNight: 240,
        totalRoomInventory: 8,
        hasFreeDriverQuarters: true,
        bbRate: 15,
        hbRate: 35,
        fbRate: 55,
      }
  );
  const [editVehicle, setEditVehicle] = useState<TransportOption>(
    () => transports[0]
  );

  // Common Aggregated Metrics for Admin & Manager Dashboards
  const allHotelsFlat = destinations.flatMap((d) =>
    d.hotels.map((h) => ({ ...h, destName: d.n }))
  );
  const rejectedPartnerDays = tours.flatMap((t) =>
    t.dayStatuses
      .filter(
        (ds) => ds.hotelStatus === "REJECTED" || ds.vehicleStatus === "REJECTED"
      )
      .map((ds) => ({ tour: t, dayStatus: ds }))
  );
  const pendingUsersCount = dbService
    .getUsers()
    .filter((u) => u.status === "PENDING_APPROVAL").length;
  const totalRevenueUsd = tours.reduce((sum, t) => sum + t.amountPaidUsd, 0);
  const pendingConciergeCount = tours.filter(
    (t) => t.paymentStatus !== "UNPAID" && !t.preArrivalCompleted
  ).length;

  if (!user) return null;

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

  const blackouts = dbService.getBlackoutDates();
  const auditLogs = dbService.getAuditLogs();

  /* ── Common Isolated Workspace Header Bar ──────────────────────────── */
  const renderWorkspaceHeader = (
    workspaceTitle: string,
    workspaceSubtitle: string,
    navTabs: { route: AppRoute; label: string; icon: string }[]
  ) => (
    <div
      style={{
        background: G.glass,
        border: `1.5px solid ${G.gold}44`,
        borderRadius: 20,
        padding: "18px 22px",
        marginBottom: 20,
        boxShadow: `0 22px 64px rgba(0,0,0,.55)`,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 14,
          paddingBottom: 14,
          marginBottom: 14,
          borderBottom: `1px solid ${G.gold}22`,
        }}
      >
        {/* User Avatar + Workspace Title */}
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            onClick={() => {
              const profileRoute: AppRoute =
                user.role === "ADMIN"
                  ? "/admin/profile"
                  : user.role === "WEBSITE_MANAGER"
                    ? "/manager/profile"
                    : user.role === "HOTEL_OWNER"
                      ? "/partner/hotel/profile"
                      : user.role === "VEHICLE_OWNER"
                        ? "/partner/vehicle/profile"
                        : "/customer/profile";
              navigate(profileRoute);
            }}
            title="Click to edit your Profile & Avatar"
            style={{
              width: 54,
              height: 54,
              borderRadius: "50%",
              border: `2px solid ${G.gold}`,
              overflow: "hidden",
              background: `${G.gold}18`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              boxShadow: `0 0 20px ${G.gold}44`,
              flexShrink: 0,
            }}
          >
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.fullName}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              <span style={{ fontSize: 24 }}>👤</span>
            )}
          </div>

          <div>
            <div
              style={{
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: 3.2,
                color: G.gold,
                marginBottom: 3,
              }}
            >
              {workspaceSubtitle}
            </div>
            <h1
              style={{
                margin: 0,
                fontSize: 23,
                fontWeight: 600,
                fontFamily: "Playfair Display,serif",
                color: G.tx,
              }}
            >
              {workspaceTitle}
            </h1>
            <div style={{ fontSize: 11.5, color: G.dm, marginTop: 2 }}>
              Signed in as <strong>{user.fullName}</strong> ({user.email}) ·{" "}
              <span style={{ color: G.gold, fontWeight: 700 }}>
                Role: {user.role}
              </span>
            </div>
            {/* Quick Demo Role Switcher */}
            <div
              style={{
                display: "flex",
                gap: 5,
                marginTop: 6,
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              <span style={{ fontSize: 10.5, color: G.dm, fontWeight: 700 }}>
                Demo Switch:
              </span>
              {(
                [
                  "CUSTOMER",
                  "WEBSITE_MANAGER",
                  "ADMIN",
                  "HOTEL_OWNER",
                  "VEHICLE_OWNER",
                ] as const
              ).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => loginAsDemoRole(r)}
                  style={{
                    padding: "2px 7px",
                    borderRadius: 5,
                    border:
                      user.role === r
                        ? `1px solid ${G.gold}`
                        : `1px solid ${G.gold}24`,
                    background:
                      user.role === r ? `${G.gold}33` : "transparent",
                    color: user.role === r ? G.gold : G.dm,
                    fontSize: 10,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {r === "CUSTOMER"
                    ? "👤 Guest"
                    : r === "WEBSITE_MANAGER"
                      ? "🗂️ Manager"
                      : r === "ADMIN"
                        ? "👑 Admin"
                        : r === "HOTEL_OWNER"
                          ? "🏨 Hotel"
                          : "🚙 Fleet"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Controls: View Public Website + Logout */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 7,
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            onClick={() => navigate("/")}
            style={{
              padding: "7px 13px",
              borderRadius: 9,
              border: `1px solid ${G.gold}66`,
              background: `${G.gold}16`,
              color: G.gold,
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: 1.2,
              cursor: "pointer",
            }}
          >
            🌐 VIEW PUBLIC 3D CAROUSEL
          </button>

          <button
            type="button"
            onClick={logout}
            style={{
              padding: "7px 12px",
              borderRadius: 9,
              border: "1px solid rgba(231,76,60,.5)",
              background: "rgba(231,76,60,.16)",
              color: "#ff7675",
              fontSize: 11,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            🚪 LOG OUT
          </button>
        </div>
      </div>

      {/* Role Navigation Tabs */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {navTabs.map((t) => {
          const active = currentRoute === t.route;
          return (
            <button
              key={t.route}
              type="button"
              onClick={() => navigate(t.route)}
              style={{
                padding: "9px 16px",
                borderRadius: 11,
                border: active
                  ? `1.5px solid ${G.gold}`
                  : `1px solid ${G.gold}22`,
                background: active
                  ? `linear-gradient(135deg, ${G.gold}2e, ${G.acc}22)`
                  : `${G.gold}06`,
                color: active ? G.gold : G.dm,
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: 1.3,
                cursor: "pointer",
                transition: "all .2s ease",
              }}
            >
              {t.icon} {t.label}
            </button>
          );
        })}
      </div>

      {opToast && (
        <div
          style={{
            marginTop: 12,
            padding: "9px 14px",
            borderRadius: 10,
            background: "rgba(74,200,98,.15)",
            border: "1px solid rgba(74,200,98,.42)",
            color: "#5edf78",
            fontSize: 11.5,
            display: "flex",
            justifyContent: "space-between",
          }}
        >
          <span>{opToast}</span>
          <button
            type="button"
            onClick={() => setOpToast(null)}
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
    </div>
  );

  /* ══════════════════════════════════════════════════════════════════════
     WORKSPACE A: CUSTOMER PORTAL (/customer/dashboard, /customer/bookings, /customer/profile)
  ══════════════════════════════════════════════════════════════════════ */
  if (currentRoute.startsWith("/customer")) {
    const customerTours = tours.filter(
      (t) =>
        t.customerId === user.id ||
        t.customerEmail.toLowerCase() === user.email.toLowerCase()
    );
    const draftTours = customerTours.filter((t) => t.status === "DRAFT");
    const lockedTours = customerTours.filter((t) => t.status === "PAID_LOCKED");
    const completedTours = customerTours.filter(
      (t) => t.status === "COMPLETED"
    );

    return (
      <div
        style={{
          position: "relative",
          zIndex: 20,
          maxWidth: 1120,
          margin: "0 auto",
          padding: "22px 18px 80px",
          fontFamily: "Inter,sans-serif",
        }}
      >
        {renderWorkspaceHeader(
          "Pearlians Traveller Workspace",
          "⬡ CUSTOMER PORTAL · SELF-SCOPED ITINERARY & VOUCHER HUB",
          [
            {
              route: "/customer/dashboard",
              label: "DASHBOARD OVERVIEW",
              icon: "📊",
            },
            {
              route: "/customer/bookings",
              label: `MY TOURS & BOOKINGS (${customerTours.length})`,
              icon: "🧳",
            },
            {
              route: "/customer/profile",
              label: "MY ACCOUNT & PROFILE",
              icon: "⚙️",
            },
          ]
        )}

        {currentRoute === "/customer/profile" && (
          <SelfServiceProfileView onThemeModeChange={onThemeModeChange} />
        )}

        {currentRoute === "/customer/dashboard" && (
          <div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: 14,
                marginBottom: 20,
              }}
            >
              {[
                {
                  label: "SAVED DRAFT ITINERARIES",
                  value: draftTours.length,
                  sub: "Editable on 3D Carousel",
                  color: G.gold,
                },
                {
                  label: "CONFIRMED & LOCKED TOURS",
                  value: lockedTours.length,
                  sub: "Protected with QR Voucher",
                  color: "#5edf78",
                },
                {
                  label: "COMPLETED EXPEDITIONS",
                  value: completedTours.length,
                  sub: "Eligible for 5★ Review",
                  color: G.acc,
                },
                {
                  label: "DWC WILDLIFE PERMIT PROFILE",
                  value: user.nationality ? "VERIFIED" : "INCOMPLETE",
                  sub: user.nationality || "Add Nationality in Profile",
                  color: G.gold,
                },
              ].map((stat, i) => (
                <div
                  key={i}
                  style={{
                    background: G.glass,
                    border: `1px solid ${G.gold}28`,
                    borderRadius: 16,
                    padding: 18,
                  }}
                >
                  <div style={labelStyle}>{stat.label}</div>
                  <div
                    style={{
                      fontSize: 26,
                      fontWeight: 800,
                      color: stat.color,
                      margin: "4px 0",
                    }}
                  >
                    {stat.value}
                  </div>
                  <div style={{ fontSize: 11.5, color: G.dm }}>{stat.sub}</div>
                </div>
              ))}
            </div>

            <div
              style={{
                background: G.glass,
                border: `1px solid ${G.gold}33`,
                borderRadius: 18,
                padding: 20,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 14,
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: 15,
                    fontWeight: 700,
                    color: G.tx,
                    marginBottom: 4,
                  }}
                >
                  Ready to customize a new Sri Lanka Safari or manage your
                  upcoming bookings?
                </div>
                <div style={{ fontSize: 11.5, color: G.dm }}>
                  Use the interactive 3D Carousel to customize destinations,
                  private 4x4 safari jeeps, and luxury eco-lodges day by day.
                </div>
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => navigate("/customer/bookings")}
                  style={{
                    padding: "10px 18px",
                    borderRadius: 10,
                    border: `1px solid ${G.gold}`,
                    background: G.gold,
                    color: "#050a05",
                    fontSize: 11.5,
                    fontWeight: 800,
                    letterSpacing: 1.4,
                    cursor: "pointer",
                  }}
                >
                  🧳 OPEN MY TOURS ({customerTours.length})
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/")}
                  style={{
                    padding: "10px 18px",
                    borderRadius: 10,
                    border: `1px solid ${G.gold}55`,
                    background: `${G.gold}18`,
                    color: G.gold,
                    fontSize: 11.5,
                    fontWeight: 800,
                    letterSpacing: 1.4,
                    cursor: "pointer",
                  }}
                >
                  🎠 LAUNCH 3D CAROUSEL BUILDER
                </button>
              </div>
            </div>
          </div>
        )}

        {currentRoute === "/customer/bookings" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {customerTours.map((b) => {
              const isLocked = b.status === "PAID_LOCKED" && !b.unlockedByAdmin;
              const isCompleted = b.status === "COMPLETED";
              const isDepositOnly = b.paymentStatus === "DEPOSIT_PAID";
              const rForm = reviewForm[b.bookingRef] || {
                rating: 5,
                comment: "",
                photoUrl: "",
              };

              return (
                <div
                  key={b.bookingRef}
                  style={{
                    background: G.glass,
                    border: isLocked
                      ? `1.5px solid ${G.gold}`
                      : `1px solid ${G.gold}28`,
                    borderRadius: 18,
                    padding: 20,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      flexWrap: "wrap",
                      gap: 12,
                      marginBottom: 12,
                    }}
                  >
                    <div>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          flexWrap: "wrap",
                          marginBottom: 4,
                        }}
                      >
                        <span
                          style={{
                            fontSize: 15,
                            fontWeight: 800,
                            color: G.gold,
                          }}
                        >
                          {b.bookingRef}
                        </span>
                        <span
                          style={{
                            padding: "3px 9px",
                            borderRadius: 6,
                            fontSize: 11,
                            fontWeight: 800,
                            background: isCompleted
                              ? "rgba(74,200,98,.2)"
                              : isLocked
                                ? `${G.gold}28`
                                : "rgba(255,255,255,.1)",
                            color: isCompleted
                              ? "#5edf78"
                              : isLocked
                                ? G.gold
                                : G.tx,
                          }}
                        >
                          {b.status === "PAID_LOCKED"
                            ? "🔒 PAID & LOCKED"
                            : b.status === "COMPLETED"
                              ? "✓ COMPLETED TOUR"
                              : "📝 SAVED DRAFT"}
                        </span>
                        <span
                          style={{
                            padding: "3px 9px",
                            borderRadius: 6,
                            fontSize: 11,
                            fontWeight: 800,
                            background:
                              b.paymentStatus === "FULLY_PAID"
                                ? "rgba(74,200,98,.16)"
                                : b.paymentStatus === "DEPOSIT_PAID"
                                  ? "rgba(241,196,15,.18)"
                                  : "rgba(231,76,60,.16)",
                            color:
                              b.paymentStatus === "FULLY_PAID"
                                ? "#5edf78"
                                : b.paymentStatus === "DEPOSIT_PAID"
                                  ? "#f1c40f"
                                  : "#ff7675",
                          }}
                        >
                          {b.paymentStatus.replace("_", " ")} · Paid $
                          {b.amountPaidUsd} / Total ${b.estimatedTotalUsd}
                        </span>
                        {b.paymentStatus !== "UNPAID" && (
                          <span
                            style={{
                              padding: "3px 9px",
                              borderRadius: 6,
                              fontSize: 11,
                              fontWeight: 800,
                              background: b.preArrivalCompleted
                                ? "rgba(74,200,98,.2)"
                                : "rgba(241,196,15,.2)",
                              color: b.preArrivalCompleted ? "#5edf78" : "#f1c40f",
                            }}
                          >
                            {b.preArrivalCompleted
                              ? "✓ CONCIERGE CONFIRMED"
                              : "⚠️ CONCIERGE PENDING"}
                          </span>
                        )}
                      </div>

                      <div style={{ fontSize: 12, color: G.dm }}>
                        🗓️ {b.startDate} → {b.endDate} (
                        {b.tourState.days.length} Days) · 👥{" "}
                        {b.tourState.adults} Adults, {b.tourState.kids} Children
                        · ✈️ Arrival: {b.arrivalFlightNumber} ({b.arrivalTime})
                      </div>
                    </div>

                    {/* Action Buttons by Tour Status */}
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {b.status === "DRAFT" && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onLoadTourIntoOrganizer(b.tourState);
                              navigate("/");
                            }}
                            style={{
                              padding: "8px 14px",
                              borderRadius: 9,
                              border: `1px solid ${G.gold}`,
                              background: `${G.gold}1c`,
                              color: G.gold,
                              fontSize: 11,
                              fontWeight: 800,
                              cursor: "pointer",
                            }}
                          >
                            🎠 CONTINUE EDITING ON 3D CAROUSEL
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenCheckoutForTour(b)}
                            style={{
                              padding: "8px 14px",
                              borderRadius: 9,
                              border: "none",
                              background: `linear-gradient(135deg, ${G.acc}, ${G.gold})`,
                              color: "#fff",
                              fontSize: 11,
                              fontWeight: 800,
                              cursor: "pointer",
                            }}
                          >
                            💳 PROCEED TO PAYMENT
                          </button>
                        </>
                      )}

                      {/* Audit Point 6: Automated 70% Balance Payment Reminder */}
                      {isDepositOnly && b.balanceDueUsd > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            dbService.payRemainingBalance(b.bookingRef, user);
                            setOpToast(
                              `✓ Remaining 70% balance ($${b.balanceDueUsd} USD) settled! Booking ${b.bookingRef} is now FULLY_PAID.`
                            );
                          }}
                          style={{
                            padding: "8px 14px",
                            borderRadius: 9,
                            border: "1.5px solid #5edf78",
                            background:
                              "linear-gradient(135deg, rgba(74,200,98,.28), rgba(39,174,96,.38))",
                            color: "#5edf78",
                            fontSize: 11,
                            fontWeight: 800,
                            cursor: "pointer",
                          }}
                        >
                          💳 PAY REMAINING 70% BALANCE (${b.balanceDueUsd})
                        </button>
                      )}

                      {b.paymentStatus !== "UNPAID" && (
                        <button
                          type="button"
                          onClick={() => onOpenVoucherForTour(b)}
                          style={{
                            padding: "8px 14px",
                            borderRadius: 9,
                            border: `1px solid ${G.gold}`,
                            background: G.gold,
                            color: "#050a05",
                            fontSize: 11,
                            fontWeight: 800,
                            cursor: "pointer",
                          }}
                        >
                          📄 DOWNLOAD OFFICIAL QR TOUR VOUCHER
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Day-by-Day Summary Strip */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(210px, 1fr))",
                      gap: 8,
                      marginBottom: 12,
                    }}
                  >
                    {b.tourState.days.map((d, idx) => {
                      const dest =
                        destinations.find((x) => x.id === d.destinationId) ||
                        destinations[0];
                      const hotel =
                        dest?.hotels.find((h) => h.id === d.hotelId) ||
                        dest?.hotels[0];
                      const vehicle =
                        transports.find((t) => t.id === d.transportId) ||
                        transports[0];
                      const ds = b.dayStatuses[idx];
                      return (
                        <div
                          key={d.dayNumber}
                          style={{
                            padding: "9px 11px",
                            borderRadius: 10,
                            background: `${G.gold}07`,
                            border: `1px solid ${G.gold}1c`,
                            fontSize: 11,
                          }}
                        >
                          <div style={{ fontWeight: 700, color: G.tx }}>
                            Day {d.dayNumber}: {dest?.e} {dest?.n}
                          </div>
                          <div style={{ color: G.dm, marginTop: 2 }}>
                            🏨 {hotel?.n} ({ds?.hotelStatus || "PENDING"})
                          </div>
                          <div style={{ color: G.dm }}>
                            🚐 {vehicle?.n} ({ds?.vehicleStatus || "PENDING"})
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Stage 4: Post-Booking Pre-Arrival Concierge Card */}
                  {b.paymentStatus !== "UNPAID" && (
                    <PreArrivalConciergeCard
                      booking={b}
                      currentUser={user}
                      palette={G}
                      onSaved={(updated) => {
                        setOpToast(
                          `✓ Pre-arrival concierge manifest submitted for Booking ${updated.bookingRef}!`
                        );
                      }}
                    />
                  )}

                  {/* Admin Modification Contact Box for PAID_LOCKED Tours */}
                  {isLocked && (
                    <div
                      style={{
                        padding: 12,
                        borderRadius: 12,
                        background: `${G.gold}0b`,
                        border: `1px solid ${G.gold}33`,
                      }}
                    >
                      <div
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          color: G.gold,
                          letterSpacing: 1.5,
                          marginBottom: 6,
                        }}
                      >
                        🔒 LOCKED ITINERARY PROTECTION · ADMIN MODIFICATION DESK
                      </div>
                      <div
                        style={{
                          display: "flex",
                          gap: 8,
                          flexWrap: "wrap",
                          alignItems: "center",
                        }}
                      >
                        <a
                          href={`https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(
                            `Hello Pearlians Admin, I would like to request a modification for my locked tour ${b.bookingRef}.`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            padding: "6px 12px",
                            borderRadius: 8,
                            background: "#25D366",
                            color: "#fff",
                            fontSize: 11,
                            fontWeight: 800,
                            textDecoration: "none",
                          }}
                        >
                          📱 WhatsApp: +94 78 25 49 500
                        </a>
                        <a
                          href={`mailto:${ADMIN_EMAIL}?subject=Change Request ${b.bookingRef}`}
                          style={{
                            padding: "6px 12px",
                            borderRadius: 8,
                            border: `1px solid ${G.gold}55`,
                            color: G.gold,
                            fontSize: 11,
                            fontWeight: 800,
                            textDecoration: "none",
                          }}
                        >
                          ✉️ Email: {ADMIN_EMAIL}
                        </a>
                        <input
                          placeholder="Describe your requested date/hotel change for Admin..."
                          value={changeReqText[b.bookingRef] || ""}
                          onChange={(e) =>
                            setChangeReqText((prev) => ({
                              ...prev,
                              [b.bookingRef]: e.target.value,
                            }))
                          }
                          style={{ ...inpStyle, flex: 1, minWidth: 200 }}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const txt = (
                              changeReqText[b.bookingRef] || ""
                            ).trim();
                            if (!txt) return;
                            dbService.submitChangeRequest(
                              b.bookingRef,
                              user.id,
                              user.fullName,
                              txt
                            );
                            setChangeReqText((prev) => ({
                              ...prev,
                              [b.bookingRef]: "",
                            }));
                            setOpToast(
                              `✓ Modification request ticket submitted to Pearlians Admin for ${b.bookingRef}.`
                            );
                          }}
                          style={{
                            padding: "7px 13px",
                            borderRadius: 8,
                            border: "none",
                            background: G.gold,
                            color: "#050a05",
                            fontSize: 11,
                            fontWeight: 800,
                            cursor: "pointer",
                          }}
                        >
                          📨 REQUEST ADMIN CHANGE
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Audit Point 9: Post-Tour 5-Star Rating & Photo Review Loop for COMPLETED Tours */}
                  {isCompleted && (
                    <div
                      style={{
                        marginTop: 10,
                        padding: 14,
                        borderRadius: 12,
                        background: "rgba(74,200,98,.08)",
                        border: "1px solid rgba(74,200,98,.3)",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          letterSpacing: 1.6,
                          color: "#5edf78",
                          marginBottom: 8,
                        }}
                      >
                        ⭐ POST-TOUR RATING & PHOTO REVIEW (SOCIAL PROOF)
                      </div>

                      {b.review ? (
                        <div style={{ fontSize: 11.5, color: G.tx }}>
                          <div>
                            <strong>
                              {"★".repeat(b.review.rating)}
                              {"☆".repeat(5 - b.review.rating)}
                            </strong>{" "}
                            - &ldquo;{b.review.comment}&rdquo;
                          </div>
                          <div
                            style={{
                              fontSize: 11,
                              color: b.review.approved ? "#5edf78" : G.gold,
                              marginTop: 4,
                            }}
                          >
                            {b.review.approved
                              ? "✓ Approved by Admin & Featured on Homepage"
                              : "⏳ Submitted - Pending Admin Moderation"}
                          </div>
                        </div>
                      ) : (
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns:
                              "auto 1fr 1fr auto",
                            gap: 8,
                            alignItems: "center",
                          }}
                        >
                          <select
                            value={rForm.rating}
                            onChange={(e) =>
                              setReviewForm((prev) => ({
                                ...prev,
                                [b.bookingRef]: {
                                  ...rForm,
                                  rating: Number(e.target.value),
                                },
                              }))
                            }
                            style={{ ...inpStyle, background: "#0b140b" }}
                          >
                            {[5, 4, 3, 2, 1].map((st) => (
                              <option key={st} value={st}>
                                {st} ★ Stars
                              </option>
                            ))}
                          </select>
                          <input
                            placeholder="Share your safari experience..."
                            value={rForm.comment}
                            onChange={(e) =>
                              setReviewForm((prev) => ({
                                ...prev,
                                [b.bookingRef]: {
                                  ...rForm,
                                  comment: e.target.value,
                                },
                              }))
                            }
                            style={inpStyle}
                          />
                          <input
                            placeholder="Optional Photo URL (https://...)"
                            value={rForm.photoUrl}
                            onChange={(e) =>
                              setReviewForm((prev) => ({
                                ...prev,
                                [b.bookingRef]: {
                                  ...rForm,
                                  photoUrl: e.target.value,
                                },
                              }))
                            }
                            style={inpStyle}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!rForm.comment.trim()) return;
                              dbService.submitTourReview(
                                b.bookingRef,
                                rForm.rating,
                                rForm.comment,
                                rForm.photoUrl,
                                user
                              );
                              setOpToast(
                                `✓ Thank you! Your ${rForm.rating}★ review was submitted for Admin approval.`
                              );
                            }}
                            style={{
                              padding: "8px 14px",
                              borderRadius: 8,
                              border: "none",
                              background: "#5edf78",
                              color: "#050a05",
                              fontSize: 11,
                              fontWeight: 800,
                              cursor: "pointer",
                            }}
                          >
                            SUBMIT REVIEW
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  /* ══════════════════════════════════════════════════════════════════════
     WORKSPACE B: HOTEL PARTNER PORTAL (/partner/hotel/*)
     Enforces Partner Data Masking, Unavailable Rejection & Blackout Calendar
  ══════════════════════════════════════════════════════════════════════ */
  if (currentRoute.startsWith("/partner/hotel")) {
    const linkedHotelId =
      user.linkedHotelId || user.assignedHotelId || "udawalawe_luxury";
    const allHotels = destinations.flatMap((d) =>
      d.hotels.map((h) => ({ ...h, destName: d.n }))
    );
    const myHotel =
      allHotels.find((h) => h.id === linkedHotelId) || allHotels[0];

    const assignedRoomNights = tours.flatMap((t) =>
      t.dayStatuses
        .filter((ds) => ds.hotelId === linkedHotelId)
        .map((ds) => ({ tour: t, dayStatus: ds }))
    );

    const myBlackouts = blackouts.filter(
      (b) => b.entityType === "HOTEL" && b.entityId === linkedHotelId
    );

    return (
      <div
        style={{
          position: "relative",
          zIndex: 20,
          maxWidth: 1120,
          margin: "0 auto",
          padding: "22px 18px 80px",
          fontFamily: "Inter,sans-serif",
        }}
      >
        {renderWorkspaceHeader(
          `Hotel Partner Portal - ${myHotel?.n || linkedHotelId}`,
          "⬡ HOTEL OPERATIONS · PRIVACY-MASKED GUEST & DINING MANIFEST",
          [
            {
              route: "/partner/hotel/bookings",
              label: `RESERVATIONS & DINING (${assignedRoomNights.length})`,
              icon: "🏨",
            },
            {
              route: "/partner/hotel/calendar",
              label: `ROOM BLACKOUT CALENDAR (${myBlackouts.length})`,
              icon: "📅",
            },
            {
              route: "/partner/hotel/profile",
              label: "HOTEL PARTNER PROFILE",
              icon: "⚙️",
            },
          ]
        )}

        {user.status === "PENDING_APPROVAL" ? (
          <div
            style={{
              background: "rgba(241,196,15,.12)",
              border: "1.5px solid #f1c40f",
              borderRadius: 18,
              padding: 28,
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 32, marginBottom: 8 }}>⏳</div>
            <h2 style={{ margin: "0 0 8px", color: "#f1c40f" }}>
              Partner Onboarding Account Pending Admin Approval
            </h2>
            <p style={{ fontSize: 12, color: G.tx, maxWidth: 560, margin: "0 auto" }}>
              Your Hotel Partner registration has been received and is awaiting
              verification and property linkage by Pearlians Administration in{" "}
              <code>/admin/users</code>.
            </p>
          </div>
        ) : currentRoute === "/partner/hotel/profile" ? (
          <SelfServiceProfileView onThemeModeChange={onThemeModeChange} />
        ) : currentRoute === "/partner/hotel/calendar" ? (
          <div
            style={{
              background: G.glass,
              border: `1px solid ${G.gold}33`,
              borderRadius: 18,
              padding: 20,
            }}
          >
            <div
              style={{
                fontSize: 11.5,
                fontWeight: 800,
                letterSpacing: 2,
                color: G.gold,
                marginBottom: 10,
              }}
            >
              📅 ROOM AVAILABILITY & BLACKOUT DATES FOR {myHotel?.n.toUpperCase()}
            </div>
            <p style={{ fontSize: 11.5, color: G.dm, marginBottom: 14 }}>
              Mark dates where your lodge is fully booked by external groups or
              undergoing maintenance. Blocked dates immediately prevent new
              customer bookings on the Pearlians website.
            </p>

            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                marginBottom: 18,
              }}
            >
              <input
                type="date"
                value={blackoutDateInput}
                onChange={(e) => setBlackoutDateInput(e.target.value)}
                style={{ ...inpStyle, width: 180 }}
              />
              <input
                placeholder="Reason (e.g., Full Buyout / Pool Renovation)"
                value={blackoutReasonInput}
                onChange={(e) => setBlackoutReasonInput(e.target.value)}
                style={{ ...inpStyle, flex: 1, minWidth: 240 }}
              />
              <button
                type="button"
                onClick={() => {
                  dbService.toggleBlackoutDate(
                    "HOTEL",
                    linkedHotelId,
                    blackoutDateInput,
                    blackoutReasonInput,
                    user
                  );
                  setOpToast(
                    `✓ Updated blackout calendar for ${blackoutDateInput}.`
                  );
                }}
                style={{
                  padding: "9px 16px",
                  borderRadius: 9,
                  border: "none",
                  background: G.gold,
                  color: "#050a05",
                  fontSize: 11,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                + ADD / TOGGLE BLACKOUT DATE
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {myBlackouts.map((blk) => (
                <div
                  key={blk.id}
                  style={{
                    padding: "10px 14px",
                    borderRadius: 11,
                    background: "rgba(231,76,60,.12)",
                    border: "1px solid rgba(231,76,60,.4)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <div>
                    <strong style={{ color: "#ff7675", fontSize: 12 }}>
                      ⛔ {blk.blockedDate}
                    </strong>{" "}
                    - <span style={{ fontSize: 11.5 }}>{blk.reason}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      dbService.toggleBlackoutDate(
                        "HOTEL",
                        linkedHotelId,
                        blk.blockedDate,
                        blk.reason,
                        user
                      )
                    }
                    style={{
                      padding: "5px 10px",
                      borderRadius: 7,
                      border: "1px solid #5edf78",
                      background: "rgba(74,200,98,.16)",
                      color: "#5edf78",
                      fontSize: 11,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    🔓 RE-OPEN DATE
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div
              style={{
                padding: "10px 14px",
                borderRadius: 11,
                background: `${G.gold}0c`,
                border: `1px solid ${G.gold}28`,
                fontSize: 11.5,
                color: G.gold,
              }}
            >
              🛡️ <strong>Strict Partner Data Privacy Active:</strong> Customer
              billing addresses, private emails, passport numbers, and payment
              card details are masked. Only Guest First Name, Booking Reference,
              Room Count, Meal Plan, Dietary Notes, and Driver Quarters status
              are displayed.
            </div>

            {assignedRoomNights.map(({ tour, dayStatus }) => {
              const meal =
                meals.find((m) => m.id === dayStatus.mealPlanId) || meals[0];
              const checkOutDate = addDaysToDateStr(dayStatus.dayDate, 1);
              return (
                <div
                  key={`${tour.bookingRef}-${dayStatus.dayNumber}`}
                  style={{
                    background: G.glass,
                    border:
                      dayStatus.hotelStatus === "REJECTED"
                        ? "1.5px solid #ff7675"
                        : `1px solid ${G.gold}2e`,
                    borderRadius: 16,
                    padding: 18,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 14,
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        alignItems: "center",
                        marginBottom: 4,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 13,
                          fontWeight: 800,
                          color: G.gold,
                        }}
                      >
                        Ref: {tour.bookingRef} (Day {dayStatus.dayNumber})
                      </span>
                      <span
                        style={{
                          padding: "2px 8px",
                          borderRadius: 6,
                          fontSize: 11,
                          fontWeight: 800,
                          background:
                            dayStatus.hotelStatus === "CONFIRMED"
                              ? "rgba(74,200,98,.2)"
                              : dayStatus.hotelStatus === "REJECTED"
                                ? "rgba(231,76,60,.25)"
                                : `${G.gold}22`,
                          color:
                            dayStatus.hotelStatus === "CONFIRMED"
                              ? "#5edf78"
                              : dayStatus.hotelStatus === "REJECTED"
                                ? "#ff7675"
                                : G.gold,
                        }}
                      >
                        STATUS: {dayStatus.hotelStatus}
                      </span>
                    </div>

                    <div style={{ fontSize: 12, fontWeight: 700 }}>
                      👤 Guest: {maskGuestNameForPartner(tour.customerName)} · 🛏️{" "}
                      {dayStatus.roomsBooked} Room(s) ({tour.tourState.adults}{" "}
                      Adults, {tour.tourState.kids} Children)
                    </div>
                    <div style={{ fontSize: 11.5, color: G.dm, marginTop: 3 }}>
                      📅 Check-In: <strong>{dayStatus.dayDate}</strong> →
                      Check-Out: <strong>{checkOutDate}</strong> · 🍽️ Meal Plan:{" "}
                      <strong style={{ color: G.gold }}>{meal?.n}</strong>
                    </div>
                    <div style={{ fontSize: 11.5, color: G.tx, marginTop: 3 }}>
                      🥗 Dietary & Room Notes:{" "}
                      {tour.customerDietaryPref
                        ? `[${tour.customerDietaryPref}] `
                        : ""}
                      {tour.specialRequests || "Standard luxury suite setup"} ·
                      🧭 Driver Quarters:{" "}
                      {dayStatus.driverBattaFee === 0
                        ? "Complimentary Driver Quarters Required"
                        : "$15 External Driver Batta Dispatched"}
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => {
                        dbService.updateDayPartnerStatus(
                          tour.bookingRef,
                          dayStatus.dayNumber,
                          "HOTEL",
                          "CONFIRMED",
                          undefined,
                          user
                        );
                        setOpToast(
                          `✓ Confirmed Room & Meals Ready for ${tour.bookingRef} (Day ${dayStatus.dayNumber}).`
                        );
                      }}
                      style={{
                        padding: "9px 14px",
                        borderRadius: 9,
                        border: "1px solid #5edf78",
                        background:
                          dayStatus.hotelStatus === "CONFIRMED"
                            ? "#5edf78"
                            : "rgba(74,200,98,.16)",
                        color:
                          dayStatus.hotelStatus === "CONFIRMED"
                            ? "#050a05"
                            : "#5edf78",
                        fontSize: 11,
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      ✓ CONFIRM ROOM & MEALS READY
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        dbService.updateDayPartnerStatus(
                          tour.bookingRef,
                          dayStatus.dayNumber,
                          "HOTEL",
                          "REJECTED",
                          "Room Unavailable - Requesting Admin Backup Hotel Re-assignment",
                          user
                        );
                        setOpToast(
                          `⚠ Flagged ${tour.bookingRef} Day ${dayStatus.dayNumber} as Unavailable. Admin has been alerted in red for backup hotel re-assignment.`
                        );
                      }}
                      style={{
                        padding: "9px 14px",
                        borderRadius: 9,
                        border: "1px solid rgba(231,76,60,.6)",
                        background:
                          dayStatus.hotelStatus === "REJECTED"
                            ? "#ff7675"
                            : "rgba(231,76,60,.16)",
                        color:
                          dayStatus.hotelStatus === "REJECTED"
                            ? "#050a05"
                            : "#ff7675",
                        fontSize: 11,
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      ⚠ REPORT ROOM UNAVAILABLE
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  /* ══════════════════════════════════════════════════════════════════════
     WORKSPACE C: TRANSPORT PARTNER PORTAL (/partner/vehicle/*)
     Enforces Partner Data Masking, Flight Manifest, Breakdown Alert & Blackout Dates
  ══════════════════════════════════════════════════════════════════════ */
  if (currentRoute.startsWith("/partner/vehicle")) {
    const linkedVehicleId =
      user.linkedVehicleId || user.assignedVehicleId || "jeep";
    const myVehicle =
      transports.find((t) => String(t.id) === linkedVehicleId) || transports[0];

    const assignedTrips = tours.flatMap((t) =>
      t.dayStatuses
        .filter((ds) => ds.transportId === linkedVehicleId)
        .map((ds) => ({ tour: t, dayStatus: ds }))
    );

    const myBlackouts = blackouts.filter(
      (b) => b.entityType === "VEHICLE" && b.entityId === linkedVehicleId
    );

    return (
      <div
        style={{
          position: "relative",
          zIndex: 20,
          maxWidth: 1120,
          margin: "0 auto",
          padding: "22px 18px 80px",
          fontFamily: "Inter,sans-serif",
        }}
      >
        {renderWorkspaceHeader(
          `Transport Partner Portal - ${myVehicle?.n || linkedVehicleId}`,
          "⬡ DRIVER DISPATCH & BIA AIRPORT LOGISTICS WORKSPACE",
          [
            {
              route: "/partner/vehicle/manifest",
              label: `DISPATCH & FLIGHT MANIFEST (${assignedTrips.length})`,
              icon: "🚙",
            },
            {
              route: "/partner/vehicle/schedule",
              label: `FLEET MAINTENANCE BLACKOUTS (${myBlackouts.length})`,
              icon: "🔧",
            },
            {
              route: "/partner/vehicle/profile",
              label: "CHAUFFEUR & FLEET PROFILE",
              icon: "⚙️",
            },
          ]
        )}

        {user.status === "PENDING_APPROVAL" ? (
          <div
            style={{
              background: "rgba(241,196,15,.12)",
              border: "1.5px solid #f1c40f",
              borderRadius: 18,
              padding: 28,
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 32, marginBottom: 8 }}>⏳</div>
            <h2 style={{ margin: "0 0 8px", color: "#f1c40f" }}>
              Transport Partner Account Pending Admin Approval
            </h2>
            <p style={{ fontSize: 12, color: G.tx }}>
              Pearlians Administration is verifying your SLTDA chauffeur license
              and fleet linkage.
            </p>
          </div>
        ) : currentRoute === "/partner/vehicle/profile" ? (
          <SelfServiceProfileView onThemeModeChange={onThemeModeChange} />
        ) : currentRoute === "/partner/vehicle/schedule" ? (
          <div
            style={{
              background: G.glass,
              border: `1px solid ${G.gold}33`,
              borderRadius: 18,
              padding: 20,
            }}
          >
            <div
              style={{
                fontSize: 11.5,
                fontWeight: 800,
                letterSpacing: 2,
                color: G.gold,
                marginBottom: 10,
              }}
            >
              🔧 FLEET MAINTENANCE & SERVICING BLACKOUT DATES ({myVehicle?.n})
            </div>
            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                marginBottom: 18,
              }}
            >
              <input
                type="date"
                value={blackoutDateInput}
                onChange={(e) => setBlackoutDateInput(e.target.value)}
                style={{ ...inpStyle, width: 180 }}
              />
              <input
                placeholder="Maintenance reason (e.g., 4x4 Suspension & Brake Service)"
                value={blackoutReasonInput}
                onChange={(e) => setBlackoutReasonInput(e.target.value)}
                style={{ ...inpStyle, flex: 1, minWidth: 240 }}
              />
              <button
                type="button"
                onClick={() => {
                  dbService.toggleBlackoutDate(
                    "VEHICLE",
                    linkedVehicleId,
                    blackoutDateInput,
                    blackoutReasonInput,
                    user
                  );
                  setOpToast(
                    `✓ Updated fleet maintenance blackout for ${blackoutDateInput}.`
                  );
                }}
                style={{
                  padding: "9px 16px",
                  borderRadius: 9,
                  border: "none",
                  background: G.gold,
                  color: "#050a05",
                  fontSize: 11,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                + BLOCK / UNBLOCK MAINTENANCE DATE
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {myBlackouts.map((blk) => (
                <div
                  key={blk.id}
                  style={{
                    padding: "10px 14px",
                    borderRadius: 11,
                    background: "rgba(231,76,60,.12)",
                    border: "1px solid rgba(231,76,60,.4)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <div>
                    <strong style={{ color: "#ff7675", fontSize: 12 }}>
                      🔧 {blk.blockedDate}
                    </strong>{" "}
                    - <span style={{ fontSize: 11.5 }}>{blk.reason}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      dbService.toggleBlackoutDate(
                        "VEHICLE",
                        linkedVehicleId,
                        blk.blockedDate,
                        blk.reason,
                        user
                      )
                    }
                    style={{
                      padding: "5px 10px",
                      borderRadius: 7,
                      border: "1px solid #5edf78",
                      background: "rgba(74,200,98,.16)",
                      color: "#5edf78",
                      fontSize: 11,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    🔓 MARK VEHICLE READY
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div
              style={{
                padding: "10px 14px",
                borderRadius: 11,
                background: `${G.gold}0c`,
                border: `1px solid ${G.gold}28`,
                fontSize: 11.5,
                color: G.gold,
              }}
            >
              🛡️ <strong>Partner Privacy Masking Active:</strong> Displaying
              Guest First Name, Booking Reference, Exact BIA Flight Arrival &
              Departure Schedule, Pax/Luggage Count, and Day-by-Day Route Stops
              only.
            </div>

            {assignedTrips.map(({ tour, dayStatus }) => {
              const dest =
                destinations.find((d) => d.id === dayStatus.destinationId) ||
                destinations[0];
              const dayObj = tour.tourState.days.find(
                (d) => d.dayNumber === dayStatus.dayNumber
              );
              const totalPax = tour.tourState.adults + tour.tourState.kids;

              return (
                <div
                  key={`${tour.bookingRef}-${dayStatus.dayNumber}`}
                  style={{
                    background: G.glass,
                    border:
                      dayStatus.vehicleStatus === "REJECTED"
                        ? "1.5px solid #ff7675"
                        : `1px solid ${G.gold}2e`,
                    borderRadius: 16,
                    padding: 18,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 14,
                  }}
                >
                  <div style={{ flex: "1 1 420px" }}>
                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        alignItems: "center",
                        marginBottom: 4,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 13,
                          fontWeight: 800,
                          color: G.gold,
                        }}
                      >
                        Ref: {tour.bookingRef} - Day {dayStatus.dayNumber} (
                        {dayStatus.dayDate})
                      </span>
                      <span
                        style={{
                          padding: "2px 8px",
                          borderRadius: 6,
                          fontSize: 11,
                          fontWeight: 800,
                          background:
                            dayStatus.vehicleStatus === "CONFIRMED"
                              ? "rgba(74,200,98,.2)"
                              : dayStatus.vehicleStatus === "REJECTED"
                                ? "rgba(231,76,60,.25)"
                                : `${G.gold}22`,
                          color:
                            dayStatus.vehicleStatus === "CONFIRMED"
                              ? "#5edf78"
                              : dayStatus.vehicleStatus === "REJECTED"
                                ? "#ff7675"
                                : G.gold,
                        }}
                      >
                        DISPATCH: {dayStatus.vehicleStatus}
                      </span>
                    </div>

                    <div style={{ fontSize: 12, fontWeight: 700 }}>
                      👤 Guest: {maskGuestNameForPartner(tour.customerName)} · 👥{" "}
                      {totalPax} Pax ({dayStatus.vehiclesBooked} Vehicle) · 🧳 Est.{" "}
                      {totalPax * 2} Luggage Pieces
                    </div>

                    <div
                      style={{
                        fontSize: 11.5,
                        color: G.gold,
                        marginTop: 4,
                        fontWeight: 600,
                      }}
                    >
                      ✈️ BIA Pickup: {tour.arrivalDate} at {tour.arrivalTime} (
                      <a
                        href={`https://www.flightradar24.com/data/flights/${(tour.arrivalFlightNumber || "").replace(/\s+/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: "#38bdf8", textDecoration: "underline", marginLeft: 4 }}
                      >
                        📡 {tour.arrivalFlightNumber} (Live Radar)
                      </a>
                      ) · 🛫 Departure: {tour.departureDate} at {tour.departureTime} ({tour.departureFlightNumber})
                    </div>

                    {/* Airport Paging Board Name */}
                    <div
                      style={{
                        marginTop: 6,
                        padding: "6px 10px",
                        borderRadius: 8,
                        background: `${G.gold}14`,
                        border: `1px solid ${G.gold}44`,
                        fontSize: 11.5,
                        fontWeight: 800,
                        color: G.gold,
                        fontFamily: "Inter,sans-serif",
                      }}
                    >
                      🏷️ BIA Arrival Lobby Paging Board: [ {tour.airportPagingName || tour.customerName.toUpperCase()} ]
                    </div>

                    {/* Scenic Train Empty-Leg Baggage Transfer Alert */}
                    {tour.tourState.days.some((d) => d.transportId === "train") && (
                      <div
                        style={{
                          marginTop: 6,
                          padding: "6px 10px",
                          borderRadius: 8,
                          background: "rgba(56,189,248,0.12)",
                          border: "1px solid rgba(56,189,248,0.35)",
                          fontSize: 11,
                          color: "#38bdf8",
                          fontFamily: "Inter,sans-serif",
                        }}
                      >
                        🚂 <strong>Scenic Train Empty-Leg Luggage Alert:</strong> Guests board the Kandy→Ella scenic train; chauffeur must transport suitcases by road and meet guests at the arrival train station.
                      </div>
                    )}

                    {/* Real-Time Trip Status Milestone Buttons */}
                    <div style={{ marginTop: 8, display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: G.dm, fontFamily: "Inter,sans-serif" }}>
                        Trip Milestone:
                      </span>
                      {[
                        { id: "ARRIVED_BIA", label: "🛫 Arrived BIA" },
                        { id: "GUEST_PICKED_UP", label: "🤝 Guest Picked Up" },
                        { id: "EN_ROUTE", label: "🐘 En Route" },
                        { id: "COMPLETED", label: "🏁 Tour Completed" },
                      ].map((ms) => {
                        const isCurrent = (tour.tripMilestone || "PENDING") === ms.id;
                        return (
                          <button
                            key={ms.id}
                            type="button"
                            onClick={() => {
                              dbService.updateTripMilestone(tour.bookingRef, ms.id as any, user);
                              setOpToast(`✓ Milestone updated to [${ms.label}] for Booking ${tour.bookingRef}.`);
                            }}
                            style={{
                              padding: "4px 8px",
                              borderRadius: 6,
                              fontSize: 10.5,
                              fontWeight: 700,
                              fontFamily: "Inter,sans-serif",
                              cursor: "pointer",
                              border: isCurrent ? `1px solid ${G.gold}` : `1px solid ${G.gold}33`,
                              background: isCurrent ? G.gold : "transparent",
                              color: isCurrent ? "#050a05" : G.tx,
                            }}
                          >
                            {ms.label}
                          </button>
                        );
                      })}
                    </div>

                    <div style={{ fontSize: 11.5, color: G.dm, marginTop: 3 }}>
                      📍 Destination: <strong>{dest?.n}</strong> · Attractions:{" "}
                      {dayObj?.selectedPlaces.join(" → ") || "Standard Safari"} ·
                      🧭 Driver Batta:{" "}
                      {dayStatus.driverBattaFee > 0
                        ? `+$${dayStatus.driverBattaFee}/night Allowance`
                        : "Lodge Driver Quarters Included"}
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => {
                        dbService.updateDayPartnerStatus(
                          tour.bookingRef,
                          dayStatus.dayNumber,
                          "VEHICLE",
                          "CONFIRMED",
                          undefined,
                          user
                        );
                        setOpToast(
                          `✓ Confirmed Vehicle & Driver Dispatched for ${tour.bookingRef} Day ${dayStatus.dayNumber}.`
                        );
                      }}
                      style={{
                        padding: "9px 14px",
                        borderRadius: 9,
                        border: "1px solid #5edf78",
                        background:
                          dayStatus.vehicleStatus === "CONFIRMED"
                            ? "#5edf78"
                            : "rgba(74,200,98,.16)",
                        color:
                          dayStatus.vehicleStatus === "CONFIRMED"
                            ? "#050a05"
                            : "#5edf78",
                        fontSize: 11,
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      ✓ CONFIRM VEHICLE & DRIVER DISPATCHED
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        dbService.updateDayPartnerStatus(
                          tour.bookingRef,
                          dayStatus.dayNumber,
                          "VEHICLE",
                          "REJECTED",
                          "Vehicle Breakdown / Unavailable - Requesting Admin Backup Jeep",
                          user
                        );
                        setOpToast(
                          `⚠ Reported Breakdown / Unavailable for ${tour.bookingRef} Day ${dayStatus.dayNumber}. Admin Dashboard flagged in red for backup vehicle re-assignment.`
                        );
                      }}
                      style={{
                        padding: "9px 14px",
                        borderRadius: 9,
                        border: "1px solid rgba(231,76,60,.6)",
                        background:
                          dayStatus.vehicleStatus === "REJECTED"
                            ? "#ff7675"
                            : "rgba(231,76,60,.16)",
                        color:
                          dayStatus.vehicleStatus === "REJECTED"
                            ? "#050a05"
                            : "#ff7675",
                        fontSize: 11,
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      ⚠ REPORT BREAKDOWN / REQUEST BACKUP
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  /* ══════════════════════════════════════════════════════════════════════
     WORKSPACE E: OPERATIONS & FLEET MANAGER (/manager/overview, /manager/catalog, /manager/matrix, /manager/bookings, /manager/profile)
  ══════════════════════════════════════════════════════════════════════ */
  if (
    currentRoute.startsWith("/manager") ||
    (user.role === "WEBSITE_MANAGER" &&
      !currentRoute.startsWith("/customer") &&
      !currentRoute.startsWith("/partner"))
  ) {
    return (
      <div
        style={{
          position: "relative",
          zIndex: 20,
          maxWidth: 1180,
          margin: "0 auto",
          padding: "22px 18px 80px",
          fontFamily: "Inter,sans-serif",
        }}
      >
        {renderWorkspaceHeader(
          "Pearlians Operations & Fleet Command",
          "⬡ OPERATIONS ERP · CATALOG, FLEET DISPATCH, ROUTE PRICING & GUEST CARE",
          [
            {
              route: "/manager/overview",
              label: `OPERATIONS OVERVIEW (${rejectedPartnerDays.length} ALERTS)`,
              icon: "📊",
            },
            {
              route: "/manager/catalog",
              label: "PLACES, ATTRACTIONS, HOTELS & FLEET CRUD",
              icon: "🏰",
            },
            {
              route: "/manager/matrix",
              label: "ROUTE PRICING MATRIX SPREADSHEET",
              icon: "🛣️",
            },
            {
              route: "/manager/bookings",
              label: `GUEST BOOKINGS & CONCIERGE (${tours.length})`,
              icon: "🗂️",
            },
            {
              route: "/manager/profile",
              label: "MANAGER PROFILE",
              icon: "⚙️",
            },
          ]
        )}

        {/* /manager/overview */}
        {currentRoute === "/manager/overview" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {/* KPI Cards */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                gap: 14,
              }}
            >
              {[
                {
                  label: "CONFIRMED TOURS",
                  value: tours.filter((t) => t.paymentStatus !== "UNPAID").length,
                  sub: `${tours.length} Total Registered`,
                  color: "#5edf78",
                },
                {
                  label: "PARTNER REJECTION ALERTS",
                  value: rejectedPartnerDays.length,
                  sub: "Requires Urgent Reassignment",
                  color: rejectedPartnerDays.length > 0 ? "#ff7675" : "#5edf78",
                },
                {
                  label: "CONCIERGE MANIFESTS",
                  value: `${
                    tours.filter((t) => t.preArrivalCompleted).length
                  } / ${
                    tours.filter((t) => t.paymentStatus !== "UNPAID").length
                  }`,
                  sub: `${pendingConciergeCount} Awaiting Arrival Details`,
                  color: pendingConciergeCount > 0 ? "#f1c40f" : "#5edf78",
                },
                {
                  label: "MODIFICATION TICKETS",
                  value: tours.flatMap((t) => t.changeRequests || []).length,
                  sub: "Customer Locked Tour Requests",
                  color: G.gold,
                },
              ].map((kpi, idx) => (
                <div
                  key={idx}
                  style={{
                    background: G.glass,
                    border: `1px solid ${G.gold}33`,
                    borderRadius: 14,
                    padding: 16,
                  }}
                >
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      letterSpacing: 1.5,
                      color: G.dm,
                      marginBottom: 6,
                    }}
                  >
                    {kpi.label}
                  </div>
                  <div
                    style={{
                      fontSize: 26,
                      fontWeight: 800,
                      color: kpi.color,
                      fontFamily: "Playfair Display,serif",
                    }}
                  >
                    {kpi.value}
                  </div>
                  <div style={{ fontSize: 11, color: G.dm, marginTop: 4 }}>
                    {kpi.sub}
                  </div>
                </div>
              ))}
            </div>

            {/* Partner Rejection Alerts & 1-Click Reassignments */}
            <div
              style={{
                background: G.glass,
                border:
                  rejectedPartnerDays.length > 0
                    ? `1.5px solid #ff7675`
                    : `1px solid ${G.gold}33`,
                borderRadius: 16,
                padding: 18,
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  letterSpacing: 2,
                  color: rejectedPartnerDays.length > 0 ? "#ff7675" : G.gold,
                  marginBottom: 8,
                }}
              >
                🚨 PARTNER UNAVAILABILITY & REASSIGNMENT QUEUE (ZERO CUSTOMER INTERRUPT)
              </div>
              {rejectedPartnerDays.length === 0 ? (
                <div style={{ fontSize: 12, color: "#5edf78" }}>
                  ✓ All booked hotels and safari vehicles are confirmed. No partner rejections detected!
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {rejectedPartnerDays.map(({ tour, dayStatus }) => {
                    const dest =
                      destinations.find((d) => d.id === dayStatus.destinationId) ||
                      destinations[0];
                    const isHotelRejected = dayStatus.hotelStatus === "REJECTED";
                    const isVehicleRejected = dayStatus.vehicleStatus === "REJECTED";
                    return (
                      <div
                        key={`${tour.bookingRef}_${dayStatus.dayNumber}`}
                        style={{
                          background: "rgba(231,76,60,.12)",
                          border: "1px solid rgba(231,76,60,.4)",
                          borderRadius: 12,
                          padding: 12,
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: 10,
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 800, color: "#ff7675" }}>
                            Booking {tour.bookingRef} · Day {dayStatus.dayNumber} ({dest?.n})
                          </div>
                          <div style={{ fontSize: 11.5, color: G.dm }}>
                            {isHotelRejected &&
                              `⚠️ Hotel Rejected: ${
                                dayStatus.hotelRejectionNote || "Fully booked"
                              }`}
                            {isVehicleRejected &&
                              `⚠️ Vehicle Rejected: ${
                                dayStatus.vehicleRejectionNote || "Fleet breakdown"
                              }`}
                          </div>
                        </div>

                        {/* Reassignment Dropdown */}
                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          {isHotelRejected && (
                            <select
                              id={`reassign_hotel_${tour.bookingRef}_${dayStatus.dayNumber}`}
                              style={{ ...inpStyle, width: 200, background: "#0b140b" }}
                            >
                              {dest?.hotels
                                .filter((h) => h.id !== dayStatus.hotelId)
                                .map((h) => (
                                  <option key={h.id} value={h.id}>
                                    Reassign &rarr; {h.n} (${h.ratePerNight}/n)
                                  </option>
                                ))}
                            </select>
                          )}
                          {isVehicleRejected && (
                            <select
                              id={`reassign_veh_${tour.bookingRef}_${dayStatus.dayNumber}`}
                              style={{ ...inpStyle, width: 200, background: "#0b140b" }}
                            >
                              {transports
                                .filter((t) => t.id !== dayStatus.transportId)
                                .map((t) => (
                                  <option key={String(t.id)} value={String(t.id)}>
                                    Reassign &rarr; {t.n} (${t.ratePerDay}/d)
                                  </option>
                                ))}
                            </select>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (isHotelRejected) {
                                const sel = document.getElementById(
                                  `reassign_hotel_${tour.bookingRef}_${dayStatus.dayNumber}`
                                ) as HTMLSelectElement | null;
                                if (sel?.value) {
                                  dbService.adminReassignDayAsset(
                                    tour.bookingRef,
                                    dayStatus.dayNumber,
                                    "HOTEL",
                                    sel.value,
                                    user
                                  );
                                  setOpToast(
                                    `✓ Reassigned Day ${dayStatus.dayNumber} hotel for ${tour.bookingRef}`
                                  );
                                }
                              }
                              if (isVehicleRejected) {
                                const sel = document.getElementById(
                                  `reassign_veh_${tour.bookingRef}_${dayStatus.dayNumber}`
                                ) as HTMLSelectElement | null;
                                if (sel?.value) {
                                  dbService.adminReassignDayAsset(
                                    tour.bookingRef,
                                    dayStatus.dayNumber,
                                    "VEHICLE",
                                    sel.value,
                                    user
                                  );
                                  setOpToast(
                                    `✓ Reassigned Day ${dayStatus.dayNumber} vehicle for ${tour.bookingRef}`
                                  );
                                }
                              }
                            }}
                            style={{
                              padding: "7px 14px",
                              borderRadius: 8,
                              border: "none",
                              background: "#5edf78",
                              color: "#050a05",
                              fontSize: 11,
                              fontWeight: 800,
                              cursor: "pointer",
                            }}
                          >
                            ✓ DISPATCH BACKUP
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Customer Locked Tour Change Requests */}
            <div
              style={{
                background: G.glass,
                border: `1px solid ${G.gold}33`,
                borderRadius: 16,
                padding: 18,
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  letterSpacing: 2,
                  color: G.gold,
                  marginBottom: 10,
                }}
              >
                📨 GUEST MODIFICATION TICKETS (LOCKED TOURS)
              </div>
              {tours.filter((t) => (t.changeRequests || []).length > 0).length ===
              0 ? (
                <div style={{ fontSize: 12, color: G.dm }}>
                  No open modification tickets. Guests have not reported date or itinerary disputes.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {tours
                    .filter((t) => (t.changeRequests || []).length > 0)
                    .map((t) => (
                      <div
                        key={t.bookingRef}
                        style={{
                          background: `${G.gold}08`,
                          border: `1px solid ${G.gold}28`,
                          borderRadius: 12,
                          padding: 12,
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: 10,
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 800, color: G.gold }}>
                            {t.bookingRef} · {t.customerName} ({t.customerPhone})
                          </div>
                          <div
                            style={{
                              fontSize: 11.5,
                              color: G.tx,
                              marginTop: 3,
                            }}
                          >
                            &ldquo;{t.changeRequests?.[0]?.message}&rdquo;
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: 8 }}>
                          <button
                            type="button"
                            onClick={() => {
                              dbService.setAdminTourLockOverride(
                                t.bookingRef,
                                true,
                                user
                              );
                              setOpToast(
                                `✓ Tour ${t.bookingRef} unlocked for guest editing.`
                              );
                            }}
                            style={{
                              padding: "6px 12px",
                              borderRadius: 7,
                              border: `1px solid ${G.gold}`,
                              background: `${G.gold}22`,
                              color: G.gold,
                              fontSize: 11,
                              fontWeight: 800,
                              cursor: "pointer",
                            }}
                          >
                            🔓 Unlock Tour
                          </button>
                          <a
                            href={`https://wa.me/${t.customerPhone.replace(
                              /[^0-9]/g,
                              ""
                            )}?text=${encodeURIComponent(
                              `Hello ${t.customerName}, regarding your change request for Pearlians Tour ${t.bookingRef}...`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              padding: "6px 12px",
                              borderRadius: 7,
                              background: "#25D366",
                              color: "#fff",
                              fontSize: 11,
                              fontWeight: 800,
                              textDecoration: "none",
                            }}
                          >
                            📱 WhatsApp Guest
                          </a>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* /manager/catalog */}
        {currentRoute === "/manager/catalog" && (
          <div
            style={{
              background: G.glass,
              border: `1px solid ${G.gold}33`,
              borderRadius: 18,
              padding: 20,
            }}
          >
            {/* Catalog SubTabs Switcher */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 10,
                marginBottom: 16,
              }}
            >
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {(
                  [
                    { id: "PLACES", label: "📍 TAB A: PLACES & ROUTE ORDER" },
                    {
                      id: "ATTRACTIONS",
                      label: "🎟️ TAB B: ATTRACTIONS & PACKAGES",
                    },
                    { id: "HOTELS", label: "🏨 TAB C: HOTELS & ROOM SUITES" },
                    {
                      id: "VEHICLES",
                      label: "🚙 TAB D: SAFARI FLEET & CAPACITIES",
                    },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setCatalogSubTab(st.id)}
                    style={{
                      padding: "8px 14px",
                      borderRadius: 9,
                      border:
                        catalogSubTab === st.id
                          ? `1.5px solid ${G.gold}`
                          : `1px solid ${G.gold}22`,
                      background:
                        catalogSubTab === st.id ? `${G.gold}24` : "transparent",
                      color: catalogSubTab === st.id ? G.gold : G.dm,
                      fontSize: 11,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {/* Action Buttons opening Popups */}
              <div>
                {catalogSubTab === "PLACES" && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPlace(null);
                      setActiveCatalogModal("PLACE");
                    }}
                    style={{
                      padding: "8px 16px",
                      borderRadius: 9,
                      border: "none",
                      background: `linear-gradient(135deg, ${G.gold}, ${G.acc})`,
                      color: "#050a05",
                      fontSize: 11.5,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    + Add New Place (Popup)
                  </button>
                )}
                {catalogSubTab === "ATTRACTIONS" && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAttraction(null);
                      setActiveCatalogModal("ATTRACTION");
                    }}
                    style={{
                      padding: "8px 16px",
                      borderRadius: 9,
                      border: "none",
                      background: `linear-gradient(135deg, ${G.gold}, ${G.acc})`,
                      color: "#050a05",
                      fontSize: 11.5,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    + Add Attraction & Packages (Popup)
                  </button>
                )}
                {catalogSubTab === "HOTELS" && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingHotel(null);
                      setActiveCatalogModal("HOTEL");
                    }}
                    style={{
                      padding: "8px 16px",
                      borderRadius: 9,
                      border: "none",
                      background: `linear-gradient(135deg, ${G.gold}, ${G.acc})`,
                      color: "#050a05",
                      fontSize: 11.5,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    + Add Hotel & Room Suites (Popup)
                  </button>
                )}
                {catalogSubTab === "VEHICLES" && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingVehicle(null);
                      setActiveCatalogModal("VEHICLE");
                    }}
                    style={{
                      padding: "8px 16px",
                      borderRadius: 9,
                      border: "none",
                      background: `linear-gradient(135deg, ${G.gold}, ${G.acc})`,
                      color: "#050a05",
                      fontSize: 11.5,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    + Add Fleet Vehicle (Popup)
                  </button>
                )}
              </div>
            </div>

            {/* Tab Content Rendering */}
            {catalogSubTab === "PLACES" && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
                  gap: 12,
                }}
              >
                {destinations.map((d) => (
                  <div
                    key={d.id}
                    style={{
                      background: `${G.gold}08`,
                      border: `1px solid ${G.gold}28`,
                      borderRadius: 14,
                      padding: 14,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: 6,
                        }}
                      >
                        <span
                          style={{
                            fontSize: 15,
                            fontWeight: 800,
                            color: G.gold,
                          }}
                        >
                          {d.e} {d.n}
                        </span>
                        <span
                          style={{
                            padding: "2px 8px",
                            borderRadius: 6,
                            background: `${G.gold}24`,
                            color: G.gold,
                            fontSize: 11,
                            fontWeight: 800,
                          }}
                        >
                          Route #{d.route_order_index}
                        </span>
                      </div>
                      <div
                        style={{
                          fontSize: 11.5,
                          color: G.dm,
                          marginBottom: 8,
                        }}
                      >
                        {d.d}
                      </div>
                      <div style={{ fontSize: 11, color: G.dm }}>
                        🎟️ Entry Fee: ${d.entryTicketFee ?? 35} · ⏱️ Min:{" "}
                        {d.recommendedMinHours ?? 8}h
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPlace(d);
                          setActiveCatalogModal("PLACE");
                        }}
                        style={{
                          flex: 1,
                          padding: "6px 10px",
                          borderRadius: 7,
                          border: `1px solid ${G.gold}66`,
                          background: `${G.gold}18`,
                          color: G.gold,
                          fontSize: 11,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        ✏️ Edit in Popup
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Delete destination ${d.n}?`)) {
                            dbService.deleteDestination(d.id);
                            setOpToast(`✓ Removed ${d.n} from catalog.`);
                          }
                        }}
                        style={{
                          padding: "6px 10px",
                          borderRadius: 7,
                          border: "none",
                          background: "rgba(231,76,60,.2)",
                          color: "#ff7675",
                          fontSize: 11,
                          cursor: "pointer",
                        }}
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {catalogSubTab === "ATTRACTIONS" && (
              <div>
                <div
                  style={{
                    display: "flex",
                    gap: 8,
                    flexWrap: "wrap",
                    marginBottom: 14,
                  }}
                >
                  {destinations.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setSelectedCatalogDestId(d.id)}
                      style={{
                        padding: "6px 12px",
                        borderRadius: 8,
                        border:
                          selectedCatalogDestId === d.id
                            ? `1.5px solid ${G.gold}`
                            : `1px solid ${G.gold}22`,
                        background:
                          selectedCatalogDestId === d.id
                            ? `${G.gold}22`
                            : "transparent",
                        color: selectedCatalogDestId === d.id ? G.gold : G.dm,
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {d.e} {d.n} ({d.attractions?.length || 0})
                    </button>
                  ))}
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
                    gap: 12,
                  }}
                >
                  {(
                    destinations.find((d) => d.id === selectedCatalogDestId)
                      ?.attractions || []
                  ).map((attr) => (
                    <div
                      key={attr.id}
                      style={{
                        background: `${G.gold}08`,
                        border: `1px solid ${G.gold}28`,
                        borderRadius: 14,
                        padding: 14,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontSize: 15,
                            fontWeight: 800,
                            color: G.gold,
                            marginBottom: 4,
                          }}
                        >
                          {attr.emoji} {attr.name}
                        </div>
                        <div
                          style={{
                            fontSize: 11,
                            color: G.dm,
                            marginBottom: 6,
                          }}
                        >
                          {attr.category} · Difficulty:{" "}
                          <strong>{attr.difficulty}</strong>
                        </div>
                        <div
                          style={{
                            fontSize: 11.5,
                            color: G.tx,
                            marginBottom: 8,
                          }}
                        >
                          {attr.description}
                        </div>
                        <div
                          style={{
                            fontSize: 11,
                            color: G.gold,
                            fontWeight: 700,
                          }}
                        >
                          {attr.packages?.length || 0} Selectable Tiers / Packages
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAttraction(attr);
                            setActiveCatalogModal("ATTRACTION");
                          }}
                          style={{
                            flex: 1,
                            padding: "6px 10px",
                            borderRadius: 7,
                            border: `1px solid ${G.gold}66`,
                            background: `${G.gold}18`,
                            color: G.gold,
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          ✏️ Edit Packages in Popup
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            dbService.deleteAttraction(
                              selectedCatalogDestId,
                              attr.id
                            );
                            setOpToast(`✓ Deleted attraction ${attr.name}`);
                          }}
                          style={{
                            padding: "6px 10px",
                            borderRadius: 7,
                            border: "none",
                            background: "rgba(231,76,60,.2)",
                            color: "#ff7675",
                            fontSize: 11,
                            cursor: "pointer",
                          }}
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {catalogSubTab === "HOTELS" && (
              <div>
                <div
                  style={{
                    display: "flex",
                    gap: 8,
                    flexWrap: "wrap",
                    marginBottom: 14,
                  }}
                >
                  {destinations.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setSelectedCatalogDestId(d.id)}
                      style={{
                        padding: "6px 12px",
                        borderRadius: 8,
                        border:
                          selectedCatalogDestId === d.id
                            ? `1.5px solid ${G.gold}`
                            : `1px solid ${G.gold}22`,
                        background:
                          selectedCatalogDestId === d.id
                            ? `${G.gold}22`
                            : "transparent",
                        color: selectedCatalogDestId === d.id ? G.gold : G.dm,
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {d.e} {d.n} ({d.hotels.length})
                    </button>
                  ))}
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
                    gap: 12,
                  }}
                >
                  {(
                    destinations.find((d) => d.id === selectedCatalogDestId)
                      ?.hotels || []
                  ).map((h) => (
                    <div
                      key={h.id}
                      style={{
                        background: `${G.gold}08`,
                        border: `1px solid ${G.gold}28`,
                        borderRadius: 14,
                        padding: 14,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontSize: 15,
                            fontWeight: 800,
                            color: G.gold,
                            marginBottom: 4,
                          }}
                        >
                          {h.e} {h.n}
                        </div>
                        <div
                          style={{
                            fontSize: 11,
                            color: G.dm,
                            marginBottom: 6,
                          }}
                        >
                          {h.tag} · ${h.ratePerNight}/night
                        </div>
                        <div
                          style={{
                            fontSize: 11.5,
                            color: G.tx,
                            marginBottom: 8,
                          }}
                        >
                          {h.d}
                        </div>
                        <div style={{ fontSize: 11, color: G.dm }}>
                          🛏️ {h.roomTypes?.length || 2} Suites · 🚗 Driver
                          Quarters:{" "}
                          {h.hasFreeDriverQuarters !== false
                            ? "✓ Free"
                            : "⚠ +$15 Batta"}
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingHotel(h);
                            setActiveCatalogModal("HOTEL");
                          }}
                          style={{
                            flex: 1,
                            padding: "6px 10px",
                            borderRadius: 7,
                            border: `1px solid ${G.gold}66`,
                            background: `${G.gold}18`,
                            color: G.gold,
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          ✏️ Edit Suites & Beds in Popup
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            dbService.deleteHotel(selectedCatalogDestId, h.id);
                            setOpToast(`✓ Removed hotel ${h.n}`);
                          }}
                          style={{
                            padding: "6px 10px",
                            borderRadius: 7,
                            border: "none",
                            background: "rgba(231,76,60,.2)",
                            color: "#ff7675",
                            fontSize: 11,
                            cursor: "pointer",
                          }}
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {catalogSubTab === "VEHICLES" && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
                  gap: 12,
                }}
              >
                {transports.map((v) => (
                  <div
                    key={String(v.id)}
                    style={{
                      background: `${G.gold}08`,
                      border: `1px solid ${G.gold}28`,
                      borderRadius: 14,
                      padding: 14,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: 15,
                          fontWeight: 800,
                          color: G.gold,
                          marginBottom: 4,
                        }}
                      >
                        {v.e} {v.n}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: G.dm,
                          marginBottom: 6,
                        }}
                      >
                        👥 {v.maxSeats} Passenger Seats · 🧳 {v.maxSuitcases}{" "}
                        Suitcases · 🎒 {v.maxCabinBags} Cabin
                      </div>
                      <div
                        style={{
                          fontSize: 11.5,
                          color: G.tx,
                          marginBottom: 8,
                        }}
                      >
                        {v.d}
                      </div>
                      <div style={{ fontSize: 11, color: G.dm }}>
                        💰 Day Rate: ${v.ratePerDay}/day · 🚙 Units:{" "}
                        {v.totalFleetInventory ?? 5}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingVehicle(v);
                          setActiveCatalogModal("VEHICLE");
                        }}
                        style={{
                          flex: 1,
                          padding: "6px 10px",
                          borderRadius: 7,
                          border: `1px solid ${G.gold}66`,
                          background: `${G.gold}18`,
                          color: G.gold,
                          fontSize: 11,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        ✏️ Edit Vehicle in Popup
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          dbService.deleteVehicle(String(v.id));
                          setOpToast(`✓ Removed vehicle ${v.n}`);
                        }}
                        style={{
                          padding: "6px 10px",
                          borderRadius: 7,
                          border: "none",
                          background: "rgba(231,76,60,.2)",
                          color: "#ff7675",
                          fontSize: 11,
                          cursor: "pointer",
                        }}
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* /manager/matrix */}
        {currentRoute === "/manager/matrix" && (
          <RouteMatrixEditor currentUser={user} palette={G} />
        )}

        {/* /manager/bookings */}
        {currentRoute === "/manager/bookings" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {tours.map((b) => {
              const isLocked = b.status === "PAID_LOCKED" && !b.unlockedByAdmin;
              return (
                <div
                  key={b.bookingRef}
                  style={{
                    background: G.glass,
                    border: `1px solid ${G.gold}33`,
                    borderRadius: 18,
                    padding: 18,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 10,
                      marginBottom: 10,
                    }}
                  >
                    <div>
                      <span
                        style={{
                          fontSize: 15,
                          fontWeight: 800,
                          color: G.gold,
                          marginRight: 10,
                        }}
                      >
                        {b.bookingRef}
                      </span>
                      <span style={{ fontSize: 11.5, fontWeight: 700 }}>
                        {b.customerName} ({b.customerEmail} · {b.customerPhone})
                      </span>
                      <div
                        style={{ fontSize: 11.5, color: G.dm, marginTop: 4 }}
                      >
                        🗓️ {b.startDate} &rarr; {b.endDate} · 👥{" "}
                        {b.tourState.adults} Adults, {b.tourState.kids} Kids ·
                        ✈️ Inbound: {b.arrivalFlightNumber || "UL 504"}
                      </div>
                      <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                        <span
                          style={{
                            padding: "2px 7px",
                            borderRadius: 5,
                            fontSize: 11,
                            fontWeight: 800,
                            background: b.preArrivalCompleted
                              ? "rgba(74,200,98,.2)"
                              : "rgba(241,196,15,.2)",
                            color: b.preArrivalCompleted
                              ? "#5edf78"
                              : "#f1c40f",
                          }}
                        >
                          {b.preArrivalCompleted
                            ? "✓ Concierge Manifest In"
                            : "⚠️ Concierge Pending"}
                        </span>
                        <span
                          style={{
                            padding: "2px 7px",
                            borderRadius: 5,
                            fontSize: 11,
                            fontWeight: 800,
                            background: `${G.gold}24`,
                            color: G.gold,
                          }}
                        >
                          {b.paymentStatus} (${b.amountPaidUsd} Paid)
                        </span>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <select
                        value={b.status}
                        onChange={(e) =>
                          dbService.updateTourLifecycleStatus(
                            b.bookingRef,
                            e.target.value as TourStatus,
                            user
                          )
                        }
                        style={{
                          ...inpStyle,
                          width: 145,
                          background: "#0b140b",
                        }}
                      >
                        <option value="DRAFT">Status: DRAFT</option>
                        <option value="PAID_LOCKED">Status: LOCKED</option>
                        <option value="COMPLETED">Status: COMPLETED</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => {
                          dbService.setAdminTourLockOverride(
                            b.bookingRef,
                            isLocked,
                            user
                          );
                          setOpToast(
                            `${b.bookingRef} is now ${
                              isLocked ? "UNLOCKED for editing" : "LOCKED"
                            }.`
                          );
                        }}
                        style={{
                          padding: "7px 12px",
                          borderRadius: 8,
                          border: `1px solid ${G.gold}`,
                          background: isLocked
                            ? "rgba(241,196,15,.18)"
                            : "rgba(74,200,98,.18)",
                          color: isLocked ? "#f1c40f" : "#5edf78",
                          fontSize: 11,
                          fontWeight: 800,
                          cursor: "pointer",
                        }}
                      >
                        {isLocked ? "🔓 UNLOCK" : "🔒 RELOCK"}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onLoadTourIntoOrganizer(b.tourState);
                          navigate("/");
                        }}
                        style={{
                          padding: "7px 12px",
                          borderRadius: 8,
                          border: `1px solid ${G.gold}55`,
                          background: `${G.gold}16`,
                          color: G.gold,
                          fontSize: 11,
                          fontWeight: 800,
                          cursor: "pointer",
                        }}
                      >
                        🎠 CAROUSEL
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenVoucherForTour(b)}
                        style={{
                          padding: "7px 12px",
                          borderRadius: 8,
                          border: "none",
                          background: G.gold,
                          color: "#050a05",
                          fontSize: 11,
                          fontWeight: 800,
                          cursor: "pointer",
                        }}
                      >
                        🎫 VOUCHER
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* /manager/profile */}
        {currentRoute === "/manager/profile" && (
          <SelfServiceProfileView onThemeModeChange={onThemeModeChange} />
        )}

        {/* Universal Catalog Modals for Website Manager */}
        {activeCatalogModal === "PLACE" && (
          <PlaceModal
            place={editingPlace}
            destinations={destinations}
            currentUser={user}
            palette={G}
            onClose={() => setActiveCatalogModal("NONE")}
            onSaved={(next) => {
              setOpToast(`✓ Destination place saved to catalog!`);
            }}
          />
        )}
        {activeCatalogModal === "ATTRACTION" && (
          <AttractionModal
            attraction={editingAttraction}
            destinations={destinations}
            defaultDestId={selectedCatalogDestId}
            currentUser={user}
            palette={G}
            onClose={() => setActiveCatalogModal("NONE")}
            onSaved={(next) => {
              setOpToast(`✓ Attraction & activity packages saved!`);
            }}
          />
        )}
        {activeCatalogModal === "HOTEL" && (
          <HotelModal
            hotel={editingHotel}
            destinations={destinations}
            defaultDestId={selectedCatalogDestId}
            currentUser={user}
            palette={G}
            onClose={() => setActiveCatalogModal("NONE")}
            onSaved={(next) => {
              setOpToast(`✓ Hotel suite inventory & bed capacities saved!`);
            }}
          />
        )}
        {activeCatalogModal === "VEHICLE" && (
          <VehicleModal
            vehicle={editingVehicle}
            transports={transports}
            currentUser={user}
            palette={G}
            onClose={() => setActiveCatalogModal("NONE")}
            onSaved={(next) => {
              setOpToast(`✓ Safari fleet vehicle saved!`);
            }}
          />
        )}
      </div>
    );
  }

  /* ══════════════════════════════════════════════════════════════════════
     WORKSPACE D: ADMIN COMMAND CENTER (/admin/overview, /admin/bookings, /admin/catalog, /admin/users, /admin/profile)
  ══════════════════════════════════════════════════════════════════════ */

  return (
    <div
      style={{
        position: "relative",
        zIndex: 20,
        maxWidth: 1180,
        margin: "0 auto",
        padding: "22px 18px 80px",
        fontFamily: "Inter,sans-serif",
      }}
    >
      {renderWorkspaceHeader(
        "Pearlians Master Admin Command Center",
        "⬡ BACK-OFFICE ERP · CATALOG, BOOKINGS, USER DIRECTORY & AUDIT TRAIL",
        [
          {
            route: "/admin/overview",
            label: `ERP OVERVIEW & AUDIT LOGS (${rejectedPartnerDays.length} ALERTS)`,
            icon: "📊",
          },
          {
            route: "/admin/bookings",
            label: `MASTER BOOKINGS & LOCKS (${tours.length})`,
            icon: "🗂️",
          },
          {
            route: "/admin/catalog",
            label: "PLACES, HOTELS & FLEET CRUD",
            icon: "🏰",
          },
          {
            route: "/admin/users",
            label: `USER ACCOUNTS & ACCESS (${dbService.getUsers().length})`,
            icon: "👥",
          },
          {
            route: "/admin/profile",
            label: "ADMIN PROFILE",
            icon: "⚙️",
          },
        ]
      )}

      {/* TAB 1: /admin/overview (KPIs, Partner Rejection Re-Assignment, Reviews & Audit Trail) */}
      {currentRoute === "/admin/overview" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {/* KPI Cards */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
              gap: 14,
            }}
          >
            {[
              {
                label: "COLLECTED REVENUE (USD)",
                value: `$${totalRevenueUsd.toLocaleString()}`,
                sub: `${tours.length} Total Bookings`,
                color: "#5edf78",
              },
              {
                label: "PARTNER REJECTION ALERTS",
                value: rejectedPartnerDays.length,
                sub:
                  rejectedPartnerDays.length > 0
                    ? "Requires Backup Re-assignment"
                    : "All Partners Operational",
                color: rejectedPartnerDays.length > 0 ? "#ff7675" : G.gold,
              },
              {
                label: "PENDING PARTNER APPROVALS",
                value: pendingUsersCount,
                sub: "Verify in /admin/users",
                color: pendingUsersCount > 0 ? "#f1c40f" : G.gold,
              },
              {
                label: "AUDIT TRAIL EVENTS",
                value: auditLogs.length,
                sub: "Immutable Activity Log",
                color: G.gold,
              },
            ].map((k, idx) => (
              <div
                key={idx}
                style={{
                  background: G.glass,
                  border: `1px solid ${G.gold}2e`,
                  borderRadius: 16,
                  padding: 18,
                }}
              >
                <div style={labelStyle}>{k.label}</div>
                <div
                  style={{
                    fontSize: 26,
                    fontWeight: 800,
                    color: k.color,
                    margin: "4px 0",
                  }}
                >
                  {k.value}
                </div>
                <div style={{ fontSize: 11.5, color: G.dm }}>{k.sub}</div>
              </div>
            ))}
          </div>

          {/* Module 4: Financial Payouts & Net Pearlians Profit Margin Tracker */}
          <div
            style={{
              background: `linear-gradient(135deg, ${G.gold}14, ${G.acc}0d)`,
              border: `1.5px solid ${G.gold}55`,
              borderRadius: 18,
              padding: "16px 20px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 16,
              fontFamily: "Inter,sans-serif",
            }}
          >
            <div>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 2, color: G.gold, marginBottom: 4 }}>
                💰 SUPPLIER DISBURSEMENTS &amp; NET PEARLIANS PROFIT MARGIN TRACKER
              </div>
              <div style={{ fontSize: 12, color: G.tx, lineHeight: 1.5 }}>
                Gross Invoiced: <strong>${supplierFinancials.customerTotal.toLocaleString()}</strong> ·
                Supplier Payouts (Hotels + Vehicles + Wildlife Entry): <strong>${supplierFinancials.supplierPayouts.toLocaleString()}</strong>
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: G.dm }}>NET PEARLIANS PROFIT</div>
              <div style={{ fontSize: 24, fontWeight: 800, color: "#2ecc71" }}>
                ${supplierFinancials.netProfit.toLocaleString()} ({supplierFinancials.marginPct}% Margin)
              </div>
            </div>
          </div>

          {/* Module 4: 30-Day Sri Lanka Railway Ticket Reminder Queue */}
          <div
            style={{
              background: railwayTicketReminders.length > 0 ? "rgba(56,189,248,0.11)" : G.glass,
              border: railwayTicketReminders.length > 0 ? "1.5px solid #38bdf8" : `1px solid ${G.gold}28`,
              borderRadius: 18,
              padding: 18,
              fontFamily: "Inter,sans-serif",
            }}
          >
            <div
              style={{
                fontSize: 11.5,
                fontWeight: 800,
                letterSpacing: 2,
                color: railwayTicketReminders.length > 0 ? "#38bdf8" : G.gold,
                marginBottom: 8,
              }}
            >
              🚂 30-DAY SCENIC RAILWAY TICKET REMINDER QUEUE ({railwayTicketReminders.length} ACTION ITEMS)
            </div>
            {railwayTicketReminders.length === 0 ? (
              <div style={{ fontSize: 11.5, color: G.dm }}>
                ✓ No scenic train legs requiring seat booking today. Sri Lanka Railways opens ticket reservations exactly 30 days prior at 07:00 AM Sri Lanka Time. Any confirmed booking containing a train leg will be flagged here 31 days in advance.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {railwayTicketReminders.map((rem, ri) => (
                  <div
                    key={ri}
                    style={{
                      padding: "10px 14px",
                      borderRadius: 10,
                      background: "rgba(0,0,0,0.35)",
                      border: "1px solid #38bdf8",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 10,
                    }}
                  >
                    <div>
                      <strong style={{ color: "#38bdf8" }}>
                        Day {rem.dayNumber} ({rem.travelDate}): Booking #{rem.booking.bookingRef} - {rem.booking.customerName}
                      </strong>
                      <div style={{ fontSize: 11, color: G.tx, marginTop: 2 }}>
                        Action: Book Kandy→Ella reserved 1st-Class AC observation saloon seats ({rem.booking.tourState.adults + rem.booking.tourState.kids} pax)
                      </div>
                    </div>
                    <span
                      style={{
                        padding: "4px 9px",
                        borderRadius: 6,
                        background: rem.daysRemaining <= 31 ? "rgba(231,76,60,0.2)" : "rgba(56,189,248,0.2)",
                        color: rem.daysRemaining <= 31 ? "#ff7675" : "#38bdf8",
                        fontWeight: 800,
                        fontSize: 11,
                      }}
                    >
                      {rem.daysRemaining <= 31 ? "⚠️ BOOK TOMORROW MORNING" : `⏳ ${rem.daysRemaining} Days to Window`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Audit Point 5: Partner Rejection & Admin Re-Assignment Workflow */}
          <div
            style={{
              background:
                rejectedPartnerDays.length > 0
                  ? "rgba(231,76,60,.11)"
                  : G.glass,
              border:
                rejectedPartnerDays.length > 0
                  ? "1.5px solid #ff7675"
                  : `1px solid ${G.gold}28`,
              borderRadius: 18,
              padding: 18,
            }}
          >
            <div
              style={{
                fontSize: 11.5,
                fontWeight: 800,
                letterSpacing: 2,
                color: rejectedPartnerDays.length > 0 ? "#ff7675" : G.gold,
                marginBottom: 8,
              }}
            >
              🚨 PARTNER UNAVAILABILITY & BACKUP RE-ASSIGNMENT QUEUE (
              {rejectedPartnerDays.length})
            </div>
            {rejectedPartnerDays.length === 0 ? (
              <div style={{ fontSize: 11.5, color: G.dm }}>
                ✓ Zero partner breakdowns or room unavailability flags. If a
                Hotel or Vehicle Partner clicks &ldquo;Report Unavailable /
                Breakdown&rdquo;, the booking appears here in red for 1-click
                backup re-assignment.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {rejectedPartnerDays.map(({ tour, dayStatus }) => (
                  <div
                    key={`${tour.bookingRef}-${dayStatus.dayNumber}`}
                    style={{
                      padding: 12,
                      borderRadius: 12,
                      background: "rgba(0,0,0,.35)",
                      border: "1px solid #ff7675",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 10,
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          color: "#ff7675",
                        }}
                      >
                        ⚠️ {tour.bookingRef} - Day {dayStatus.dayNumber} (
                        {dayStatus.dayDate}) · Guest: {tour.customerName}
                      </div>
                      <div style={{ fontSize: 11.5, color: G.tx, marginTop: 2 }}>
                        {dayStatus.hotelStatus === "REJECTED" &&
                          `🏨 Hotel Rejected: ${dayStatus.hotelRejectionNote} `}
                        {dayStatus.vehicleStatus === "REJECTED" &&
                          `🚙 Vehicle Rejected: ${dayStatus.vehicleRejectionNote}`}
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {dayStatus.hotelStatus === "REJECTED" && (
                        <select
                          value={dayStatus.hotelId}
                          onChange={(e) => {
                            dbService.adminReassignDayAsset(
                              tour.bookingRef,
                              dayStatus.dayNumber,
                              "HOTEL",
                              e.target.value,
                              user
                            );
                            setOpToast(
                              `✓ Reassigned backup hotel for ${tour.bookingRef} Day ${dayStatus.dayNumber}.`
                            );
                          }}
                          style={{ ...inpStyle, width: 220, background: "#0b140b" }}
                        >
                          {allHotelsFlat.map((h) => (
                            <option key={h.id} value={h.id}>
                              Reassign Hotel → {h.n}
                            </option>
                          ))}
                        </select>
                      )}

                      {dayStatus.vehicleStatus === "REJECTED" && (
                        <select
                          value={dayStatus.transportId}
                          onChange={(e) => {
                            dbService.adminReassignDayAsset(
                              tour.bookingRef,
                              dayStatus.dayNumber,
                              "VEHICLE",
                              e.target.value,
                              user
                            );
                            setOpToast(
                              `✓ Reassigned backup vehicle for ${tour.bookingRef} Day ${dayStatus.dayNumber}.`
                            );
                          }}
                          style={{ ...inpStyle, width: 220, background: "#0b140b" }}
                        >
                          {transports.map((v) => (
                            <option key={String(v.id)} value={String(v.id)}>
                              Reassign Vehicle → {v.n}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Audit Point 7: Immutable Audit Trail / Activity Log */}
          <div
            style={{
              background: G.glass,
              border: `1px solid ${G.gold}2e`,
              borderRadius: 18,
              padding: 18,
            }}
          >
            <div
              style={{
                fontSize: 11.5,
                fontWeight: 800,
                letterSpacing: 2,
                color: G.gold,
                marginBottom: 10,
              }}
            >
              📜 LIVE AUDIT TRAIL / OPERATIONAL ACTIVITY LOG (audit_logs)
            </div>
            <div
              style={{
                maxHeight: 320,
                overflowY: "auto",
                display: "flex",
                flexDirection: "column",
                gap: 7,
              }}
            >
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  style={{
                    padding: "9px 12px",
                    borderRadius: 10,
                    background: `${G.gold}06`,
                    border: `1px solid ${G.gold}1a`,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 8,
                    fontSize: 11.5,
                  }}
                >
                  <div>
                    <span
                      style={{
                        padding: "2px 7px",
                        borderRadius: 5,
                        background: `${G.gold}22`,
                        color: G.gold,
                        fontWeight: 800,
                        fontSize: 11,
                        marginRight: 8,
                      }}
                    >
                      [{log.actionType}]
                    </span>
                    <span style={{ color: G.tx }}>{log.description}</span>
                  </div>
                  <div style={{ fontSize: 11, color: G.dm }}>
                    👤 {log.actorName} ({log.actorRole}) · 🕒{" "}
                    {log.createdAt.replace("T", " ").slice(0, 19)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: /admin/bookings (Master Bookings, Lock Overrides & Partner Reassignment) */}
      {currentRoute === "/admin/bookings" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {tours.map((b) => {
            const isLocked = b.status === "PAID_LOCKED" && !b.unlockedByAdmin;
            return (
              <div
                key={b.bookingRef}
                style={{
                  background: G.glass,
                  border: `1px solid ${G.gold}33`,
                  borderRadius: 18,
                  padding: 18,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 10,
                    marginBottom: 10,
                  }}
                >
                  <div>
                    <span
                      style={{
                        fontSize: 14,
                        fontWeight: 800,
                        color: G.gold,
                        marginRight: 10,
                      }}
                    >
                      {b.bookingRef}
                    </span>
                    <span style={{ fontSize: 11, fontWeight: 700 }}>
                      {b.customerName} ({b.customerEmail} · {b.customerPhone})
                    </span>
                    <div style={{ fontSize: 11.5, color: G.dm, marginTop: 3 }}>
                      🛂 Nationality: {b.customerNationality || "N/A"} · Passport:{" "}
                      {b.customerPassportOrNic || "N/A"} · 🥗 Dietary:{" "}
                      {b.customerDietaryPref || "None"} · 💰 Paid ${b.amountPaidUsd}{" "}
                      / Total ${b.estimatedTotalUsd} ({b.paymentStatus})
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <select
                      value={b.status}
                      onChange={(e) =>
                        dbService.updateTourLifecycleStatus(
                          b.bookingRef,
                          e.target.value as TourStatus,
                          user
                        )
                      }
                      style={{ ...inpStyle, width: 150, background: "#0b140b" }}
                    >
                      <option value="DRAFT">Status: DRAFT</option>
                      <option value="PAID_LOCKED">Status: PAID_LOCKED</option>
                      <option value="COMPLETED">Status: COMPLETED</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => {
                        dbService.setAdminTourLockOverride(
                          b.bookingRef,
                          isLocked,
                          user
                        );
                        setOpToast(
                          `${b.bookingRef} is now ${
                            isLocked ? "UNLOCKED for editing" : "LOCKED"
                          }.`
                        );
                      }}
                      style={{
                        padding: "7px 12px",
                        borderRadius: 8,
                        border: `1px solid ${G.gold}`,
                        background: isLocked
                          ? "rgba(241,196,15,.18)"
                          : "rgba(74,200,98,.18)",
                        color: isLocked ? "#f1c40f" : "#5edf78",
                        fontSize: 11,
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      {isLocked
                        ? "🔓 UNLOCK FOR CUSTOMER EDIT"
                        : "🔒 RELOCK ITINERARY"}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onLoadTourIntoOrganizer(b.tourState);
                        navigate("/");
                      }}
                      style={{
                        padding: "7px 12px",
                        borderRadius: 8,
                        border: `1px solid ${G.gold}55`,
                        background: `${G.gold}16`,
                        color: G.gold,
                        fontSize: 11,
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      🎠 LOAD IN 3D CAROUSEL
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenVoucherForTour(b)}
                      style={{
                        padding: "7px 12px",
                        borderRadius: 8,
                        border: "none",
                        background: G.gold,
                        color: "#050a05",
                        fontSize: 11,
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      🎫 QR VOUCHER
                    </button>
                  </div>
                </div>

                {b.review && (
                  <div
                    style={{
                      marginTop: 8,
                      padding: "8px 12px",
                      borderRadius: 9,
                      background: "rgba(74,200,98,.1)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: 11.5,
                    }}
                  >
                    <span>
                      ⭐ Customer Review ({b.review.rating}★): &ldquo;
                      {b.review.comment}&rdquo;
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        dbService.adminApproveReview(
                          b.bookingRef,
                          !b.review?.approved,
                          user
                        )
                      }
                      style={{
                        padding: "4px 10px",
                        borderRadius: 6,
                        border: "1px solid #5edf78",
                        background: b.review.approved
                          ? "#5edf78"
                          : "transparent",
                        color: b.review.approved ? "#050a05" : "#5edf78",
                        fontSize: 11,
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      {b.review.approved
                        ? "✓ FEATURED ON HOMEPAGE"
                        : "APPROVE REVIEW"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: /admin/catalog (Destinations, Hotels & Fleet CRUD) */}
      {currentRoute === "/admin/catalog" && (
        <div
          style={{
            background: G.glass,
            border: `1px solid ${G.gold}33`,
            borderRadius: 18,
            padding: 20,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
              marginBottom: 16,
            }}
          >
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {(
                [
                  { id: "PLACES", label: "📍 TAB A: DESTINATIONS & PLACES" },
                  {
                    id: "ATTRACTIONS",
                    label: "🎟️ TAB B: ATTRACTIONS & PACKAGES",
                  },
                  { id: "HOTELS", label: "🏨 TAB C: HOTELS, ROOMS & BATTA" },
                  { id: "VEHICLES", label: "🚙 TAB D: SAFARI FLEET & RATES" },
                  { id: "MATRIX", label: "🛣️ TAB E: ROUTE PRICING MATRIX" },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setCatalogSubTab(st.id)}
                  style={{
                    padding: "8px 14px",
                    borderRadius: 9,
                    border:
                      catalogSubTab === st.id
                        ? `1.5px solid ${G.gold}`
                        : `1px solid ${G.gold}22`,
                    background:
                      catalogSubTab === st.id ? `${G.gold}24` : "transparent",
                    color: catalogSubTab === st.id ? G.gold : G.dm,
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {/* Action Buttons Opening Popups */}
            <div>
              {catalogSubTab === "PLACES" && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingPlace(null);
                    setActiveCatalogModal("PLACE");
                  }}
                  style={{
                    padding: "8px 16px",
                    borderRadius: 9,
                    border: "none",
                    background: `linear-gradient(135deg, ${G.gold}, ${G.acc})`,
                    color: "#050a05",
                    fontSize: 11.5,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  + Add New Place (Popup)
                </button>
              )}
              {catalogSubTab === "ATTRACTIONS" && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingAttraction(null);
                    setActiveCatalogModal("ATTRACTION");
                  }}
                  style={{
                    padding: "8px 16px",
                    borderRadius: 9,
                    border: "none",
                    background: `linear-gradient(135deg, ${G.gold}, ${G.acc})`,
                    color: "#050a05",
                    fontSize: 11.5,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  + Add Attraction & Packages (Popup)
                </button>
              )}
              {catalogSubTab === "HOTELS" && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingHotel(null);
                    setActiveCatalogModal("HOTEL");
                  }}
                  style={{
                    padding: "8px 16px",
                    borderRadius: 9,
                    border: "none",
                    background: `linear-gradient(135deg, ${G.gold}, ${G.acc})`,
                    color: "#050a05",
                    fontSize: 11.5,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  + Add Hotel & Room Suites (Popup)
                </button>
              )}
              {catalogSubTab === "VEHICLES" && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingVehicle(null);
                    setActiveCatalogModal("VEHICLE");
                  }}
                  style={{
                    padding: "8px 16px",
                    borderRadius: 9,
                    border: "none",
                    background: `linear-gradient(135deg, ${G.gold}, ${G.acc})`,
                    color: "#050a05",
                    fontSize: 11.5,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  + Add Fleet Vehicle (Popup)
                </button>
              )}
            </div>
          </div>

          {catalogSubTab === "PLACES" && (
            <div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
                {destinations.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setEditDest(d);
                      setPlacesInput(d.recommendedPlaces.join(", "));
                    }}
                    style={{
                      padding: "7px 12px",
                      borderRadius: 8,
                      border:
                        editDest.id === d.id
                          ? `1.5px solid ${G.gold}`
                          : `1px solid ${G.gold}22`,
                      background:
                        editDest.id === d.id ? `${G.gold}22` : "transparent",
                      color: editDest.id === d.id ? G.gold : G.tx,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {d.e} {d.n}
                  </button>
                ))}
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                  gap: 10,
                  marginBottom: 12,
                }}
              >
                <div>
                  <label style={labelStyle}>DESTINATION NAME</label>
                  <input
                    value={editDest.n}
                    onChange={(e) =>
                      setEditDest({ ...editDest, n: e.target.value })
                    }
                    style={inpStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>TAGLINE</label>
                  <input
                    value={editDest.tag}
                    onChange={(e) =>
                      setEditDest({ ...editDest, tag: e.target.value })
                    }
                    style={inpStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>PARK ENTRY FEE ($ USD)</label>
                  <input
                    type="number"
                    value={editDest.entryTicketFee ?? 35}
                    onChange={(e) =>
                      setEditDest({
                        ...editDest,
                        entryTicketFee: Number(e.target.value),
                      })
                    }
                    style={inpStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>RECOMMENDED ATTRACTIONS (COMMA-SEP)</label>
                  <input
                    value={placesInput}
                    onChange={(e) => setPlacesInput(e.target.value)}
                    style={inpStyle}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  dbService.saveDestination(
                    {
                      ...editDest,
                      recommendedPlaces: placesInput
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    },
                    user
                  );
                  setOpToast(`✓ Saved destination ${editDest.n} to catalog.`);
                }}
                style={{
                  padding: "10px 18px",
                  borderRadius: 9,
                  border: "none",
                  background: G.gold,
                  color: "#050a05",
                  fontSize: 11,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                💾 SAVE DESTINATION CHANGES
              </button>
            </div>
          )}

          {catalogSubTab === "HOTELS" && (
            <div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
                {destinations.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setSelectedHotelDestId(d.id);
                      if (d.hotels[0]) setEditHotel(d.hotels[0]);
                    }}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 8,
                      border:
                        selectedHotelDestId === d.id
                          ? `1.5px solid ${G.gold}`
                          : `1px solid ${G.gold}22`,
                      background:
                        selectedHotelDestId === d.id
                          ? `${G.gold}22`
                          : "transparent",
                      color: selectedHotelDestId === d.id ? G.gold : G.dm,
                      fontSize: 11,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    {d.e} {d.n}
                  </button>
                ))}
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
                {currentAdminHotelDest?.hotels.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setEditHotel(h)}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 8,
                      border:
                        editHotel.id === h.id
                          ? `1px solid ${G.acc}`
                          : `1px solid ${G.gold}22`,
                      background:
                        editHotel.id === h.id ? `${G.acc}24` : "transparent",
                      color: G.tx,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {h.e} {h.n} (${h.ratePerNight}/night)
                  </button>
                ))}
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
                  <label style={labelStyle}>HOTEL NAME</label>
                  <input
                    value={editHotel.n}
                    onChange={(e) =>
                      setEditHotel({ ...editHotel, n: e.target.value })
                    }
                    style={inpStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>RATE PER NIGHT ($ USD)</label>
                  <input
                    type="number"
                    value={editHotel.ratePerNight}
                    onChange={(e) => {
                      const r = Number(e.target.value);
                      setEditHotel({
                        ...editHotel,
                        ratePerNight: r,
                        priceLabel: `$${r}/night`,
                      });
                    }}
                    style={inpStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>TOTAL ROOM INVENTORY</label>
                  <input
                    type="number"
                    value={editHotel.totalRoomInventory ?? 8}
                    onChange={(e) =>
                      setEditHotel({
                        ...editHotel,
                        totalRoomInventory: Number(e.target.value),
                      })
                    }
                    style={inpStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>DRIVER QUARTERS (BATTA RULE)</label>
                  <select
                    value={
                      editHotel.hasFreeDriverQuarters !== false ? "YES" : "NO"
                    }
                    onChange={(e) =>
                      setEditHotel({
                        ...editHotel,
                        hasFreeDriverQuarters: e.target.value === "YES",
                      })
                    }
                    style={{ ...inpStyle, background: "#0b140b" }}
                  >
                    <option value="YES">
                      ✓ Free Driver Quarters ($0 Batta)
                    </option>
                    <option value="NO">
                      ⚠ No Driver Quarters (+$15/night Batta)
                    </option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  dbService.saveHotel(selectedHotelDestId, editHotel, user);
                  setOpToast(`✓ Saved hotel ${editHotel.n} pricing & inventory.`);
                }}
                style={{
                  padding: "10px 18px",
                  borderRadius: 9,
                  border: "none",
                  background: G.gold,
                  color: "#050a05",
                  fontSize: 11,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                💾 SAVE HOTEL & DINING CONFIGURATION
              </button>
            </div>
          )}

          {catalogSubTab === "VEHICLES" && (
            <div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
                {transports.map((v) => (
                  <button
                    key={String(v.id)}
                    type="button"
                    onClick={() => setEditVehicle(v)}
                    style={{
                      padding: "7px 12px",
                      borderRadius: 8,
                      border:
                        editVehicle.id === v.id
                          ? `1.5px solid ${G.gold}`
                          : `1px solid ${G.gold}22`,
                      background:
                        editVehicle.id === v.id ? `${G.gold}22` : "transparent",
                      color: editVehicle.id === v.id ? G.gold : G.tx,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {v.e} {v.n} (${v.ratePerDay}/day)
                  </button>
                ))}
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
                  <label style={labelStyle}>VEHICLE NAME</label>
                  <input
                    value={editVehicle.n}
                    onChange={(e) =>
                      setEditVehicle({ ...editVehicle, n: e.target.value })
                    }
                    style={inpStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>RATE PER DAY ($ USD)</label>
                  <input
                    type="number"
                    value={editVehicle.ratePerDay}
                    onChange={(e) => {
                      const r = Number(e.target.value);
                      setEditVehicle({
                        ...editVehicle,
                        ratePerDay: r,
                        priceLabel: `$${r}/day`,
                      });
                    }}
                    style={inpStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>MAX PASSENGER CAPACITY</label>
                  <input
                    type="number"
                    value={editVehicle.maxPax}
                    onChange={(e) =>
                      setEditVehicle({
                        ...editVehicle,
                        maxPax: Number(e.target.value),
                      })
                    }
                    style={inpStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>TOTAL FLEET INVENTORY</label>
                  <input
                    type="number"
                    value={editVehicle.totalFleetInventory ?? 5}
                    onChange={(e) =>
                      setEditVehicle({
                        ...editVehicle,
                        totalFleetInventory: Number(e.target.value),
                      })
                    }
                    style={inpStyle}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  dbService.saveVehicle(editVehicle, user);
                  setOpToast(`✓ Saved vehicle ${editVehicle.n} rate & fleet.`);
                }}
                style={{
                  padding: "10px 18px",
                  borderRadius: 9,
                  border: "none",
                  background: G.gold,
                  color: "#050a05",
                  fontSize: 11,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                💾 SAVE FLEET VEHICLE CONFIGURATION
              </button>
            </div>
          )}

          {catalogSubTab === "ATTRACTIONS" && (
            <div>
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                  marginBottom: 14,
                }}
              >
                {destinations.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelectedCatalogDestId(d.id)}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 8,
                      border:
                        selectedCatalogDestId === d.id
                          ? `1.5px solid ${G.gold}`
                          : `1px solid ${G.gold}22`,
                      background:
                        selectedCatalogDestId === d.id
                          ? `${G.gold}22`
                          : "transparent",
                      color: selectedCatalogDestId === d.id ? G.gold : G.dm,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {d.e} {d.n} ({d.attractions?.length || 0})
                  </button>
                ))}
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
                  gap: 12,
                }}
              >
                {(
                  destinations.find((d) => d.id === selectedCatalogDestId)
                    ?.attractions || []
                ).map((attr) => (
                  <div
                    key={attr.id}
                    style={{
                      background: `${G.gold}08`,
                      border: `1px solid ${G.gold}28`,
                      borderRadius: 14,
                      padding: 14,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: 15,
                          fontWeight: 800,
                          color: G.gold,
                          marginBottom: 4,
                        }}
                      >
                        {attr.emoji} {attr.name}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: G.dm,
                          marginBottom: 6,
                        }}
                      >
                        {attr.category} · Difficulty:{" "}
                        <strong>{attr.difficulty}</strong>
                      </div>
                      <div
                        style={{
                          fontSize: 11.5,
                          color: G.tx,
                          marginBottom: 8,
                        }}
                      >
                        {attr.description}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: G.gold,
                          fontWeight: 700,
                        }}
                      >
                        {attr.packages?.length || 0} Selectable Tiers / Packages
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAttraction(attr);
                          setActiveCatalogModal("ATTRACTION");
                        }}
                        style={{
                          flex: 1,
                          padding: "6px 10px",
                          borderRadius: 7,
                          border: `1px solid ${G.gold}66`,
                          background: `${G.gold}18`,
                          color: G.gold,
                          fontSize: 11,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        ✏️ Edit Packages in Popup
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          dbService.deleteAttraction(
                            selectedCatalogDestId,
                            attr.id
                          );
                          setOpToast(`✓ Deleted attraction ${attr.name}`);
                        }}
                        style={{
                          padding: "6px 10px",
                          borderRadius: 7,
                          border: "none",
                          background: "rgba(231,76,60,.2)",
                          color: "#ff7675",
                          fontSize: 11,
                          cursor: "pointer",
                        }}
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {catalogSubTab === "MATRIX" && (
            <RouteMatrixEditor currentUser={user} palette={G} />
          )}
        </div>
      )}

      {/* TAB 4: /admin/users (Admin-Exclusive User Directory & Privilege Manager) */}
      {currentRoute === "/admin/users" && (
        <AdminUserDirectory
          destinations={destinations}
          transports={transports}
          tours={tours}
        />
      )}

      {/* TAB 5: /admin/profile (Admin Self-Service Account & Profile) */}
      {currentRoute === "/admin/profile" && (
        <SelfServiceProfileView onThemeModeChange={onThemeModeChange} />
      )}

      {/* Universal Catalog Management Modal Popups (Module 6) */}
      {activeCatalogModal === "PLACE" && (
        <PlaceModal
          place={editingPlace}
          destinations={destinations}
          currentUser={user}
          palette={G}
          onClose={() => setActiveCatalogModal("NONE")}
          onSaved={(next) => {
            setOpToast(`✓ Destination place saved to catalog!`);
          }}
        />
      )}
      {activeCatalogModal === "ATTRACTION" && (
        <AttractionModal
          attraction={editingAttraction}
          destinations={destinations}
          defaultDestId={selectedCatalogDestId}
          currentUser={user}
          palette={G}
          onClose={() => setActiveCatalogModal("NONE")}
          onSaved={(next) => {
            setOpToast(`✓ Attraction & activity packages saved!`);
          }}
        />
      )}
      {activeCatalogModal === "HOTEL" && (
        <HotelModal
          hotel={editingHotel}
          destinations={destinations}
          defaultDestId={selectedCatalogDestId}
          currentUser={user}
          palette={G}
          onClose={() => setActiveCatalogModal("NONE")}
          onSaved={(next) => {
            setOpToast(`✓ Hotel suite inventory & bed capacities saved!`);
          }}
        />
      )}
      {activeCatalogModal === "VEHICLE" && (
        <VehicleModal
          vehicle={editingVehicle}
          transports={transports}
          currentUser={user}
          palette={G}
          onClose={() => setActiveCatalogModal("NONE")}
          onSaved={(next) => {
            setOpToast(`✓ Safari fleet vehicle saved!`);
          }}
        />
      )}
    </div>
  );
});

export const PortalModal = memo(function PortalModal({
  open,
  onClose,
  ...rest
}: PortalModalProps) {
  if (!open) return null;
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 900,
        background: "rgba(0,0,0,.8)",
        backdropFilter: "blur(14px)",
        overflowY: "auto",
        padding: 16,
      }}
    >
      <div style={{ maxWidth: 1160, margin: "0 auto" }}>
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "6px 12px",
              borderRadius: 20,
              border: `1px solid ${G.gold}`,
              background: "transparent",
              color: G.gold,
              cursor: "pointer",
            }}
          >
            ✕ Close
          </button>
        </div>
        <RoleWorkspaceView {...rest} />
      </div>
    </div>
  );
});

export default PortalModal;

