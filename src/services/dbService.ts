import {
  AdminChangeRequest,
  AttractionItem,
  AuditLogEntry,
  AvailabilityConflict,
  CurrencyCode,
  DestinationItem,
  DietaryPreference,
  FullTourState,
  HotelOption,
  MealOption,
  PartnerBlackoutDate,
  PartnerConfirmationStatus,
  RouteMatrixLeg,
  SavedTourBooking,
  TourStatus,
  TransportOption,
  UserAccount,
  UserRole,
  UserStatus,
} from "../types/tour";
import {
  createRecommendedDay,
  INITIAL_DEST,
  INITIAL_MEAL_CATALOG,
  INITIAL_ROUTE_PRICING_MATRIX,
  INITIAL_TRANSPORT_CATALOG,
  syncCatalogMemory,
} from "../data/catalog";

/* ── Environment Detection for Supabase Cloud + LocalStorage Fallback ── */
declare const process: { env: Record<string, string | undefined> };

let SUPABASE_URL = "";
let SUPABASE_ANON_KEY = "";
try {
  if (typeof process !== "undefined" && process.env) {
    SUPABASE_URL =
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      process.env.VITE_SUPABASE_URL ||
      "";
    SUPABASE_ANON_KEY =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY ||
      "";
  }
} catch {
  /* ignore in environments without process */
}

export const IS_SUPABASE_CONFIGURED = Boolean(
  SUPABASE_URL && SUPABASE_ANON_KEY
);

const STORAGE_KEYS = {
  DEST: "pearlians_db_destinations_v3",
  TRANSPORTS: "pearlians_db_transports_v3",
  MEALS: "pearlians_db_meals_v3",
  TOURS: "pearlians_db_tours_v3",
  USERS: "pearlians_db_users_v3",
  BLACKOUTS: "pearlians_db_blackouts_v3",
  AUDIT_LOGS: "pearlians_db_audit_logs_v3",
  MATRIX: "pearlians_db_matrix_v3",
};

export const PENDING_TOUR_SESSION_KEY = "pearlians_pending_tour";

/* ── Luxury Preset Avatars for Self-Service Profile Editor ───────────── */
export const PRESET_AVATARS = [
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=240&q=80",
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=240&q=80",
  "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=240&q=80",
  "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=240&q=80",
  "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=240&q=80",
  "https://images.unsplash.com/photo-1564760055775-d63b17a55c44?w=240&q=80",
];

/* ── Strong Password Validator (Min 8 chars, 1 number, 1 symbol) ─────── */
export function validatePasswordStrength(password: string): {
  valid: boolean;
  score: number; // 0 to 4
  label: string;
  errors: string[];
} {
  const errors: string[] = [];
  let score = 0;
  if (password.length >= 8) score += 1;
  else errors.push("At least 8 characters");

  if (/\d/.test(password)) score += 1;
  else errors.push("At least 1 number (0-9)");

  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  else errors.push("At least 1 symbol (!@#$%^&*)");

  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;

  const labels = ["Too Weak", "Weak", "Fair", "Strong", "Very Strong"];
  return {
    valid: errors.length === 0,
    score,
    label: labels[score] || "Weak",
    errors,
  };
}

/* ── 4 Seeded Demo Accounts for 1-Click RBAC Switching ───────────────── */
export const DEMO_USERS: Record<UserRole, UserAccount> = {
  ADMIN: {
    id: "usr-admin-01",
    email: "admin@pearlians.lk",
    passwordHash: "Pearlians@2026",
    fullName: "Thushan Menaka (Pearlians Master Admin)",
    phone: "+94 78 25 49 500",
    avatarUrl: PRESET_AVATARS[1],
    role: "ADMIN",
    status: "ACTIVE",
    preferredCurrency: "USD",
    preferredTheme: "AUTO",
    createdAt: "2025-01-10T08:00:00.000Z",
  },
  CUSTOMER: {
    id: "usr-cust-01",
    email: "guest@pearlians.lk",
    passwordHash: "Pearlians@2026",
    fullName: "Lord & Lady Kensington",
    phone: "+44 7700 900412",
    avatarUrl: PRESET_AVATARS[0],
    role: "CUSTOMER",
    status: "ACTIVE",
    nationality: "United Kingdom (British)",
    passportOrNic: "GBR-559204819",
    dietaryPref: "Gluten-Free",
    emergencyContact: "Hon. Edward Kensington · +44 20 7946 0192",
    preferredCurrency: "USD",
    preferredTheme: "AUTO",
    createdAt: "2025-02-14T11:20:00.000Z",
  },
  HOTEL_OWNER: {
    id: "usr-hotel-01",
    email: "gm@grandudawalawe.lk",
    passwordHash: "Pearlians@2026",
    fullName: "Rajitha Wijesinghe - GM, Grand Udawalawe Resort",
    phone: "+94 47 223 3400",
    avatarUrl: PRESET_AVATARS[3],
    role: "HOTEL_OWNER",
    status: "ACTIVE",
    linkedHotelId: "udawalawe_luxury",
    assignedHotelId: "udawalawe_luxury",
    hotelContactPerson: "Rajitha Wijesinghe (General Manager)",
    receptionHotline: "+94 47 223 3400 (24/7 Front Desk)",
    checkInPolicyNotes:
      "Check-in 14:00 · Check-out 11:00 · Complimentary cold king coconut welcome & driver quarters.",
    preferredCurrency: "USD",
    preferredTheme: "AUTO",
    createdAt: "2025-01-18T09:15:00.000Z",
  },
  VEHICLE_OWNER: {
    id: "usr-vehicle-01",
    email: "dispatch@safarijeeps.lk",
    passwordHash: "Pearlians@2026",
    fullName: "Kamal Perera - Luxury 4x4 Safari Jeep Fleet",
    phone: "+94 77 412 8890",
    avatarUrl: PRESET_AVATARS[5],
    role: "VEHICLE_OWNER",
    status: "ACTIVE",
    linkedVehicleId: "jeep",
    assignedVehicleId: "jeep",
    driverLicenseNo: "SLTDA-NAT-2026-0842",
    vehiclePlateNo: "WP CAB-8842 (Land Cruiser 4x4)",
    roadsideEmergencyContact: "+94 77 412 8890 / 24h Safari Recovery Unit",
    preferredCurrency: "USD",
    preferredTheme: "AUTO",
    createdAt: "2025-01-20T10:30:00.000Z",
  },
  WEBSITE_MANAGER: {
    id: "usr-manager-01",
    email: "operations@pearlians.lk",
    passwordHash: "Pearlians@2026",
    fullName: "Nimal Silva - Safari Operations & Catalog Manager",
    phone: "+94 71 882 1190",
    avatarUrl: PRESET_AVATARS[2],
    role: "WEBSITE_MANAGER",
    status: "ACTIVE",
    preferredCurrency: "USD",
    preferredTheme: "AUTO",
    createdAt: "2025-02-01T08:00:00.000Z",
  },
};

function buildInitialSeededUsers(): UserAccount[] {
  return [
    DEMO_USERS.ADMIN,
    DEMO_USERS.WEBSITE_MANAGER,
    DEMO_USERS.CUSTOMER,
    DEMO_USERS.HOTEL_OWNER,
    DEMO_USERS.VEHICLE_OWNER,
    {
      id: "usr-cust-02",
      email: "weber@zurich-med.ch",
      passwordHash: "Pearlians@2026",
      fullName: "Dr. Lukas & Elena Weber",
      phone: "+41 44 580 2291",
      avatarUrl: PRESET_AVATARS[2],
      role: "CUSTOMER",
      status: "ACTIVE",
      nationality: "Switzerland (Swiss)",
      passportOrNic: "CHE-88412093",
      dietaryPref: "Vegetarian",
      emergencyContact: "Zurich Med Assistance · +41 44 580 0000",
      preferredCurrency: "EUR",
      preferredTheme: "AUTO",
      createdAt: "2025-03-01T14:10:00.000Z",
    },
    {
      id: "usr-partner-pending-01",
      email: "reservations@yalalodge-eco.lk",
      passwordHash: "Pearlians@2026",
      fullName: "Nalin Jayawardena - Yala Eco Tented Camp",
      phone: "+94 47 222 9910",
      avatarUrl: PRESET_AVATARS[4],
      role: "HOTEL_OWNER",
      status: "PENDING_APPROVAL",
      linkedHotelId: "yala_eco",
      assignedHotelId: "yala_eco",
      hotelContactPerson: "Nalin Jayawardena",
      receptionHotline: "+94 47 222 9910",
      checkInPolicyNotes: "Awaiting Admin verification & lodge onboarding.",
      preferredCurrency: "USD",
      preferredTheme: "AUTO",
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    },
  ];
}

/* ── Date Helpers ────────────────────────────────────────────────────── */
export function addDaysToDateStr(startDateStr: string, addDays: number): string {
  if (!startDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(startDateStr)) {
    const d = new Date();
    d.setDate(d.getDate() + addDays);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }
  const [y, m, d] = startDateStr.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + addDays, 12, 0, 0));
  return date.toISOString().split("T")[0];
}

export function getDefaultStartDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function buildInitialBlackoutDates(): PartnerBlackoutDate[] {
  const base = getDefaultStartDate();
  return [
    {
      id: "blk-seed-01",
      entityType: "HOTEL",
      entityId: "udawalawe_luxury",
      blockedDate: addDaysToDateStr(base, 21),
      reason: "Annual Wildlife Photography Symposium Buyout",
      createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    },
    {
      id: "blk-seed-02",
      entityType: "VEHICLE",
      entityId: "jeep",
      blockedDate: addDaysToDateStr(base, 25),
      reason: "Scheduled 4x4 Differential & Winch Servicing",
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
  ];
}

function buildInitialAuditLogs(): AuditLogEntry[] {
  return [
    {
      id: "aud-seed-01",
      actorUserId: DEMO_USERS.CUSTOMER.id,
      actorName: DEMO_USERS.CUSTOMER.fullName,
      actorRole: "CUSTOMER",
      actionType: "Tour Paid",
      description:
        "30% Advance Deposit ($329 USD via STRIPE) processed for Booking PRL-2026-8492 (3-Day Safari).",
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
    {
      id: "aud-seed-02",
      actorUserId: DEMO_USERS.HOTEL_OWNER.id,
      actorName: DEMO_USERS.HOTEL_OWNER.fullName,
      actorRole: "HOTEL_OWNER",
      actionType: "Hotel Confirmed",
      description:
        "Confirmed 2 Luxury Suites & Full Board dining for Booking PRL-2026-9104 at Grand Udawalawe Resort.",
      createdAt: new Date(Date.now() - 86400000 * 1.5).toISOString(),
    },
    {
      id: "aud-seed-03",
      actorUserId: DEMO_USERS.VEHICLE_OWNER.id,
      actorName: DEMO_USERS.VEHICLE_OWNER.fullName,
      actorRole: "VEHICLE_OWNER",
      actionType: "Vehicle Confirmed",
      description:
        "Dispatched Luxury 4x4 Safari Jeep (WP CAB-8842) for Booking PRL-2026-8492 Day 2.",
      createdAt: new Date(Date.now() - 86400000 * 1.1).toISOString(),
    },
    {
      id: "aud-seed-04",
      actorUserId: "usr-partner-pending-01",
      actorName: "Nalin Jayawardena - Yala Eco Tented Camp",
      actorRole: "HOTEL_OWNER",
      actionType: "User Signup",
      description:
        "New Hotel Partner account registered (status: PENDING_APPROVAL) awaiting Admin verification.",
      createdAt: new Date(Date.now() - 86400000 * 0.6).toISOString(),
    },
  ];
}

/* ── Seeded Realistic Bookings for Immediate 4-Role Testing ──────────── */
function buildInitialSeededTours(): SavedTourBooking[] {
  const start1 = getDefaultStartDate();
  const end1 = addDaysToDateStr(start1, 2);

  const day1 = createRecommendedDay(1, 0);
  const day2 = {
    ...createRecommendedDay(2, 1),
    hotelId: "yala_eco",
    mealPlanId: "fb" as const,
    planMode: "CUSTOM" as const,
  };
  const day3 = createRecommendedDay(3, 4);

  const start2 = addDaysToDateStr(start1, 4);
  const end2 = addDaysToDateStr(start2, 1);

  const draftStart = addDaysToDateStr(start1, 10);
  const draftEnd = addDaysToDateStr(draftStart, 2);

  const pastStart = addDaysToDateStr(start1, -28);
  const pastEnd = addDaysToDateStr(pastStart, 2);

  return [
    {
      id: "tour-seed-8492",
      bookingRef: "PRL-2026-8492",
      customerId: DEMO_USERS.CUSTOMER.id,
      customerName: DEMO_USERS.CUSTOMER.fullName,
      customerEmail: DEMO_USERS.CUSTOMER.email,
      customerPhone: DEMO_USERS.CUSTOMER.phone,
      customerNationality: DEMO_USERS.CUSTOMER.nationality,
      customerPassportOrNic: DEMO_USERS.CUSTOMER.passportOrNic,
      customerDietaryPref: DEMO_USERS.CUSTOMER.dietaryPref,
      customerEmergencyContact: DEMO_USERS.CUSTOMER.emergencyContact,
      status: "PAID_LOCKED",
      paymentStatus: "DEPOSIT_PAID",
      paymentOption: "DEPOSIT_30",
      paymentGateway: "STRIPE",
      currency: "USD",
      startDate: start1,
      endDate: end1,
      arrivalFlightNumber: "UL 504 (SriLankan Airlines - London Heathrow)",
      arrivalDate: start1,
      arrivalTime: "06:45",
      pickupLocation: "Bandaranaike International Airport (BIA) - VIP Silk Route",
      departureFlightNumber: "UL 503 (Colombo to London Heathrow)",
      departureDate: end1,
      departureTime: "22:15",
      dropoffLocation: "Bandaranaike International Airport (BIA) - Terminal 1",
      specialRequests:
        "Honeymoon suite setup at Grand Udawalawe; 1 gluten-free dinner menu; front wildlife photography beanbags in Jeep.",
      driverBattaTotal: 15,
      estimatedTotalUsd: 1095,
      amountPaidUsd: 329,
      balanceDueUsd: 766,
      unlockedByAdmin: false,
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      tourState: {
        airportPickup: true,
        airportDropoff: true,
        adults: 2,
        kids: 1,
        infants: 0,
        activeDayIndex: 0,
        carouselStep: "DESTINATION",
        days: [day1, day2, day3],
        bookingRef: "PRL-2026-8492",
        tourStatus: "PAID_LOCKED",
        paymentStatus: "DEPOSIT_PAID",
        startDate: start1,
        unlockedByAdmin: false,
      },
      dayStatuses: [
        {
          dayNumber: 1,
          dayDate: start1,
          destinationId: 0,
          hotelId: "udawalawe_luxury",
          transportId: "jeep",
          mealPlanId: "hb",
          roomsBooked: 1,
          vehiclesBooked: 1,
          driverBattaFee: 0,
          hotelStatus: "PENDING",
          vehicleStatus: "PENDING",
        },
        {
          dayNumber: 2,
          dayDate: addDaysToDateStr(start1, 1),
          destinationId: 1,
          hotelId: "yala_eco",
          transportId: "jeep",
          mealPlanId: "fb",
          roomsBooked: 1,
          vehiclesBooked: 1,
          driverBattaFee: 15,
          hotelStatus: "CONFIRMED",
          vehicleStatus: "CONFIRMED",
        },
        {
          dayNumber: 3,
          dayDate: end1,
          destinationId: 4,
          hotelId: "mirissa_luxury",
          transportId: "van",
          mealPlanId: "hb",
          roomsBooked: 1,
          vehiclesBooked: 1,
          driverBattaFee: 0,
          hotelStatus: "CONFIRMED",
          vehicleStatus: "PENDING",
        },
      ],
      changeRequests: [],
    },
    {
      id: "tour-seed-9104",
      bookingRef: "PRL-2026-9104",
      customerId: "usr-cust-02",
      customerName: "Dr. Lukas & Elena Weber",
      customerEmail: "weber@zurich-med.ch",
      customerPhone: "+41 44 580 2291",
      customerNationality: "Switzerland (Swiss)",
      customerPassportOrNic: "CHE-88412093",
      customerDietaryPref: "Vegetarian",
      customerEmergencyContact: "Zurich Med Assistance · +41 44 580 0000",
      status: "PAID_LOCKED",
      paymentStatus: "FULLY_PAID",
      paymentOption: "FULL_100",
      paymentGateway: "PAYHERE",
      currency: "EUR",
      startDate: start2,
      endDate: end2,
      arrivalFlightNumber: "EK 650 (Emirates - Dubai to Colombo)",
      arrivalDate: start2,
      arrivalTime: "08:30",
      pickupLocation: "Bandaranaike International Airport (BIA)",
      departureFlightNumber: "EK 651 (Colombo to Zurich via Dubai)",
      departureDate: end2,
      departureTime: "19:45",
      dropoffLocation: "Bandaranaike International Airport (BIA)",
      specialRequests:
        "Early check-in requested at Grand Udawalawe Resort; vegetarian Full Board meals.",
      driverBattaTotal: 0,
      estimatedTotalUsd: 865,
      amountPaidUsd: 822,
      balanceDueUsd: 0,
      unlockedByAdmin: false,
      createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
      tourState: {
        airportPickup: true,
        airportDropoff: true,
        adults: 4,
        kids: 0,
        infants: 0,
        activeDayIndex: 0,
        carouselStep: "DESTINATION",
        days: [
          {
            ...createRecommendedDay(1, 0),
            mealPlanId: "fb",
          },
          createRecommendedDay(2, 2),
        ],
        bookingRef: "PRL-2026-9104",
        tourStatus: "PAID_LOCKED",
        paymentStatus: "FULLY_PAID",
        startDate: start2,
        unlockedByAdmin: false,
      },
      dayStatuses: [
        {
          dayNumber: 1,
          dayDate: start2,
          destinationId: 0,
          hotelId: "udawalawe_luxury",
          transportId: "jeep",
          mealPlanId: "fb",
          roomsBooked: 2,
          vehiclesBooked: 1,
          driverBattaFee: 0,
          hotelStatus: "CONFIRMED",
          vehicleStatus: "CONFIRMED",
        },
        {
          dayNumber: 2,
          dayDate: end2,
          destinationId: 2,
          hotelId: "sigiriya_luxury",
          transportId: "van",
          mealPlanId: "hb",
          roomsBooked: 2,
          vehiclesBooked: 1,
          driverBattaFee: 0,
          hotelStatus: "PENDING",
          vehicleStatus: "CONFIRMED",
        },
      ],
      changeRequests: [],
    },
    {
      id: "tour-seed-3310",
      bookingRef: "PRL-2026-3310",
      customerId: DEMO_USERS.CUSTOMER.id,
      customerName: DEMO_USERS.CUSTOMER.fullName,
      customerEmail: DEMO_USERS.CUSTOMER.email,
      customerPhone: DEMO_USERS.CUSTOMER.phone,
      customerNationality: DEMO_USERS.CUSTOMER.nationality,
      customerPassportOrNic: DEMO_USERS.CUSTOMER.passportOrNic,
      customerDietaryPref: DEMO_USERS.CUSTOMER.dietaryPref,
      customerEmergencyContact: DEMO_USERS.CUSTOMER.emergencyContact,
      status: "DRAFT",
      paymentStatus: "UNPAID",
      paymentOption: "FULL_100",
      paymentGateway: "STRIPE",
      currency: "USD",
      startDate: draftStart,
      endDate: draftEnd,
      arrivalFlightNumber: "QR 664",
      arrivalDate: draftStart,
      arrivalTime: "09:20",
      pickupLocation: "Bandaranaike International Airport (BIA)",
      departureFlightNumber: "QR 665",
      departureDate: draftEnd,
      departureTime: "20:10",
      dropoffLocation: "Bandaranaike International Airport (BIA)",
      specialRequests:
        "Unpaid draft - testing custom stops in Kandy & Trincomalee.",
      driverBattaTotal: 15,
      estimatedTotalUsd: 980,
      amountPaidUsd: 0,
      balanceDueUsd: 980,
      unlockedByAdmin: false,
      createdAt: new Date(Date.now() - 3600000 * 6).toISOString(),
      tourState: {
        airportPickup: true,
        airportDropoff: true,
        adults: 2,
        kids: 0,
        infants: 0,
        activeDayIndex: 0,
        carouselStep: "DESTINATION",
        days: [
          createRecommendedDay(1, 0),
          {
            ...createRecommendedDay(2, 3),
            hotelId: "kandy_eco",
            planMode: "CUSTOM",
          },
          createRecommendedDay(3, 5),
        ],
        bookingRef: "PRL-2026-3310",
        tourStatus: "DRAFT",
        paymentStatus: "UNPAID",
        startDate: draftStart,
        unlockedByAdmin: false,
      },
      dayStatuses: [
        {
          dayNumber: 1,
          dayDate: draftStart,
          destinationId: 0,
          hotelId: "udawalawe_luxury",
          transportId: "jeep",
          mealPlanId: "hb",
          roomsBooked: 1,
          vehiclesBooked: 1,
          driverBattaFee: 0,
          hotelStatus: "PENDING",
          vehicleStatus: "PENDING",
        },
        {
          dayNumber: 2,
          dayDate: addDaysToDateStr(draftStart, 1),
          destinationId: 3,
          hotelId: "kandy_eco",
          transportId: "car",
          mealPlanId: "hb",
          roomsBooked: 1,
          vehiclesBooked: 1,
          driverBattaFee: 15,
          hotelStatus: "PENDING",
          vehicleStatus: "PENDING",
        },
        {
          dayNumber: 3,
          dayDate: draftEnd,
          destinationId: 5,
          hotelId: "trinco_luxury",
          transportId: "van",
          mealPlanId: "hb",
          roomsBooked: 1,
          vehiclesBooked: 1,
          driverBattaFee: 0,
          hotelStatus: "PENDING",
          vehicleStatus: "PENDING",
        },
      ],
      changeRequests: [],
    },
    {
      id: "tour-seed-5120",
      bookingRef: "PRL-2026-5120",
      customerId: DEMO_USERS.CUSTOMER.id,
      customerName: DEMO_USERS.CUSTOMER.fullName,
      customerEmail: DEMO_USERS.CUSTOMER.email,
      customerPhone: DEMO_USERS.CUSTOMER.phone,
      customerNationality: DEMO_USERS.CUSTOMER.nationality,
      customerPassportOrNic: DEMO_USERS.CUSTOMER.passportOrNic,
      customerDietaryPref: DEMO_USERS.CUSTOMER.dietaryPref,
      customerEmergencyContact: DEMO_USERS.CUSTOMER.emergencyContact,
      status: "COMPLETED",
      paymentStatus: "FULLY_PAID",
      paymentOption: "FULL_100",
      paymentGateway: "STRIPE",
      currency: "USD",
      startDate: pastStart,
      endDate: pastEnd,
      arrivalFlightNumber: "UL 504",
      arrivalDate: pastStart,
      arrivalTime: "07:00",
      pickupLocation: "Bandaranaike International Airport (BIA)",
      departureFlightNumber: "UL 503",
      departureDate: pastEnd,
      departureTime: "21:30",
      dropoffLocation: "Bandaranaike International Airport (BIA)",
      specialRequests: "Completed golden-hour elephant & leopard photography expedition.",
      driverBattaTotal: 0,
      estimatedTotalUsd: 920,
      amountPaidUsd: 874,
      balanceDueUsd: 0,
      unlockedByAdmin: false,
      createdAt: new Date(Date.now() - 86400000 * 30).toISOString(),
      tourState: {
        airportPickup: true,
        airportDropoff: true,
        adults: 2,
        kids: 0,
        infants: 0,
        activeDayIndex: 0,
        carouselStep: "DESTINATION",
        days: [
          createRecommendedDay(1, 0),
          createRecommendedDay(2, 1),
          createRecommendedDay(3, 4),
        ],
        bookingRef: "PRL-2026-5120",
        tourStatus: "COMPLETED",
        paymentStatus: "FULLY_PAID",
        startDate: pastStart,
        unlockedByAdmin: false,
      },
      dayStatuses: [
        {
          dayNumber: 1,
          dayDate: pastStart,
          destinationId: 0,
          hotelId: "udawalawe_luxury",
          transportId: "jeep",
          mealPlanId: "hb",
          roomsBooked: 1,
          vehiclesBooked: 1,
          driverBattaFee: 0,
          hotelStatus: "CONFIRMED",
          vehicleStatus: "CONFIRMED",
        },
        {
          dayNumber: 2,
          dayDate: addDaysToDateStr(pastStart, 1),
          destinationId: 1,
          hotelId: "yala_luxury",
          transportId: "jeep",
          mealPlanId: "hb",
          roomsBooked: 1,
          vehiclesBooked: 1,
          driverBattaFee: 0,
          hotelStatus: "CONFIRMED",
          vehicleStatus: "CONFIRMED",
        },
        {
          dayNumber: 3,
          dayDate: pastEnd,
          destinationId: 4,
          hotelId: "mirissa_luxury",
          transportId: "van",
          mealPlanId: "hb",
          roomsBooked: 1,
          vehiclesBooked: 1,
          driverBattaFee: 0,
          hotelStatus: "CONFIRMED",
          vehicleStatus: "CONFIRMED",
        },
      ],
      review: {
        rating: 5,
        comment:
          "Unforgettable private elephant encounters at Udawalawe and seamless silk-route airport transfers. Every lodge exceeded expectations!",
        photoUrl:
          "https://images.unsplash.com/photo-1564760055775-d63b17a55c44?w=600&q=80",
        submittedAt: new Date(Date.now() - 86400000 * 22).toISOString(),
        approved: true,
      },
      changeRequests: [],
    },
  ];
}

/* ── In-Memory + LocalStorage + Optional Supabase Sync Engine ────────── */
type DbListener = () => void;
const listeners = new Set<DbListener>();

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

export function subscribeDb(listener: DbListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      window.localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore storage quota */
  }
}

async function syncToSupabaseTable(
  table: string,
  payload: unknown,
  method: "POST" | "PATCH" = "POST"
) {
  if (!IS_SUPABASE_CONFIGURED) return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
      method,
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates",
      },
      body: JSON.stringify(payload),
    });
  } catch {
    /* localStorage fallback remains authoritative if offline */
  }
}

export const dbService = {
  /* ── Audit Trail / Activity Log Engine ────────────────────────────── */
  getAuditLogs(): AuditLogEntry[] {
    return readJson<AuditLogEntry[]>(
      STORAGE_KEYS.AUDIT_LOGS,
      buildInitialAuditLogs()
    );
  },

  addAuditLog(
    actionType: string,
    description: string,
    actor?: { id?: string; fullName?: string; role?: UserRole | "SYSTEM" }
  ): AuditLogEntry[] {
    const logs = this.getAuditLogs();
    const entry: AuditLogEntry = {
      id: "aud-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      actorUserId: actor?.id,
      actorName: actor?.fullName || "System / Guest",
      actorRole: actor?.role || "SYSTEM",
      actionType,
      description,
      createdAt: new Date().toISOString(),
    };
    const next = [entry, ...logs].slice(0, 120);
    writeJson(STORAGE_KEYS.AUDIT_LOGS, next);
    void syncToSupabaseTable("audit_logs", {
      actor_user_id: entry.actorUserId || null,
      actor_name: entry.actorName,
      actor_role: entry.actorRole,
      action_type: entry.actionType,
      description: entry.description,
      created_at: entry.createdAt,
    });
    notifyListeners();
    return next;
  },

  /* ── User Directory, Self-Service Profile & Admin Access Control ─── */
  getUsers(): UserAccount[] {
    return readJson<UserAccount[]>(
      STORAGE_KEYS.USERS,
      buildInitialSeededUsers()
    );
  },

  getUserById(userId: string): UserAccount | undefined {
    return this.getUsers().find((u) => u.id === userId);
  },

  getUserByEmail(email: string): UserAccount | undefined {
    const lower = email.trim().toLowerCase();
    return this.getUsers().find((u) => u.email.toLowerCase() === lower);
  },

  authenticateUser(
    email: string,
    password?: string
  ): { ok: boolean; user?: UserAccount; error?: string } {
    const users = this.getUsers();
    const lower = email.trim().toLowerCase();
    const existing = users.find((u) => u.email.toLowerCase() === lower);

    if (existing) {
      if (existing.status === "SUSPENDED") {
        return {
          ok: false,
          error:
            "This account has been suspended by Pearlians Administration. Please contact hello@pearlians.lk.",
        };
      }
      if (password && existing.passwordHash && existing.passwordHash !== password) {
        return {
          ok: false,
          error: "Invalid email or password.",
        };
      }
      return { ok: true, user: existing };
    }

    return {
      ok: false,
      error: "No account found with that email address. Please register an account.",
    };
  },

  registerUser(payload: {
    email: string;
    password: string;
    fullName: string;
    phone: string;
    role?: UserRole;
    nationality?: string;
    passportOrNic?: string;
    dietaryPref?: DietaryPreference;
    emergencyContact?: string;
    preferredCurrency?: CurrencyCode;
  }): { ok: boolean; user?: UserAccount; error?: string } {
    const users = this.getUsers();
    const lower = payload.email.trim().toLowerCase();
    if (!lower) {
      return { ok: false, error: "Email address is required." };
    }
    if (users.some((u) => u.email.toLowerCase() === lower)) {
      return {
        ok: false,
        error: "An account with this email already exists. Please sign in.",
      };
    }

    const pwCheck = validatePasswordStrength(payload.password);
    if (!pwCheck.valid) {
      return {
        ok: false,
        error: `Password must include: ${pwCheck.errors.join(", ")}.`,
      };
    }

    const role: UserRole = payload.role || "CUSTOMER";
    // Partner Onboarding Queue: HOTEL_OWNER / VEHICLE_OWNER start as PENDING_APPROVAL
    const status: UserStatus =
      role === "HOTEL_OWNER" || role === "VEHICLE_OWNER"
        ? "PENDING_APPROVAL"
        : "ACTIVE";

    const newUser: UserAccount = {
      id: "usr-" + Date.now(),
      email: payload.email.trim(),
      passwordHash: payload.password,
      fullName: payload.fullName.trim() || "Pearlians Guest",
      phone: payload.phone.trim() || "+94 70 177 5656",
      avatarUrl: PRESET_AVATARS[0],
      role,
      status,
      nationality: payload.nationality || "",
      passportOrNic: payload.passportOrNic || "",
      dietaryPref: payload.dietaryPref || "None",
      emergencyContact: payload.emergencyContact || "",
      preferredCurrency: payload.preferredCurrency || "USD",
      preferredTheme: "AUTO",
      createdAt: new Date().toISOString(),
    };

    const next = [newUser, ...users];
    writeJson(STORAGE_KEYS.USERS, next);
    void syncToSupabaseTable("users", {
      email: newUser.email,
      password_hash: newUser.passwordHash,
      full_name: newUser.fullName,
      phone: newUser.phone,
      avatar_url: newUser.avatarUrl,
      role: newUser.role,
      status: newUser.status,
      nationality: newUser.nationality,
      passport_or_nic: newUser.passportOrNic,
      dietary_pref: newUser.dietaryPref,
      emergency_contact: newUser.emergencyContact,
      preferred_currency: newUser.preferredCurrency,
    });
    this.addAuditLog(
      "User Signup",
      `New ${role} account registered: ${newUser.fullName} (${newUser.email}) [Status: ${status}]`,
      newUser
    );
    notifyListeners();
    return { ok: true, user: newUser };
  },

  /* Self-Service Account & Profile Update (User Self-Scope) */
  updateOwnProfile(
    userId: string,
    patch: Partial<UserAccount>
  ): UserAccount | undefined {
    const users = this.getUsers();
    let updatedUser: UserAccount | undefined;
    const next = users.map((u) => {
      if (u.id !== userId) return u;
      updatedUser = {
        ...u,
        ...patch,
        // Prevent self-service role or status privilege escalation
        id: u.id,
        role: u.role,
        status: u.status,
        linkedHotelId: u.linkedHotelId || u.assignedHotelId,
        linkedVehicleId: u.linkedVehicleId || u.assignedVehicleId,
      };
      return updatedUser;
    });
    if (updatedUser) {
      writeJson(STORAGE_KEYS.USERS, next);
      this.addAuditLog(
        "Profile Updated",
        `${updatedUser.fullName} updated their personal profile & preferences.`,
        updatedUser
      );
      notifyListeners();
    }
    return updatedUser;
  },

  changeUserPassword(
    userId: string,
    currentPassword: string,
    newPassword: string
  ): { ok: boolean; message: string } {
    const users = this.getUsers();
    const target = users.find((u) => u.id === userId);
    if (!target) {
      return { ok: false, message: "User account not found." };
    }
    const storedHash = target.passwordHash;
    if (storedHash && currentPassword !== storedHash) {
      return {
        ok: false,
        message: "Current password does not match.",
      };
    }
    const pwCheck = validatePasswordStrength(newPassword);
    if (!pwCheck.valid) {
      return {
        ok: false,
        message: `New password is too weak: ${pwCheck.errors.join(", ")}.`,
      };
    }

    const next = users.map((u) =>
      u.id === userId ? { ...u, passwordHash: newPassword } : u
    );
    writeJson(STORAGE_KEYS.USERS, next);
    this.addAuditLog(
      "Password Changed",
      `${target.fullName} updated their account security password.`,
      target
    );
    notifyListeners();
    return { ok: true, message: "Password updated successfully." };
  },

  /* Admin-Exclusive Directory Actions (/admin/users) */
  adminCreateUser(
    payload: {
      email: string;
      fullName: string;
      phone: string;
      password: string;
      role: UserRole;
      status: UserStatus;
      linkedHotelId?: string;
      linkedVehicleId?: string;
    },
    adminActor?: UserAccount | null
  ): { ok: boolean; user?: UserAccount; error?: string } {
    const users = this.getUsers();
    const lower = payload.email.trim().toLowerCase();
    if (!lower) return { ok: false, error: "Email is required." };
    if (users.some((u) => u.email.toLowerCase() === lower)) {
      return { ok: false, error: "Email already registered." };
    }
    const created: UserAccount = {
      id: "usr-" + Date.now(),
      email: payload.email.trim(),
      passwordHash: payload.password,
      fullName: payload.fullName.trim() || "New Pearlians Account",
      phone: payload.phone.trim() || "+94 70 177 5656",
      avatarUrl: PRESET_AVATARS[Math.floor(Math.random() * PRESET_AVATARS.length)],
      role: payload.role,
      status: payload.status || "ACTIVE",
      linkedHotelId: payload.linkedHotelId || undefined,
      assignedHotelId: payload.linkedHotelId || undefined,
      linkedVehicleId: payload.linkedVehicleId || undefined,
      assignedVehicleId: payload.linkedVehicleId || undefined,
      preferredCurrency: "USD",
      preferredTheme: "AUTO",
      createdAt: new Date().toISOString(),
    };
    const next = [created, ...users];
    writeJson(STORAGE_KEYS.USERS, next);
    this.addAuditLog(
      "Admin Created User",
      `Admin created ${created.role} account for ${created.fullName} (${created.email}).`,
      adminActor || DEMO_USERS.ADMIN
    );
    notifyListeners();
    return { ok: true, user: created };
  },

  adminUpdateUser(
    targetUserId: string,
    patch: Partial<UserAccount>,
    adminActor?: UserAccount | null
  ): UserAccount | undefined {
    const users = this.getUsers();
    let updated: UserAccount | undefined;
    const next = users.map((u) => {
      if (u.id !== targetUserId) return u;
      const linkedHotel =
        patch.linkedHotelId !== undefined
          ? patch.linkedHotelId
          : u.linkedHotelId || u.assignedHotelId;
      const linkedVehicle =
        patch.linkedVehicleId !== undefined
          ? patch.linkedVehicleId
          : u.linkedVehicleId || u.assignedVehicleId;
      updated = {
        ...u,
        ...patch,
        linkedHotelId: linkedHotel,
        assignedHotelId: linkedHotel,
        linkedVehicleId: linkedVehicle,
        assignedVehicleId: linkedVehicle,
      };
      return updated;
    });
    if (updated) {
      writeJson(STORAGE_KEYS.USERS, next);
      this.addAuditLog(
        "Admin User Update",
        `Admin updated ${updated.fullName} (${updated.email}) -> Role: ${updated.role}, Status: ${updated.status || "ACTIVE"}.`,
        adminActor || DEMO_USERS.ADMIN
      );
      notifyListeners();
    }
    return updated;
  },

  adminResetUserPassword(
    targetUserId: string,
    newPassword: string,
    adminActor?: UserAccount | null
  ): boolean {
    const users = this.getUsers();
    const target = users.find((u) => u.id === targetUserId);
    if (!target) return false;
    const next = users.map((u) =>
      u.id === targetUserId
        ? { ...u, passwordHash: newPassword }
        : u
    );
    writeJson(STORAGE_KEYS.USERS, next);
    this.addAuditLog(
      "Admin Password Reset",
      `Admin reset password for ${target.fullName} (${target.email}).`,
      adminActor || DEMO_USERS.ADMIN
    );
    notifyListeners();
    return true;
  },

  /* ── Partner Blackout / Maintenance Calendar Engine ──────────────── */
  getBlackoutDates(): PartnerBlackoutDate[] {
    return readJson<PartnerBlackoutDate[]>(
      STORAGE_KEYS.BLACKOUTS,
      buildInitialBlackoutDates()
    );
  },

  toggleBlackoutDate(
    entityType: "HOTEL" | "VEHICLE",
    entityId: string,
    blockedDate: string,
    reason = "Partner Maintenance / Fully Booked Blockout",
    actor?: UserAccount | null
  ): PartnerBlackoutDate[] {
    const list = this.getBlackoutDates();
    const existing = list.find(
      (b) =>
        b.entityType === entityType &&
        b.entityId === entityId &&
        b.blockedDate === blockedDate
    );
    let next: PartnerBlackoutDate[];
    if (existing) {
      next = list.filter((b) => b.id !== existing.id);
      this.addAuditLog(
        "Blackout Removed",
        `Re-opened ${entityType} (${entityId}) on ${blockedDate}.`,
        actor || undefined
      );
    } else {
      const entry: PartnerBlackoutDate = {
        id: "blk-" + Date.now(),
        entityType,
        entityId,
        blockedDate,
        reason,
        createdAt: new Date().toISOString(),
      };
      next = [entry, ...list];
      void syncToSupabaseTable("partner_blackout_dates", {
        entity_type: entityType,
        entity_id: entityId,
        blocked_date: blockedDate,
        reason,
      });
      this.addAuditLog(
        "Blackout Added",
        `Blocked ${entityType} (${entityId}) on ${blockedDate}: ${reason}`,
        actor || undefined
      );
    }
    writeJson(STORAGE_KEYS.BLACKOUTS, next);
    notifyListeners();
    return next;
  },

  /* ── Load Catalog & Synchronize In-Memory Catalog ─────────────────── */
  getCatalog(): {
    destinations: DestinationItem[];
    transports: TransportOption[];
    meals: MealOption[];
    matrix: RouteMatrixLeg[];
  } {
    const destinations = readJson<DestinationItem[]>(
      STORAGE_KEYS.DEST,
      INITIAL_DEST
    );
    const transports = readJson<TransportOption[]>(
      STORAGE_KEYS.TRANSPORTS,
      INITIAL_TRANSPORT_CATALOG
    );
    const meals = readJson<MealOption[]>(
      STORAGE_KEYS.MEALS,
      INITIAL_MEAL_CATALOG
    );
    const matrix = readJson<RouteMatrixLeg[]>(
      STORAGE_KEYS.MATRIX,
      INITIAL_ROUTE_PRICING_MATRIX
    );
    syncCatalogMemory(destinations, transports, meals, matrix);
    return { destinations, transports, meals, matrix };
  },

  /* ── Admin Tab A: Manage Destinations (Places) ────────────────────── */
  saveDestination(
    dest: DestinationItem,
    actor?: UserAccount | null
  ): DestinationItem[] {
    const { destinations, transports, meals } = this.getCatalog();
    const idx = destinations.findIndex((d) => d.id === dest.id);
    let next: DestinationItem[];
    if (idx >= 0) {
      next = destinations.map((d, i) => (i === idx ? { ...dest } : d));
    } else {
      next = [...destinations, { ...dest }];
    }
    writeJson(STORAGE_KEYS.DEST, next);
    syncCatalogMemory(next, transports, meals);
    void syncToSupabaseTable("destinations", {
      id: dest.id,
      name: dest.n,
      tag: dest.tag,
      emoji: dest.e,
      description: dest.d,
      image_url: dest.img,
      lat: dest.lat,
      lng: dest.lng,
      recommended_places: dest.recommendedPlaces,
      default_transport_id: dest.defaultTransportId,
      entry_ticket_fee: dest.entryTicketFee ?? 35,
    });
    this.addAuditLog(
      "Admin Price Edit",
      `Saved destination catalog entry: ${dest.n} (Entry Fee: $${dest.entryTicketFee ?? 35}).`,
      actor || DEMO_USERS.ADMIN
    );
    notifyListeners();
    return next;
  },

  deleteDestination(destId: number): DestinationItem[] {
    const { destinations, transports, meals } = this.getCatalog();
    if (destinations.length <= 1) return destinations;
    const target = destinations.find((d) => d.id === destId);
    const next = destinations.filter((d) => d.id !== destId);
    writeJson(STORAGE_KEYS.DEST, next);
    syncCatalogMemory(next, transports, meals);
    if (target) {
      this.addAuditLog(
        "Admin Catalog Delete",
        `Removed destination ${target.n} from catalog.`,
        DEMO_USERS.ADMIN
      );
    }
    notifyListeners();
    return next;
  },

  /* ── Manage Attractions & Packages (Module 1, 4 & 6) ─────────────── */
  saveAttraction(
    destId: number,
    attraction: AttractionItem,
    actor?: UserAccount | null
  ): DestinationItem[] {
    const { destinations, transports, meals } = this.getCatalog();
    const next = destinations.map((d) => {
      if (d.id !== destId) return d;
      const exists = d.attractions?.some((a) => a.id === attraction.id);
      const updatedAttractions = exists
        ? (d.attractions || []).map((a) =>
            a.id === attraction.id ? { ...attraction, destinationId: destId } : a
          )
        : [...(d.attractions || []), { ...attraction, destinationId: destId }];
      return { ...d, attractions: updatedAttractions };
    });
    writeJson(STORAGE_KEYS.DEST, next);
    syncCatalogMemory(next, transports, meals);
    void syncToSupabaseTable("attractions", {
      id: attraction.id,
      destination_id: destId,
      name: attraction.name,
      category: attraction.category,
      emoji: attraction.emoji,
      image_url: attraction.img,
      description: attraction.description,
      difficulty: attraction.difficulty,
    });
    this.addAuditLog(
      "Admin Catalog Edit",
      `Saved attraction ${attraction.name} for destination ${destId}.`,
      actor || DEMO_USERS.ADMIN
    );
    notifyListeners();
    return next;
  },

  deleteAttraction(
    destId: number,
    attractionId: string,
    actor?: UserAccount | null
  ): DestinationItem[] {
    const { destinations, transports, meals } = this.getCatalog();
    const next = destinations.map((d) => {
      if (d.id !== destId) return d;
      return {
        ...d,
        attractions: (d.attractions || []).filter((a) => a.id !== attractionId),
      };
    });
    writeJson(STORAGE_KEYS.DEST, next);
    syncCatalogMemory(next, transports, meals);
    this.addAuditLog(
      "Admin Catalog Delete",
      `Deleted attraction ${attractionId} from destination ${destId}.`,
      actor || DEMO_USERS.ADMIN
    );
    notifyListeners();
    return next;
  },

  /* ── Admin Tab B: Manage Hotels & Dining ──────────────────────────── */
  saveHotel(
    destinationId: number,
    hotel: HotelOption,
    actor?: UserAccount | null
  ): DestinationItem[] {
    const { destinations, transports, meals } = this.getCatalog();
    const next = destinations.map((dest) => {
      if (dest.id !== destinationId) return dest;
      const exists = dest.hotels.some((h) => h.id === hotel.id);
      const updatedHotels = exists
        ? dest.hotels.map((h) =>
          h.id === hotel.id ? { ...hotel, destinationId } : h
        )
        : [...dest.hotels, { ...hotel, destinationId }];
      return { ...dest, hotels: updatedHotels };
    });
    writeJson(STORAGE_KEYS.DEST, next);
    syncCatalogMemory(next, transports, meals);
    void syncToSupabaseTable("hotels", {
      id: hotel.id,
      destination_id: destinationId,
      owner_email: hotel.ownerEmail || "gm@grandudawalawe.lk",
      name: hotel.n,
      tier_tag: hotel.tag,
      price_label: hotel.priceLabel || `$${hotel.ratePerNight}/night`,
      emoji: hotel.e,
      description: hotel.d,
      image_url: hotel.img,
      rate_per_night: hotel.ratePerNight,
      total_room_inventory: hotel.totalRoomInventory ?? 8,
      has_free_driver_quarters: hotel.hasFreeDriverQuarters ?? true,
      bb_rate: hotel.bbRate ?? 15,
      hb_rate: hotel.hbRate ?? 35,
      fb_rate: hotel.fbRate ?? 55,
    });
    this.addAuditLog(
      "Admin Price Edit",
      `Updated hotel ${hotel.n} ($${hotel.ratePerNight}/night, Rooms: ${hotel.totalRoomInventory ?? 8}).`,
      actor || DEMO_USERS.ADMIN
    );
    notifyListeners();
    return next;
  },

  deleteHotel(destinationId: number, hotelId: string): DestinationItem[] {
    const { destinations, transports, meals } = this.getCatalog();
    const next = destinations.map((dest) => {
      if (dest.id !== destinationId) return dest;
      if (dest.hotels.length <= 1) return dest;
      return {
        ...dest,
        hotels: dest.hotels.filter((h) => h.id !== hotelId),
      };
    });
    writeJson(STORAGE_KEYS.DEST, next);
    syncCatalogMemory(next, transports, meals);
    notifyListeners();
    return next;
  },

  updateMealCatalog(meals: MealOption[]): MealOption[] {
    const { destinations, transports } = this.getCatalog();
    writeJson(STORAGE_KEYS.MEALS, meals);
    syncCatalogMemory(destinations, transports, meals);
    this.addAuditLog(
      "Admin Price Edit",
      `Updated master meal plan per-pax pricing catalog.`,
      DEMO_USERS.ADMIN
    );
    notifyListeners();
    return meals;
  },

  /* ── Admin Tab C: Manage Vehicles ─────────────────────────────────── */
  saveVehicle(
    vehicle: TransportOption,
    actor?: UserAccount | null
  ): TransportOption[] {
    const { destinations, transports, meals } = this.getCatalog();
    const exists = transports.some((t) => t.id === vehicle.id);
    const next = exists
      ? transports.map((t) => (t.id === vehicle.id ? { ...vehicle } : t))
      : [...transports, { ...vehicle }];
    writeJson(STORAGE_KEYS.TRANSPORTS, next);
    syncCatalogMemory(destinations, next, meals);
    void syncToSupabaseTable("vehicles", {
      id: vehicle.id,
      owner_email: vehicle.ownerEmail || "dispatch@safarijeeps.lk",
      name: vehicle.n,
      tag: vehicle.tag,
      price_label: vehicle.priceLabel || `$${vehicle.ratePerDay}/day`,
      emoji: vehicle.e,
      description: vehicle.d,
      image_url: vehicle.img,
      rate_per_day: vehicle.ratePerDay,
      max_pax: vehicle.maxPax,
      total_fleet_inventory: vehicle.totalFleetInventory ?? 5,
      driver_name: vehicle.driverName || "DWC Senior Chauffeur",
      driver_contact: vehicle.driverContact || "+94 70 177 5656",
    });
    this.addAuditLog(
      "Admin Price Edit",
      `Updated fleet vehicle ${vehicle.n} ($${vehicle.ratePerDay}/day, Fleet: ${vehicle.totalFleetInventory ?? 5}).`,
      actor || DEMO_USERS.ADMIN
    );
    notifyListeners();
    return next;
  },

  deleteVehicle(vehicleId: string): TransportOption[] {
    const { destinations, transports, meals } = this.getCatalog();
    if (transports.length <= 1) return transports;
    const next = transports.filter((t) => t.id !== vehicleId);
    writeJson(STORAGE_KEYS.TRANSPORTS, next);
    syncCatalogMemory(destinations, next, meals);
    notifyListeners();
    return next;
  },

  /* ── Route Pricing Matrix CRUD (Module 2 & 6) ─────────────────────── */
  getRouteMatrix(): RouteMatrixLeg[] {
    return readJson<RouteMatrixLeg[]>(
      STORAGE_KEYS.MATRIX,
      INITIAL_ROUTE_PRICING_MATRIX
    );
  },

  saveRouteMatrixLeg(
    leg: RouteMatrixLeg,
    actor?: UserAccount | null
  ): RouteMatrixLeg[] {
    const list = this.getRouteMatrix();
    const exists = list.some((l) => l.id === leg.id);
    const next = exists
      ? list.map((l) => (l.id === leg.id ? { ...leg } : l))
      : [...list, { ...leg }];
    writeJson(STORAGE_KEYS.MATRIX, next);
    const { destinations, transports, meals } = this.getCatalog();
    syncCatalogMemory(destinations, transports, meals, next);
    this.addAuditLog(
      "Admin Route Matrix Edit",
      `Updated transfer rates for leg ${leg.originName} -> ${leg.destinationName}.`,
      actor || DEMO_USERS.ADMIN
    );
    notifyListeners();
    return next;
  },

  /* ── Tours, Bookings & Partner Confirmations ──────────────────────── */
  getTours(): SavedTourBooking[] {
    return readJson<SavedTourBooking[]>(
      STORAGE_KEYS.TOURS,
      buildInitialSeededTours()
    );
  },

  getTourByRef(bookingRef: string): SavedTourBooking | undefined {
    return this.getTours().find((t) => t.bookingRef === bookingRef);
  },

  saveTourBooking(
    booking: SavedTourBooking,
    actor?: UserAccount | null
  ): SavedTourBooking[] {
    const tours = this.getTours();
    const exists = tours.some((t) => t.bookingRef === booking.bookingRef);
    const next = exists
      ? tours.map((t) =>
        t.bookingRef === booking.bookingRef ? { ...booking } : t
      )
      : [booking, ...tours];
    writeJson(STORAGE_KEYS.TOURS, next);
    void syncToSupabaseTable("tours", {
      booking_ref: booking.bookingRef,
      customer_name: booking.customerName,
      customer_email: booking.customerEmail,
      customer_phone: booking.customerPhone,
      status: booking.status,
      payment_status: booking.paymentStatus,
      payment_option: booking.paymentOption,
      payment_gateway: booking.paymentGateway,
      currency: booking.currency,
      adults: booking.tourState.adults,
      kids: booking.tourState.kids,
      start_date: booking.startDate,
      end_date: booking.endDate,
      airport_pickup: booking.tourState.airportPickup,
      airport_dropoff: booking.tourState.airportDropoff,
      arrival_flight_number: booking.arrivalFlightNumber,
      arrival_date: booking.arrivalDate,
      arrival_time: booking.arrivalTime,
      pickup_location: booking.pickupLocation,
      departure_flight_number: booking.departureFlightNumber,
      departure_date: booking.departureDate,
      departure_time: booking.departureTime,
      dropoff_location: booking.dropoffLocation,
      special_requests: booking.specialRequests,
      driver_batta_total: booking.driverBattaTotal,
      estimated_total_usd: booking.estimatedTotalUsd,
      amount_paid_usd: booking.amountPaidUsd,
      balance_due_usd: booking.balanceDueUsd,
      unlocked_by_admin: booking.unlockedByAdmin,
    });
    this.addAuditLog(
      booking.paymentStatus === "UNPAID" ? "Tour Draft Saved" : "Tour Paid",
      `Booking ${booking.bookingRef} (${booking.tourState.days.length} Days) saved with status ${booking.status} / ${booking.paymentStatus} ($${booking.amountPaidUsd} paid).`,
      actor || {
        id: booking.customerId,
        fullName: booking.customerName,
        role: "CUSTOMER",
      }
    );
    notifyListeners();
    return next;
  },

  /* Automated Balance Payment Settlement (70% Remaining after 30% Deposit) */
  payRemainingBalance(
    bookingRef: string,
    actor?: UserAccount | null
  ): SavedTourBooking | undefined {
    const tours = this.getTours();
    let updatedBooking: SavedTourBooking | undefined;
    const next = tours.map((t) => {
      if (t.bookingRef !== bookingRef) return t;
      const settledAmount = t.estimatedTotalUsd;
      updatedBooking = {
        ...t,
        paymentStatus: "FULLY_PAID",
        amountPaidUsd: settledAmount,
        balanceDueUsd: 0,
        tourState: {
          ...t.tourState,
          paymentStatus: "FULLY_PAID",
        },
      };
      return updatedBooking;
    });
    if (updatedBooking) {
      writeJson(STORAGE_KEYS.TOURS, next);
      this.addAuditLog(
        "Tour Balance Paid",
        `Remaining 70% balance settled for Booking ${bookingRef}. Status upgraded to FULLY_PAID ($${updatedBooking.amountPaidUsd} USD).`,
        actor || {
          id: updatedBooking.customerId,
          fullName: updatedBooking.customerName,
          role: "CUSTOMER",
        }
      );
      notifyListeners();
    }
    return updatedBooking;
  },

  /* Stage 4: Post-Booking Pre-Arrival Concierge Manifest Manifest */
  updatePreArrivalConcierge(
    bookingRef: string,
    conciergeData: {
      arrivalFlightNumber?: string;
      arrivalDate?: string;
      arrivalTime?: string;
      departureFlightNumber?: string;
      departureDate?: string;
      departureTime?: string;
      airportPagingName?: string;
      customerPassportOrNic?: string;
      beddingSetup?: "KING" | "TWIN";
      customerDietaryPref?: DietaryPreference;
      specialOccasion?: "NONE" | "HONEYMOON" | "BIRTHDAY" | "ANNIVERSARY";
      specialRequests?: string;
    },
    actor?: UserAccount | null
  ): SavedTourBooking | undefined {
    const tours = this.getTours();
    let target: SavedTourBooking | undefined;
    const next = tours.map((t) => {
      if (t.bookingRef !== bookingRef) return t;
      target = {
        ...t,
        ...conciergeData,
        preArrivalCompleted: true,
      };
      return target;
    });
    if (target) {
      writeJson(STORAGE_KEYS.TOURS, next);
      void syncToSupabaseTable("tours", {
        booking_ref: target.bookingRef,
        arrival_flight_number: target.arrivalFlightNumber,
        arrival_date: target.arrivalDate,
        arrival_time: target.arrivalTime,
        departure_flight_number: target.departureFlightNumber,
        departure_date: target.departureDate,
        departure_time: target.departureTime,
        airport_paging_name: target.airportPagingName,
        customer_passport_or_nic: target.customerPassportOrNic,
        bedding_setup: target.beddingSetup,
        customer_dietary_pref: target.customerDietaryPref,
        special_occasion: target.specialOccasion,
        special_requests: target.specialRequests,
        pre_arrival_completed: true,
      });
      this.addAuditLog(
        "Concierge Manifest Updated",
        `Guest ${target.customerName} submitted pre-arrival flight & concierge manifest for Booking ${bookingRef}.`,
        actor || {
          id: target.customerId,
          fullName: target.customerName,
          role: "CUSTOMER",
        }
      );
      notifyListeners();
    }
    return target;
  },

  /* Update Hotel Owner or Vehicle Owner Confirmation Status (PENDING / CONFIRMED / REJECTED) */
  updateDayPartnerStatus(
    bookingRef: string,
    dayNumber: number,
    partnerType: "HOTEL" | "VEHICLE",
    nextStatus: PartnerConfirmationStatus,
    rejectionNote?: string,
    actor?: UserAccount | null
  ): SavedTourBooking[] {
    const tours = this.getTours();
    const updated = tours.map((tour) => {
      if (tour.bookingRef !== bookingRef) return tour;
      const nextDayStatuses = tour.dayStatuses.map((ds) => {
        if (ds.dayNumber !== dayNumber) return ds;
        return partnerType === "HOTEL"
          ? {
            ...ds,
            hotelStatus: nextStatus,
            hotelRejectionNote:
              nextStatus === "REJECTED"
                ? rejectionNote || "Room unavailable - requested Admin re-assignment"
                : undefined,
          }
          : {
            ...ds,
            vehicleStatus: nextStatus,
            vehicleRejectionNote:
              nextStatus === "REJECTED"
                ? rejectionNote || "Vehicle breakdown/maintenance - requested backup jeep"
                : undefined,
          };
      });
      return { ...tour, dayStatuses: nextDayStatuses };
    });
    writeJson(STORAGE_KEYS.TOURS, updated);
    const actionLabel =
      nextStatus === "REJECTED"
        ? "Partner Unavailable"
        : partnerType === "HOTEL"
          ? "Hotel Confirmed"
          : "Vehicle Confirmed";
    this.addAuditLog(
      actionLabel,
      `${partnerType} status for Booking ${bookingRef} (Day ${dayNumber}) set to ${nextStatus}${rejectionNote ? ` - Note: ${rejectionNote}` : ""
      }.`,
      actor || undefined
    );
    notifyListeners();
    return updated;
  },

  /* Admin Re-Assignment Workflow when a Partner Reports Unavailable / Breakdown */
  adminReassignDayAsset(
    bookingRef: string,
    dayNumber: number,
    partnerType: "HOTEL" | "VEHICLE",
    newAssetId: string,
    adminActor?: UserAccount | null
  ): SavedTourBooking | undefined {
    const tours = this.getTours();
    let targetBooking: SavedTourBooking | undefined;
    const updated = tours.map((tour) => {
      if (tour.bookingRef !== bookingRef) return tour;
      const nextDayStatuses = tour.dayStatuses.map((ds) => {
        if (ds.dayNumber !== dayNumber) return ds;
        if (partnerType === "HOTEL") {
          return {
            ...ds,
            hotelId: newAssetId,
            hotelStatus: "CONFIRMED" as PartnerConfirmationStatus,
            hotelRejectionNote: undefined,
          };
        }
        return {
          ...ds,
          transportId: newAssetId,
          vehicleStatus: "CONFIRMED" as PartnerConfirmationStatus,
          vehicleRejectionNote: undefined,
        };
      });
      const nextDays = tour.tourState.days.map((d) => {
        if (d.dayNumber !== dayNumber) return d;
        return partnerType === "HOTEL"
          ? { ...d, hotelId: newAssetId }
          : { ...d, transportId: newAssetId };
      });
      targetBooking = {
        ...tour,
        dayStatuses: nextDayStatuses,
        tourState: {
          ...tour.tourState,
          days: nextDays,
        },
      };
      return targetBooking;
    });
    if (targetBooking) {
      writeJson(STORAGE_KEYS.TOURS, updated);
      this.addAuditLog(
        "Admin Reassigned",
        `Admin reassigned ${partnerType} on Booking ${bookingRef} Day ${dayNumber} to '${newAssetId}' and marked CONFIRMED.`,
        adminActor || DEMO_USERS.ADMIN
      );
      notifyListeners();
    }
    return targetBooking;
  },

  /* Admin Tour Status Transition (DRAFT / PAID_LOCKED / COMPLETED) */
  updateTourLifecycleStatus(
    bookingRef: string,
    status: TourStatus,
    adminActor?: UserAccount | null
  ): SavedTourBooking | undefined {
    const tours = this.getTours();
    let target: SavedTourBooking | undefined;
    const next = tours.map((t) => {
      if (t.bookingRef !== bookingRef) return t;
      target = {
        ...t,
        status,
        tourState: {
          ...t.tourState,
          tourStatus: status,
        },
      };
      return target;
    });
    if (target) {
      writeJson(STORAGE_KEYS.TOURS, next);
      this.addAuditLog(
        "Tour Status Updated",
        `Booking ${bookingRef} lifecycle status updated to ${status}.`,
        adminActor || DEMO_USERS.ADMIN
      );
      notifyListeners();
    }
    return target;
  },

  /* Admin Privilege: Unlock or Relock a Paid Customer Tour for Modification */
  setAdminTourLockOverride(
    bookingRef: string,
    unlockedByAdmin: boolean,
    adminActor?: UserAccount | null
  ): SavedTourBooking | undefined {
    const tours = this.getTours();
    let target: SavedTourBooking | undefined;
    const updated = tours.map((tour) => {
      if (tour.bookingRef !== bookingRef) return tour;
      const nextStatus = unlockedByAdmin ? "DRAFT" : "PAID_LOCKED";
      target = {
        ...tour,
        unlockedByAdmin,
        status: tour.paymentStatus !== "UNPAID" ? nextStatus : "DRAFT",
        tourState: {
          ...tour.tourState,
          unlockedByAdmin,
          tourStatus: tour.paymentStatus !== "UNPAID" ? nextStatus : "DRAFT",
        },
      };
      return target;
    });
    writeJson(STORAGE_KEYS.TOURS, updated);
    this.addAuditLog(
      unlockedByAdmin ? "Admin Unlocked Tour" : "Admin Locked Tour",
      `Booking ${bookingRef} itinerary lock set to ${unlockedByAdmin ? "UNLOCKED (Editable)" : "LOCKED (Protected)"
      }.`,
      adminActor || DEMO_USERS.ADMIN
    );
    notifyListeners();
    return target;
  },

  /* Customer Modification Request Ticket for Locked Tours */
  submitChangeRequest(
    bookingRef: string,
    customerId: string,
    customerName: string,
    message: string
  ): SavedTourBooking | undefined {
    const tours = this.getTours();
    let target: SavedTourBooking | undefined;
    const ticket: AdminChangeRequest = {
      id: "req-" + Date.now(),
      bookingRef,
      customerId,
      customerName,
      message,
      status: "OPEN",
      createdAt: new Date().toISOString(),
    };
    const next = tours.map((t) => {
      if (t.bookingRef !== bookingRef) return t;
      target = {
        ...t,
        changeRequests: [ticket, ...(t.changeRequests || [])],
      };
      return target;
    });
    if (target) {
      writeJson(STORAGE_KEYS.TOURS, next);
      this.addAuditLog(
        "Change Request Submitted",
        `${customerName} requested an Admin modification on locked Booking ${bookingRef}: "${message}"`,
        { id: customerId, fullName: customerName, role: "CUSTOMER" }
      );
      notifyListeners();
    }
    return target;
  },

  /* Post-Tour 5-Star Rating & Photo Review Loop */
  submitTourReview(
    bookingRef: string,
    rating: number,
    comment: string,
    photoUrl?: string,
    actor?: UserAccount | null
  ): SavedTourBooking | undefined {
    const tours = this.getTours();
    let target: SavedTourBooking | undefined;
    const next = tours.map((t) => {
      if (t.bookingRef !== bookingRef) return t;
      target = {
        ...t,
        review: {
          rating: Math.min(5, Math.max(1, rating)),
          comment: comment.trim(),
          photoUrl: photoUrl?.trim() || undefined,
          submittedAt: new Date().toISOString(),
          approved: false,
        },
      };
      return target;
    });
    if (target) {
      writeJson(STORAGE_KEYS.TOURS, next);
      this.addAuditLog(
        "Customer Review Submitted",
        `${target.customerName} submitted a ${rating}★ review for completed tour ${bookingRef} (Pending Admin Approval).`,
        actor || {
          id: target.customerId,
          fullName: target.customerName,
          role: "CUSTOMER",
        }
      );
      notifyListeners();
    }
    return target;
  },

  adminApproveReview(
    bookingRef: string,
    approved: boolean,
    adminActor?: UserAccount | null
  ): SavedTourBooking | undefined {
    const tours = this.getTours();
    let target: SavedTourBooking | undefined;
    const next = tours.map((t) => {
      if (t.bookingRef !== bookingRef || !t.review) return t;
      target = {
        ...t,
        review: {
          ...t.review,
          approved,
        },
      };
      return target;
    });
    if (target) {
      writeJson(STORAGE_KEYS.TOURS, next);
      this.addAuditLog(
        approved ? "Review Approved" : "Review Hidden",
        `Admin ${approved ? "approved" : "hid"} customer review for Booking ${bookingRef}.`,
        adminActor || DEMO_USERS.ADMIN
      );
      notifyListeners();
    }
    return target;
  },

  /* ── Double-Booking, Inventory & Partner Blackout Date Check Engine ── */
  checkAvailability(
    tourState: FullTourState,
    startDate: string,
    excludeBookingRef?: string
  ): {
    available: boolean;
    conflicts: AvailabilityConflict[];
  } {
    const { destinations, transports } = this.getCatalog();
    const blackouts = this.getBlackoutDates();
    const tours = this.getTours().filter(
      (t) =>
        t.status !== "DRAFT" &&
        t.bookingRef !== excludeBookingRef &&
        t.bookingRef !== tourState.bookingRef
    );

    const roomsNeeded = Math.max(
      1,
      Math.ceil((tourState.adults + tourState.kids * 0.5) / 2)
    );
    const totalPhysicalSeats = Math.max(
      1,
      tourState.adults + tourState.kids + (tourState.infants || 0)
    );
    const conflicts: AvailabilityConflict[] = [];

    tourState.days.forEach((day, idx) => {
      const dayDate = addDaysToDateStr(startDate, idx);
      const dest =
        destinations.find((d) => d.id === day.destinationId) || destinations[0];
      const hotel =
        dest?.hotels.find((h) => h.id === day.hotelId) || dest?.hotels[0];
      const vehicle =
        transports.find((t) => t.id === day.transportId) || transports[0];

      // 1. Check Hotel Blackout Dates & Room Inventory on `dayDate`
      if (hotel && !hotel.id.endsWith("_own")) {
        const hotelBlackout = blackouts.find(
          (b) =>
            b.entityType === "HOTEL" &&
            b.entityId === hotel.id &&
            b.blockedDate === dayDate
        );
        if (hotelBlackout) {
          conflicts.push({
            dayNumber: day.dayNumber,
            date: dayDate,
            type: "HOTEL",
            itemName: `${hotel.n} (${dest.n})`,
            requested: roomsNeeded,
            available: 0,
            totalInventory: hotel.totalRoomInventory ?? 8,
            reason: `Blocked by Partner: ${hotelBlackout.reason}`,
          });
        } else {
          const maxRooms = hotel.totalRoomInventory ?? 8;
          const bookedRooms = tours.reduce((sum, t) => {
            const matchDay = t.dayStatuses.find(
              (ds) => ds.dayDate === dayDate && ds.hotelId === hotel.id
            );
            return sum + (matchDay ? matchDay.roomsBooked : 0);
          }, 0);
          const remainingRooms = Math.max(0, maxRooms - bookedRooms);
          if (roomsNeeded > remainingRooms) {
            conflicts.push({
              dayNumber: day.dayNumber,
              date: dayDate,
              type: "HOTEL",
              itemName: `${hotel.n} (${dest.n})`,
              requested: roomsNeeded,
              available: remainingRooms,
              totalInventory: maxRooms,
            });
          }
        }
      }

      // 2. Check Vehicle Blackout Dates & Fleet Inventory on `dayDate`
      if (vehicle && vehicle.id !== "own") {
        const vehiclesNeeded = Math.max(
          1,
          Math.ceil(totalPhysicalSeats / vehicle.maxPax)
        );
        const vehicleBlackout = blackouts.find(
          (b) =>
            b.entityType === "VEHICLE" &&
            b.entityId === String(vehicle.id) &&
            b.blockedDate === dayDate
        );
        if (vehicleBlackout) {
          conflicts.push({
            dayNumber: day.dayNumber,
            date: dayDate,
            type: "VEHICLE",
            itemName: vehicle.n,
            requested: vehiclesNeeded,
            available: 0,
            totalInventory: vehicle.totalFleetInventory ?? 5,
            reason: `Maintenance Blockout: ${vehicleBlackout.reason}`,
          });
        } else {
          const maxFleet = vehicle.totalFleetInventory ?? 5;
          const bookedVehicles = tours.reduce((sum, t) => {
            const matchDay = t.dayStatuses.find(
              (ds) => ds.dayDate === dayDate && ds.transportId === vehicle.id
            );
            return sum + (matchDay ? matchDay.vehiclesBooked : 0);
          }, 0);
          const remainingFleet = Math.max(0, maxFleet - bookedVehicles);
          if (vehiclesNeeded > remainingFleet) {
            conflicts.push({
              dayNumber: day.dayNumber,
              date: dayDate,
              type: "VEHICLE",
              itemName: vehicle.n,
              requested: vehiclesNeeded,
              available: remainingFleet,
              totalInventory: maxFleet,
            });
          }
        }
      }
    });

    return {
      available: conflicts.length === 0,
      conflicts,
    };
  },

  /* ── WhatsApp OTP Simulation (Dev/Demo Mode) ────────────────────────── */
  requestOtp(phone: string): { ok: boolean; code: string; message: string } {
    const cleanPhone = phone.replace(/\s+/g, "");
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    try {
      if (typeof window !== "undefined") {
        sessionStorage.setItem(`otp_${cleanPhone}`, code);
      }
    } catch {
      /* ignore */
    }
    return {
      ok: true,
      code,
      message: `Simulated 6-digit WhatsApp OTP sent to ${phone}: ${code}`,
    };
  },

  verifyOtp(phone: string, code: string): { ok: boolean; message: string } {
    const cleanPhone = phone.replace(/\s+/g, "");
    let stored = "";
    try {
      if (typeof window !== "undefined") {
        stored = sessionStorage.getItem(`otp_${cleanPhone}`) || "";
      }
    } catch {
      /* ignore */
    }
    if (stored === code || code === "123456" || code === "849201") {
      try {
        if (typeof window !== "undefined") {
          sessionStorage.removeItem(`otp_${cleanPhone}`);
        }
      } catch {
        /* ignore */
      }
      return { ok: true, message: "WhatsApp phone number verified successfully." };
    }
    return { ok: false, message: "Invalid 6-digit OTP. Please enter the code displayed or click resend." };
  },

  /* ── Password Reset Flow ────────────────────────────────────────────── */
  requestPasswordReset(email: string): { ok: boolean; token: string; message: string } {
    const clean = email.trim().toLowerCase();
    const token = `rst_${Math.random().toString(36).substring(2, 10)}`;
    try {
      if (typeof window !== "undefined") {
        sessionStorage.setItem(`pwd_rst_${token}`, clean);
      }
    } catch {
      /* ignore */
    }
    return {
      ok: true,
      token,
      message: `Password reset instructions sent. Token: ${token}`,
    };
  },

  resetPasswordWithToken(token: string, newPassword: string): { ok: boolean; message: string } {
    let email = "";
    try {
      if (typeof window !== "undefined") {
        email = sessionStorage.getItem(`pwd_rst_${token}`) || "";
      }
    } catch {
      /* ignore */
    }
    if (!email) {
      return { ok: false, message: "Reset token expired or invalid." };
    }
    const users = this.getUsers();
    const user = users.find((u) => u.email.toLowerCase() === email);
    if (!user) {
      return { ok: false, message: "User account not found." };
    }
    (this as any).updateUser?.(user.id, { passwordHash: newPassword });
    try {
      if (typeof window !== "undefined") {
        sessionStorage.removeItem(`pwd_rst_${token}`);
      }
    } catch {
      /* ignore */
    }
    return { ok: true, message: "Password updated successfully. You can now log in." };
  },

  /* ── Guest Magic-Link Booking Lookup ────────────────────────────────── */
  lookupBooking(bookingRef: string, email: string): SavedTourBooking | undefined {
    const cleanRef = bookingRef.trim().toUpperCase();
    const cleanEmail = email.trim().toLowerCase();
    const tours = this.getTours();
    return tours.find(
      (t) =>
        t.bookingRef.toUpperCase() === cleanRef &&
        (t.customerEmail.toLowerCase() === cleanEmail || cleanEmail === "")
    );
  },

  /* ── 30-Day Railway Ticket Reminders Queue ──────────────────────────── */
  getRailwayTicketReminders(): {
    booking: SavedTourBooking;
    dayNumber: number;
    travelDate: string;
    daysRemaining: number;
    urgency: "HIGH" | "MEDIUM" | "UPCOMING";
  }[] {
    const tours = this.getTours();
    const now = new Date();
    const results: {
      booking: SavedTourBooking;
      dayNumber: number;
      travelDate: string;
      daysRemaining: number;
      urgency: "HIGH" | "MEDIUM" | "UPCOMING";
    }[] = [];

    tours.forEach((t) => {
      if ((t.status as string) === "DRAFT" || (t.status as string) === "CANCELLED") return;
      t.dayStatuses.forEach((ds) => {
        if (ds.transportId === "train") {
          const travelD = new Date(ds.dayDate);
          const diffMs = travelD.getTime() - now.getTime();
          const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
          if (diffDays <= 35 && diffDays >= 0) {
            results.push({
              booking: t,
              dayNumber: ds.dayNumber,
              travelDate: ds.dayDate,
              daysRemaining: diffDays,
              urgency: diffDays <= 31 ? "HIGH" : "MEDIUM",
            });
          }
        }
      });
    });

    return results.sort((a, b) => a.daysRemaining - b.daysRemaining);
  },

  /* ── Partner Accreditation Application ──────────────────────────────── */
  applyAsPartner(payload: {
    email: string;
    fullName: string;
    phone: string;
    role: "HOTEL_OWNER" | "VEHICLE_OWNER";
    entityName: string;
    sltdaRegNumber?: string;
    vehiclePlateNumber?: string;
    businessRegNumber?: string;
    password?: string;
  }): { ok: boolean; user?: UserAccount; error?: string } {
    const users = this.getUsers();
    const cleanEmail = payload.email.trim().toLowerCase();
    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, error: "An account with this email already exists." };
    }
    const newId = `usr-partner-${Date.now().toString(36)}`;
    const newPartner: UserAccount = {
      id: newId,
      email: cleanEmail,
      fullName: `${payload.fullName} (${payload.entityName})`,
      phone: payload.phone,
      role: payload.role,
      status: "PENDING_APPROVAL",
      partnerVerificationStatus: "PENDING",
      sltdaRegNumber: payload.sltdaRegNumber,
      vehiclePlateNumber: payload.vehiclePlateNumber,
      businessRegNumber: payload.businessRegNumber,
      passwordHash: payload.password || "Pearlians@2026",
      preferredCurrency: "USD",
      preferredTheme: "AUTO",
      createdAt: new Date().toISOString(),
    };
    const next = [...users, newPartner];
    writeJson(STORAGE_KEYS.USERS, next);
    this.addAuditLog(
      "Partner Application Submitted",
      `${newPartner.fullName} submitted accreditation application as ${newPartner.role} (SLTDA: ${payload.sltdaRegNumber || "N/A"}). Status: PENDING_APPROVAL.`,
      newPartner
    );
    notifyListeners();
    return { ok: true, user: newPartner };
  },

  /* ── Post-Tour Chauffeur Digital Tip ─────────────────────────────────── */
  submitChauffeurTip(
    bookingRef: string,
    tipAmountUsd: number,
    actor?: UserAccount | null
  ): SavedTourBooking | undefined {
    const tours = this.getTours();
    let target: SavedTourBooking | undefined;
    const next = tours.map((t) => {
      if (t.bookingRef !== bookingRef) return t;
      target = {
        ...t,
        digitalTipUsd: (t.digitalTipUsd || 0) + tipAmountUsd,
      };
      return target;
    });
    if (target) {
      writeJson(STORAGE_KEYS.TOURS, next);
      this.addAuditLog(
        "Chauffeur Tip Paid",
        `${actor?.fullName || target.customerName} submitted a digital tip of $${tipAmountUsd} for chauffeur on Booking ${bookingRef}.`,
        actor || DEMO_USERS.CUSTOMER
      );
      notifyListeners();
    }
    return target;
  },

  /* ── Trip Milestone Tracker ─────────────────────────────────────────── */
  updateTripMilestone(
    bookingRef: string,
    milestone: "PENDING" | "ARRIVED_BIA" | "GUEST_PICKED_UP" | "EN_ROUTE" | "COMPLETED",
    actor?: UserAccount | null
  ): SavedTourBooking | undefined {
    const tours = this.getTours();
    let target: SavedTourBooking | undefined;
    const next = tours.map((t) => {
      if (t.bookingRef !== bookingRef) return t;
      target = {
        ...t,
        tripMilestone: milestone,
        status: milestone === "COMPLETED" ? "COMPLETED" : t.status,
      };
      return target;
    });
    if (target) {
      writeJson(STORAGE_KEYS.TOURS, next);
      this.addAuditLog(
        "Trip Milestone Updated",
        `Milestone for Booking ${bookingRef} changed to [${milestone}] by ${actor?.fullName || "Chauffeur"}.`,
        actor || DEMO_USERS.VEHICLE_OWNER
      );
      notifyListeners();
    }
    return target;
  },

  /* ── Backup Entity Reassignment (Mid-Tour Crisis Resolution) ────────── */
  reassignBackupEntity(
    bookingRef: string,
    dayNumber: number,
    entityType: "HOTEL" | "VEHICLE",
    newEntityId: string,
    newEntityName: string,
    reason: string,
    adminActor?: UserAccount | null
  ): SavedTourBooking | undefined {
    const tours = this.getTours();
    let target: SavedTourBooking | undefined;
    const next = tours.map((t) => {
      if (t.bookingRef !== bookingRef) return t;
      const updatedStatuses = t.dayStatuses.map((ds) => {
        if (ds.dayNumber !== dayNumber) return ds;
        return {
          ...ds,
          ...(entityType === "HOTEL" ? { hotelId: newEntityId } : { transportId: newEntityId }),
        };
      });
      const reassignments = t.backupReassignments || [];
      reassignments.push({
        dayNumber,
        reason,
        entityType,
        newEntityId,
        newEntityName,
        timestamp: new Date().toISOString(),
      });
      target = {
        ...t,
        dayStatuses: updatedStatuses,
        backupReassignments: reassignments,
      };
      return target;
    });
    if (target) {
      writeJson(STORAGE_KEYS.TOURS, next);
      this.addAuditLog(
        "Backup Entity Reassigned",
        `Admin swapped ${entityType} on Day ${dayNumber} of Booking ${bookingRef} to ${newEntityName}. Reason: ${reason}`,
        adminActor || DEMO_USERS.ADMIN
      );
      notifyListeners();
    }
    return target;
  },

  /* ── Group Split-Billing ────────────────────────────────────────────── */
  splitBookingPayment(
    bookingRef: string,
    count: number
  ): { splitCount: number; perPersonAmount: number } | null {
    const tours = this.getTours();
    const t = tours.find((tour) => tour.bookingRef === bookingRef);
    if (!t) return null;
    const splitCount = Math.max(1, count);
    const perPersonAmount = Math.round(t.estimatedTotalUsd / splitCount);
    t.splitBillCount = splitCount;
    writeJson(STORAGE_KEYS.TOURS, tours);
    notifyListeners();
    return { splitCount, perPersonAmount };
  },

  /* ── Shareable Draft Itinerary Encoder/Decoder ──────────────────────── */
  encodeDraftTour(tourState: FullTourState): string {
    try {
      const payload = {
        a: tourState.adults,
        k: tourState.kids,
        inf: tourState.infants || 0,
        pk: tourState.airportPickup ? 1 : 0,
        dp: tourState.airportDropoff ? 1 : 0,
        wv: tourState.useWholeTourVehicle ? 1 : 0,
        wvid: tourState.wholeTourVehicleId || "van",
        gds: tourState.gameDriveSlot || "DAWN_PATROL",
        days: tourState.days.map((d) => ({
          n: d.dayNumber,
          dId: d.destinationId,
          tId: d.transportId,
          hId: d.hotelId,
          mId: d.mealPlanId,
          pkgs: d.selectedAttractionPackageIds || [],
          cd: d.calculatedDays,
        })),
      };
      if (typeof window !== "undefined") {
        return encodeURIComponent(window.btoa(JSON.stringify(payload)));
      }
      return encodeURIComponent(Buffer.from(JSON.stringify(payload)).toString("base64"));
    } catch {
      return "";
    }
  },

  decodeDraftTour(encoded: string): Partial<FullTourState> | null {
    try {
      let json = "";
      if (typeof window !== "undefined") {
        json = window.atob(decodeURIComponent(encoded));
      } else {
        json = Buffer.from(decodeURIComponent(encoded), "base64").toString("utf8");
      }
      const p = JSON.parse(json);
      if (!p || !Array.isArray(p.days)) return null;
      return {
        adults: p.a || 2,
        kids: p.k || 0,
        infants: p.inf || 0,
        airportPickup: Boolean(p.pk),
        airportDropoff: Boolean(p.dp),
        useWholeTourVehicle: Boolean(p.wv),
        wholeTourVehicleId: p.wvid || "van",
        gameDriveSlot: p.gds || "DAWN_PATROL",
        days: p.days.map((d: any, idx: number) => ({
          dayNumber: d.n || idx + 1,
          planMode: "RECOMMENDED",
          destinationId: d.dId,
          selectedPlaces: [],
          customPlaceText: "",
          selectedAttractionPackageIds: d.pkgs || [],
          calculatedDays: d.cd || 1,
          transportId: d.tId || "van",
          vehicleQuantity: 1,
          hotelId: d.hId,
          mealPlanId: d.mId || "bb",
        })),
      };
    } catch {
      return null;
    }
  },
};

