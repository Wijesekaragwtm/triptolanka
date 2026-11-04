import React, { useState, useMemo, useEffect, memo } from "react";
import {
  CurrencyCode,
  DayPartnerStatus,
  DietaryPreference,
  FullTourState,
  PaymentGateway,
  PaymentOption,
  ResidencyTier,
  SavedTourBooking,
} from "../types/tour";
import {
  ADMIN_EMAIL,
  ADMIN_WA,
  DEST,
  G,
  MEAL_CATALOG,
  TRANSPORT_CATALOG,
} from "../data/catalog";
import { calculateTourPricing } from "../lib/pricing";
import {
  addDaysToDateStr,
  dbService,
  getDefaultStartDate,
} from "../services/dbService";
import { useAuth } from "../context/AuthContext";

/* ── Deterministic Scannable-Style Matrix QR Code SVG Generator ──────── */
export function VoucherQrCodeSvg({
  value,
  size = 132,
}: {
  value: string;
  size?: number;
}) {
  const cells = 21;
  const grid = useMemo(() => {
    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const matrix: boolean[][] = Array.from({ length: cells }, () =>
      Array(cells).fill(false)
    );
    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          matrix[r0 + r][c0 + c] = isBorder || isInner;
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, cells - 7);
    drawFinder(cells - 7, 0);

    let seed = Math.abs(hash) || 987654321;
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        const inFinder =
          (r < 8 && c < 8) ||
          (r < 8 && c >= cells - 8) ||
          (r >= cells - 8 && c < 8);
        if (inFinder) continue;
        if (r === 6 || c === 6) {
          matrix[r][c] = (r + c) % 2 === 0;
          continue;
        }
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        const charBit =
          value.charCodeAt((r * cells + c) % value.length) & ((r + c) % 7 + 1);
        matrix[r][c] = (seed & 3) === 0 || Boolean(charBit % 2);
      }
    }
    return matrix;
  }, [value]);

  const cellSize = size / cells;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      style={{
        background: "#fff",
        padding: 8,
        borderRadius: 12,
        border: `2px solid ${G.gold}`,
        boxShadow: "0 6px 22px rgba(0,0,0,.35)",
      }}
    >
      {grid.map((row, rIdx) =>
        row.map((on, cIdx) =>
          on ? (
            <rect
              key={`${rIdx}-${cIdx}`}
              x={cIdx * cellSize}
              y={rIdx * cellSize}
              width={cellSize + 0.35}
              height={cellSize + 0.35}
              fill="#0B130B"
            />
          ) : null
        )
      )}
    </svg>
  );
}

const CURRENCY_RATES: Record<
  CurrencyCode,
  { symbol: string; rate: number; label: string }
> = {
  USD: { symbol: "$", rate: 1, label: "USD ($)" },
  EUR: { symbol: "€", rate: 0.92, label: "EUR (€)" },
  LKR: { symbol: "Rs. ", rate: 305, label: "LKR (Rs.)" },
};

export function formatCurrencyAmount(
  usdAmount: number,
  currency: CurrencyCode
): string {
  const cfg = CURRENCY_RATES[currency];
  const converted = Math.round(usdAmount * cfg.rate);
  return `${cfg.symbol}${converted.toLocaleString()}`;
}

export interface CheckoutModalProps {
  open: boolean;
  inlinePage?: boolean;
  initialMode?: "CHECKOUT" | "VOUCHER";
  tourState: FullTourState;
  activeBooking?: SavedTourBooking | null;
  onClose: () => void;
  onBookingConfirmed: (booking: SavedTourBooking) => void;
}

export const CheckoutModal = memo(function CheckoutModal({
  open,
  inlinePage = false,
  initialMode = "CHECKOUT",
  tourState,
  activeBooking,
  onClose,
  onBookingConfirmed,
}: CheckoutModalProps) {
  const { user, updateCurrentUserProfile, navigate } = useAuth();
  const [viewMode, setViewMode] = useState<"CHECKOUT" | "VOUCHER">(initialMode);
  const [checkoutStep, setCheckoutStep] = useState<1 | 2 | 3>(1);

  /* Customer, DWC Passport/Nationality & Flight Logistics State */
  const [customerName, setCustomerName] = useState(
    activeBooking?.customerName || user?.fullName || "Lord & Lady Kensington"
  );
  const [customerEmail, setCustomerEmail] = useState(
    activeBooking?.customerEmail || user?.email || "guest@pearlians.lk"
  );
  const [customerPhone, setCustomerPhone] = useState(
    activeBooking?.customerPhone || user?.phone || "+44 7700 900412"
  );
  const [nationality, setNationality] = useState(
    activeBooking?.customerNationality ||
      user?.nationality ||
      "United Kingdom (British)"
  );
  const [passportOrNic, setPassportOrNic] = useState(
    activeBooking?.customerPassportOrNic ||
      user?.passportOrNic ||
      "GBR-559204819"
  );
  const [maskPassport, setMaskPassport] = useState(true);
  const [dietaryPref, setDietaryPref] = useState<DietaryPreference>(
    activeBooking?.customerDietaryPref || user?.dietaryPref || "None"
  );
  const [emergencyContact, setEmergencyContact] = useState(
    activeBooking?.customerEmergencyContact ||
      user?.emergencyContact ||
      "Hon. Edward Kensington · +44 20 7946 0192"
  );

  useEffect(() => {
    setViewMode(initialMode);
  }, [initialMode, activeBooking]);

  useEffect(() => {
    if (user && !activeBooking) {
      setCustomerName(user.fullName || customerName);
      setCustomerEmail(user.email || customerEmail);
      setCustomerPhone(user.phone || customerPhone);
      if (user.nationality) setNationality(user.nationality);
      if (user.passportOrNic) setPassportOrNic(user.passportOrNic);
      if (user.dietaryPref) setDietaryPref(user.dietaryPref);
      if (user.emergencyContact) setEmergencyContact(user.emergencyContact);
    }
  }, [user, activeBooking]);
  const [startDate, setStartDate] = useState(
    activeBooking?.startDate || tourState.startDate || getDefaultStartDate()
  );
  const [arrivalFlightNumber, setArrivalFlightNumber] = useState(
    activeBooking?.arrivalFlightNumber || "UL 504"
  );
  const [arrivalTime, setArrivalTime] = useState(
    activeBooking?.arrivalTime || "06:45"
  );
  const [pickupLocation, setPickupLocation] = useState(
    activeBooking?.pickupLocation ||
      "Bandaranaike International Airport (BIA) - Arrival Lounge"
  );
  const [departureFlightNumber, setDepartureFlightNumber] = useState(
    activeBooking?.departureFlightNumber || "UL 503"
  );
  const [departureTime, setDepartureTime] = useState(
    activeBooking?.departureTime || "22:15"
  );
  const [dropoffLocation, setDropoffLocation] = useState(
    activeBooking?.dropoffLocation ||
      "Bandaranaike International Airport (BIA) - Departures"
  );
  const [specialRequests, setSpecialRequests] = useState(
    activeBooking?.specialRequests ||
      "Private naturalist tracker requested; organic Ceylon tea setup in suite."
  );

  /* Stage 3: Residency Tier & Luggage Specifications */
  const [residencyTier, setResidencyTier] = useState<ResidencyTier>(
    activeBooking?.residencyTier || tourState.residencyTier || "FOREIGN"
  );
  const [luggageChecked, setLuggageChecked] = useState<number>(
    activeBooking?.luggageChecked ?? tourState.luggageChecked ?? 2
  );
  const [luggageCabin, setLuggageCabin] = useState<number>(
    activeBooking?.luggageCabin ?? tourState.luggageCabin ?? 2
  );

  /* Stage 3: Pickup Type, Oversized Gear, Rooming & Dietary Preferences */
  const [pickupType, setPickupType] = useState<"BIA" | "HOTEL">(
    tourState.pickupType || "BIA"
  );
  const [pickupHotelAddress, setPickupHotelAddress] = useState<string>(
    tourState.pickupHotelAddress || ""
  );
  const [oversizedGear, setOversizedGear] = useState<{
    surfboards?: boolean;
    tripods?: boolean;
    golfBags?: boolean;
  }>(tourState.oversizedGear || {});
  const [beddingConfig, setBeddingConfig] = useState<
    "KING" | "TWIN" | "TRIPLE" | "INTERCONNECTING"
  >(tourState.beddingConfig || "KING");
  const [hasChildCot, setHasChildCot] = useState<boolean>(
    Boolean(tourState.hasChildCot)
  );
  const [hasRollawayBed, setHasRollawayBed] = useState<boolean>(
    Boolean(tourState.hasRollawayBed)
  );
  const [specialOccasion, setSpecialOccasion] = useState<
    "NONE" | "HONEYMOON" | "ANNIVERSARY" | "BIRTHDAY" | "BABYMOON"
  >(tourState.specialOccasionBadge || "NONE");
  const [specialOccasionDate, setSpecialOccasionDate] = useState<string>(
    tourState.specialOccasionDate || ""
  );
  const [selectedDietaryTags, setSelectedDietaryTags] = useState<string[]>(
    tourState.dietaryTags || ["None"]
  );
  const [accessibilityNotes, setAccessibilityNotes] = useState<string>(
    tourState.accessibilityNotes || ""
  );
  const [driverLanguage, setDriverLanguage] = useState<string>(
    tourState.driverLanguage || "English"
  );
  const [promoCodeInput, setPromoCodeInput] = useState<string>(
    tourState.promoCode || ""
  );
  const [activePromoCode, setActivePromoCode] = useState<string>(
    tourState.promoCode || ""
  );

  /* Payment Option, Gateway & Multi-Currency State */
  const [paymentOption, setPaymentOption] = useState<PaymentOption>(
    activeBooking?.paymentOption || "FULL_100"
  );
  const [paymentGateway, setPaymentGateway] = useState<PaymentGateway>(
    activeBooking?.paymentGateway || "STRIPE"
  );
  const [currency, setCurrency] = useState<CurrencyCode>(
    activeBooking?.currency || "USD"
  );
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [payhereMethod, setPayhereMethod] = useState("VISA_MC");
  const [confirmedBooking, setConfirmedBooking] =
    useState<SavedTourBooking | null>(activeBooking || null);

  const currentTourState = useMemo(() => ({
    ...tourState,
    promoCode: activePromoCode,
    residencyTier,
    luggageChecked,
    luggageCabin,
    pickupType,
    pickupHotelAddress,
    oversizedGear,
    beddingConfig,
    hasChildCot,
    hasRollawayBed,
    specialOccasionBadge: specialOccasion,
    specialOccasionDate,
    dietaryTags: selectedDietaryTags,
    accessibilityNotes,
    driverLanguage,
  }), [
    tourState,
    activePromoCode,
    residencyTier,
    luggageChecked,
    luggageCabin,
    pickupType,
    pickupHotelAddress,
    oversizedGear,
    beddingConfig,
    hasChildCot,
    hasRollawayBed,
    specialOccasion,
    specialOccasionDate,
    selectedDietaryTags,
    accessibilityNotes,
    driverLanguage,
  ]);

  const pricing = useMemo(
    () => calculateTourPricing(currentTourState),
    [currentTourState]
  );

  const endDate = useMemo(
    () => addDaysToDateStr(startDate, Math.max(0, pricing.totalTourDays - 1)),
    [startDate, pricing.totalTourDays]
  );

  /* Live Inventory & Double-Booking Verification */
  const availability = useMemo(
    () =>
      dbService.checkAvailability(
        tourState,
        startDate,
        tourState.bookingRef
      ),
    [tourState, startDate]
  );

  /* Deposit vs. 100% Full Payment Calculations using Unified Engine */
  const fullDiscountedUsd = pricing.fullPaymentTotal;
  const fullDiscountSavedUsd = pricing.fullPaymentDiscountAmount;
  const deposit30Usd = pricing.depositAmount;
  const balance70Usd = pricing.balanceDueAmount;

  const payableNowUsd =
    paymentOption === "FULL_100" ? fullDiscountedUsd : deposit30Usd;
  const balanceDueUsd = paymentOption === "FULL_100" ? 0 : balance70Usd;

  if (!open) return null;

  const activeVoucherBooking = confirmedBooking || activeBooking;
  const isShowingVoucher =
    (viewMode === "VOUCHER" || initialMode === "VOUCHER") &&
    activeVoucherBooking;

  const handleConfirmPayment = () => {
    if (!availability.available || !agreedToTerms) return;

    const generatedRef =
      tourState.bookingRef && tourState.bookingRef.startsWith("PRL-")
        ? tourState.bookingRef
        : `PRL-${new Date().getFullYear()}-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const roomsNeeded = pricing.roomCount;
    const totalPax = pricing.totalPassengers;

    const dayStatuses: DayPartnerStatus[] = tourState.days.map((day, idx) => {
      const dest = DEST.find((d) => d.id === day.destinationId) || DEST[0];
      const hotel =
        dest.hotels.find((h) => h.id === day.hotelId) || dest.hotels[0];
      const transport =
        TRANSPORT_CATALOG.find((t) => t.id === day.transportId) ||
        TRANSPORT_CATALOG[0];
      const vehiclesBooked = Math.max(1, Math.ceil(totalPax / transport.maxPax));
      const driverBattaFee =
        day.transportId !== "own" && hotel.hasFreeDriverQuarters === false
          ? 15
          : 0;

      return {
        dayNumber: day.dayNumber,
        dayDate: addDaysToDateStr(startDate, idx),
        destinationId: day.destinationId,
        hotelId: day.hotelId,
        transportId: String(day.transportId),
        mealPlanId: day.mealPlanId,
        roomsBooked: roomsNeeded,
        vehiclesBooked,
        driverBattaFee,
        hotelStatus: "PENDING",
        vehicleStatus: "PENDING",
      };
    });

    const lockedState: FullTourState = {
      ...currentTourState,
      bookingRef: generatedRef,
      tourStatus: "PAID_LOCKED",
      paymentStatus:
        paymentOption === "FULL_100" ? "FULLY_PAID" : "DEPOSIT_PAID",
      startDate,
      unlockedByAdmin: false,
    };

    const newBooking: SavedTourBooking = {
      id: "tour-" + Date.now(),
      bookingRef: generatedRef,
      customerId: user?.id || "usr-cust-01",
      customerName: customerName.trim() || "Pearlians Guest",
      customerEmail: customerEmail.trim() || "guest@pearlians.lk",
      customerPhone: customerPhone.trim() || "+94 70 177 5656",
      customerNationality: nationality.trim(),
      customerPassportOrNic: passportOrNic.trim(),
      customerDietaryPref: dietaryPref,
      customerEmergencyContact: emergencyContact.trim(),
      residencyTier,
      luggageChecked,
      luggageCabin,
      beddingSetup: beddingConfig === "TWIN" ? "TWIN" : "KING",
      specialOccasion: specialOccasion === "BABYMOON" ? "HONEYMOON" : specialOccasion,
      preArrivalCompleted: false,
      status: "PAID_LOCKED",
      paymentStatus:
        paymentOption === "FULL_100" ? "FULLY_PAID" : "DEPOSIT_PAID",
      paymentOption,
      paymentGateway,
      currency,
      startDate,
      endDate,
      arrivalFlightNumber: tourState.airportPickup
        ? arrivalFlightNumber.trim() || "UL 504"
        : "Self-Arranged Arrival",
      arrivalDate: startDate,
      arrivalTime: tourState.airportPickup ? arrivalTime : "N/A",
      pickupLocation: pickupType === "HOTEL" && pickupHotelAddress.trim()
        ? `Hotel: ${pickupHotelAddress.trim()}`
        : tourState.airportPickup
          ? pickupLocation
          : "Direct Hotel Check-in",
      departureFlightNumber: tourState.airportDropoff
        ? departureFlightNumber.trim() || "UL 503"
        : "Self-Arranged Departure",
      departureDate: endDate,
      departureTime: tourState.airportDropoff ? departureTime : "N/A",
      dropoffLocation: tourState.airportDropoff
        ? dropoffLocation
        : "Final Destination Drop-off",
      specialRequests: `[Dietary: ${selectedDietaryTags.join(", ")}] [Language: ${driverLanguage}] [Bedding: ${beddingConfig}] ${specialRequests.trim()}`,
      driverBattaTotal: pricing.totalDriverBatta,
      estimatedTotalUsd: pricing.estimatedTotal,
      amountPaidUsd: payableNowUsd,
      balanceDueUsd,
      unlockedByAdmin: false,
      createdAt: new Date().toISOString(),
      tourState: lockedState,
      dayStatuses,
      changeRequests: [],
    };

    if (user) {
      updateCurrentUserProfile({
        fullName: customerName.trim() || user.fullName,
        phone: customerPhone.trim() || user.phone,
        nationality: nationality.trim(),
        passportOrNic: passportOrNic.trim(),
        dietaryPref,
        emergencyContact: emergencyContact.trim(),
        preferredCurrency: currency,
      });
    }

    dbService.saveTourBooking(newBooking, user);
    setConfirmedBooking(newBooking);
    setViewMode("VOUCHER");
    onBookingConfirmed(newBooking);
  };

  const inpStyle = {
    width: "100%",
    padding: "9px 12px",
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
    fontWeight: 700,
    letterSpacing: 1.8,
    color: G.gold,
    fontFamily: "Inter,sans-serif",
    marginBottom: 4,
  };

  return (
    <div
      style={
        inlinePage
          ? {
              position: "relative",
              zIndex: 20,
              maxWidth: 1060,
              margin: "0 auto",
              padding: "24px 18px 80px",
            }
          : {
              position: "fixed",
              inset: 0,
              zIndex: 950,
              background: "rgba(0,0,0,.78)",
              backdropFilter: "blur(16px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 14,
              overflowY: "auto",
            }
      }
    >
      <div
        style={{
          width: "100%",
          maxWidth: inlinePage ? 1040 : 920,
          maxHeight: inlinePage ? "none" : "92vh",
          overflowY: inlinePage ? "visible" : "auto",
          background: G.glass,
          border: `1.5px solid ${G.gold}55`,
          borderRadius: 22,
          padding: "24px 26px",
          boxShadow: `0 32px 100px rgba(0,0,0,.85), inset 0 1px 0 ${G.gold}33`,
          color: G.tx,
          animation: "eZoom .32s ease both",
        }}
      >
        {/* Top Modal Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            paddingBottom: 14,
            marginBottom: 18,
            borderBottom: `1px solid ${G.gold}22`,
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
                fontFamily: "Inter,sans-serif",
                fontWeight: 800,
                marginBottom: 3,
              }}
            >
              {isShowingVoucher
                ? "⬡ OFFICIAL PEARLIANS LOCKED TOUR VOUCHER & QR PASS"
                : "⬡ SECURE MULTI-CURRENCY RESERVATION & FLIGHT LOGISTICS"}
            </div>
            <h2
              style={{
                margin: 0,
                fontSize: 22,
                fontWeight: 600,
                letterSpacing: 1,
                fontFamily: "Playfair Display,serif",
              }}
            >
              {isShowingVoucher
                ? `Booking Confirmed - ${activeVoucherBooking.bookingRef}`
                : `Confirm Your ${tourState.days.length}-Day Sri Lanka Luxury Tour`}
            </h2>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {/* Multi-Currency Selector Pill */}
            <div
              style={{
                display: "inline-flex",
                background: `${G.gold}10`,
                border: `1px solid ${G.gold}33`,
                borderRadius: 10,
                padding: 3,
                gap: 4,
              }}
            >
              {(["USD", "EUR", "LKR"] as CurrencyCode[]).map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => setCurrency(cur)}
                  style={{
                    padding: "5px 10px",
                    borderRadius: 7,
                    border: "none",
                    cursor: "pointer",
                    fontSize: 11,
                    fontWeight: 800,
                    letterSpacing: 1,
                    fontFamily: "Inter,sans-serif",
                    background: currency === cur ? G.gold : "transparent",
                    color: currency === cur ? "#050a05" : G.dm,
                  }}
                >
                  {CURRENCY_RATES[cur].label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                if (inlinePage) {
                  navigate(user ? "/customer/bookings" : "/");
                }
                onClose();
              }}
              style={{
                height: 34,
                padding: inlinePage ? "0 14px" : "0 10px",
                borderRadius: 20,
                border: `1px solid ${G.gold}44`,
                background: "transparent",
                color: G.gold,
                fontSize: inlinePage ? 9 : 15,
                fontWeight: 700,
                fontFamily: "Inter,sans-serif",
                cursor: "pointer",
              }}
            >
              {inlinePage ? "← BACK TO MY PORTAL / CAROUSEL" : "✕"}
            </button>
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════════════════
            VIEW 1: OFFICIAL LOCKED TOUR VOUCHER & SCANNABLE QR CODE
        ══════════════════════════════════════════════════════════════════ */}
        {isShowingVoucher && activeVoucherBooking ? (
          <div>
            {/* Gold Security Lock Notice */}
            <div
              style={{
                background: `linear-gradient(135deg, ${G.gold}22, ${G.acc}18)`,
                border: `1.5px solid ${G.gold}`,
                borderRadius: 16,
                padding: "16px 20px",
                marginBottom: 18,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 16,
              }}
            >
              <div style={{ flex: "1 1 380px" }}>
                <div
                  style={{
                    fontSize: 11.5,
                    fontWeight: 800,
                    letterSpacing: 2,
                    color: G.gold,
                    fontFamily: "Inter,sans-serif",
                    marginBottom: 6,
                  }}
                >
                  🔒 YOUR TOUR IS CONFIRMED & LOCKED ({activeVoucherBooking.paymentStatus.replace("_", " ")})
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: G.tx,
                    fontFamily: "Inter,sans-serif",
                    lineHeight: 1.6,
                    marginBottom: 10,
                  }}
                >
                  Online modifications are disabled after payment to protect your
                  hotel and vehicle reservations. Present this Official QR
                  Voucher to your Pearlians Chauffeur at BIA Airport and at each
                  hotel check-in desk. Need to make a change? Contact Pearlians
                  Admin Control:
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <a
                    href={`https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(
                      `Hello Pearlians Admin Control,\nI need a modification for my Locked Booking Reference: ${activeVoucherBooking.bookingRef}\nCustomer: ${activeVoucherBooking.customerName}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      padding: "7px 13px",
                      borderRadius: 9,
                      background: "linear-gradient(135deg,#25D366,#128C7E)",
                      color: "#fff",
                      fontSize: 11,
                      fontWeight: 800,
                      letterSpacing: 1.3,
                      fontFamily: "Inter,sans-serif",
                      textDecoration: "none",
                    }}
                  >
                    📱 Request Modification on WhatsApp (+94 78 25 49 500)
                  </a>
                  <a
                    href={`mailto:${ADMIN_EMAIL}?subject=${encodeURIComponent(
                      `Modification Request - Ref ${activeVoucherBooking.bookingRef}`
                    )}`}
                    style={{
                      padding: "7px 13px",
                      borderRadius: 9,
                      border: `1px solid ${G.gold}`,
                      background: `${G.gold}18`,
                      color: G.gold,
                      fontSize: 11,
                      fontWeight: 800,
                      letterSpacing: 1.3,
                      fontFamily: "Inter,sans-serif",
                      textDecoration: "none",
                    }}
                  >
                    ✉️ Email Admin ({ADMIN_EMAIL})
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof window !== "undefined") window.print();
                    }}
                    style={{
                      padding: "7px 14px",
                      borderRadius: 9,
                      border: `1px solid ${G.gold}`,
                      background: G.gold,
                      color: "#050a05",
                      fontSize: 11,
                      fontWeight: 800,
                      letterSpacing: 1.4,
                      fontFamily: "Inter,sans-serif",
                      cursor: "pointer",
                    }}
                  >
                    🖨️ PRINT / SAVE PDF VOUCHER
                  </button>
                </div>

                {/* Stage 4 Pre-Arrival Concierge CTA */}
                <div
                  style={{
                    marginTop: 14,
                    padding: "12px 16px",
                    borderRadius: 12,
                    background: `linear-gradient(135deg, ${G.gold}24, ${G.acc}1a)`,
                    border: `1.5px solid ${G.gold}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 10,
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 800,
                        color: G.gold,
                        letterSpacing: 1.2,
                      }}
                    >
                      🛎️ STAGE 4: PRE-ARRIVAL CONCIERGE REQUIRED BEFORE TRAVEL
                    </div>
                    <div style={{ fontSize: 11.5, color: G.tx, marginTop: 2 }}>
                      Complete your Flight Numbers, Paging Name, Passports for Safari permits &amp; King/Twin bedding inside your Portal.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate("/customer/bookings");
                    }}
                    style={{
                      padding: "8px 16px",
                      borderRadius: 8,
                      border: "none",
                      background: G.gold,
                      color: "#050a05",
                      fontSize: 11.5,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    🛎️ Complete Concierge Manifest →
                  </button>
                </div>
              </div>

              {/* Scannable QR Code Pass */}
              <div style={{ textAlign: "center" }}>
                <VoucherQrCodeSvg
                  value={`PEARLIANS-VERIFIED|REF:${activeVoucherBooking.bookingRef}|GUEST:${activeVoucherBooking.customerName}|PAX:${
                    activeVoucherBooking.tourState.adults +
                    activeVoucherBooking.tourState.kids
                  }|STATUS:${activeVoucherBooking.paymentStatus}`}
                  size={128}
                />
                <div
                  style={{
                    marginTop: 6,
                    fontSize: 11,
                    fontWeight: 800,
                    letterSpacing: 2,
                    color: G.gold,
                    fontFamily: "Inter,sans-serif",
                  }}
                >
                  {activeVoucherBooking.bookingRef}
                </div>
              </div>
            </div>

            {/* Flight & Guest Manifest Summary */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                gap: 10,
                marginBottom: 16,
              }}
            >
              <div
                style={{
                  padding: "11px 14px",
                  borderRadius: 12,
                  background: `${G.gold}08`,
                  border: `1px solid ${G.gold}22`,
                }}
              >
                <div style={labelStyle}>PRIMARY GUEST & PAX</div>
                <div style={{ fontSize: 12, fontWeight: 700, fontFamily: "Inter,sans-serif" }}>
                  {activeVoucherBooking.customerName}
                </div>
                <div style={{ fontSize: 11.5, color: G.dm, fontFamily: "Inter,sans-serif" }}>
                  {activeVoucherBooking.tourState.adults} Adults ·{" "}
                  {activeVoucherBooking.tourState.kids} Children ·{" "}
                  {Math.max(1, Math.ceil(activeVoucherBooking.tourState.adults / 2))} Room(s)
                </div>
              </div>

              <div
                style={{
                  padding: "11px 14px",
                  borderRadius: 12,
                  background: `${G.gold}08`,
                  border: `1px solid ${G.gold}22`,
                }}
              >
                <div style={labelStyle}>✈️ BIA ARRIVAL DISPATCH</div>
                <div style={{ fontSize: 11, fontWeight: 700, fontFamily: "Inter,sans-serif" }}>
                  Flight: {activeVoucherBooking.arrivalFlightNumber}
                </div>
                <div style={{ fontSize: 11.5, color: G.dm, fontFamily: "Inter,sans-serif" }}>
                  {activeVoucherBooking.arrivalDate} at {activeVoucherBooking.arrivalTime}
                </div>
              </div>

              <div
                style={{
                  padding: "11px 14px",
                  borderRadius: 12,
                  background: `${G.gold}08`,
                  border: `1px solid ${G.gold}22`,
                }}
              >
                <div style={labelStyle}>🛫 BIA DEPARTURE DISPATCH</div>
                <div style={{ fontSize: 11, fontWeight: 700, fontFamily: "Inter,sans-serif" }}>
                  Flight: {activeVoucherBooking.departureFlightNumber}
                </div>
                <div style={{ fontSize: 11.5, color: G.dm, fontFamily: "Inter,sans-serif" }}>
                  {activeVoucherBooking.departureDate} at {activeVoucherBooking.departureTime}
                </div>
              </div>

              <div
                style={{
                  padding: "11px 14px",
                  borderRadius: 12,
                  background: `${G.gold}12`,
                  border: `1px solid ${G.gold}44`,
                }}
              >
                <div style={labelStyle}>💳 PAYMENT & BALANCE</div>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 800,
                    color: "#5edf78",
                    fontFamily: "Inter,sans-serif",
                  }}
                >
                  Paid: {formatCurrencyAmount(activeVoucherBooking.amountPaidUsd, currency)}
                </div>
                <div style={{ fontSize: 11.5, color: G.gold, fontFamily: "Inter,sans-serif" }}>
                  Balance Due on Arrival:{" "}
                  {formatCurrencyAmount(activeVoucherBooking.balanceDueUsd, currency)}
                </div>
              </div>
            </div>

            {/* Day-by-Day Confirmed Reservations Table */}
            <div style={{ marginBottom: 14 }}>
              <div style={{ ...labelStyle, marginBottom: 8 }}>
                ITEMIZED DAY-BY-DAY HOTEL & VEHICLE DISPATCH MANIFEST
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {activeVoucherBooking.tourState.days.map((day, idx) => {
                  const dest =
                    DEST.find((d) => d.id === day.destinationId) || DEST[0];
                  const hotel =
                    dest.hotels.find((h) => h.id === day.hotelId) ||
                    dest.hotels[0];
                  const vehicle =
                    TRANSPORT_CATALOG.find((t) => t.id === day.transportId) ||
                    TRANSPORT_CATALOG[0];
                  const meal =
                    MEAL_CATALOG.find((m) => m.id === day.mealPlanId) ||
                    MEAL_CATALOG[1];
                  const statusRow = activeVoucherBooking.dayStatuses[idx];
                  const dayDate =
                    statusRow?.dayDate ||
                    addDaysToDateStr(activeVoucherBooking.startDate, idx);

                  return (
                    <div
                      key={day.dayNumber}
                      style={{
                        padding: "11px 14px",
                        borderRadius: 12,
                        background: `${G.gold}07`,
                        border: `1px solid ${G.gold}1e`,
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 10,
                        fontFamily: "Inter,sans-serif",
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: G.tx }}>
                          Day {day.dayNumber} ({dayDate}) - {dest.e} {dest.n}
                        </div>
                        <div style={{ fontSize: 11.5, color: G.dm, marginTop: 2 }}>
                          🏨 {hotel.n} ({meal.n}) · 🚐 {vehicle.n}
                        </div>
                        <div style={{ fontSize: 11, color: G.gold, marginTop: 2 }}>
                          📍 Stops: {day.selectedPlaces.join(" · ")}
                        </div>
                      </div>

                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <span
                          style={{
                            padding: "4px 9px",
                            borderRadius: 8,
                            fontSize: 11,
                            fontWeight: 800,
                            background:
                              statusRow?.hotelStatus === "CONFIRMED"
                                ? "rgba(74,200,98,.16)"
                                : `${G.gold}18`,
                            color:
                              statusRow?.hotelStatus === "CONFIRMED"
                                ? "#5edf78"
                                : G.gold,
                            border: `1px solid ${G.gold}33`,
                          }}
                        >
                          🏨 Hotel: {statusRow?.hotelStatus || "PENDING"}
                        </span>
                        <span
                          style={{
                            padding: "4px 9px",
                            borderRadius: 8,
                            fontSize: 11,
                            fontWeight: 800,
                            background:
                              statusRow?.vehicleStatus === "CONFIRMED"
                                ? "rgba(74,200,98,.16)"
                                : `${G.gold}18`,
                            color:
                              statusRow?.vehicleStatus === "CONFIRMED"
                                ? "#5edf78"
                                : G.gold,
                            border: `1px solid ${G.gold}33`,
                          }}
                        >
                          🚙 Vehicle: {statusRow?.vehicleStatus || "PENDING"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          /* ══════════════════════════════════════════════════════════════════
              VIEW 2: CLEAN 3-STEP PROGRESS WIZARD (LESS THAN 60 SECONDS)
          ══════════════════════════════════════════════════════════════════ */
          <div>
            {/* ── 3-Step Progress Header Bar ── */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 24,
                padding: "0 8px",
              }}
            >
              {[
                { step: 1, label: "1. Who's Traveling?" },
                { step: 2, label: "2. Arrival & Preferences" },
                { step: 3, label: "3. Payment & Confirm" },
              ].map((s, sIdx) => {
                const isCurrent = checkoutStep === s.step;
                const isDone = checkoutStep > s.step;
                return (
                  <React.Fragment key={s.step}>
                    <div
                      onClick={() => isDone && setCheckoutStep(s.step as 1 | 2 | 3)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        cursor: isDone ? "pointer" : "default",
                      }}
                    >
                      <div
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: "50%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 12,
                          fontWeight: 700,
                          fontFamily: "Inter, sans-serif",
                          background: isCurrent
                            ? G.gold
                            : isDone
                            ? "#2ecc71"
                            : "rgba(255,255,255,0.08)",
                          color: isCurrent || isDone ? "#0B130B" : G.dm,
                          boxShadow: isCurrent ? `0 0 16px ${G.gold}66` : "none",
                        }}
                      >
                        {isDone ? "✓" : s.step}
                      </div>
                      <span
                        style={{
                          fontSize: 13,
                          fontWeight: isCurrent ? 700 : 500,
                          color: isCurrent ? G.gold : isDone ? G.tx : G.dm,
                          fontFamily: "Inter, sans-serif",
                        }}
                      >
                        {s.label}
                      </span>
                    </div>
                    {sIdx < 2 && (
                      <div
                        style={{
                          flex: 1,
                          height: 2,
                          margin: "0 14px",
                          background:
                            checkoutStep > sIdx + 1
                              ? "#2ecc71"
                              : "rgba(255,255,255,0.12)",
                        }}
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            {/* ══════════════════════════════════════════════════════════════════
                STEP 1: WHO'S TRAVELING?
            ══════════════════════════════════════════════════════════════════ */}
            {checkoutStep === 1 && (
              <div
                style={{
                  background: "rgba(255,255,255,0.02)",
                  border: `1px solid ${G.gold}22`,
                  borderRadius: 18,
                  padding: "24px 28px",
                  animation: "fadeIn .25s ease",
                }}
              >
                {/* Fast Guest Checkout indicator */}
                <div
                  style={{
                    padding: "10px 16px",
                    borderRadius: 12,
                    background: `${G.gold}12`,
                    border: `1px solid ${G.gold}33`,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 20,
                  }}
                >
                  <span style={{ fontSize: 12.5, color: G.tx, fontWeight: 600 }}>
                    ⚡ Express 60-Second Luxury Booking
                  </span>
                  <span style={{ fontSize: 11.5, color: G.gold, fontWeight: 700 }}>
                    {user ? `Signed in as ${user.fullName || user.email}` : "Guest Checkout (No Password Required)"}
                  </span>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 16,
                    marginBottom: 16,
                  }}
                >
                  <div>
                    <label style={labelStyle}>LEAD TRAVELER FULL NAME *</label>
                    <input
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Lord & Lady Kensington"
                      style={inpStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>WHATSAPP / MOBILE NUMBER *</label>
                    <input
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+44 7700 900412"
                      style={inpStyle}
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 16,
                    marginBottom: 24,
                  }}
                >
                  <div>
                    <label style={labelStyle}>CONTACT EMAIL ADDRESS *</label>
                    <input
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="guest@pearlians.lk"
                      style={inpStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>RESIDENCY PRICING TIER</label>
                    <select
                      value={residencyTier}
                      onChange={(e) => setResidencyTier(e.target.value as ResidencyTier)}
                      style={{ ...inpStyle, background: "#0c150c", cursor: "pointer" }}
                    >
                      <option value="FOREIGN">Foreign Passport Holder (Standard USD)</option>
                      <option value="SAARC">SAARC Regional National (India, Maldives, etc.)</option>
                      <option value="LOCAL">Sri Lankan Citizen / Resident</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!customerName.trim() || !customerEmail.trim()) {
                        alert("Please provide the lead traveler name and email address.");
                        return;
                      }
                      setCheckoutStep(2);
                    }}
                    style={{
                      padding: "12px 28px",
                      borderRadius: 999,
                      background: `linear-gradient(135deg, ${G.acc}, ${G.gold})`,
                      border: "none",
                      color: "#fff",
                      fontSize: 13.5,
                      fontWeight: 700,
                      fontFamily: "Inter,sans-serif",
                      cursor: "pointer",
                      boxShadow: `0 4px 18px ${G.acc}44`,
                    }}
                  >
                    Next: Arrival & Preferences →
                  </button>
                </div>
              </div>
            )}

            {/* ══════════════════════════════════════════════════════════════════
                STEP 2: ARRIVAL & PREFERENCES
            ══════════════════════════════════════════════ */}
            {checkoutStep === 2 && (
              <div
                style={{
                  background: "rgba(255,255,255,0.02)",
                  border: `1px solid ${G.gold}22`,
                  borderRadius: 18,
                  padding: "24px 28px",
                  animation: "fadeIn .25s ease",
                }}
              >
                {/* Dates */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 16,
                    marginBottom: 18,
                  }}
                >
                  <div>
                    <label style={labelStyle}>TOUR START DATE</label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      style={inpStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>CALCULATED END DATE</label>
                    <input
                      type="date"
                      value={endDate}
                      disabled
                      style={{ ...inpStyle, opacity: 0.7 }}
                    />
                  </div>
                </div>

                {/* Pickup Logistics */}
                <div style={{ marginBottom: 18 }}>
                  <label style={labelStyle}>ARRIVAL & PICKUP LOCATION</label>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 8 }}>
                    <button
                      type="button"
                      onClick={() => setPickupType("BIA")}
                      style={{
                        padding: "10px 14px",
                        borderRadius: 12,
                        background: pickupType === "BIA" ? `linear-gradient(135deg, ${G.gold}24, ${G.acc}1c)` : "rgba(255,255,255,0.03)",
                        border: pickupType === "BIA" ? `1.5px solid ${G.gold}` : `1px solid ${G.gold}22`,
                        color: pickupType === "BIA" ? G.tx : G.dm,
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      ✈️ BIA Colombo Airport (Chauffeur Paging)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPickupType("HOTEL")}
                      style={{
                        padding: "10px 14px",
                        borderRadius: 12,
                        background: pickupType === "HOTEL" ? `linear-gradient(135deg, ${G.gold}24, ${G.acc}1c)` : "rgba(255,255,255,0.03)",
                        border: pickupType === "HOTEL" ? `1.5px solid ${G.gold}` : `1px solid ${G.gold}22`,
                        color: pickupType === "HOTEL" ? G.tx : G.dm,
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      🏨 Colombo / Negombo Hotel Address
                    </button>
                  </div>

                  {pickupType === "BIA" ? (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                      <div>
                        <label style={{ ...labelStyle, fontSize: 10 }}>ARRIVAL FLIGHT NUMBER</label>
                        <input
                          value={arrivalFlightNumber}
                          onChange={(e) => setArrivalFlightNumber(e.target.value)}
                          placeholder="e.g. UL 504 / QR 668"
                          style={inpStyle}
                        />
                      </div>
                      <div>
                        <label style={{ ...labelStyle, fontSize: 10 }}>LANDING TIME (COLOMBO BIA)</label>
                        <input
                          value={arrivalTime}
                          onChange={(e) => setArrivalTime(e.target.value)}
                          placeholder="e.g. 06:45"
                          style={inpStyle}
                        />
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label style={{ ...labelStyle, fontSize: 10 }}>HOTEL NAME & ADDRESS FOR MORNING PICKUP</label>
                      <input
                        value={pickupHotelAddress}
                        onChange={(e) => setPickupHotelAddress(e.target.value)}
                        placeholder="e.g. Cinnamon Grand, Galle Face, Colombo"
                        style={inpStyle}
                      />
                    </div>
                  )}
                </div>

                {/* Bedding Configuration */}
                <div style={{ marginBottom: 18 }}>
                  <label style={labelStyle}>ROOMING & BEDDING CONFIGURATION</label>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
                    {[
                      { id: "KING", label: "👑 King Double" },
                      { id: "TWIN", label: "🛏️ Twin Singles" },
                      { id: "TRIPLE", label: "👨‍👩‍👧 Triple Sharing" },
                      { id: "INTERCONNECTING", label: "🚪 Interconnecting" },
                    ].map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setBeddingConfig(b.id as typeof beddingConfig)}
                        style={{
                          padding: "8px 10px",
                          borderRadius: 10,
                          background: beddingConfig === b.id ? `linear-gradient(135deg, ${G.gold}28, ${G.acc}1c)` : "rgba(255,255,255,0.03)",
                          border: beddingConfig === b.id ? `1.5px solid ${G.gold}` : `1px solid ${G.gold}22`,
                          color: beddingConfig === b.id ? G.tx : G.dm,
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Dietary Tags */}
                <div style={{ marginBottom: 24 }}>
                  <label style={labelStyle}>OPTIONAL DIETARY PREFERENCES</label>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {["Vegetarian", "Vegan", "Halal", "Gluten-Free", "Nut Allergy", "Seafood Allergy"].map((tag) => {
                      const isSel = selectedDietaryTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => {
                            setSelectedDietaryTags((prev) =>
                              isSel ? prev.filter((t) => t !== tag) : [...prev, tag]
                            );
                          }}
                          style={{
                            padding: "6px 12px",
                            borderRadius: 999,
                            background: isSel ? `${G.gold}22` : "rgba(255,255,255,0.03)",
                            border: isSel ? `1px solid ${G.gold}` : `1px solid ${G.gold}22`,
                            color: isSel ? G.gold : G.dm,
                            fontSize: 12,
                            fontWeight: isSel ? 700 : 500,
                            cursor: "pointer",
                          }}
                        >
                          {isSel ? "✓ " : "+ "}
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Navigation Buttons */}
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <button
                    type="button"
                    onClick={() => setCheckoutStep(1)}
                    style={{
                      padding: "10px 20px",
                      borderRadius: 999,
                      border: `1px solid ${G.gold}44`,
                      background: "transparent",
                      color: G.gold,
                      fontSize: 13,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    ← Back to Step 1
                  </button>
                  <button
                    type="button"
                    onClick={() => setCheckoutStep(3)}
                    style={{
                      padding: "12px 28px",
                      borderRadius: 999,
                      background: `linear-gradient(135deg, ${G.acc}, ${G.gold})`,
                      border: "none",
                      color: "#fff",
                      fontSize: 13.5,
                      fontWeight: 700,
                      fontFamily: "Inter,sans-serif",
                      cursor: "pointer",
                      boxShadow: `0 4px 18px ${G.acc}44`,
                    }}
                  >
                    Next: Payment Plan & Confirm →
                  </button>
                </div>
              </div>
            )}

            {/* ══════════════════════════════════════════════════════════════════
                STEP 3: PAYMENT PLAN & CONFIRM
            ══════════════════════════════════════════════ */}
            {checkoutStep === 3 && (
              <div
                style={{
                  background: "rgba(255,255,255,0.02)",
                  border: `1px solid ${G.gold}22`,
                  borderRadius: 18,
                  padding: "24px 28px",
                  animation: "fadeIn .25s ease",
                }}
              >
                {/* Payment Option Selector: 30% Deposit vs 100% Full Payment */}
                <div style={{ marginBottom: 18 }}>
                  <label style={labelStyle}>CHOOSE YOUR PAYMENT PLAN</label>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div
                      onClick={() => setPaymentOption("DEPOSIT_30")}
                      style={{
                        padding: "14px 16px",
                        borderRadius: 14,
                        background: paymentOption === "DEPOSIT_30" ? `linear-gradient(135deg, ${G.gold}24, ${G.acc}1c)` : "rgba(255,255,255,0.03)",
                        border: paymentOption === "DEPOSIT_30" ? `1.5px solid ${G.gold}` : `1px solid ${G.gold}22`,
                        cursor: "pointer",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontSize: 14, fontWeight: 700, color: G.tx }}>30% Deposit Now</span>
                        <span style={{ fontSize: 16, fontWeight: 800, color: G.gold }}>
                          {formatCurrencyAmount(deposit30Usd, currency)}
                        </span>
                      </div>
                      <div style={{ fontSize: 11.5, color: G.dm, marginTop: 4 }}>
                        Lock reservations now; balance {formatCurrencyAmount(balance70Usd, currency)} due 14 days before arrival.
                      </div>
                    </div>

                    <div
                      onClick={() => setPaymentOption("FULL_100")}
                      style={{
                        padding: "14px 16px",
                        borderRadius: 14,
                        background: paymentOption === "FULL_100" ? `linear-gradient(135deg, ${G.gold}24, ${G.acc}1c)` : "rgba(255,255,255,0.03)",
                        border: paymentOption === "FULL_100" ? `1.5px solid ${G.gold}` : `1px solid ${G.gold}22`,
                        cursor: "pointer",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontSize: 14, fontWeight: 700, color: G.tx }}>100% Full Payment (5% Off)</span>
                        <span style={{ fontSize: 16, fontWeight: 800, color: G.gold }}>
                          {formatCurrencyAmount(fullDiscountedUsd, currency)}
                        </span>
                      </div>
                      <div style={{ fontSize: 11.5, color: "#2ecc71", marginTop: 4, fontWeight: 600 }}>
                        ✓ Save {formatCurrencyAmount(fullDiscountSavedUsd, currency)} with upfront settlement.
                      </div>
                    </div>
                  </div>
                </div>

                {/* Payment Gateway: Stripe vs PayHere */}
                <div style={{ marginBottom: 18 }}>
                  <label style={labelStyle}>SECURE PAYMENT METHOD (256-BIT ENCRYPTED)</label>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    <button
                      type="button"
                      onClick={() => setPaymentGateway("STRIPE")}
                      style={{
                        padding: "12px 14px",
                        borderRadius: 12,
                        background: paymentGateway === "STRIPE" ? `linear-gradient(135deg, ${G.gold}22, ${G.acc}18)` : "rgba(255,255,255,0.03)",
                        border: paymentGateway === "STRIPE" ? `1.5px solid ${G.gold}` : `1px solid ${G.gold}22`,
                        color: paymentGateway === "STRIPE" ? G.tx : G.dm,
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      💳 Stripe Checkout (Global Visa / MC / Amex)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentGateway("PAYHERE")}
                      style={{
                        padding: "12px 14px",
                        borderRadius: 12,
                        background: paymentGateway === "PAYHERE" ? `linear-gradient(135deg, ${G.gold}22, ${G.acc}18)` : "rgba(255,255,255,0.03)",
                        border: paymentGateway === "PAYHERE" ? `1.5px solid ${G.gold}` : `1px solid ${G.gold}22`,
                        color: paymentGateway === "PAYHERE" ? G.tx : G.dm,
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      🇱🇰 PayHere (Sri Lanka & International)
                    </button>
                  </div>
                  <div style={{ fontSize: 11, color: G.gold, marginTop: 6, textAlign: "center" }}>
                    🧪 Sandbox / Test Mode Active (Instant booking confirmation simulated)
                  </div>
                </div>

                {/* Terms and Confirm Checkbox */}
                <label
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 10,
                    cursor: "pointer",
                    marginBottom: 20,
                    padding: "12px 14px",
                    borderRadius: 12,
                    background: agreedToTerms ? `${G.gold}10` : "rgba(255,255,255,0.03)",
                    border: agreedToTerms ? `1px solid ${G.gold}55` : "1px solid rgba(255,255,255,0.12)",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={agreedToTerms}
                    onChange={(e) => setAgreedToTerms(e.target.checked)}
                    style={{ marginTop: 3, accentColor: G.gold, width: 16, height: 16 }}
                  />
                  <span style={{ fontSize: 12, color: agreedToTerms ? G.tx : G.dm, lineHeight: 1.5 }}>
                    I agree to Pearlians Luxury Expeditions Terms of Service, SLTDA Guest Manifest Policies, and the 14-day refund timeline.
                  </span>
                </label>

                {/* Submit Action */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <button
                    type="button"
                    onClick={() => setCheckoutStep(2)}
                    style={{
                      padding: "10px 20px",
                      borderRadius: 999,
                      border: `1px solid ${G.gold}44`,
                      background: "transparent",
                      color: G.gold,
                      fontSize: 13,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    ← Back to Step 2
                  </button>
                  <button
                    type="button"
                    disabled={!availability.available || !agreedToTerms}
                    onClick={handleConfirmPayment}
                    style={{
                      padding: "14px 32px",
                      borderRadius: 999,
                      border: "none",
                      background:
                        availability.available && agreedToTerms
                          ? `linear-gradient(135deg, ${G.acc}, ${G.gold})`
                          : "rgba(120,120,120,.25)",
                      color: availability.available && agreedToTerms ? "#fff" : "rgba(255,255,255,0.4)",
                      fontSize: 13.5,
                      fontWeight: 800,
                      letterSpacing: 1.2,
                      fontFamily: "Inter,sans-serif",
                      cursor: availability.available && agreedToTerms ? "pointer" : "not-allowed",
                      boxShadow:
                        availability.available && agreedToTerms
                          ? `0 8px 24px ${G.acc}55`
                          : "none",
                    }}
                  >
                    🔒 PAY {formatCurrencyAmount(payableNowUsd, currency)} & CONFIRM RESERVATION
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

export default CheckoutModal;


