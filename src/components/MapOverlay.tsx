import React, { useState, useRef, useEffect, memo } from "react";
import { DestinationItem, FullTourState } from "../types/tour";
import {
  BIA,
  DEST,
  G,
  MEAL_CATALOG,
  TRANSPORT_CATALOG,
} from "../data/catalog";

function escapeHtml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/* ── Module-Level OSRM Route Cache (Map + sessionStorage) ───────────── */
interface CachedRoute {
  coords: [number, number][];
  distance: string;
  duration: string;
}

const routeCache = new Map<string, CachedRoute>();

function getCachedRoute(key: string): CachedRoute | null {
  const mem = routeCache.get(key);
  if (mem) return mem;
  if (typeof window !== "undefined" && window.sessionStorage) {
    try {
      const raw = window.sessionStorage.getItem(`pearl_osrm_${key}`);
      if (raw) {
        const parsed = JSON.parse(raw) as CachedRoute;
        routeCache.set(key, parsed);
        return parsed;
      }
    } catch {
      /* ignore storage errors */
    }
  }
  return null;
}

function setCachedRoute(key: string, val: CachedRoute) {
  routeCache.set(key, val);
  if (typeof window !== "undefined" && window.sessionStorage) {
    try {
      window.sessionStorage.setItem(`pearl_osrm_${key}`, JSON.stringify(val));
    } catch {
      /* ignore quota errors */
    }
  }
}

/* ── Leaflet CDN loader - singleton promise, safe to call many times ─── */
let _lfp: Promise<void> | null = null;
export function loadLeaflet(): Promise<void> {
  if (typeof window !== "undefined" && (window as unknown as { L?: unknown }).L)
    return Promise.resolve();
  if (_lfp) return _lfp;
  _lfp = new Promise((resolve, reject) => {
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css";
    css.integrity = "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=";
    css.crossOrigin = "anonymous";
    document.head.appendChild(css);
    const js = document.createElement("script");
    js.src = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js";
    js.integrity = "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=";
    js.crossOrigin = "anonymous";
    js.onload = () => resolve();
    js.onerror = () => {
      _lfp = null;
      reject(new Error("Leaflet load failed"));
    };
    document.head.appendChild(js);
  });
  return _lfp;
}

export function useLeaflet(): boolean {
  const [rdy, setRdy] = useState(
    typeof window !== "undefined" && !!(window as unknown as { L?: unknown }).L
  );
  useEffect(() => {
    if ((window as unknown as { L?: unknown }).L) {
      setRdy(true);
      return;
    }
    loadLeaflet()
      .then(() => setRdy(true))
      .catch(console.error);
    const int = setInterval(() => {
      if ((window as unknown as { L?: unknown }).L) {
        setRdy(true);
        clearInterval(int);
      }
    }, 500);
    return () => clearInterval(int);
  }, []);
  return rdy;
}

/* ── Leaflet dark-jungle CSS (injected once) ─────────────────────────── */
const LEAF_CSS = `
  .plm .leaflet-control-zoom a{background:rgba(5,12,5,.95)!important;color:#D4AF37!important;border-color:rgba(212,175,55,.28)!important}
  .plm .leaflet-control-attribution{background:rgba(5,12,5,.88)!important;color:rgba(245,240,232,.65)!important;font-size:9px!important;padding:2px 8px!important;border-radius:4px 0 0 0!important}
  .plm .leaflet-control-attribution a{color:#D4AF37!important;text-decoration:none!important}
  .leaflet-popup-content-wrapper{background:rgba(3,8,3,.97)!important;border:1px solid rgba(212,175,55,.4)!important;border-radius:12px!important;color:#F5F0E8!important;font-family:Inter,sans-serif!important}
  .leaflet-popup-tip{background:rgba(3,8,3,.97)!important}
  .leaflet-popup-close-button{color:rgba(212,175,55,.5)!important}
`;
function injectLeafletCSS() {
  if (document.getElementById("plm-css")) return;
  const s = document.createElement("style");
  s.id = "plm-css";
  s.textContent = LEAF_CSS;
  document.head.appendChild(s);
}

export interface MapOverlayProps {
  dest: DestinationItem;
  tourState: FullTourState;
  initialMode?: "FULL_TOUR" | "ACTIVE_DAY";
  onClose: () => void;
}

/* ══════════════════════════════════════════════
   MAP OVERLAY - Supports Both:
   1. Full Multi-Day Tour Loop (BIA -> Day 1..N -> BIA)
   2. Single Active-Day Route Preview
   With OSRM In-Memory/Session Cache & AbortController
══════════════════════════════════════════════ */
export const MapOverlay = memo(function MapOverlay({
  dest,
  tourState,
  initialMode = "FULL_TOUR",
  onClose,
}: MapOverlayProps) {
  const lReady = useLeaflet();
  const mapRef = useRef<HTMLDivElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapInst = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const layers = useRef<any[]>([]);
  const [mapUp, setMapUp] = useState(false);
  const [routeMode, setRouteMode] = useState<"FULL_TOUR" | "ACTIVE_DAY">(
    initialMode
  );
  const [loading, setLoading] = useState(true);
  const [rdist, setRdist] = useState<string | null>(null);
  const [rdur, setRdur] = useState<string | null>(null);

  const activeDay =
    tourState.days[tourState.activeDayIndex] || tourState.days[0];
  const activeDayDest =
    dest ||
    DEST.find((d) => d.id === activeDay?.destinationId) ||
    DEST[0];
  const activeTransport =
    TRANSPORT_CATALOG.find((t) => t.id === activeDay?.transportId) ||
    TRANSPORT_CATALOG[0];
  const activeHotel =
    activeDayDest.hotels.find((h) => h.id === activeDay?.hotelId) ||
    activeDayDest.hotels[0];

  /* Initialize Leaflet instance once library is ready */
  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const L = (window as any).L;
    if (!lReady || !mapRef.current || mapInst.current || !L) return;
    injectLeafletCSS();
    const map = L.map(mapRef.current, {
      center: [7.87, 80.77],
      zoom: 7,
      zoomControl: false,
      attributionControl: true,
    });
    L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
      {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener noreferrer">CARTO</a>',
        subdomains: "abcd",
      }
    ).addTo(map);
    L.control.zoom({ position: "bottomright" }).addTo(map);
    mapInst.current = map;
    setMapUp(true);
    return () => {
      layers.current = [];
      if (mapInst.current) {
        mapInst.current.remove();
        mapInst.current = null;
      }
    };
  }, [lReady]);

  /* Plot either Full Multi-Day Tour Loop or Active Day Route */
  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const L = (window as any).L;
    if (!mapUp || !mapInst.current || !L) return;
    const map = mapInst.current;
    const abortCtrl = new AbortController();

    /* Clear previous markers & polylines */
    layers.current.forEach((l) => {
      try {
        map.removeLayer(l);
      } catch {
        /* ignore */
      }
    });
    layers.current = [];

    const drawRoutePolylines = (
      coords: [number, number][],
      boundsPts: [number, number][],
      maxZoom: number,
      durationSec: number
    ) => {
      const gA = L.polyline(coords, {
        color: "#D4AF37",
        weight: 18,
        opacity: 0.08,
        lineCap: "round",
      }).addTo(map);
      const gB = L.polyline(coords, {
        color: "#E67E22",
        weight: 8,
        opacity: 0.16,
        lineCap: "round",
      }).addTo(map);
      const ln = L.polyline(coords, {
        color: "#D4AF37",
        weight: 2.8,
        opacity: 0.96,
        lineCap: "round",
        dashArray: "10,6",
      }).addTo(map);
      layers.current.push(gA, gB, ln);
      map.flyToBounds(L.latLngBounds(boundsPts).pad(0.2), {
        duration: durationSec,
        padding: [50, 50],
        maxZoom,
      });
    };

    if (routeMode === "ACTIVE_DAY") {
      /* ── SINGLE ACTIVE-DAY ROUTE (BIA -> dest) ──────────────────────── */
      const biaLL: [number, number] = [BIA.lat, BIA.lng];
      const dstLL: [number, number] = [activeDayDest.lat, activeDayDest.lng];

      const biaIco = L.divIcon({
        html: `<div style="width:38px;height:38px;border-radius:50%;background:linear-gradient(135deg,#E67E22,#D4AF37);display:flex;align-items:center;justify-content:center;font-size:16px;border:2.5px solid #D4AF37;box-shadow:0 0 22px rgba(212,175,55,.7)">✈</div>`,
        className: "",
        iconSize: [38, 38],
        iconAnchor: [19, 19],
        popupAnchor: [0, -22],
      });
      const biaM = L.marker(biaLL, { icon: biaIco }).addTo(map);
      biaM.bindPopup(
        `<div style="padding:4px"><b style="color:#D4AF37;font-size:12px">Colombo BIA Airport</b><br><span style="color:#D4AF37">★★★★★</span><br><small style="color:rgba(245,240,232,.6)">Direct Luxury Chauffeur Transfer</small></div>`
      );
      layers.current.push(biaM);

      const thumb = activeDayDest.img
        .replace(/&w=\d+/, "&w=80")
        .replace(/&q=\d+/, "&q=70");
      const dstIco = L.divIcon({
        html: `<div style="position:relative;width:52px;height:52px">
          <div style="width:52px;height:52px;border-radius:50%;border:3px solid #D4AF37;overflow:hidden;box-shadow:0 0 26px rgba(212,175,55,.75)">
            <img src="${thumb}" decoding="async" style="width:100%;height:100%;object-fit:cover"/>
          </div>
          <div style="position:absolute;top:-6px;right:-6px;background:#E67E22;color:#fff;font-size:9px;font-weight:800;padding:2px 6px;border-radius:10px;border:1.5px solid #D4AF37;font-family:Inter,sans-serif">
            D${activeDay?.dayNumber || 1}
          </div>
        </div>`,
        className: "",
        iconSize: [52, 52],
        iconAnchor: [26, 26],
        popupAnchor: [0, -28],
      });
      const dstM = L.marker(dstLL, { icon: dstIco }).addTo(map);
      dstM.bindPopup(
        `<div style="padding:5px;min-width:170px">
          <div style="font-size:9px;letter-spacing:1.5px;color:#E67E22;font-weight:800;margin-bottom:2px">DAY ${
            activeDay?.dayNumber || 1
          }: ${activeDayDest.n.toUpperCase()}</div>
          <b style="color:#D4AF37;font-size:13px">${activeDayDest.e} ${
            activeDayDest.n
          }</b>
          <div style="margin-top:5px;font-size:11px;color:#F5F0E8">${
            activeTransport.e
          } ${activeTransport.n}</div>
          <div style="font-size:11px;color:rgba(245,240,232,.78)">${
            activeHotel.e
          } ${activeHotel.n}</div>
        </div>`
      );
      layers.current.push(dstM);

      const coordsString = `${BIA.lng},${BIA.lat};${activeDayDest.lng},${activeDayDest.lat}`;
      const cached = getCachedRoute(coordsString);

      if (cached) {
        drawRoutePolylines(cached.coords, [biaLL, dstLL], 10, 1.2);
        setRdist(cached.distance);
        setRdur(cached.duration);
        setLoading(false);
      } else {
        setLoading(true);
        setRdist(null);
        setRdur(null);
        const url = `https://router.project-osrm.org/route/v1/driving/${coordsString}?overview=full&geometries=geojson`;
        fetch(url, { signal: abortCtrl.signal })
          .then((r) => r.json())
          .then((data) => {
            if (abortCtrl.signal.aborted) return;
            const route = data.routes[0];
            const coords: [number, number][] = route.geometry.coordinates.map(
              (c: [number, number]) => [c[1], c[0]] as [number, number]
            );
            const distance = (route.distance / 1000).toFixed(0) + " km";
            const duration = (route.duration / 3600).toFixed(1) + " hrs";
            setCachedRoute(coordsString, { coords, distance, duration });
            drawRoutePolylines(coords, [biaLL, dstLL], 10, 2.2);
            setRdist(distance);
            setRdur(duration);
            setLoading(false);
          })
          .catch((err) => {
            if (err?.name === "AbortError" || abortCtrl.signal.aborted) return;
            const fb = L.polyline([biaLL, dstLL], {
              color: "#D4AF37",
              weight: 2.5,
              dashArray: "8,5",
              opacity: 0.85,
            }).addTo(map);
            layers.current.push(fb);
            map.flyToBounds(L.latLngBounds([biaLL, dstLL]).pad(0.22), {
              duration: 1.8,
            });
            setLoading(false);
          });
      }
    } else {
      /* ── FULL MULTI-DAY TOUR LOOP MODE ──────────────────────────────── */
      const waypoints: { lat: number; lng: number }[] = [];
      const boundsPoints: [number, number][] = [];

      if (tourState.airportPickup) {
        waypoints.push({ lat: BIA.lat, lng: BIA.lng });
        boundsPoints.push([BIA.lat, BIA.lng]);
      }

      tourState.days.forEach((day) => {
        const dObj = DEST.find((d) => d.id === day.destinationId) || DEST[0];
        waypoints.push({ lat: dObj.lat, lng: dObj.lng });
        boundsPoints.push([dObj.lat, dObj.lng]);
      });

      if (tourState.airportDropoff) {
        waypoints.push({ lat: BIA.lat, lng: BIA.lng });
        boundsPoints.push([BIA.lat, BIA.lng]);
      }

      /* BIA Marker if airport pickup or dropoff is enabled */
      if (tourState.airportPickup || tourState.airportDropoff) {
        const biaLL: [number, number] = [BIA.lat, BIA.lng];
        const biaIco = L.divIcon({
          html: `<div style="width:40px;height:40px;border-radius:50%;background:linear-gradient(135deg,#E67E22,#D4AF37);display:flex;align-items:center;justify-content:center;font-size:17px;border:2.5px solid #D4AF37;box-shadow:0 0 24px rgba(212,175,55,.8)">✈</div>`,
          className: "",
          iconSize: [40, 40],
          iconAnchor: [20, 20],
          popupAnchor: [0, -22],
        });
        const biaM = L.marker(biaLL, { icon: biaIco }).addTo(map);
        biaM.bindPopup(
          `<div style="padding:5px">
            <b style="color:#D4AF37;font-size:12.5px">✈ Colombo BIA Airport</b><br/>
            <small style="color:rgba(245,240,232,.75)">
              Pickup: <b>${tourState.airportPickup ? "YES" : "NO"}</b> · Drop-off: <b>${
                tourState.airportDropoff ? "YES" : "NO"
              }</b>
            </small>
          </div>`
        );
        layers.current.push(biaM);
      }

      /* Render custom numbered Leaflet markers for each day in tourState.days */
      const coordOccurrenceCount: Record<string, number> = {};
      tourState.days.forEach((day, idx) => {
        const dObj = DEST.find((d) => d.id === day.destinationId) || DEST[0];
        const trObj =
          TRANSPORT_CATALOG.find((t) => t.id === day.transportId) ||
          TRANSPORT_CATALOG[0];
        const htObj =
          dObj.hotels.find((h) => h.id === day.hotelId) || dObj.hotels[0];
        const mlObj =
          MEAL_CATALOG.find((m) => m.id === day.mealPlanId) || MEAL_CATALOG[1];

        const coordKey = `${dObj.lat},${dObj.lng}`;
        const seenCount = coordOccurrenceCount[coordKey] || 0;
        coordOccurrenceCount[coordKey] = seenCount + 1;
        const latOffset = seenCount * 0.045;
        const lngOffset = seenCount * 0.045;

        const markerLL: [number, number] = [
          dObj.lat + latOffset,
          dObj.lng + lngOffset,
        ];
        const thumb = dObj.img
          .replace(/&w=\d+/, "&w=80")
          .replace(/&q=\d+/, "&q=70");
        const isCurrentDay = idx === tourState.activeDayIndex;

        const dayIco = L.divIcon({
          html: `<div style="position:relative;width:54px;height:54px">
            <div style="width:54px;height:54px;border-radius:50%;border:${
              isCurrentDay ? "3px solid #E67E22" : "2.5px solid #D4AF37"
            };overflow:hidden;box-shadow:0 0 26px rgba(212,175,55,.82);background:#050a05">
              <img src="${thumb}" decoding="async" style="width:100%;height:100%;object-fit:cover"/>
            </div>
            <div style="position:absolute;top:-7px;left:-6px;background:linear-gradient(135deg,#E67E22,#D4AF37);color:#fff;font-size:8.5px;font-weight:800;padding:2px 6px;border-radius:10px;border:1.5px solid #050a05;font-family:Inter,sans-serif;letter-spacing:.5px;box-shadow:0 2px 8px rgba(0,0,0,.6)">
              DAY ${day.dayNumber}
            </div>
            <div style="position:absolute;bottom:-5px;right:-5px;width:22px;height:22px;border-radius:50%;background:rgba(5,10,5,.95);border:1.5px solid #D4AF37;display:flex;align-items:center;justify-content:center;font-size:12px;box-shadow:0 2px 8px rgba(0,0,0,.6)">
              ${trObj.e}
            </div>
          </div>`,
          className: "",
          iconSize: [54, 54],
          iconAnchor: [27, 27],
          popupAnchor: [0, -30],
        });

        const dayMarker = L.marker(markerLL, { icon: dayIco }).addTo(map);
        dayMarker.bindPopup(
          `<div style="padding:6px;min-width:195px">
            <div style="font-size:8.5px;letter-spacing:2px;color:#E67E22;font-weight:800;margin-bottom:3px">
              DAY ${day.dayNumber}: ${dObj.n.toUpperCase()}
            </div>
            <div style="font-size:13.5px;font-weight:700;color:#D4AF37;margin-bottom:6px">
              ${dObj.e} ${dObj.n}
            </div>
            <div style="font-size:11px;color:#F5F0E8;margin-bottom:3px">
              <b>Vehicle:</b> ${trObj.e} ${trObj.n}
            </div>
            <div style="font-size:11px;color:#F5F0E8;margin-bottom:3px">
              <b>Stay:</b> ${htObj.e} ${htObj.n}
            </div>
            <div style="font-size:10.5px;color:rgba(245,240,232,.75);margin-bottom:4px">
              <b>Meals:</b> ${mlObj.e} ${mlObj.n}
            </div>
            <div style="font-size:9.5px;color:rgba(212,175,55,.85);border-top:1px solid rgba(212,175,55,.2);padding-top:4px">
              📍 ${day.selectedPlaces.slice(0, 3).map((p) => escapeHtml(p)).join(" · ")}${
                day.selectedPlaces.length > 3
                  ? ` +${day.selectedPlaces.length - 3} more`
                  : ""
              }
            </div>
          </div>`
        );
        layers.current.push(dayMarker);
      });

      const dedupedWaypoints = waypoints.filter(
        (wp, i, arr) =>
          i === 0 || wp.lat !== arr[i - 1].lat || wp.lng !== arr[i - 1].lng
      );

      if (dedupedWaypoints.length >= 2) {
        const coordsString = dedupedWaypoints
          .map((wp) => `${wp.lng},${wp.lat}`)
          .join(";");
        const cached = getCachedRoute(coordsString);

        if (cached) {
          drawRoutePolylines(cached.coords, boundsPoints, 9, 1.2);
          setRdist(cached.distance);
          setRdur(cached.duration);
          setLoading(false);
        } else {
          setLoading(true);
          setRdist(null);
          setRdur(null);
          const url = `https://router.project-osrm.org/route/v1/driving/${coordsString}?overview=full&geometries=geojson`;

          fetch(url, { signal: abortCtrl.signal })
            .then((r) => r.json())
            .then((data) => {
              if (abortCtrl.signal.aborted) return;
              const route = data.routes[0];
              const coords: [number, number][] = route.geometry.coordinates.map(
                (c: [number, number]) => [c[1], c[0]] as [number, number]
              );
              const distance = (route.distance / 1000).toFixed(0) + " km";
              const duration = (route.duration / 3600).toFixed(1) + " hrs";
              setCachedRoute(coordsString, { coords, distance, duration });
              drawRoutePolylines(coords, boundsPoints, 9, 2.2);
              setRdist(distance);
              setRdur(duration);
              setLoading(false);
            })
            .catch((err) => {
              if (err?.name === "AbortError" || abortCtrl.signal.aborted)
                return;
              const fallbackLLs = dedupedWaypoints.map(
                (wp) => [wp.lat, wp.lng] as [number, number]
              );
              const fb = L.polyline(fallbackLLs, {
                color: "#D4AF37",
                weight: 2.5,
                dashArray: "8,5",
                opacity: 0.85,
              }).addTo(map);
              layers.current.push(fb);
              map.flyToBounds(L.latLngBounds(boundsPoints).pad(0.22), {
                duration: 1.8,
              });
              setLoading(false);
            });
        }
      } else if (boundsPoints.length === 1) {
        map.setView(boundsPoints[0], 9);
        setRdist("Local Circuit");
        setRdur("Flexible");
        setLoading(false);
      }
    }

    const sizeTimer = setTimeout(() => {
      if (mapInst.current) mapInst.current.invalidateSize();
    }, 120);

    return () => {
      abortCtrl.abort();
      clearTimeout(sizeTimer);
    };
  }, [
    routeMode,
    mapUp,
    activeDayDest,
    activeDay,
    activeTransport,
    activeHotel,
    tourState,
  ]);

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 400,
        background: "rgba(0,0,0,0.9)",
        backdropFilter: "blur(22px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        animation: "fIn .28s ease both",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "rgba(3,8,3,0.98)",
          border: `1px solid ${G.gold}28`,
          borderRadius: 22,
          maxWidth: 660,
          width: "96%",
          maxHeight: "94vh",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          animation: "eZoom .48s cubic-bezier(0.34,1.4,0.64,1) both",
          boxShadow: `0 40px 120px rgba(0,0,0,.95),0 0 0 1px ${G.gold}18`,
        }}
      >
        {/* Map Header + Mode Toggle */}
        <div
          style={{
            padding: "18px 22px 14px",
            borderBottom: `1px solid ${G.gold}14`,
          }}
        >
          {/* Mode Toggle Bar */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 10,
              marginBottom: 12,
              flexWrap: "wrap",
            }}
          >
            <div
              style={{
                display: "inline-flex",
                gap: 6,
                background: `${G.gold}0a`,
                padding: 4,
                borderRadius: 12,
                border: `1px solid ${G.gold}24`,
              }}
            >
              <button
                type="button"
                onClick={() => setRouteMode("ACTIVE_DAY")}
                style={{
                  padding: "6px 12px",
                  borderRadius: 9,
                  border:
                    routeMode === "ACTIVE_DAY"
                      ? `1px solid ${G.gold}`
                      : "1px solid transparent",
                  background:
                    routeMode === "ACTIVE_DAY"
                      ? `linear-gradient(135deg, ${G.gold}2e, ${G.acc}22)`
                      : "transparent",
                  color: routeMode === "ACTIVE_DAY" ? G.gold : G.dm,
                  fontSize: 11,
                  fontWeight: 800,
                  letterSpacing: 1.4,
                  fontFamily: "Inter,sans-serif",
                  cursor: "pointer",
                  transition: "all .2s ease",
                }}
              >
                📍 ACTIVE DAY ROUTE
              </button>
              <button
                type="button"
                onClick={() => setRouteMode("FULL_TOUR")}
                style={{
                  padding: "6px 12px",
                  borderRadius: 9,
                  border:
                    routeMode === "FULL_TOUR"
                      ? `1px solid ${G.gold}`
                      : "1px solid transparent",
                  background:
                    routeMode === "FULL_TOUR"
                      ? `linear-gradient(135deg, ${G.gold}2e, ${G.acc}22)`
                      : "transparent",
                  color: routeMode === "FULL_TOUR" ? G.gold : G.dm,
                  fontSize: 11,
                  fontWeight: 800,
                  letterSpacing: 1.4,
                  fontFamily: "Inter,sans-serif",
                  cursor: "pointer",
                  transition: "all .2s ease",
                }}
              >
                🗺 FULL {tourState.days.length}-DAY TOUR LOOP
              </button>
            </div>

            <button
              onClick={onClose}
              style={{
                width: 36,
                height: 36,
                borderRadius: "50%",
                border: `1px solid ${G.gold}33`,
                background: "transparent",
                color: G.gold,
                cursor: "pointer",
                fontSize: 17,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              ✕
            </button>
          </div>

          {routeMode === "FULL_TOUR" ? (
            <div>
              <div
                style={{
                  fontSize: 11,
                  letterSpacing: 4,
                  color: G.gold,
                  marginBottom: 4,
                  fontFamily: "Inter,sans-serif",
                  fontWeight: 600,
                }}
              >
                ⬡ PEARL INSIGHT MULTI-DAY SATELLITE LOOP ·{" "}
                {tourState.days.length} DAYS
              </div>
              <div
                style={{
                  fontSize: 19,
                  fontWeight: 700,
                  color: "#F5F0E8",
                  fontFamily: "Playfair Display,serif",
                  marginBottom: 6,
                }}
              >
                Complete Sri Lanka Expedition Route
              </div>
              {/* Route Chain Breadcrumb */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  flexWrap: "wrap",
                  fontSize: 11.5,
                  color: "rgba(245,240,232,.72)",
                  fontFamily: "Inter,sans-serif",
                }}
              >
                {tourState.airportPickup && (
                  <>
                    <span
                      style={{
                        padding: "2px 8px",
                        borderRadius: 10,
                        background: `${G.gold}14`,
                        border: `1px solid ${G.gold}33`,
                        color: G.gold,
                        fontWeight: 700,
                      }}
                    >
                      ✈ BIA
                    </span>
                    <span style={{ color: G.gold }}>→</span>
                  </>
                )}
                {tourState.days.map((d, idx) => {
                  const dItem =
                    DEST.find((x) => x.id === d.destinationId) || DEST[0];
                  return (
                    <span
                      key={d.dayNumber}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                      }}
                    >
                      <span
                        style={{
                          padding: "2px 8px",
                          borderRadius: 10,
                          background:
                            idx === tourState.activeDayIndex
                              ? `${G.acc}28`
                              : "rgba(255,255,255,.06)",
                          border:
                            idx === tourState.activeDayIndex
                              ? `1px solid ${G.acc}`
                              : `1px solid ${G.gold}22`,
                          color: "#F5F0E8",
                          fontWeight: 600,
                        }}
                      >
                        D{d.dayNumber}: {dItem.e} {dItem.n}
                      </span>
                      {(idx < tourState.days.length - 1 ||
                        tourState.airportDropoff) && (
                        <span style={{ color: G.gold }}>→</span>
                      )}
                    </span>
                  );
                })}
                {tourState.airportDropoff && (
                  <span
                    style={{
                      padding: "2px 8px",
                      borderRadius: 10,
                      background: `${G.gold}14`,
                      border: `1px solid ${G.gold}33`,
                      color: G.gold,
                      fontWeight: 700,
                    }}
                  >
                    🛫 BIA
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div>
              <div
                style={{
                  fontSize: 11,
                  letterSpacing: 4,
                  color: G.gold,
                  marginBottom: 4,
                  fontFamily: "Inter,sans-serif",
                  fontWeight: 600,
                }}
              >
                ⬡ PEARL INSIGHT MAP · BIA → {activeDayDest.n.toUpperCase()}
              </div>
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 700,
                  color: "#F5F0E8",
                  fontFamily: "Playfair Display,serif",
                }}
              >
                {activeDayDest.e} {activeDayDest.n}
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: "rgba(245,240,232,.44)",
                  marginTop: 4,
                  lineHeight: 1.65,
                  fontFamily: "Inter,sans-serif",
                }}
              >
                {activeDayDest.d}
              </div>
            </div>
          )}
        </div>

        {/* Map Viewport - Cinematic 3D Tilt */}
        <div style={{ position: "relative", flex: 1, minHeight: 0 }}>
          {loading && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                zIndex: 20,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "rgba(3,8,3,.78)",
                backdropFilter: "blur(4px)",
              }}
            >
              <div style={{ textAlign: "center" }}>
                <div
                  style={{
                    fontSize: 26,
                    marginBottom: 10,
                    animation: "spinA 2s linear infinite",
                    display: "inline-block",
                  }}
                >
                  ⚙
                </div>
                <div
                  style={{
                    fontSize: 11,
                    letterSpacing: 4,
                    color: G.gold,
                    fontFamily: "Inter,sans-serif",
                  }}
                >
                  {lReady
                    ? routeMode === "FULL_TOUR"
                      ? `PLOTTING ${tourState.days.length}-DAY EXPEDITION LOOP...`
                      : "PLOTTING LUXURY ROUTE..."
                    : "LOADING MAP ENGINE..."}
                </div>
              </div>
            </div>
          )}
          <div
            style={{
              height: 360,
              overflow: "hidden",
              transform: "perspective(1400px) rotateX(28deg) scale(1.12)",
              transformOrigin: "50% 60%",
            }}
          >
            <div
              ref={mapRef}
              className="plm"
              style={{ width: "100%", height: "430px" }}
            />
          </div>
        </div>

        {/* Bottom Stats Row */}
        <div
          style={{
            padding: "14px 22px 18px",
            borderTop: `1px solid ${G.gold}14`,
          }}
        >
          <div style={{ display: "flex", gap: 10 }}>
            {(routeMode === "FULL_TOUR"
              ? [
                  { l: "TOTAL TOUR DISTANCE", v: rdist || "-" },
                  { l: "TOTAL DRIVE TIME", v: rdur || "-" },
                  { l: "TOTAL DAYS", v: `${tourState.days.length} Days` },
                ]
              : [
                  { l: "ROAD DISTANCE", v: rdist || "-" },
                  { l: "DRIVE TIME", v: rdur || "-" },
                  { l: "DEPARTS FROM", v: "BIA Colombo" },
                ]
            ).map((r) => (
              <div
                key={r.l}
                style={{
                  flex: 1,
                  background: `${G.gold}08`,
                  border: `1px solid ${G.gold}13`,
                  borderRadius: 12,
                  padding: "10px 8px",
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    fontSize: 11,
                    letterSpacing: 2.5,
                    color: G.gold,
                    marginBottom: 3,
                    fontFamily: "Inter,sans-serif",
                    fontWeight: 600,
                  }}
                >
                  {r.l}
                </div>
                <div
                  style={{
                    fontSize: 12.5,
                    fontWeight: 700,
                    color: "#F5F0E8",
                    fontFamily: "Inter,sans-serif",
                  }}
                >
                  {r.v}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});

export default MapOverlay;

