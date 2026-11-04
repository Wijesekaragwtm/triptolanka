import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from "react";
import {
  AppRoute,
  CurrencyCode,
  DietaryPreference,
  FullTourState,
  UserAccount,
  UserRole,
} from "../types/tour";
import {
  dbService,
  DEMO_USERS,
  PENDING_TOUR_SESSION_KEY,
  subscribeDb,
} from "../services/dbService";

export function getDefaultRouteForRole(role: UserRole): AppRoute {
  switch (role) {
    case "ADMIN":
      return "/admin/overview";
    case "WEBSITE_MANAGER":
      return "/manager/catalog";
    case "HOTEL_OWNER":
      return "/partner/hotel/bookings";
    case "VEHICLE_OWNER":
      return "/partner/vehicle/manifest";
    case "CUSTOMER":
    default:
      return "/customer/dashboard";
  }
}

export function isRouteAllowedForUser(
  route: AppRoute,
  user: UserAccount | null
): boolean {
  const publicRoutes: AppRoute[] = [
    "/",
    "/explore",
    "/safaris",
    "/gallery",
    "/about",
    "/contact",
    "/packages",
    "/fleet",
    "/travel-guide",
    "/faq",
    "/reviews",
    "/track-booking",
    "/privacy",
    "/terms",
    "/refund-policy",
    "/auth",
  ];
  if (publicRoutes.includes(route)) return true;
  if (!user) return false;

  if (route.startsWith("/admin")) {
    return user.role === "ADMIN";
  }
  if (route.startsWith("/manager")) {
    return user.role === "WEBSITE_MANAGER" || user.role === "ADMIN";
  }
  if (route.startsWith("/partner/hotel")) {
    return user.role === "HOTEL_OWNER";
  }
  if (route.startsWith("/partner/vehicle")) {
    return user.role === "VEHICLE_OWNER";
  }
  if (route.startsWith("/customer") || route === "/checkout") {
    return user.role === "CUSTOMER" || user.role === "ADMIN" || user.role === "WEBSITE_MANAGER";
  }
  return true;
}

interface RegisterPayload {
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
}

interface AuthContextValue {
  user: UserAccount | null;
  currentRoute: AppRoute;
  navigate: (route: AppRoute) => void;
  pendingAuthBanner: string | null;
  setPendingAuthBanner: (msg: string | null) => void;
  requireAuthForBooking: (tourState: FullTourState, actionLabel?: string) => boolean;
  consumePendingTour: () => FullTourState | null;
  isPortalOpen: boolean;
  setPortalOpen: (open: boolean) => void;
  loginAsDemoRole: (role: UserRole) => UserAccount;
  loginWithEmail: (
    email: string,
    password?: string
  ) => { ok: boolean; user?: UserAccount; error?: string };
  registerAccount: (
    payload: RegisterPayload
  ) => { ok: boolean; user?: UserAccount; error?: string };
  updateCurrentUserProfile: (patch: Partial<UserAccount>) => UserAccount | undefined;
  logout: () => void;
}

const AUTH_STORAGE_KEY = "pearlians_active_user_v3";

const VALID_ROUTES: AppRoute[] = [
  "/",
  "/explore",
  "/safaris",
  "/gallery",
  "/about",
  "/contact",
  "/packages",
  "/fleet",
  "/travel-guide",
  "/faq",
  "/reviews",
  "/track-booking",
  "/privacy",
  "/terms",
  "/refund-policy",
  "/auth",
  "/checkout",
  "/customer/dashboard",
  "/customer/bookings",
  "/customer/profile",
  "/manager/overview",
  "/manager/catalog",
  "/manager/matrix",
  "/manager/bookings",
  "/manager/profile",
  "/admin/overview",
  "/admin/catalog",
  "/admin/bookings",
  "/admin/users",
  "/admin/profile",
  "/partner/hotel/bookings",
  "/partner/hotel/calendar",
  "/partner/hotel/profile",
  "/partner/vehicle/manifest",
  "/partner/vehicle/schedule",
  "/partner/vehicle/profile",
];

function normalizePathname(pathname: string): AppRoute {
  const clean = (pathname || "/").replace(/\/+$/, "") || "/";
  if (clean === "/admin") return "/admin/overview";
  if (clean === "/manager") return "/manager/catalog";
  if (clean === "/customer") return "/customer/dashboard";
  if (clean === "/partner/hotel") return "/partner/hotel/bookings";
  if (clean === "/partner/vehicle") return "/partner/vehicle/manifest";
  if (VALID_ROUTES.includes(clean as AppRoute)) {
    return clean as AppRoute;
  }
  return "/";
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  currentRoute: "/",
  navigate: () => {},
  pendingAuthBanner: null,
  setPendingAuthBanner: () => {},
  requireAuthForBooking: () => false,
  consumePendingTour: () => null,
  isPortalOpen: false,
  setPortalOpen: () => {},
  loginAsDemoRole: (role) => DEMO_USERS[role],
  loginWithEmail: () => ({ ok: true, user: DEMO_USERS.CUSTOMER }),
  registerAccount: () => ({ ok: true, user: DEMO_USERS.CUSTOMER }),
  updateCurrentUserProfile: () => undefined,
  logout: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [currentRoute, setCurrentRoute] = useState<AppRoute>("/");
  const [pendingAuthBanner, setPendingAuthBanner] = useState<string | null>(
    null
  );
  const [isPortalOpen, setPortalOpen] = useState(false);

  const syncUrlAndRoute = useCallback(
    (targetRoute: AppRoute, activeUser: UserAccount | null, replace = false) => {
      let resolvedRoute = targetRoute;
      if (!isRouteAllowedForUser(targetRoute, activeUser)) {
        resolvedRoute = activeUser
          ? getDefaultRouteForRole(activeUser.role)
          : "/auth";
      }
      setCurrentRoute(resolvedRoute);
      if (typeof window !== "undefined") {
        try {
          if (window.location.pathname !== resolvedRoute) {
            const baseState =
              window.history &&
              window.history.state &&
              typeof window.history.state === "object"
                ? window.history.state
                : {};
            const nextState = {
              ...baseState,
              as: resolvedRoute,
              url: resolvedRoute,
            };
            if (replace) {
              window.history.replaceState(nextState, "", resolvedRoute);
            } else {
              window.history.pushState(nextState, "", resolvedRoute);
            }
          }
          window.scrollTo({ top: 0, behavior: "smooth" });
        } catch {
          /* ignore history errors in sandboxed iframes */
        }
      }
    },
    []
  );

  // Hydrate persisted user & initial URL route on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    let restoredUser: UserAccount | null = null;
    try {
      const saved = window.localStorage.getItem(AUTH_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as UserAccount;
        const freshFromDb = dbService.getUserById(parsed.id) || parsed;
        if (freshFromDb.status !== "SUSPENDED") {
          restoredUser = freshFromDb;
          setUser(freshFromDb);
        } else {
          window.localStorage.removeItem(AUTH_STORAGE_KEY);
        }
      }
    } catch {
      /* ignore */
    }

    const initialRoute = normalizePathname(window.location.pathname);
    syncUrlAndRoute(initialRoute, restoredUser, true);

    const handlePopState = () => {
      const nextRoute = normalizePathname(window.location.pathname);
      syncUrlAndRoute(nextRoute, restoredUser, true);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [syncUrlAndRoute]);

  // Keep current user synced when dbService updates users
  useEffect(() => {
    return subscribeDb(() => {
      setUser((prev) => {
        if (!prev) return null;
        const fresh = dbService.getUserById(prev.id);
        if (!fresh) return prev;
        if (fresh.status === "SUSPENDED") {
          if (typeof window !== "undefined") {
            window.localStorage.removeItem(AUTH_STORAGE_KEY);
          }
          return null;
        }
        if (typeof window !== "undefined") {
          window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(fresh));
        }
        return fresh;
      });
    });
  }, []);

  const persistUser = useCallback((nextUser: UserAccount | null) => {
    setUser(nextUser);
    if (typeof window !== "undefined") {
      try {
        if (nextUser) {
          window.localStorage.setItem(
            AUTH_STORAGE_KEY,
            JSON.stringify(nextUser)
          );
        } else {
          window.localStorage.removeItem(AUTH_STORAGE_KEY);
        }
      } catch {
        /* ignore */
      }
    }
  }, []);

  const navigate = useCallback(
    (route: AppRoute) => {
      syncUrlAndRoute(route, user, false);
    },
    [syncUrlAndRoute, user]
  );

  const hasPendingTourInSession = useCallback((): boolean => {
    if (typeof window === "undefined") return false;
    try {
      return Boolean(window.sessionStorage.getItem(PENDING_TOUR_SESSION_KEY));
    } catch {
      return false;
    }
  }, []);

  const consumePendingTour = useCallback((): FullTourState | null => {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.sessionStorage.getItem(PENDING_TOUR_SESSION_KEY);
      if (!raw) return null;
      window.sessionStorage.removeItem(PENDING_TOUR_SESSION_KEY);
      return JSON.parse(raw) as FullTourState;
    } catch {
      return null;
    }
  }, []);

  const requireAuthForBooking = useCallback(
    (tourState: FullTourState): boolean => {
      if (user) {
        return true;
      }
      if (typeof window !== "undefined") {
        try {
          window.sessionStorage.setItem(
            PENDING_TOUR_SESSION_KEY,
            JSON.stringify(tourState)
          );
        } catch {
          /* ignore */
        }
      }
      setPendingAuthBanner(
        `✨ Almost there! Sign in or create your Pearlians account to lock in your customized ${tourState.days.length}-Day Sri Lanka itinerary.`
      );
      syncUrlAndRoute("/auth", null, false);
      return false;
    },
    [user, syncUrlAndRoute]
  );

  const routeAfterLogin = useCallback(
    (account: UserAccount) => {
      setPendingAuthBanner(null);
      if (account.role === "CUSTOMER" && hasPendingTourInSession()) {
        syncUrlAndRoute("/checkout", account, false);
        return;
      }
      syncUrlAndRoute(getDefaultRouteForRole(account.role), account, false);
    },
    [hasPendingTourInSession, syncUrlAndRoute]
  );

  const loginAsDemoRole = useCallback(
    (role: UserRole): UserAccount => {
      const dbUser = dbService.getUserById(DEMO_USERS[role].id) || DEMO_USERS[role];
      persistUser(dbUser);
      routeAfterLogin(dbUser);
      return dbUser;
    },
    [persistUser, routeAfterLogin]
  );

  const loginWithEmail = useCallback(
    (
      email: string,
      password?: string
    ): { ok: boolean; user?: UserAccount; error?: string } => {
      const res = dbService.authenticateUser(email, password);
      if (!res.ok || !res.user) {
        return res;
      }
      persistUser(res.user);
      routeAfterLogin(res.user);
      return { ok: true, user: res.user };
    },
    [persistUser, routeAfterLogin]
  );

  const registerAccount = useCallback(
    (
      payload: RegisterPayload
    ): { ok: boolean; user?: UserAccount; error?: string } => {
      const res = dbService.registerUser(payload);
      if (!res.ok || !res.user) {
        return res;
      }
      persistUser(res.user);
      routeAfterLogin(res.user);
      return { ok: true, user: res.user };
    },
    [persistUser, routeAfterLogin]
  );

  const updateCurrentUserProfile = useCallback(
    (patch: Partial<UserAccount>): UserAccount | undefined => {
      if (!user) return undefined;
      const updated = dbService.updateOwnProfile(user.id, patch);
      if (updated) {
        persistUser(updated);
      }
      return updated;
    },
    [user, persistUser]
  );

  const logout = useCallback(() => {
    persistUser(null);
    setPendingAuthBanner(null);
    setPortalOpen(false);
    syncUrlAndRoute("/", null, false);
  }, [persistUser, syncUrlAndRoute]);

  return (
    <AuthContext.Provider
      value={{
        user,
        currentRoute,
        navigate,
        pendingAuthBanner,
        setPendingAuthBanner,
        requireAuthForBooking,
        consumePendingTour,
        isPortalOpen,
        setPortalOpen,
        loginAsDemoRole,
        loginWithEmail,
        registerAccount,
        updateCurrentUserProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
