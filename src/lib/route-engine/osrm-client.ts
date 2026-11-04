/**
 * OSRM Routing Client with bounded LRU in-memory caching and default timeout
 * Spec §2, §4.3, SYS-07, ROUTE-07, PERF-01, PERF-02
 */

export interface OSRMLeg {
  distanceKm: number;
  durationHours: number;
}

export interface OSRMRouteResult {
  totalDistanceKm: number;
  totalDurationHours: number;
  legs: OSRMLeg[];
  geometryGeoJson?: unknown;
  isEstimated?: boolean;
}

const MAX_ROUTE_CACHE_SIZE = 500;
const DEFAULT_OSRM_TIMEOUT_MS = 5000;

// Bounded LRU route cache keyed by semicolon-delimited coordinate string
const routeCache = new Map<string, OSRMRouteResult>();

function setBoundedCache(key: string, value: OSRMRouteResult): void {
  if (routeCache.has(key)) {
    routeCache.delete(key);
  } else if (routeCache.size >= MAX_ROUTE_CACHE_SIZE) {
    const oldestKey = routeCache.keys().next().value;
    if (oldestKey) {
      routeCache.delete(oldestKey);
    }
  }
  routeCache.set(key, value);
}

export class OSRMRoutingClient {
  private baseUrl: string;

  constructor(baseUrl = process.env.OSRM_BASE_URL || "https://router.project-osrm.org") {
    this.baseUrl = baseUrl.replace(/\/$/, "");
  }

  /**
   * Fetches route distance and duration for an array of [lng, lat] coordinates.
   * Coordinate order: lng,lat
   */
  async getRoute(
    coordinates: [number, number][],
    signal?: AbortSignal
  ): Promise<OSRMRouteResult> {
    if (coordinates.length < 2) {
      return {
        totalDistanceKm: 0,
        totalDurationHours: 0,
        legs: [],
      };
    }

    // Key: "lng1,lat1;lng2,lat2;..."
    const coordString = coordinates
      .map(([lng, lat]) => `${lng.toFixed(5)},${lat.toFixed(5)}`)
      .join(";");

    if (routeCache.has(coordString)) {
      const cached = routeCache.get(coordString)!;
      // Refresh LRU position
      routeCache.delete(coordString);
      routeCache.set(coordString, cached);
      return cached;
    }

    const url = `${this.baseUrl}/route/v1/driving/${coordString}?overview=full&geometries=geojson`;
    const effectiveSignal =
      signal ??
      (typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
        ? AbortSignal.timeout(DEFAULT_OSRM_TIMEOUT_MS)
        : undefined);

    try {
      const response = await fetch(url, { signal: effectiveSignal });
      if (!response.ok) {
        throw new Error(`OSRM HTTP error: ${response.status}`);
      }

      const data = await response.json();
      if (!data.routes || data.routes.length === 0) {
        throw new Error("No route found by OSRM");
      }

      const route = data.routes[0];
      const totalDistanceKm = route.distance / 1000.0;
      const totalDurationHours = route.duration / 3600.0;

      const legs: OSRMLeg[] = (route.legs || []).map(
        (leg: { distance: number; duration: number }) => ({
          distanceKm: leg.distance / 1000.0,
          durationHours: leg.duration / 3600.0,
        })
      );

      const result: OSRMRouteResult = {
        totalDistanceKm,
        totalDurationHours,
        legs,
        geometryGeoJson: route.geometry,
        isEstimated: false,
      };

      setBoundedCache(coordString, result);
      return result;
    } catch (err: unknown) {
      // Only rethrow explicit caller-initiated AbortError, not internal timeout fallback
      if (signal?.aborted && err instanceof Error && err.name === "AbortError") {
        throw err;
      }
      // Safe fallback when OSRM is unreachable or times out (SYS-07 fallback)
      return this.fallbackEstimate(coordinates);
    }
  }

  /**
   * Safe Euclidean haversine estimate fallback when OSRM demo/server is down
   */
  private fallbackEstimate(coordinates: [number, number][]): OSRMRouteResult {
    let totalKm = 0;
    const legs: OSRMLeg[] = [];

    for (let i = 0; i < coordinates.length - 1; i++) {
      const [lng1, lat1] = coordinates[i];
      const [lng2, lat2] = coordinates[i + 1];
      const legKm = this.haversineDistance(lat1, lng1, lat2, lng2) * 1.35; // 1.35 road winding factor
      const legHours = legKm / 45.0; // average 45 km/h driving speed in Sri Lanka
      totalKm += legKm;
      legs.push({ distanceKm: legKm, durationHours: legHours });
    }

    return {
      totalDistanceKm: totalKm,
      totalDurationHours: totalKm / 45.0,
      legs,
      isEstimated: true,
    };
  }

  private haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371; // km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }
}

export const osrmClient = new OSRMRoutingClient();
