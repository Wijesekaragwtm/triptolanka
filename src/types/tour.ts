export type CarouselStep = "DESTINATION" | "ATTRACTIONS" | "TRANSPORT" | "HOTEL_FOOD";

export type PlanMode = "RECOMMENDED" | "CUSTOM";

export type TransportId = "jeep" | "van" | "car" | "train" | "bus" | "own" | string;

export type MealPlanId = "bb" | "hb" | "fb" | "own_food";

export type ThemeMode = "NIGHT" | "DAY";

export type PreferredTheme = "AUTO" | "NIGHT" | "DAY";

export type UserRole = "ADMIN" | "CUSTOMER" | "HOTEL_OWNER" | "VEHICLE_OWNER" | "WEBSITE_MANAGER";

export type UserStatus = "ACTIVE" | "PENDING_APPROVAL" | "SUSPENDED";

export type DietaryPreference =
  | "None"
  | "Vegetarian"
  | "Vegan"
  | "Halal"
  | "Gluten-Free";

export type ResidencyTier = "FOREIGN" | "SAARC" | "LOCAL";

export type TourStatus = "DRAFT" | "PAID_LOCKED" | "COMPLETED";

export type PaymentStatus = "UNPAID" | "DEPOSIT_PAID" | "FULLY_PAID";

export type PaymentOption = "FULL_100" | "DEPOSIT_30";

export type PaymentGateway = "STRIPE" | "PAYHERE";

export type CurrencyCode = "USD" | "EUR" | "LKR";

export type PartnerConfirmationStatus = "PENDING" | "CONFIRMED" | "REJECTED";

export type AppRoute =
  | "/"
  | "/explore"
  | "/safaris"
  | "/gallery"
  | "/about"
  | "/contact"
  | "/packages"
  | "/fleet"
  | "/travel-guide"
  | "/faq"
  | "/reviews"
  | "/track-booking"
  | "/privacy"
  | "/terms"
  | "/refund-policy"
  | "/auth"
  | "/checkout"
  | "/customer/dashboard"
  | "/customer/bookings"
  | "/customer/profile"
  | "/manager/overview"
  | "/manager/catalog"
  | "/manager/matrix"
  | "/manager/bookings"
  | "/manager/profile"
  | "/admin/overview"
  | "/admin/catalog"
  | "/admin/bookings"
  | "/admin/users"
  | "/admin/profile"
  | "/partner/hotel/bookings"
  | "/partner/hotel/calendar"
  | "/partner/hotel/profile"
  | "/partner/vehicle/manifest"
  | "/partner/vehicle/schedule"
  | "/partner/vehicle/profile";

/* ── Attraction & Package Models (Module 1 & 4) ─────────────────────── */
export interface AttractionPackage {
  id: string;
  name: string;
  durationHours: number;
  adultPrice: number;
  childPrice: number;
  includesTicket?: boolean;
  timeSlots?: string[];
}

export interface AttractionItem {
  id: string;
  destinationId: number;
  name: string;
  category: string;
  emoji: string;
  img: string;
  galleryImages?: string[];
  description: string;
  difficulty: "Easy" | "Moderate" | "Strenuous";
  typicalHours: number;
  packages: AttractionPackage[];
}

/* ── Hotel Room Type Model (Module 3 & 4) ───────────────────────────── */
export interface HotelRoomType {
  id: string;
  name: string;
  maxBedsPerRoom: number;
  nightlyRate: number;
  singleRate?: number;
  doubleRate?: number;
  extraBedSupplement?: number;
  roomSizeM2?: number;
  totalAvailable: number;
  img?: string;
  amenities?: string[];
}

export interface UserAccount {
  id: string;
  email: string;
  passwordHash?: string;
  fullName: string;
  phone: string;
  avatarUrl?: string;
  role: UserRole;
  status?: UserStatus;
  linkedHotelId?: string;
  linkedVehicleId?: string;
  assignedHotelId?: string;
  assignedVehicleId?: string;
  /* Customer-Specific Fields (Sri Lanka DWC & Hotel Verification) */
  nationality?: string;
  passportOrNic?: string;
  dietaryPref?: DietaryPreference;
  emergencyContact?: string;
  preferredCurrency?: CurrencyCode;
  preferredTheme?: PreferredTheme;
  /* Partner Accreditation Fields */
  sltdaRegNumber?: string;
  vehiclePlateNumber?: string;
  businessRegNumber?: string;
  partnerVerificationStatus?: "PENDING" | "VERIFIED" | "REJECTED";
  /* Hotel Owner-Specific Fields */
  hotelContactPerson?: string;
  receptionHotline?: string;
  checkInPolicyNotes?: string;
  /* Vehicle Owner-Specific Fields */
  driverLicenseNo?: string;
  vehiclePlateNo?: string;
  roadsideEmergencyContact?: string;
  createdAt?: string;
}

export interface PartnerBlackoutDate {
  id: string;
  entityType: "HOTEL" | "VEHICLE";
  entityId: string;
  blockedDate: string;
  reason: string;
  createdAt?: string;
}

export interface AuditLogEntry {
  id: string;
  actorUserId?: string;
  actorName: string;
  actorRole: UserRole | "SYSTEM";
  actionType: string;
  description: string;
  createdAt: string;
}

export interface TourReview {
  rating: number;
  comment: string;
  photoUrl?: string;
  submittedAt: string;
  approved: boolean;
}

export interface AdminChangeRequest {
  id: string;
  bookingRef: string;
  customerId: string;
  customerName: string;
  message: string;
  status: "OPEN" | "RESOLVED";
  createdAt: string;
}

export interface DayPlan {
  dayNumber: number;
  planMode: PlanMode;
  destinationId: number;
  selectedPlaces: string[];
  customPlaceText: string;
  selectedAttractionPackageIds?: string[];
  calculatedDays?: number;
  transportId: TransportId;
  vehicleQuantity?: number;
  hotelId: string;
  roomTypeId?: string;
  roomQuantity?: number;
  mealPlanId: MealPlanId;
}

export interface FullTourState {
  airportPickup: boolean;
  airportDropoff: boolean;
  adults: number;
  kids: number;
  infants?: number;
  childAges?: number[];
  residencyTier?: ResidencyTier;
  luggageChecked?: number;
  luggageCabin?: number;
  oversizedGear?: {
    surfboards?: boolean;
    tripods?: boolean;
    golfBags?: boolean;
  };
  gameDriveSlot?: "DAWN_PATROL" | "AFTERNOON" | "FULL_DAY";
  pickupType?: "BIA" | "HOTEL";
  pickupHotelAddress?: string;
  beddingConfig?: "KING" | "TWIN" | "TRIPLE" | "INTERCONNECTING";
  hasChildCot?: boolean;
  hasRollawayBed?: boolean;
  specialOccasionBadge?: "NONE" | "HONEYMOON" | "ANNIVERSARY" | "BIRTHDAY" | "BABYMOON";
  specialOccasionDate?: string;
  dietaryTags?: string[];
  accessibilityNotes?: string;
  driverLanguage?: string;
  promoCode?: string;
  promoDiscountUsd?: number;
  useWholeTourVehicle?: boolean;
  wholeTourVehicleId?: TransportId;
  wholeTourVehicleQuantity?: number;
  activeDayIndex: number;
  carouselStep: CarouselStep;
  days: DayPlan[];
  /* Optional booking metadata when editing or viewing a saved/locked tour */
  bookingRef?: string;
  tourStatus?: TourStatus;
  paymentStatus?: PaymentStatus;
  startDate?: string;
  unlockedByAdmin?: boolean;
}

export interface CarouselCardItem {
  id: number | string;
  n: string;
  tag: string;
  e: string;
  d: string;
  img: string;
  priceLabel?: string;
  lat?: number;
  lng?: number;
}

export interface HotelOption extends CarouselCardItem {
  id: string;
  ratePerNight: number;
  destinationId?: number;
  ownerEmail?: string;
  totalRoomInventory?: number;
  hasFreeDriverQuarters?: boolean;
  bbRate?: number;
  hbRate?: number;
  fbRate?: number;
  roomTypes?: HotelRoomType[];
  selectedRoomTypeId?: string;
  roomQuantity?: number;
  galleryImages?: string[];
  checkInTime?: string;
  checkOutTime?: string;
}

export interface DestinationItem extends CarouselCardItem {
  id: number;
  route_order_index: number;
  lat: number;
  lng: number;
  recommendedPlaces: string[];
  defaultTransportId: TransportId;
  hotels: HotelOption[];
  attractions: AttractionItem[];
  entryTicketFee?: number;
  galleryImages?: string[];
  fullStory?: string;
  bestSeason?: string;
  recommendedMinHours?: number;
}

export interface TransportOption extends CarouselCardItem {
  id: TransportId;
  ratePerDay: number;
  maxPax: number;
  maxSeats: number;
  maxSuitcases: number;
  maxCabinBags: number;
  totalFleetInventory?: number;
  driverName?: string;
  driverContact?: string;
  ownerEmail?: string;
  galleryImages?: string[];
  features?: string[];
}

export interface MealOption {
  id: MealPlanId;
  n: string;
  tag: string;
  e: string;
  d: string;
  ratePerPax: number;
  addPerPerson: number;
}

export interface RouteMatrixLeg {
  id: string;
  originId: number | "BIA";
  originName: string;
  destinationId: number | "BIA";
  destinationName: string;
  rates: Record<string, number>;
  localDayRate: number;
}

export interface DayPartnerStatus {
  dayNumber: number;
  dayDate: string;
  destinationId: number;
  hotelId: string;
  transportId: string;
  mealPlanId: MealPlanId;
  roomsBooked: number;
  vehiclesBooked: number;
  driverBattaFee: number;
  hotelStatus: PartnerConfirmationStatus;
  vehicleStatus: PartnerConfirmationStatus;
  hotelRejectionNote?: string;
  vehicleRejectionNote?: string;
}

export interface SavedTourBooking {
  id: string;
  bookingRef: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerNationality?: string;
  customerPassportOrNic?: string;
  customerDietaryPref?: DietaryPreference;
  customerEmergencyContact?: string;
  status: TourStatus;
  paymentStatus: PaymentStatus;
  paymentOption: PaymentOption;
  paymentGateway: PaymentGateway;
  currency: CurrencyCode;
  residencyTier?: ResidencyTier;
  luggageChecked?: number;
  luggageCabin?: number;
  startDate: string;
  endDate: string;
  arrivalFlightNumber: string;
  arrivalDate: string;
  arrivalTime: string;
  pickupLocation: string;
  departureFlightNumber: string;
  departureDate: string;
  departureTime: string;
  dropoffLocation: string;
  specialRequests: string;
  driverBattaTotal: number;
  estimatedTotalUsd: number;
  amountPaidUsd: number;
  balanceDueUsd: number;
  unlockedByAdmin: boolean;
  createdAt: string;
  tourState: FullTourState;
  dayStatuses: DayPartnerStatus[];
  review?: TourReview;
  changeRequests?: AdminChangeRequest[];
  airportPagingName?: string;
  beddingSetup?: "KING" | "TWIN";
  specialOccasion?: "NONE" | "HONEYMOON" | "BIRTHDAY" | "ANNIVERSARY";
  preArrivalCompleted?: boolean;
  passengersManifest?: {
    fullName: string;
    passportOrNic: string;
    nationality: string;
    dob: string;
    passportScanUrl?: string;
  }[];
  requestEsim?: boolean;
  nextOfKin?: { name: string; relationship: string; phone: string };
  assignedDriver?: {
    name: string;
    photoUrl: string;
    phone: string;
    languages: string[];
    licensePlate: string;
    vehicleModel: string;
  };
  tripMilestone?: "PENDING" | "ARRIVED_BIA" | "GUEST_PICKED_UP" | "EN_ROUTE" | "COMPLETED";
  digitalTipUsd?: number;
  splitBillCount?: number;
  whiteLabelVoucher?: boolean;
  tourCreditNoteCode?: string;
  wireTransferSlipUrl?: string;
  backupReassignments?: {
    dayNumber: number;
    reason: string;
    entityType: "HOTEL" | "VEHICLE";
    newEntityId: string;
    newEntityName: string;
    timestamp: string;
  }[];
}

export interface ItemizedPricingBreakdown {
  accommodationTotal: number;
  transportTotal: number;
  attractionsTotal: number;
  mealsTotal: number;
  driverBattaTotal: number;
  discountsTotal: number;
  promoDiscount: number;
  netTotal: number;
  depositDue: number;
  balanceDue: number;
  singleSupplementTotal?: number;
  tripleSupplementTotal?: number;
}

export interface AvailabilityConflict {
  dayNumber: number;
  date: string;
  type: "HOTEL" | "VEHICLE";
  itemName: string;
  requested: number;
  available: number;
  totalInventory: number;
  reason?: string;
}

export interface ThemePalette {
  bg: string;
  nav: string;
  glass: string;
  bd: string;
  gold: string;
  acc: string;
  tx: string;
  dm: string;
  mode: string;
}
