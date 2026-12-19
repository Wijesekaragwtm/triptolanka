/**
 * Central Role-Based Navigation Configuration (PR-G1, PR-G3, RBAC-01..15)
 *
 * Invariants:
 * - Single source of truth for all public and role-gated navigation routes.
 * - Every allowed option is visible on first load (no hidden options waiting for clicks).
 * - No role ever sees a route it is not permitted to access.
 * - Server-side middleware (src/middleware.ts) strictly mirrors these boundaries.
 */

import { UserRole } from "@/lib/auth/session";

export interface NavItemConfig {
  id: string;
  label: string;
  href: string;
  iconName: string;
  badge?: string | number;
  description?: string;
  requiredRole?: UserRole[];
  exact?: boolean;
  adminOnly?: boolean;
  inMoreMenu?: boolean;
}

/**
 * Public routes displayed in header and mobile drawer.
 */
export const PUBLIC_NAV_ITEMS: NavItemConfig[] = [
  {
    id: "home",
    label: "Home",
    href: "/",
    iconName: "Compass",
    description: "TripToLanka Sri Lanka journeys & overview",
    exact: true,
  },
  {
    id: "about",
    label: "About",
    href: "/about",
    iconName: "ShieldCheck",
    description: "Our SLTDA-licensed DMC story & standards",
  },
  {
    id: "tours",
    label: "Tours",
    href: "/packages",
    iconName: "Compass",
    description: "Handcrafted Sri Lanka signature circuits",
  },
  {
    id: "plan-tour",
    label: "Plan Tour",
    href: "/plan",
    iconName: "MapPin",
    description: "Custom multi-stop chauffeur itinerary architect",
  },
  {
    id: "services",
    label: "Services",
    href: "/services",
    iconName: "Sparkles",
    description: "Chauffeur fleet, stays, railway & concierge",
  },
  {
    id: "contact",
    label: "Contact",
    href: "/contact",
    iconName: "ShieldCheck",
    description: "24/7 island concierge & booking support",
  },
  {
    id: "gallery",
    label: "Gallery",
    href: "/gallery",
    iconName: "Sparkles",
    description: "Visual library of Sri Lanka destinations",
    inMoreMenu: true,
  },
  {
    id: "policies",
    label: "Policies",
    href: "/policies",
    iconName: "ShieldCheck",
    description: "Cancellation, refunds, and operator compliance",
    inMoreMenu: true,
  },
];

/**
 * Full role-to-nav-items definition.
 * On first load, every option for the active role is rendered in full.
 */
export const ROLE_NAVIGATION_CONFIG: Record<UserRole, NavItemConfig[]> = {
  CUSTOMER: [
    {
      id: "customer-overview",
      label: "My Dashboard",
      href: "/account",
      iconName: "Compass",
      exact: true,
    },
    {
      id: "customer-bookings",
      label: "My Bookings",
      href: "/account#bookings",
      iconName: "Briefcase",
    },
    {
      id: "customer-plan",
      label: "Plan Custom Journey",
      href: "/plan",
      iconName: "MapPin",
    },
    {
      id: "customer-packages",
      label: "Curated Journeys",
      href: "/packages",
      iconName: "Calendar",
    },
    {
      id: "customer-gallery",
      label: "Sri Lanka Gallery",
      href: "/gallery",
      iconName: "Sparkles",
    },
  ],

  HOTEL_OWNER: [
    {
      id: "hotel-portal",
      label: "Hotel Dashboard",
      href: "/partner/hotel",
      iconName: "Building2",
      exact: true,
    },
    {
      id: "hotel-rooms",
      label: "Room Allotments & Rates",
      href: "/partner/hotel#rooms",
      iconName: "Sliders",
    },
    {
      id: "hotel-verify",
      label: "Verify Guest Voucher",
      href: "/verify",
      iconName: "QrCode",
    },
  ],

  VEHICLE_OWNER: [
    {
      id: "vehicle-portal",
      label: "Fleet & Driver Portal",
      href: "/partner/vehicle",
      iconName: "Car",
      exact: true,
    },
    {
      id: "vehicle-trips",
      label: "Assigned Manifests",
      href: "/partner/vehicle#trips",
      iconName: "Compass",
    },
    {
      id: "vehicle-verify",
      label: "Verify Guest Voucher",
      href: "/verify",
      iconName: "QrCode",
    },
  ],

  INFLUENCER: [
    {
      id: "influencer-portal",
      label: "Affiliate Dashboard",
      href: "/influencer",
      iconName: "Share2",
      exact: true,
    },
    {
      id: "influencer-links",
      label: "Campaign Links & Codes",
      href: "/influencer#links",
      iconName: "Sparkles",
    },
    {
      id: "influencer-payouts",
      label: "Payout Ledger",
      href: "/influencer#payouts",
      iconName: "DollarSign",
    },
  ],

  WEBSITE_MANAGER: [
    {
      id: "wm-overview",
      label: "Dashboard Overview",
      href: "/admin",
      iconName: "Compass",
      exact: true,
    },
    {
      id: "wm-destinations",
      label: "Destinations & Places",
      href: "/admin/catalog/destinations",
      iconName: "Building2",
    },
    {
      id: "wm-vehicles",
      label: "Vehicle Fleet & Seats",
      href: "/admin/catalog/vehicles",
      iconName: "Car",
    },
    {
      id: "wm-railway",
      label: "Railway Queue",
      href: "/admin/railway",
      iconName: "Train",
    },
    {
      id: "wm-influencers",
      label: "Influencer Management",
      href: "/admin/influencers",
      iconName: "Share2",
    },
  ],

  ADMIN: [
    {
      id: "admin-overview",
      label: "Dashboard Overview",
      href: "/admin",
      iconName: "Compass",
      exact: true,
    },
    {
      id: "admin-destinations",
      label: "Destinations & Places",
      href: "/admin/catalog/destinations",
      iconName: "Building2",
    },
    {
      id: "admin-vehicles",
      label: "Vehicle Fleet & Seats",
      href: "/admin/catalog/vehicles",
      iconName: "Car",
    },
    {
      id: "admin-railway",
      label: "Railway Queue",
      href: "/admin/railway",
      iconName: "Train",
    },
    {
      id: "admin-influencers",
      label: "Influencer Management",
      href: "/admin/influencers",
      iconName: "Share2",
    },
    {
      id: "admin-finance",
      label: "Finance & Payouts",
      href: "/admin/finance",
      iconName: "DollarSign",
      adminOnly: true,
    },
    {
      id: "admin-statistics",
      label: "Revenue & Statistics",
      href: "/admin/statistics",
      iconName: "TrendingUp",
      adminOnly: true,
    },
    {
      id: "admin-cancellation",
      label: "Cancellation Policy",
      href: "/admin/settings/cancellation-policy",
      iconName: "Sliders",
      adminOnly: true,
    },
    {
      id: "admin-hotel-view",
      label: "Hotel Partner View",
      href: "/partner/hotel",
      iconName: "Building2",
      adminOnly: true,
    },
    {
      id: "admin-vehicle-view",
      label: "Vehicle Partner View",
      href: "/partner/vehicle",
      iconName: "Car",
      adminOnly: true,
    },
    {
      id: "admin-styleguide",
      label: "Genesis Style Guide",
      href: "/admin/styleguide",
      iconName: "Sparkles",
    },
  ],
};

/**
 * Single Source of Truth for Page Route Role Access (Item 5).
 * Enforces that every server page component's assertPageAccess allowed-roles list
 * strictly equals this table.
 */
export const ROUTE_PAGE_ACCESS_RULES: Record<string, readonly UserRole[]> = {
  "/admin": ["ADMIN", "WEBSITE_MANAGER"],
  "/admin/bookings": ["ADMIN", "WEBSITE_MANAGER"],
  "/admin/bookings/[id]": ["ADMIN", "WEBSITE_MANAGER"],
  "/admin/catalog/destinations": ["ADMIN", "WEBSITE_MANAGER"],
  "/admin/catalog/vehicles": ["ADMIN", "WEBSITE_MANAGER"],
  "/admin/railway": ["ADMIN", "WEBSITE_MANAGER"],
  "/admin/influencers": ["ADMIN", "WEBSITE_MANAGER"],
  "/admin/readiness": ["ADMIN"],
  "/admin/finance": ["ADMIN"],
  "/admin/statistics": ["ADMIN"],
  "/admin/settings/cancellation-policy": ["ADMIN"],
  "/admin/mock-outbox": ["ADMIN"],
  "/admin/styleguide": ["ADMIN"],
  "/account": ["CUSTOMER", "ADMIN", "WEBSITE_MANAGER"],
  "/account/tours/[id]": ["CUSTOMER", "ADMIN", "WEBSITE_MANAGER"],
  "/account/tours/[id]/feedback": ["CUSTOMER", "ADMIN", "WEBSITE_MANAGER"],
  "/partner/hotel": ["HOTEL_OWNER", "ADMIN"],
  "/partner/vehicle": ["VEHICLE_OWNER", "ADMIN"],
  "/influencer": ["INFLUENCER", "ADMIN"],
} as const;

/**
 * Returns the complete array of allowed navigation items for a given role.
 * Guarantees that every allowed option is present immediately without client clicks.
 * Genesis Style Guide is restricted to ADMIN in non-production and hidden in production (Item 8).
 */
export function getNavigationForRole(role: UserRole): NavItemConfig[] {
  const items = ROLE_NAVIGATION_CONFIG[role] ?? [];
  if (role === "ADMIN" && process.env.NODE_ENV === "production") {
    return items.filter((item) => item.id !== "admin-styleguide");
  }
  return items;
}

/**
 * Returns allowed route paths for a given role.
 */
export function getAllowedRoutePathsForRole(role: UserRole): string[] {
  const items = getNavigationForRole(role);
  return items.map((i) => i.href.split("#")[0]);
}

/**
 * Checks whether a given role is allowed to see and navigate to a target path.
 */
export function isNavigationAllowedForRole(role: UserRole, targetHref: string): boolean {
  const cleanTarget = targetHref.split("#")[0].split("?")[0];

  // Public items are always allowed
  if (PUBLIC_NAV_ITEMS.some((p) => p.href === cleanTarget)) {
    return true;
  }

  // Admin has access to all admin items
  if (role === "ADMIN") {
    return true;
  }

  // Website manager is blocked from admin-only routes
  if (role === "WEBSITE_MANAGER") {
    const adminOnlyPaths = [
      "/admin/finance",
      "/admin/statistics",
      "/admin/settings",
      "/admin/users",
    ];
    if (adminOnlyPaths.some((p) => cleanTarget.startsWith(p))) {
      return false;
    }
  }

  const allowedPaths = getAllowedRoutePathsForRole(role);
  return allowedPaths.some((p) => cleanTarget === p || cleanTarget.startsWith(p + "/"));
}
