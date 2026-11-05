import React, { memo, useState } from "react";
import { AppRoute, FullTourState, SavedTourBooking, ThemePalette } from "../types/tour";
import { G, WA } from "../data/catalog";
import { dbService } from "../services/dbService";

interface PublicPagesProps {
  route: AppRoute;
  navigate: (route: AppRoute) => void;
  onLoadTourIntoOrganizer: (tourState: FullTourState) => void;
  palette?: ThemePalette;
}

/* ══════════════════════════════════════════════════════════════════════════
   6 SIGNATURE CURATED MULTI-DAY PACKAGES
══════════════════════════════════════════════════════════════════════════ */
const SIGNATURE_PACKAGES: {
  id: string;
  title: string;
  subtitle: string;
  durationDays: number;
  pricePerPersonUsd: number;
  coverImage: string;
  badge: string;
  highlights: string[];
  destinations: string[];
  tourState: FullTourState;
}[] = [
  {
    id: "pkg-big-three",
    title: "5-Day Big Three Wildlife Safari",
    subtitle: "Udawalawe Elephants, Yala Leopards & Mirissa Blue Whales",
    durationDays: 5,
    pricePerPersonUsd: 1190,
    coverImage: "https://images.unsplash.com/photo-1544979590-37e9b47eb705?w=900&q=80",
    badge: "MOST POPULAR",
    highlights: [
      "Guaranteed Asian Elephant herds at Udawalawe National Park",
      "Dawn leopard tracking expedition inside Yala Block 1",
      "Private catamaran whale watching voyage off Mirissa",
      "Boutique eco chalets & private 4x4 safari cruiser",
    ],
    destinations: ["Udawalawe", "Yala", "Mirissa"],
    tourState: {
      adults: 2,
      kids: 0,
      airportPickup: true,
      airportDropoff: true,
      useWholeTourVehicle: true,
      wholeTourVehicleId: "jeep",
      wholeTourVehicleQuantity: 1,
      gameDriveSlot: "DAWN_PATROL",
      activeDayIndex: 0,
      carouselStep: "DESTINATION",
      days: [
        {
          dayNumber: 1,
          planMode: "RECOMMENDED",
          destinationId: 1, // Udawalawe
          selectedPlaces: ["Elephant Transit Home", "Udawalawe Reservoir"],
          customPlaceText: "",
          selectedAttractionPackageIds: ["pkg-uda-half"],
          calculatedDays: 2,
          transportId: "jeep",
          vehicleQuantity: 1,
          hotelId: "udawalawe_luxury",
          mealPlanId: "fb",
        },
        {
          dayNumber: 2,
          planMode: "RECOMMENDED",
          destinationId: 2, // Yala
          selectedPlaces: ["Yala Block 1", "Patanangala Beach"],
          customPlaceText: "",
          selectedAttractionPackageIds: ["pkg-yala-dawn"],
          calculatedDays: 2,
          transportId: "jeep",
          vehicleQuantity: 1,
          hotelId: "yala_cinnamon",
          mealPlanId: "fb",
        },
        {
          dayNumber: 3,
          planMode: "RECOMMENDED",
          destinationId: 4, // Mirissa
          selectedPlaces: ["Coconut Tree Hill", "Secret Beach"],
          customPlaceText: "",
          selectedAttractionPackageIds: ["pkg-mirissa-whale"],
          calculatedDays: 1,
          transportId: "jeep",
          vehicleQuantity: 1,
          hotelId: "mirissa_mandara",
          mealPlanId: "hb",
        },
      ],
    },
  },
  {
    id: "pkg-hill-country-loop",
    title: "7-Day Hill Country, Scenic Train & Safari",
    subtitle: "Sacred Kandy, Ella Tea Estates & Udawalawe Elephants",
    durationDays: 7,
    pricePerPersonUsd: 1540,
    coverImage: "https://images.unsplash.com/photo-1546708973-b339540b5162?w=900&q=80",
    badge: "SCENIC HIGHLIGHT",
    highlights: [
      "Reserved 1st-Class AC Observation Saloon on Kandy→Ella train",
      "Private tea plantation tasting & Nine Arches Bridge sunrise",
      "Temple of the Sacred Tooth Relic VIP entry",
      "Deep bush 4x4 safari tracking in Udawalawe",
    ],
    destinations: ["Kandy", "Nuwara Eliya", "Ella", "Udawalawe"],
    tourState: {
      adults: 2,
      kids: 0,
      airportPickup: true,
      airportDropoff: true,
      useWholeTourVehicle: true,
      wholeTourVehicleId: "van",
      wholeTourVehicleQuantity: 1,
      gameDriveSlot: "AFTERNOON",
      activeDayIndex: 0,
      carouselStep: "DESTINATION",
      days: [
        {
          dayNumber: 1,
          planMode: "RECOMMENDED",
          destinationId: 5, // Kandy
          selectedPlaces: ["Temple of Tooth", "Royal Botanical Gardens"],
          customPlaceText: "",
          selectedAttractionPackageIds: ["pkg-kandy-temple"],
          calculatedDays: 2,
          transportId: "van",
          vehicleQuantity: 1,
          hotelId: "kandy_earls",
          mealPlanId: "hb",
        },
        {
          dayNumber: 2,
          planMode: "RECOMMENDED",
          destinationId: 6, // Ella
          selectedPlaces: ["Nine Arches Bridge", "Little Adam's Peak"],
          customPlaceText: "",
          selectedAttractionPackageIds: ["pkg-ella-train"],
          calculatedDays: 2,
          transportId: "train",
          vehicleQuantity: 1,
          hotelId: "ella_98acres",
          mealPlanId: "hb",
        },
        {
          dayNumber: 3,
          planMode: "RECOMMENDED",
          destinationId: 1, // Udawalawe
          selectedPlaces: ["Udawalawe National Park", "Elephant Transit Home"],
          customPlaceText: "",
          selectedAttractionPackageIds: ["pkg-uda-full"],
          calculatedDays: 3,
          transportId: "jeep",
          vehicleQuantity: 1,
          hotelId: "udawalawe_luxury",
          mealPlanId: "fb",
        },
      ],
    },
  },
  {
    id: "pkg-grand-loop",
    title: "10-Day Grand Island Heritage & Wildlife Odyssey",
    subtitle: "Sigiriya Fortress, Minneriya Gathering, Kandy, Yala & Galle",
    durationDays: 10,
    pricePerPersonUsd: 2280,
    coverImage: "https://images.unsplash.com/photo-1588598198321-9735fd52455b?w=900&q=80",
    badge: "THE ULTIMATE JOURNEY",
    highlights: [
      "Sunrise climb of Sigiriya Lion Rock Fortress before crowds",
      "Witnessing the Great Elephant Gathering at Minneriya",
      "Kandy UNESCO Cultural World Heritage exploration",
      "Two full-day game drives inside Yala and Udawalawe",
      "Colonial sunset walk on the 17th-century Galle Fort ramparts",
    ],
    destinations: ["Sigiriya", "Kandy", "Udawalawe", "Yala", "Galle"],
    tourState: {
      adults: 2,
      kids: 0,
      airportPickup: true,
      airportDropoff: true,
      useWholeTourVehicle: true,
      wholeTourVehicleId: "van",
      wholeTourVehicleQuantity: 1,
      gameDriveSlot: "DAWN_PATROL",
      activeDayIndex: 0,
      carouselStep: "DESTINATION",
      days: [
        {
          dayNumber: 1,
          planMode: "RECOMMENDED",
          destinationId: 7, // Sigiriya
          selectedPlaces: ["Sigiriya Rock", "Pidurangala"],
          customPlaceText: "",
          selectedAttractionPackageIds: ["pkg-sigiriya-vip"],
          calculatedDays: 2,
          transportId: "van",
          vehicleQuantity: 1,
          hotelId: "sigiriya_water_garden",
          mealPlanId: "hb",
        },
        {
          dayNumber: 2,
          planMode: "RECOMMENDED",
          destinationId: 5, // Kandy
          selectedPlaces: ["Temple of Tooth", "Kandy Lake"],
          customPlaceText: "",
          selectedAttractionPackageIds: ["pkg-kandy-temple"],
          calculatedDays: 2,
          transportId: "van",
          vehicleQuantity: 1,
          hotelId: "kandy_earls",
          mealPlanId: "hb",
        },
        {
          dayNumber: 3,
          planMode: "RECOMMENDED",
          destinationId: 1, // Udawalawe
          selectedPlaces: ["Elephant Transit Home"],
          customPlaceText: "",
          selectedAttractionPackageIds: ["pkg-uda-half"],
          calculatedDays: 2,
          transportId: "jeep",
          vehicleQuantity: 1,
          hotelId: "udawalawe_luxury",
          mealPlanId: "fb",
        },
        {
          dayNumber: 4,
          planMode: "RECOMMENDED",
          destinationId: 2, // Yala
          selectedPlaces: ["Yala Block 1"],
          customPlaceText: "",
          selectedAttractionPackageIds: ["pkg-yala-dawn"],
          calculatedDays: 2,
          transportId: "jeep",
          vehicleQuantity: 1,
          hotelId: "yala_cinnamon",
          mealPlanId: "fb",
        },
        {
          dayNumber: 5,
          planMode: "RECOMMENDED",
          destinationId: 8, // Galle
          selectedPlaces: ["Galle Fort", "Lighthouse"],
          customPlaceText: "",
          selectedAttractionPackageIds: ["pkg-galle-fort"],
          calculatedDays: 2,
          transportId: "van",
          vehicleQuantity: 1,
          hotelId: "galle_fort_hotel",
          mealPlanId: "bb",
        },
      ],
    },
  },
  {
    id: "pkg-wilderness-retreat",
    title: "4-Day Quick Escape Wilderness Retreat",
    subtitle: "Udawalawe Elephants & Rainforest Trekking",
    durationDays: 4,
    pricePerPersonUsd: 890,
    coverImage: "https://images.unsplash.com/photo-1586796676774-c9303582ec67?w=900&q=80",
    badge: "WEEKEND GETAWAY",
    highlights: [
      "Intensive 2-day elephant observation safari",
      "Night glamping under the Southern stars in tented luxury",
      "Bespoke Sri Lankan culinary feast with live cooking",
    ],
    destinations: ["Udawalawe"],
    tourState: {
      adults: 2,
      kids: 0,
      airportPickup: true,
      airportDropoff: true,
      useWholeTourVehicle: true,
      wholeTourVehicleId: "jeep",
      wholeTourVehicleQuantity: 1,
      gameDriveSlot: "DAWN_PATROL",
      activeDayIndex: 0,
      carouselStep: "DESTINATION",
      days: [
        {
          dayNumber: 1,
          planMode: "RECOMMENDED",
          destinationId: 1,
          selectedPlaces: ["Udawalawe Safari", "Elephant Transit Home"],
          customPlaceText: "",
          selectedAttractionPackageIds: ["pkg-uda-full"],
          calculatedDays: 4,
          transportId: "jeep",
          vehicleQuantity: 1,
          hotelId: "udawalawe_luxury",
          mealPlanId: "fb",
        },
      ],
    },
  },
  {
    id: "pkg-leopard-expedition",
    title: "6-Day Cultural Triangle & Leopard Expedition",
    subtitle: "Wilpattu Lakes, Sigiriya Palace & Minneriya",
    durationDays: 6,
    pricePerPersonUsd: 1420,
    coverImage: "https://images.unsplash.com/photo-1456926631375-92c8ce872def?w=900&q=80",
    badge: "DEEP WILDLIFE",
    highlights: [
      "Sloth bears & leopards around the natural lakes ('Villus') of Wilpattu",
      "Iconic Sigiriya rock fortress exploration",
      "Private tracker and specialized telephoto photography mounts",
    ],
    destinations: ["Sigiriya", "Wilpattu", "Kandy"],
    tourState: {
      adults: 2,
      kids: 0,
      airportPickup: true,
      airportDropoff: true,
      useWholeTourVehicle: true,
      wholeTourVehicleId: "jeep",
      wholeTourVehicleQuantity: 1,
      gameDriveSlot: "FULL_DAY",
      activeDayIndex: 0,
      carouselStep: "DESTINATION",
      days: [
        {
          dayNumber: 1,
          planMode: "RECOMMENDED",
          destinationId: 7, // Sigiriya
          selectedPlaces: ["Sigiriya", "Minneriya"],
          customPlaceText: "",
          selectedAttractionPackageIds: ["pkg-sigiriya-vip"],
          calculatedDays: 3,
          transportId: "jeep",
          vehicleQuantity: 1,
          hotelId: "sigiriya_water_garden",
          mealPlanId: "fb",
        },
        {
          dayNumber: 2,
          planMode: "RECOMMENDED",
          destinationId: 5, // Kandy
          selectedPlaces: ["Temple of Tooth"],
          customPlaceText: "",
          selectedAttractionPackageIds: ["pkg-kandy-temple"],
          calculatedDays: 3,
          transportId: "jeep",
          vehicleQuantity: 1,
          hotelId: "kandy_earls",
          mealPlanId: "hb",
        },
      ],
    },
  },
  {
    id: "pkg-marine-leopard",
    title: "8-Day Marine Giants & Leopard Coast",
    subtitle: "Mirissa Blue Whales, Yala Safari & Udawalawe",
    durationDays: 8,
    pricePerPersonUsd: 1790,
    coverImage: "https://images.unsplash.com/photo-1544979590-37e9b47eb705?w=900&q=80",
    badge: "OCEAN & JUNGLE",
    highlights: [
      "Blue whale & spinner dolphin marine safaris",
      "Yala Block 1 golden-hour big cat safari",
      "Udawalawe elephant calves milk feeding session",
      "Private beach dinner on the pristine Southern shore",
    ],
    destinations: ["Mirissa", "Yala", "Udawalawe"],
    tourState: {
      adults: 2,
      kids: 0,
      airportPickup: true,
      airportDropoff: true,
      useWholeTourVehicle: true,
      wholeTourVehicleId: "van",
      wholeTourVehicleQuantity: 1,
      gameDriveSlot: "DAWN_PATROL",
      activeDayIndex: 0,
      carouselStep: "DESTINATION",
      days: [
        {
          dayNumber: 1,
          planMode: "RECOMMENDED",
          destinationId: 4, // Mirissa
          selectedPlaces: ["Whale Watching", "Secret Beach"],
          customPlaceText: "",
          selectedAttractionPackageIds: ["pkg-mirissa-whale"],
          calculatedDays: 3,
          transportId: "van",
          vehicleQuantity: 1,
          hotelId: "mirissa_mandara",
          mealPlanId: "hb",
        },
        {
          dayNumber: 2,
          planMode: "RECOMMENDED",
          destinationId: 2, // Yala
          selectedPlaces: ["Yala Block 1"],
          customPlaceText: "",
          selectedAttractionPackageIds: ["pkg-yala-dawn"],
          calculatedDays: 3,
          transportId: "jeep",
          vehicleQuantity: 1,
          hotelId: "yala_cinnamon",
          mealPlanId: "fb",
        },
        {
          dayNumber: 3,
          planMode: "RECOMMENDED",
          destinationId: 1, // Udawalawe
          selectedPlaces: ["Udawalawe Park"],
          customPlaceText: "",
          selectedAttractionPackageIds: ["pkg-uda-half"],
          calculatedDays: 2,
          transportId: "jeep",
          vehicleQuantity: 1,
          hotelId: "udawalawe_luxury",
          mealPlanId: "fb",
        },
      ],
    },
  },
];

/* ══════════════════════════════════════════════════════════════════════════
   FLEET SPECIFICATIONS DATA
══════════════════════════════════════════════════════════════════════════ */
const FLEET_SPECIFICATIONS = [
  {
    id: "jeep-4x4",
    name: "Luxury 4x4 Safari Cruiser (Modified Prado / Land Cruiser)",
    category: "Specialized Bush Safari",
    seats: 6,
    luggage: 4,
    img: "https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?w=900&q=80",
    features: [
      "Hydraulic pop-up roof for 360° unobstructed wildlife photography",
      "Individual bucket seats with high-grade suspension dampening",
      "Onboard cooler box with iced mineral water & fresh king coconuts",
      "High-power USB fast-charging ports at every seat",
      "Certified DWC National Park Safari Permit & First Aid kit",
    ],
    chauffeurStandard: "Senior Chauffeur Guide with minimum 10+ years national park naturalist tracking experience.",
  },
  {
    id: "van-vip",
    name: "Luxury VIP Passenger Van (Toyota HiAce Super Custom)",
    category: "Whole-Tour Family / Group Touring",
    seats: 7,
    luggage: 6,
    img: "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=900&q=80",
    features: [
      "Plush reclining captain's chairs with expansive legroom",
      "Dual-zone whisper-quiet climate control",
      "High-speed 4G Wi-Fi onboard",
      "Huge luggage bay accommodating up to 6 large hard-shell suitcases",
      "Highway express electronic toll tag included",
    ],
    chauffeurStandard: "SLTDA Tourist Board licensed professional chauffeur fluent in English.",
  },
  {
    id: "sedan-exec",
    name: "Executive Luxury Sedan (Toyota Camry / Lexus Hybrid)",
    category: "Couples & Executive Transfers",
    seats: 3,
    luggage: 3,
    img: "https://images.unsplash.com/photo-1550355291-bbee04a92027?w=900&q=80",
    features: [
      "Smooth whisper-quiet hybrid drive",
      "Full leather interior with rear sunshades",
      "Chilled bottled mineral water and refresher towels",
      "Complimentary mobile charging cords for iOS & Android",
    ],
    chauffeurStandard: "Dedicated VIP executive chauffeur dressed in formal attire.",
  },
  {
    id: "train-scenic",
    name: "1st-Class Air-Conditioned Observation Saloon Train",
    category: "Scenic Highland Railway Experience",
    seats: 40,
    luggage: "Transported by road via backup van",
    img: "https://images.unsplash.com/photo-1546708973-b339540b5162?w=900&q=80",
    features: [
      "World-famous Kandy→Nanu Oya→Ella scenic rail pass",
      "Wide panoramic glass windows for mountain and tea estate vistas",
      "Reserved assigned seating with luggage-free peace of mind",
      "Chauffeur meets you at the destination station platform with your bags",
    ],
    chauffeurStandard: "Empty-leg luggage relocation service handled seamlessly by your road chauffeur.",
  },
];

/* ══════════════════════════════════════════════════════════════════════════
   VERIFIED GUEST REVIEWS
══════════════════════════════════════════════════════════════════════════ */
const VERIFIED_REVIEWS = [
  {
    id: "rev-1",
    author: "Lord & Lady Kensington",
    location: "London, United Kingdom 🇬🇧",
    rating: 5,
    date: "February 2026",
    packageTitle: "7-Day Hill Country, Scenic Train & Safari",
    text: "Pearlians delivered an extraordinary tour. Kamal, our chauffeur guide, spotted three leopards at Yala before any other vehicle arrived. The train tickets to Ella were handled flawlessly. Truly 5-star service.",
    photo: "https://images.unsplash.com/photo-1544979590-37e9b47eb705?w=500&q=75",
  },
  {
    id: "rev-2",
    author: "Dr. Lukas & Elena Weber",
    location: "Zurich, Switzerland 🇨🇭",
    rating: 5,
    date: "January 2026",
    packageTitle: "5-Day Big Three Wildlife Safari",
    text: "The 3D tour builder let us customize our stay at Grand Udawalawe effortlessly. Having the whole-tour Prado and a dedicated naturalist made all the difference. Seeing 40+ elephants grazing at sunset is unforgettable.",
    photo: "https://images.unsplash.com/photo-1586796676774-c9303582ec67?w=500&q=75",
  },
  {
    id: "rev-3",
    author: "Marcus & Chloe Vance",
    location: "Sydney, Australia 🇦🇺",
    rating: 5,
    date: "December 2025",
    packageTitle: "10-Day Grand Island Heritage Odyssey",
    text: "Everything was perfectly coordinated from BIA airport arrival to the Galle Fort farewell. The QR voucher system gave us total confidence at hotel check-ins. We will certainly recommend Pearlians to our friends in Australia.",
    photo: "https://images.unsplash.com/photo-1588598198321-9735fd52455b?w=500&q=75",
  },
  {
    id: "rev-4",
    author: "David & Sarah Miller",
    location: "California, USA 🇺🇸",
    rating: 5,
    date: "November 2025",
    packageTitle: "6-Day Cultural Triangle & Leopard Expedition",
    text: "The attention to detail was exceptional. High-clearance 4x4 cruiser, chilled king coconuts after hot game drives, and our dietary requests were seamlessly followed at every eco-lodge. Five gold stars!",
    photo: "https://images.unsplash.com/photo-1456926631375-92c8ce872def?w=500&q=75",
  },
];

export const PublicPages = memo(function PublicPages({
  route,
  navigate,
  onLoadTourIntoOrganizer,
  palette,
}: PublicPagesProps) {
  const P = palette || G;

  // Track Booking State
  const [trackRef, setTrackRef] = useState("");
  const [trackEmail, setTrackEmail] = useState("");
  const [trackResult, setTrackResult] = useState<SavedTourBooking | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);

  const containerStyle: React.CSSProperties = {
    maxWidth: 1140,
    margin: "0 auto",
    padding: "36px 20px 80px",
    fontFamily: "Inter,sans-serif",
    animation: "fIn .4s ease both",
  };

  /* ──────────────────────────────────────────────────────────────────────────
     1. /packages - Curated Multi-Day Tours
  ────────────────────────────────────────────────────────────────────────── */
  if (route === "/packages") {
    return (
      <div style={containerStyle}>
        <div style={{ textAlign: "center", marginBottom: 36 }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 4, color: P.gold, marginBottom: 6 }}>
            ⬡ SIGNATURE BESPOKE ITINERARIES
          </div>
          <h1 style={{ fontSize: 36, fontFamily: "Playfair Display,serif", color: P.tx, margin: 0 }}>
            Curated Sri Lanka Safari &amp; Heritage Packages
          </h1>
          <p style={{ fontSize: 13, color: P.dm, maxWidth: 640, margin: "10px auto 0", lineHeight: 1.6 }}>
            Handcrafted luxury expeditions curated by certified local naturalists. Click{" "}
            <strong style={{ color: P.gold }}>&quot;Load into 3D Tour Builder&quot;</strong> to personalize dates, hotels, vehicles, and attractions with 1 click!
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 24 }}>
          {SIGNATURE_PACKAGES.map((pkg) => (
            <div
              key={pkg.id}
              style={{
                background: P.glass,
                border: `1px solid ${P.gold}2e`,
                borderRadius: 20,
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
                boxShadow: "0 12px 36px rgba(0,0,0,0.35)",
              }}
            >
              <div style={{ position: "relative", height: 210 }}>
                <img
                  src={pkg.coverImage}
                  alt={pkg.title}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
                <span
                  style={{
                    position: "absolute",
                    top: 14,
                    left: 14,
                    padding: "4px 10px",
                    borderRadius: 8,
                    background: P.gold,
                    color: "#050a05",
                    fontSize: 10.5,
                    fontWeight: 800,
                    letterSpacing: 1,
                  }}
                >
                  {pkg.badge}
                </span>
                <span
                  style={{
                    position: "absolute",
                    bottom: 14,
                    right: 14,
                    padding: "4px 10px",
                    borderRadius: 8,
                    background: "rgba(0,0,0,0.75)",
                    backdropFilter: "blur(4px)",
                    color: "#fff",
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  ⏱️ {pkg.durationDays} Days / {pkg.durationDays - 1} Nights
                </span>
              </div>

              <div style={{ padding: 20, display: "flex", flexDirection: "column", flex: 1, justifyContent: "space-between" }}>
                <div>
                  <h3 style={{ margin: "0 0 6px", fontSize: 19, fontFamily: "Playfair Display,serif", color: P.tx }}>
                    {pkg.title}
                  </h3>
                  <div style={{ fontSize: 11.5, color: P.gold, fontWeight: 600, marginBottom: 12 }}>
                    {pkg.subtitle}
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
                    {pkg.destinations.map((d, di) => (
                      <span
                        key={di}
                        style={{
                          padding: "2px 8px",
                          borderRadius: 6,
                          background: `${P.gold}14`,
                          border: `1px solid ${P.gold}33`,
                          fontSize: 10.5,
                          color: P.gold,
                          fontWeight: 700,
                        }}
                      >
                        📍 {d}
                      </span>
                    ))}
                  </div>

                  <div style={{ fontSize: 11, color: P.dm, lineHeight: 1.6, marginBottom: 16 }}>
                    {pkg.highlights.map((h, hi) => (
                      <div key={hi} style={{ display: "flex", gap: 6, alignItems: "flex-start", marginBottom: 3 }}>
                        <span style={{ color: P.gold }}>✓</span>
                        <span>{h}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 12, borderTop: `1px solid ${P.gold}18`, paddingTop: 10 }}>
                    <span style={{ fontSize: 11, color: P.dm }}>Starting from:</span>
                    <span style={{ fontSize: 22, fontWeight: 800, color: P.gold, fontFamily: "Inter,sans-serif" }}>
                      ${pkg.pricePerPersonUsd} <span style={{ fontSize: 11, color: P.dm, fontWeight: 400 }}>/ adult</span>
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onLoadTourIntoOrganizer(pkg.tourState);
                      navigate("/");
                    }}
                    style={{
                      width: "100%",
                      padding: "12px 0",
                      borderRadius: 11,
                      border: "none",
                      background: `linear-gradient(135deg, ${P.gold}, ${P.acc})`,
                      color: "#050a05",
                      fontSize: 11.5,
                      fontWeight: 800,
                      letterSpacing: 1.4,
                      cursor: "pointer",
                      boxShadow: `0 6px 20px ${P.gold}44`,
                    }}
                  >
                    ⚡ LOAD INTO 3D TOUR BUILDER →
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  /* ──────────────────────────────────────────────────────────────────────────
     2. /fleet - Vehicles & Chauffeur Standards
  ────────────────────────────────────────────────────────────────────────── */
  if (route === "/fleet") {
    return (
      <div style={containerStyle}>
        <div style={{ textAlign: "center", marginBottom: 36 }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 4, color: P.gold, marginBottom: 6 }}>
            ⬡ EXPEDITION TRANSPORT
          </div>
          <h1 style={{ fontSize: 36, fontFamily: "Playfair Display,serif", color: P.tx, margin: 0 }}>
            Our Safari Fleet &amp; Chauffeur Standards
          </h1>
          <p style={{ fontSize: 13, color: P.dm, maxWidth: 640, margin: "10px auto 0", lineHeight: 1.6 }}>
            Travel across Sri Lanka in total comfort. Every vehicle undergoes a 42-point safety check, carries SLTDA &amp; DWC national park accreditations, and is driven by an experienced senior naturalist chauffeur.
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 24 }}>
          {FLEET_SPECIFICATIONS.map((v) => (
            <div
              key={v.id}
              style={{
                background: P.glass,
                border: `1px solid ${P.gold}2e`,
                borderRadius: 20,
                overflow: "hidden",
                boxShadow: "0 12px 36px rgba(0,0,0,0.35)",
              }}
            >
              <img src={v.img} alt={v.name} style={{ width: "100%", height: 210, objectFit: "cover" }} />
              <div style={{ padding: 20 }}>
                <span
                  style={{
                    padding: "3px 8px",
                    borderRadius: 6,
                    background: `${P.gold}18`,
                    border: `1px solid ${P.gold}33`,
                    fontSize: 10,
                    fontWeight: 800,
                    color: P.gold,
                    letterSpacing: 1,
                  }}
                >
                  {v.category.toUpperCase()}
                </span>
                <h3 style={{ margin: "10px 0 6px", fontSize: 18, fontFamily: "Playfair Display,serif", color: P.tx }}>
                  {v.name}
                </h3>

                <div style={{ display: "flex", gap: 14, margin: "10px 0 14px", fontSize: 11.5, color: P.gold, fontWeight: 700 }}>
                  <span>👥 Up to {v.seats} Seats</span>
                  <span>🧳 {typeof v.luggage === "number" ? `Fits ${v.luggage} Suitcases` : v.luggage}</span>
                </div>

                <div style={{ fontSize: 11, color: P.dm, lineHeight: 1.6, marginBottom: 14 }}>
                  {v.features.map((feat, fi) => (
                    <div key={fi} style={{ display: "flex", gap: 6, alignItems: "flex-start", marginBottom: 3 }}>
                      <span style={{ color: "#2ecc71" }}>✓</span>
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>

                <div style={{ padding: "10px 12px", borderRadius: 10, background: `${P.gold}09`, border: `1px solid ${P.gold}22`, fontSize: 10.5, color: P.tx, lineHeight: 1.45 }}>
                  <strong style={{ color: P.gold }}>Chauffeur Standard:</strong> {v.chauffeurStandard}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  /* ──────────────────────────────────────────────────────────────────────────
     3. /travel-guide & /faq - Know Before You Go
  ────────────────────────────────────────────────────────────────────────── */
  if (route === "/travel-guide" || route === "/faq") {
    return (
      <div style={containerStyle}>
        <div style={{ textAlign: "center", marginBottom: 36 }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 4, color: P.gold, marginBottom: 6 }}>
            ⬡ TRAVEL INTELLIGENCE
          </div>
          <h1 style={{ fontSize: 36, fontFamily: "Playfair Display,serif", color: P.tx, margin: 0 }}>
            Know Before You Go: Sri Lanka Safari Guide &amp; FAQ
          </h1>
          <p style={{ fontSize: 13, color: P.dm, maxWidth: 640, margin: "10px auto 0", lineHeight: 1.6 }}>
            Essential travel advice curated for high-end international travelers: visas, currency, monsoon seasons, temple dress codes, and safari etiquette.
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 20 }}>
          {[
            {
              icon: "🛂",
              title: "Sri Lanka Tourist Visa (ETA)",
              desc: "All international visitors (except Singapore & Maldives) must hold an approved 30-day Electronic Travel Authorization (ETA) before boarding. Apply exclusively at the official government portal: eta.gov.lk ($50 USD).",
            },
            {
              icon: "☀️",
              title: "Monsoon & Climate Patterns",
              desc: "Sri Lanka enjoys year-round sunshine due to its dual monsoon system. Southern & Western parks (Udawalawe, Yala, Mirissa) are ideal from November through April, while Eastern coasts (Trincomalee) peak May through September.",
            },
            {
              icon: "🦁",
              title: "National Park Safari Etiquette",
              desc: "Department of Wildlife Conservation (DWC) strictly forbids single-use polythene/plastics inside Yala and Udawalawe. Guests must stay inside the jeep at all times. Keep voices down when big cats or tuskers are approached.",
            },
            {
              icon: "🛕",
              title: "Sacred Temple Dress Code",
              desc: "When visiting the Temple of the Sacred Tooth Relic in Kandy or Dambulla Cave Temples, shoulders and knees must be completely covered. Modest white or light-colored attire is respectful. Shoes are removed at temple entrances.",
            },
            {
              icon: "🔌",
              title: "Electricity & Plug Sockets",
              desc: "Sri Lanka operates on 230V / 50Hz with UK standard rectangular 3-pin Type G sockets. High-end lodges and our private safari vehicles also provide universal multi-pin plugs and high-speed USB ports.",
            },
            {
              icon: "💵",
              title: "Currency, Cards & Tipping",
              desc: "The local currency is Sri Lankan Rupee (LKR). Visa and Mastercard are accepted at hotels and city restaurants. ATMs are abundant in towns. Chauffeur guide tipping is customary ($15-$25 USD/day for exceptional service).",
            },
          ].map((item, idx) => (
            <div
              key={idx}
              style={{
                background: P.glass,
                border: `1px solid ${P.gold}28`,
                borderRadius: 16,
                padding: 22,
                boxShadow: "0 8px 24px rgba(0,0,0,0.25)",
              }}
            >
              <div style={{ fontSize: 28, marginBottom: 8 }}>{item.icon}</div>
              <h3 style={{ margin: "0 0 8px", fontSize: 17, fontFamily: "Playfair Display,serif", color: P.gold }}>
                {item.title}
              </h3>
              <p style={{ margin: 0, fontSize: 11.5, color: P.tx, lineHeight: 1.6, fontFamily: "Inter,sans-serif" }}>
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  /* ──────────────────────────────────────────────────────────────────────────
     4. /reviews - Verified Guest Stories
  ────────────────────────────────────────────────────────────────────────── */
  if (route === "/reviews") {
    return (
      <div style={containerStyle}>
        <div style={{ textAlign: "center", marginBottom: 36 }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 4, color: P.gold, marginBottom: 6 }}>
            ⬡ REPUTATION OF EXCELLENCE
          </div>
          <h1 style={{ fontSize: 36, fontFamily: "Playfair Display,serif", color: P.tx, margin: 0 }}>
            Verified Guest Stories &amp; Wall of Love
          </h1>
          <p style={{ fontSize: 13, color: P.dm, maxWidth: 640, margin: "10px auto 0", lineHeight: 1.6 }}>
            Every review below comes from verified international travelers who completed bespoke tours with Pearlians across Sri Lanka.
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 24 }}>
          {VERIFIED_REVIEWS.map((rev) => (
            <div
              key={rev.id}
              style={{
                background: P.glass,
                border: `1px solid ${P.gold}28`,
                borderRadius: 18,
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
                boxShadow: "0 12px 32px rgba(0,0,0,0.3)",
              }}
            >
              <img src={rev.photo} alt={rev.author} style={{ width: "100%", height: 180, objectFit: "cover" }} />
              <div style={{ padding: 20, display: "flex", flexDirection: "column", flex: 1, justifyContent: "space-between" }}>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <span style={{ color: "#f1c40f", fontSize: 16 }}>{"★".repeat(rev.rating)}</span>
                    <span style={{ fontSize: 11, color: P.dm }}>{rev.date}</span>
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: P.gold, marginBottom: 8 }}>
                    {rev.packageTitle}
                  </div>
                  <p style={{ fontSize: 12, color: P.tx, fontStyle: "italic", lineHeight: 1.6, margin: "0 0 14px" }}>
                    &ldquo;{rev.text}&rdquo;
                  </p>
                </div>

                <div style={{ borderTop: `1px solid ${P.gold}18`, paddingTop: 10 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: P.tx }}>{rev.author}</div>
                  <div style={{ fontSize: 11, color: P.dm }}>{rev.location}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  /* ──────────────────────────────────────────────────────────────────────────
     5. /track-booking - Guest Magic Link Itinerary Lookup
  ────────────────────────────────────────────────────────────────────────── */
  if (route === "/track-booking") {
    const handleTrack = () => {
      setTrackError(null);
      setTrackResult(null);
      if (!trackRef.trim()) {
        setTrackError("Please enter your booking reference code (e.g. PRL-2026-XXXX).");
        return;
      }
      const b = dbService.lookupBooking(trackRef, trackEmail);
      if (!b) {
        setTrackError("No booking found with this reference and email. Please double-check your spelling.");
        return;
      }
      setTrackResult(b);
    };

    return (
      <div style={containerStyle}>
        <div style={{ maxWidth: 580, margin: "0 auto", textAlign: "center" }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 4, color: P.gold, marginBottom: 6 }}>
            ⬡ LIVE DISPATCH TRACKER
          </div>
          <h1 style={{ fontSize: 32, fontFamily: "Playfair Display,serif", color: P.tx, margin: "0 0 10px" }}>
            Track Your Booking &amp; Download Voucher
          </h1>
          <p style={{ fontSize: 12.5, color: P.dm, lineHeight: 1.6, marginBottom: 24 }}>
            Enter your booking reference from your confirmation email or pro-forma invoice to view driver dispatch status, hotel confirmations, and official QR vouchers.
          </p>

          <div
            style={{
              background: P.glass,
              border: `1px solid ${P.gold}33`,
              borderRadius: 18,
              padding: 24,
              textAlign: "left",
              boxShadow: "0 12px 40px rgba(0,0,0,0.4)",
            }}
          >
            {trackError && (
              <div style={{ marginBottom: 14, padding: "10px 14px", borderRadius: 10, background: "rgba(231,76,60,0.16)", border: "1px solid #e74c3c", color: "#ff7675", fontSize: 11.5 }}>
                ⚠️ {trackError}
              </div>
            )}

            <div style={{ marginBottom: 14 }}>
              <label style={{ display: "block", fontSize: 11, fontWeight: 800, letterSpacing: 1.5, color: P.gold, marginBottom: 5 }}>
                BOOKING REFERENCE
              </label>
              <input
                placeholder="e.g. PRL-2026-8492"
                value={trackRef}
                onChange={(e) => setTrackRef(e.target.value)}
                style={{
                  width: "100%",
                  padding: "11px 14px",
                  borderRadius: 10,
                  border: `1px solid ${P.gold}44`,
                  background: `${P.gold}0c`,
                  color: P.tx,
                  fontSize: 13,
                  fontWeight: 700,
                  textTransform: "uppercase",
                  outline: "none",
                }}
              />
            </div>

            <div style={{ marginBottom: 18 }}>
              <label style={{ display: "block", fontSize: 11, fontWeight: 800, letterSpacing: 1.5, color: P.gold, marginBottom: 5 }}>
                GUEST EMAIL ADDRESS
              </label>
              <input
                type="email"
                placeholder="guest@domain.com"
                value={trackEmail}
                onChange={(e) => setTrackEmail(e.target.value)}
                style={{
                  width: "100%",
                  padding: "11px 14px",
                  borderRadius: 10,
                  border: `1px solid ${P.gold}44`,
                  background: `${P.gold}0c`,
                  color: P.tx,
                  fontSize: 13,
                  outline: "none",
                }}
              />
            </div>

            <button
              type="button"
              onClick={handleTrack}
              style={{
                width: "100%",
                padding: "13px 0",
                borderRadius: 11,
                border: "none",
                background: `linear-gradient(135deg, ${P.gold}, ${P.acc})`,
                color: "#050a05",
                fontSize: 12,
                fontWeight: 800,
                letterSpacing: 2,
                cursor: "pointer",
                boxShadow: `0 8px 24px ${P.gold}44`,
              }}
            >
              TRACK ITINERARY &amp; VOUCHER →
            </button>

            {trackResult && (
              <div
                style={{
                  marginTop: 20,
                  padding: 18,
                  borderRadius: 14,
                  background: `${P.gold}12`,
                  border: `1.5px solid ${P.gold}`,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <div style={{ fontSize: 14, fontWeight: 800, color: P.gold }}>
                    {trackResult.bookingRef}
                  </div>
                  <span style={{ padding: "3px 8px", borderRadius: 6, fontSize: 11, fontWeight: 800, background: "rgba(46,204,113,0.18)", color: "#2ecc71" }}>
                    {trackResult.paymentStatus}
                  </span>
                </div>

                <div style={{ fontSize: 12, color: P.tx, marginBottom: 4 }}>
                  <strong>Traveler:</strong> {trackResult.customerName}
                </div>
                <div style={{ fontSize: 12, color: P.dm, marginBottom: 12 }}>
                  <strong>Dates:</strong> {trackResult.startDate} → {trackResult.endDate} · {trackResult.tourState.days.length} Stops
                </div>

                <div style={{ display: "flex", gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => navigate("/customer/bookings")}
                    style={{
                      flex: 1,
                      padding: "10px 0",
                      borderRadius: 8,
                      border: `1px solid ${P.gold}`,
                      background: P.gold,
                      color: "#050a05",
                      fontSize: 11,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    🎫 View Official Voucher
                  </button>
                  {trackResult.balanceDueUsd > 0 && (
                    <button
                      type="button"
                      onClick={() => navigate("/checkout")}
                      style={{
                        flex: 1,
                        padding: "10px 0",
                        borderRadius: 8,
                        border: "1px solid #2ecc71",
                        background: "#2ecc71",
                        color: "#fff",
                        fontSize: 11,
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      💳 Settle Balance (${trackResult.balanceDueUsd})
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ──────────────────────────────────────────────────────────────────────────
     6. /privacy, /terms, /refund-policy - Legal & Compliance Pages
  ────────────────────────────────────────────────────────────────────────── */
  if (route === "/privacy" || route === "/terms" || route === "/refund-policy") {
    return (
      <div style={containerStyle}>
        <div style={{ maxWidth: 840, margin: "0 auto", background: P.glass, border: `1px solid ${P.gold}33`, borderRadius: 20, padding: "32px 28px" }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 4, color: P.gold, marginBottom: 6 }}>
            LEGAL, SECURITY &amp; PAYMENT POLICIES
          </div>
          <h1 style={{ fontSize: 28, fontFamily: "Playfair Display,serif", color: P.tx, margin: "0 0 16px" }}>
            {route === "/privacy"
              ? "Privacy & Data Protection Policy"
              : route === "/terms"
                ? "Terms of Service & Booking Agreement"
                : "Cancellation & Refund Policy"}
          </h1>

          <div style={{ fontSize: 12, color: P.tx, lineHeight: 1.7, fontFamily: "Inter,sans-serif" }}>
            {route === "/refund-policy" && (
              <>
                <h3 style={{ color: P.gold, marginTop: 18 }}>1. Standard Cancellation Timeline</h3>
                <p>
                  • <strong>More than 30 Days Prior to Tour Start Date:</strong> 100% full refund of all amounts paid, minus an administrative banking transaction charge of $30 USD.<br />
                  • <strong>Between 14 and 30 Days Prior:</strong> 50% refund of the total tour cost, or 100% credit note issued for travel within 24 months.<br />
                  • <strong>Less than 14 Days Prior:</strong> Payments are non-refundable due to locked national park permits and confirmed private lodge commitments.
                </p>
                <h3 style={{ color: P.gold, marginTop: 18 }}>2. Weather & Wildlife Disruption</h3>
                <p>
                  In the rare event of national park closures due to extreme weather or flooding, Pearlians reserves the right to arrange alternative wildlife reserves (e.g. Lunugamvehera, Bundala) without extra charge.
                </p>
              </>
            )}

            {route === "/terms" && (
              <>
                <h3 style={{ color: P.gold, marginTop: 18 }}>1. Booking Confirmation & Payment Plans</h3>
                <p>
                  A tour reservation is locked upon receipt of either a 30% advance deposit or 100% upfront full payment. The remaining 70% balance is payable 14 days before arrival or upon BIA airport welcome through our secure online payment link.
                </p>
                <h3 style={{ color: P.gold, marginTop: 18 }}>2. Chauffeur & Vehicle Rights</h3>
                <p>
                  All transport includes vehicle fuel, highway tolls, parking fees, and chauffeur batta/accommodation. Maximum driving hours adhere to Sri Lanka Tourist Driver Association safety standards (maximum 8 driving hours per day).
                </p>
              </>
            )}

            {route === "/privacy" && (
              <>
                <h3 style={{ color: P.gold, marginTop: 18 }}>1. Information Collected</h3>
                <p>
                  We collect passenger names, passport numbers, and nationality solely for the mandatory issuance of Sri Lanka Department of Wildlife Conservation (DWC) permits and railway tickets.
                </p>
                <h3 style={{ color: P.gold, marginTop: 18 }}>2. Payment Card Security</h3>
                <p>
                  Payment processing is routed directly through Stripe and PayHere (Central Bank of Sri Lanka approved). Pearlians never receives, stores, or processes raw credit card numbers.
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
});

export default PublicPages;

