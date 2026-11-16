import {
  AttractionItem,
  DayPlan,
  DestinationItem,
  MealOption,
  RouteMatrixLeg,
  ThemeMode,
  ThemePalette,
  TransportOption,
} from "../types/tour";

/* ── Constants & Dynamic Luxury Theme Palettes ───────────────────────── */
export function getInitialThemeMode(): ThemeMode {
  if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
    try {
      const saved = window.localStorage.getItem("tl_theme_pref");
      if (saved === "NIGHT" || saved === "DAY") return saved;
    } catch {
      /* ignore storage error */
    }
  }
  return "NIGHT"; // Permanent default: MIDNIGHT JUNGLE
}

export function getAutoThemeMode(): ThemeMode {
  return getInitialThemeMode();
}

export const THEMES: Record<ThemeMode, ThemePalette> = {
  NIGHT: {
    bg: "#07140B",
    nav: "rgba(7,20,11,0.96)",
    glass: "rgba(13,34,20,0.94)",
    bd: "rgba(212,175,55,0.16)",
    gold: "#D4AF37",
    acc: "#D4AF37",
    tx: "#F6F8F5",
    dm: "rgba(209,220,211,0.72)",
    mode: "MIDNIGHT JUNGLE",
  },
  DAY: {
    bg: "#ECE5CD",
    nav: "rgba(228,220,190,0.96)",
    glass: "rgba(255,252,238,0.92)",
    bd: "rgba(148,110,18,0.28)",
    gold: "#8A6000",
    acc: "#BF5C24",
    tx: "#18100A",
    dm: "rgba(24,16,10,0.72)",
    mode: "MISTY SUNFLARE",
  },
};

const initialMode = getInitialThemeMode();
export let NIGHT: boolean = initialMode === "NIGHT";
export const WA = "94701775656";
export const ADMIN_WA = "94782549500";
export const ADMIN_EMAIL = process.env.ADMIN_BOOTSTRAP_EMAIL || "admin@example.com";
export const BIA = { lat: 7.1801, lng: 79.8841, n: "Colombo BIA Airport" };

export const G: ThemePalette = { ...THEMES[initialMode] };

/**
 * Mutates `G` and `NIGHT` in-place so all components referencing `G`
 * reflect the active theme (`MIDNIGHT JUNGLE` vs `MISTY SUNFLARE`) on re-render.
 */
export function setActiveThemePalette(mode: ThemeMode): ThemePalette {
  NIGHT = mode === "NIGHT";
  Object.assign(G, THEMES[mode]);
  if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
    try {
      window.localStorage.setItem("tl_theme_pref", mode);
    } catch {
      /* ignore */
    }
  }
  return G;
}

/* ── CDN image helper - WebP + responsive sizing ─────────────────────── */
export const ci = (url: string, w = 800, q = 85): string =>
  url.includes("?")
    ? url
    : `${url}?fm=webp&q=${q}&w=${w}&auto=format,compress&fit=crop`;

/* ── Expanded Destination Catalog (6 Signature Destinations with Route Index & Attractions) ── */
export const INITIAL_DEST: DestinationItem[] = [
  {
    id: 0,
    route_order_index: 60,
    n: "Udawalawe",
    lat: 6.4396,
    lng: 80.8982,
    tag: "ELEPHANTS",
    e: "🐘",
    d: "500+ wild Sri Lankan elephants roam 30,821 ha of pristine savanna and ancient teak forest.",
    img: ci("https://images.unsplash.com/photo-1564760055775-d63b17a55c44"),
    galleryImages: [
      ci("https://images.unsplash.com/photo-1564760055775-d63b17a55c44"),
      ci("https://images.unsplash.com/photo-1544735716-392fe2489ffa"),
      ci("https://images.unsplash.com/photo-1551649001-7a2482d98d05"),
      ci("https://images.unsplash.com/photo-1540541338287-41700207dee6"),
    ],
    fullStory: "Established in 1972 to provide a sanctuary for wild animals displaced by the construction of the Udawalawe Reservoir, this park rivals the African savanna in wildlife density. The perennial reservoir ensures herds gather at waterholes year-round.",
    bestSeason: "Year-Round (Peak Elephant Activity: May to September)",
    recommendedMinHours: 8,
    entryTicketFee: 35,
    recommendedPlaces: [
      "Udawalawe National Park Safari",
      "Elephant Transit Home (ETH)",
      "Udawalawe Reservoir Bund",
      "Sankhapala Raja Maha Viharaya",
    ],
    defaultTransportId: "jeep",
    attractions: [
      {
        id: "attr_udawalawe_safari",
        destinationId: 0,
        name: "Udawalawe National Park Safari",
        category: "Wildlife Game Drive",
        emoji: "🐘",
        img: ci("https://images.unsplash.com/photo-1564760055775-d63b17a55c44"),
        galleryImages: [
          ci("https://images.unsplash.com/photo-1564760055775-d63b17a55c44"),
          ci("https://images.unsplash.com/photo-1551649001-7a2482d98d05"),
        ],
        description: "Open-top 4x4 naturalist safari tracking wild elephant herds, water buffaloes, jackals, mugger crocodiles, and crested serpent eagles across golden grasslands.",
        difficulty: "Easy",
        typicalHours: 4,
        packages: [
          {
            id: "pkg_uda_safari_morning",
            name: "Morning Safari (Half-Day)",
            durationHours: 4,
            adultPrice: 40,
            childPrice: 20,
            includesTicket: true,
          },
          {
            id: "pkg_uda_safari_afternoon",
            name: "Afternoon Golden-Hour Safari",
            durationHours: 4,
            adultPrice: 40,
            childPrice: 20,
            includesTicket: true,
          },
          {
            id: "pkg_uda_safari_fullday",
            name: "Full-Day Deep Savanna Expedition",
            durationHours: 9,
            adultPrice: 85,
            childPrice: 45,
            includesTicket: true,
          },
        ],
      },
      {
        id: "attr_udawalawe_eth",
        destinationId: 0,
        name: "Elephant Transit Home (ETH)",
        category: "Conservation Sanctuary",
        emoji: "🍼",
        img: ci("https://images.unsplash.com/photo-1544735716-392fe2489ffa"),
        description: "World-renowned rehabilitation sanctuary where orphaned baby elephants are nursed on warm milk and returned to the wild without human habituation.",
        difficulty: "Easy",
        typicalHours: 2,
        packages: [
          {
            id: "pkg_uda_eth_visit",
            name: "Feeding Observation & Conservation Briefing",
            durationHours: 2,
            adultPrice: 20,
            childPrice: 10,
            includesTicket: true,
          },
        ],
      },
      {
        id: "attr_udawalawe_boat",
        destinationId: 0,
        name: "Walawe River & Reservoir Boat Safari",
        category: "Scenic Nature Cruise",
        emoji: "🚤",
        img: ci("https://images.unsplash.com/photo-1540541338287-41700207dee6"),
        description: "Gentle boat ride on the reservoir with views of the mountain ridge, giant water lilies, diving cormorants, and basking marsh crocodiles.",
        difficulty: "Easy",
        typicalHours: 2.5,
        packages: [
          {
            id: "pkg_uda_boat_sunset",
            name: "Sunset Reservoir Cruise & Tea",
            durationHours: 2.5,
            adultPrice: 30,
            childPrice: 15,
            includesTicket: true,
          },
        ],
      },
    ],
    hotels: [
      {
        id: "udawalawe_luxury",
        destinationId: 0,
        ownerEmail: "gm@grandudawalawe.lk",
        n: "5-Star Luxury Lodge",
        tag: "ULTRA LUXURY · $220/NIGHT",
        priceLabel: "$220/night",
        e: "🏰",
        d: "Grand Udawalawe Safari Resort - private plunge-pool villas bordering the wilderness reserve with curated bush dining.",
        img: ci("https://images.unsplash.com/photo-1540541338287-41700207dee6"),
        galleryImages: [
          ci("https://images.unsplash.com/photo-1540541338287-41700207dee6"),
          ci("https://images.unsplash.com/photo-1596401057633-54a8fe8ef4da"),
        ],
        ratePerNight: 220,
        totalRoomInventory: 8,
        hasFreeDriverQuarters: true,
        bbRate: 15,
        hbRate: 35,
        fbRate: 55,
        checkInTime: "14:00",
        checkOutTime: "11:00",
        roomTypes: [
          {
            id: "room_uda_lux_deluxe",
            name: "Deluxe Pool-View Suite",
            maxBedsPerRoom: 2,
            nightlyRate: 220,
            roomSizeM2: 55,
            totalAvailable: 5,
            amenities: ["King Bed", "Private Balcony", "Soaking Tub", "A/C", "Wi-Fi"],
          },
          {
            id: "room_uda_lux_family",
            name: "Family Wilderness Chalet",
            maxBedsPerRoom: 4,
            nightlyRate: 340,
            roomSizeM2: 85,
            totalAvailable: 3,
            amenities: ["1 King + 2 Twin Beds", "Private Plunge Pool", "Outdoor Rain Shower", "A/C", "Wi-Fi"],
          },
        ],
      },
      {
        id: "udawalawe_eco",
        destinationId: 0,
        ownerEmail: "gm@grandudawalawe.lk",
        n: "Boutique Eco Resort",
        tag: "ECO SANCTUARY · $130/NIGHT",
        priceLabel: "$130/night",
        e: "🌿",
        d: "Kalu's Hideaway Eco Lodge - sustainable riverfront suites surrounded by exotic birdlife and organic spice gardens.",
        img: ci("https://images.unsplash.com/photo-1596401057633-54a8fe8ef4da"),
        ratePerNight: 130,
        totalRoomInventory: 6,
        hasFreeDriverQuarters: false,
        bbRate: 15,
        hbRate: 35,
        fbRate: 55,
        checkInTime: "14:00",
        checkOutTime: "11:00",
        roomTypes: [
          {
            id: "room_uda_eco_standard",
            name: "Riverview Eco Bungalow",
            maxBedsPerRoom: 2,
            nightlyRate: 130,
            roomSizeM2: 40,
            totalAvailable: 4,
            amenities: ["Queen Bed", "River Terrace", "En-suite Solar Shower", "Ceiling Fan"],
          },
          {
            id: "room_uda_eco_family",
            name: "Family Garden Lodge",
            maxBedsPerRoom: 4,
            nightlyRate: 210,
            roomSizeM2: 70,
            totalAvailable: 2,
            amenities: ["1 Double + 2 Single Beds", "Veranda", "Garden Access"],
          },
        ],
      },
      {
        id: "udawalawe_own",
        destinationId: 0,
        ownerEmail: "self@customer.lk",
        n: "Customer's Own Hotel",
        tag: "SELF-ARRANGED · $0/NIGHT",
        priceLabel: "$0/night",
        e: "🔑",
        d: "Already booked your stay in Udawalawe? Our chauffeur and naturalist guide will pick you up and drop you right at your hotel.",
        img: ci("https://images.unsplash.com/photo-1455587734955-081b22074882"),
        ratePerNight: 0,
        totalRoomInventory: 99,
        hasFreeDriverQuarters: false,
        bbRate: 0,
        hbRate: 0,
        fbRate: 0,
        roomTypes: [
          {
            id: "room_uda_own",
            name: "Self-Arranged Accommodation",
            maxBedsPerRoom: 10,
            nightlyRate: 0,
            totalAvailable: 99,
          },
        ],
      },
    ],
  },
  {
    id: 1,
    route_order_index: 70,
    n: "Yala",
    lat: 6.3742,
    lng: 81.5195,
    tag: "LEOPARDS",
    e: "🐆",
    d: "World's highest wild leopard density - elusive apex predators in dramatic coastal jungle.",
    img: ci("https://images.unsplash.com/photo-1456926631375-92c8ce872def"),
    galleryImages: [
      ci("https://images.unsplash.com/photo-1456926631375-92c8ce872def"),
      ci("https://images.unsplash.com/photo-1544735716-392fe2489ffa"),
      ci("https://images.unsplash.com/photo-1566073771259-6a8506099945"),
    ],
    fullStory: "Yala combines a strict nature reserve with a national park bordering the Indian Ocean. Its rugged granite outcroppings, brackish lagoons, and monsoon scrub host over 44 mammal species including leopards, sloth bears, and saltwater crocodiles.",
    bestSeason: "February to June (Dry season yields exceptional leopard sightings)",
    recommendedMinHours: 9,
    entryTicketFee: 40,
    recommendedPlaces: [
      "Yala Block I Dawn Leopard Drive",
      "Sithulpawwa Ancient Rock Monastery",
      "Bundala Ramsar Bird Sanctuary",
      "Kirinda Coastal Cliff Shrine",
    ],
    defaultTransportId: "jeep",
    attractions: [
      {
        id: "attr_yala_safari",
        destinationId: 1,
        name: "Yala National Park Block 1 Game Drive",
        category: "Big Cat Game Drive",
        emoji: "🐆",
        img: ci("https://images.unsplash.com/photo-1456926631375-92c8ce872def"),
        description: "Thrilling early morning or dusk safari tracking Panthera pardus kotiya (Sri Lankan leopard) lounging upon monolithic rock bluffs.",
        difficulty: "Moderate",
        typicalHours: 4.5,
        packages: [
          {
            id: "pkg_yala_safari_morning",
            name: "Morning Leopard Tracker Safari",
            durationHours: 4.5,
            adultPrice: 50,
            childPrice: 25,
            includesTicket: true,
          },
          {
            id: "pkg_yala_safari_afternoon",
            name: "Afternoon Bush Safari",
            durationHours: 4.5,
            adultPrice: 50,
            childPrice: 25,
            includesTicket: true,
          },
          {
            id: "pkg_yala_safari_fullday",
            name: "Full-Day All-Access Bush Safari + Picnic",
            durationHours: 10,
            adultPrice: 105,
            childPrice: 55,
            includesTicket: true,
          },
        ],
      },
      {
        id: "attr_yala_sithulpawwa",
        destinationId: 1,
        name: "Sithulpawwa Ancient Monastic Temple",
        category: "Archaeological Heritage",
        emoji: "🏛️",
        img: ci("https://images.unsplash.com/photo-1566073771259-6a8506099945"),
        description: "2,200-year-old rock hermitage perched atop precipitous crags inside the national park where 12,000 monks once meditated.",
        difficulty: "Moderate",
        typicalHours: 3,
        packages: [
          {
            id: "pkg_yala_sithul_tour",
            name: "Historical Exploration & Sunset Point",
            durationHours: 3,
            adultPrice: 25,
            childPrice: 15,
            includesTicket: true,
          },
        ],
      },
    ],
    hotels: [
      {
        id: "yala_luxury",
        destinationId: 1,
        ownerEmail: "gm@grandudawalawe.lk",
        n: "5-Star Luxury Lodge",
        tag: "COASTAL TENTED LODGE · $260/NIGHT",
        priceLabel: "$260/night",
        e: "🏰",
        d: "Wild Coast Tented Cocoon Lodge - architectural beachfront domes where coastal jungle meets the Indian Ocean.",
        img: ci("https://images.unsplash.com/photo-1540541338287-41700207dee6"),
        ratePerNight: 260,
        totalRoomInventory: 7,
        hasFreeDriverQuarters: true,
        bbRate: 15,
        hbRate: 35,
        fbRate: 55,
        roomTypes: [
          {
            id: "room_yala_lux_jungle",
            name: "Jungle Chalet",
            maxBedsPerRoom: 2,
            nightlyRate: 260,
            roomSizeM2: 50,
            totalAvailable: 4,
            amenities: ["King Bed", "Viewing Deck", "Rain Shower", "A/C"],
          },
          {
            id: "room_yala_lux_beach",
            name: "Beachfront Family Suite",
            maxBedsPerRoom: 4,
            nightlyRate: 380,
            roomSizeM2: 90,
            totalAvailable: 3,
            amenities: ["1 King + 2 Twin Beds", "Ocean View", "Private Terrace", "A/C"],
          },
        ],
      },
      {
        id: "yala_eco",
        destinationId: 1,
        ownerEmail: "gm@grandudawalawe.lk",
        n: "Boutique Eco Resort",
        tag: "SAFARI CAMPSITE · $145/NIGHT",
        priceLabel: "$145/night",
        e: "🌿",
        d: "Cinnamon Wild Yala Chalets - elevated timber chalets overlooking crocodile lagoons and roaming wildlife corridors.",
        img: ci("https://images.unsplash.com/photo-1596401057633-54a8fe8ef4da"),
        ratePerNight: 145,
        totalRoomInventory: 6,
        hasFreeDriverQuarters: false,
        bbRate: 15,
        hbRate: 35,
        fbRate: 55,
        roomTypes: [
          {
            id: "room_yala_eco_tent",
            name: "Luxury Safari Tent",
            maxBedsPerRoom: 2,
            nightlyRate: 145,
            roomSizeM2: 38,
            totalAvailable: 4,
            amenities: ["Queen Bed", "En-suite Bathroom", "Solar Power", "Campfire Access"],
          },
          {
            id: "room_yala_eco_family",
            name: "Family Safari Tent",
            maxBedsPerRoom: 4,
            nightlyRate: 220,
            roomSizeM2: 60,
            totalAvailable: 2,
            amenities: ["1 Double + 2 Single Beds", "Spacious Deck", "En-suite Bathroom"],
          },
        ],
      },
      {
        id: "yala_own",
        destinationId: 1,
        ownerEmail: "self@customer.lk",
        n: "Customer's Own Hotel",
        tag: "SELF-ARRANGED · $0/NIGHT",
        priceLabel: "$0/night",
        e: "🔑",
        d: "Book your own Yala or Tissamaharama lodge independently - seamless door-to-door safari transfers included.",
        img: ci("https://images.unsplash.com/photo-1455587734955-081b22074882"),
        ratePerNight: 0,
        totalRoomInventory: 99,
        hasFreeDriverQuarters: false,
        bbRate: 0,
        hbRate: 0,
        fbRate: 0,
        roomTypes: [
          {
            id: "room_yala_own",
            name: "Self-Arranged Accommodation",
            maxBedsPerRoom: 10,
            nightlyRate: 0,
            totalAvailable: 99,
          },
        ],
      },
    ],
  },
  {
    id: 2,
    route_order_index: 20,
    n: "Sigiriya",
    lat: 7.9572,
    lng: 80.7601,
    tag: "FORTRESS",
    e: "🏛️",
    d: "UNESCO sky fortress soaring 200 m above the jungle canopy - ancient engineering perfected.",
    img: ci("https://images.unsplash.com/photo-1578662996442-48f60103fc96"),
    galleryImages: [
      ci("https://images.unsplash.com/photo-1578662996442-48f60103fc96"),
      ci("https://images.unsplash.com/photo-1586861635167-e5223aadc9fe"),
    ],
    fullStory: "Built by King Kashyapa in the 5th century AD, Sigiriya is an extraordinary ancient urban planning marvel. Visitors ascend via staircases past the Mirror Wall, radiant Heavenly Maiden frescoes, and colossal Lion's Paws.",
    bestSeason: "December to April (Clear morning skies for summit climb)",
    recommendedMinHours: 8,
    entryTicketFee: 36,
    recommendedPlaces: [
      "Sigiriya Lion Rock Sky Fortress",
      "Pidurangala Sunrise Summit Hike",
      "Dambulla Royal Golden Cave Temple",
      "Minneriya Wild Elephant Gathering",
    ],
    defaultTransportId: "van",
    attractions: [
      {
        id: "attr_sigi_rock",
        destinationId: 2,
        name: "Sigiriya Lion Rock Fortress Climb",
        category: "UNESCO World Heritage Site",
        emoji: "🦁",
        img: ci("https://images.unsplash.com/photo-1586861635167-e5223aadc9fe"),
        description: "Scale the magnificent citadel fortress, passing ancient plaster frescoes, mirror walls, and the iconic carved lion paws.",
        difficulty: "Strenuous",
        typicalHours: 3.5,
        packages: [
          {
            id: "pkg_sigi_rock_guided",
            name: "Morning Guided Summit Expedition",
            durationHours: 3.5,
            adultPrice: 45,
            childPrice: 25,
            includesTicket: true,
          },
        ],
      },
      {
        id: "attr_sigi_pidu",
        destinationId: 2,
        name: "Pidurangala Rock Sunrise Hike",
        category: "Scenic Mountain Trek",
        emoji: "🌄",
        img: ci("https://images.unsplash.com/photo-1578662996442-48f60103fc96"),
        description: "Invigorating dawn scramble up Pidurangala for the most legendary 360-degree panorama of Sigiriya rising above misty jungle canopy.",
        difficulty: "Moderate",
        typicalHours: 3,
        packages: [
          {
            id: "pkg_sigi_pidu_dawn",
            name: "Dawn Trek & Meditation Point",
            durationHours: 3,
            adultPrice: 20,
            childPrice: 10,
            includesTicket: true,
          },
        ],
      },
      {
        id: "attr_sigi_minneriya",
        destinationId: 2,
        name: "Minneriya Elephant Gathering Safari",
        category: "Wildlife Gathering Drive",
        emoji: "🐘",
        img: ci("https://images.unsplash.com/photo-1564760055775-d63b17a55c44"),
        description: "Witness up to 300 Asian elephants congregating on the lush green shores of the Minneriya tank during the dry season.",
        difficulty: "Easy",
        typicalHours: 4.5,
        packages: [
          {
            id: "pkg_sigi_minn_afternoon",
            name: "Afternoon Gathering Safari",
            durationHours: 4.5,
            adultPrice: 55,
            childPrice: 30,
            includesTicket: true,
          },
        ],
      },
    ],
    hotels: [
      {
        id: "sigiriya_luxury",
        destinationId: 2,
        ownerEmail: "gm@grandudawalawe.lk",
        n: "5-Star Luxury Lodge",
        tag: "HERITAGE RESORT · $240/NIGHT",
        priceLabel: "$240/night",
        e: "🏰",
        d: "Water Garden Sigiriya Villas - unobstructed twin-pool reflections of Lion Rock with private butler service.",
        img: ci("https://images.unsplash.com/photo-1540541338287-41700207dee6"),
        ratePerNight: 240,
        totalRoomInventory: 8,
        hasFreeDriverQuarters: true,
        bbRate: 15,
        hbRate: 35,
        fbRate: 55,
        roomTypes: [
          {
            id: "room_sigi_lux_deluxe",
            name: "Rock View Deluxe Suite",
            maxBedsPerRoom: 2,
            nightlyRate: 240,
            roomSizeM2: 52,
            totalAvailable: 5,
            amenities: ["King Bed", "Sigiriya Rock View", "Balcony", "A/C", "Wi-Fi"],
          },
          {
            id: "room_sigi_lux_family",
            name: "Two-Bedroom Family Villa",
            maxBedsPerRoom: 4,
            nightlyRate: 350,
            roomSizeM2: 95,
            totalAvailable: 3,
            amenities: ["1 King + 2 Twin Beds", "Living Room", "Private Plunge Pool", "A/C"],
          },
        ],
      },
      {
        id: "sigiriya_eco",
        destinationId: 2,
        ownerEmail: "gm@grandudawalawe.lk",
        n: "Boutique Eco Resort",
        tag: "ECO SANCTUARY · $135/NIGHT",
        priceLabel: "$135/night",
        e: "🌿",
        d: "Heritance Kandalama Eco Wing - Geoffrey Bawa's cliffside masterpiece draped in living jungle vines.",
        img: ci("https://images.unsplash.com/photo-1596401057633-54a8fe8ef4da"),
        ratePerNight: 135,
        totalRoomInventory: 6,
        hasFreeDriverQuarters: false,
        bbRate: 15,
        hbRate: 35,
        fbRate: 55,
        roomTypes: [
          {
            id: "room_sigi_eco_cottage",
            name: "Canopy Deluxe Room",
            maxBedsPerRoom: 2,
            nightlyRate: 135,
            roomSizeM2: 44,
            totalAvailable: 4,
            amenities: ["Queen Bed", "Lake View", "Bathtub", "Ceiling Fan"],
          },
          {
            id: "room_sigi_eco_family",
            name: "Panoramic Family Suite",
            maxBedsPerRoom: 4,
            nightlyRate: 225,
            roomSizeM2: 80,
            totalAvailable: 2,
            amenities: ["1 Double + 2 Single Beds", "Panoramic Forest Balcony"],
          },
        ],
      },
      {
        id: "sigiriya_own",
        destinationId: 2,
        ownerEmail: "self@customer.lk",
        n: "Customer's Own Hotel",
        tag: "SELF-ARRANGED · $0/NIGHT",
        priceLabel: "$0/night",
        e: "🔑",
        d: "Staying at your own Sigiriya or Habarana resort? We coordinate all fortress excursions around your schedule.",
        img: ci("https://images.unsplash.com/photo-1455587734955-081b22074882"),
        ratePerNight: 0,
        totalRoomInventory: 99,
        hasFreeDriverQuarters: false,
        bbRate: 0,
        hbRate: 0,
        fbRate: 0,
        roomTypes: [
          {
            id: "room_sigi_own",
            name: "Self-Arranged Accommodation",
            maxBedsPerRoom: 10,
            nightlyRate: 0,
            totalAvailable: 99,
          },
        ],
      },
    ],
  },
  {
    id: 3,
    route_order_index: 40,
    n: "Kandy",
    lat: 7.2906,
    lng: 80.635,
    tag: "HERITAGE",
    e: "🛕",
    d: "The sacred Temple of the Tooth and misty highland tea country - Sri Lanka's spiritual soul.",
    img: ci("https://images.unsplash.com/photo-1558618666-fcd25c85cd64"),
    galleryImages: [
      ci("https://images.unsplash.com/photo-1558618666-fcd25c85cd64"),
      ci("https://images.unsplash.com/photo-1546708973-b339540b5162"),
    ],
    fullStory: "The last royal capital of Sri Lanka, Kandy sits peacefully in an emerald amphitheater of lush mountains. It shelters the Sacred Relic of the Tooth of Buddha and serves as the cultural soul of the island.",
    bestSeason: "December to April (Also July/August for the world-famous Esala Perahera)",
    recommendedMinHours: 8,
    entryTicketFee: 20,
    recommendedPlaces: [
      "Temple of the Sacred Tooth Relic",
      "Peradeniya Royal Botanical Gardens",
      "Kandy Lake & Upper Lake Viewpoint",
      "Ceylon Tea Museum & Hantana Estate",
    ],
    defaultTransportId: "van",
    attractions: [
      {
        id: "attr_kandy_tooth",
        destinationId: 3,
        name: "Temple of the Sacred Tooth Relic",
        category: "Spiritual UNESCO Shrine",
        emoji: "🛕",
        img: ci("https://images.unsplash.com/photo-1558618666-fcd25c85cd64"),
        description: "Join the devotional Thevava puja ceremony inside the golden-roofed chamber safeguarding the sacred relic of the Buddha.",
        difficulty: "Easy",
        typicalHours: 3,
        packages: [
          {
            id: "pkg_kandy_tooth_vip",
            name: "Thevava Puja Ceremony & VIP Cultural Tour",
            durationHours: 3,
            adultPrice: 25,
            childPrice: 15,
            includesTicket: true,
          },
        ],
      },
      {
        id: "attr_kandy_botanical",
        destinationId: 3,
        name: "Peradeniya Royal Botanical Gardens",
        category: "Botanical Sanctuary",
        emoji: "🌺",
        img: ci("https://images.unsplash.com/photo-1540541338287-41700207dee6"),
        description: "147-acre imperial gardens founded in 1371, renowned for its 4,000 species of flora, national orchid collection, and avenues of royal palms.",
        difficulty: "Easy",
        typicalHours: 3,
        packages: [
          {
            id: "pkg_kandy_gardens_tour",
            name: "Botanist-Led Walking Tour",
            durationHours: 3,
            adultPrice: 25,
            childPrice: 15,
            includesTicket: true,
          },
        ],
      },
    ],
    hotels: [
      {
        id: "kandy_luxury",
        destinationId: 3,
        ownerEmail: "gm@grandudawalawe.lk",
        n: "5-Star Luxury Lodge",
        tag: "ULTRA LUXURY · $210/NIGHT",
        priceLabel: "$210/night",
        e: "🏰",
        d: "Kings Pavilion Highland Manor - colonial hill-crest suites with heated infinity pools overlooking misty peaks.",
        img: ci("https://images.unsplash.com/photo-1540541338287-41700207dee6"),
        ratePerNight: 210,
        totalRoomInventory: 8,
        hasFreeDriverQuarters: true,
        bbRate: 15,
        hbRate: 35,
        fbRate: 55,
        roomTypes: [
          {
            id: "room_kandy_lux_suite",
            name: "Highland Manor Suite",
            maxBedsPerRoom: 2,
            nightlyRate: 210,
            roomSizeM2: 54,
            totalAvailable: 5,
            amenities: ["King Bed", "Mountain View", "Private Balcony", "A/C"],
          },
          {
            id: "room_kandy_lux_family",
            name: "Governor's Family Pavilion",
            maxBedsPerRoom: 4,
            nightlyRate: 340,
            roomSizeM2: 92,
            totalAvailable: 3,
            amenities: ["1 King + 2 Twin Beds", "Fireplace", "Valley Jacuzzi", "A/C"],
          },
        ],
      },
      {
        id: "kandy_eco",
        destinationId: 3,
        ownerEmail: "gm@grandudawalawe.lk",
        n: "Boutique Eco Resort",
        tag: "ECO SANCTUARY · $125/NIGHT",
        priceLabel: "$125/night",
        e: "🌿",
        d: "Santani Mountain Wellness Sanctuary - minimalist cloud-forest chalets focused on serenity and Ayurvedic dining.",
        img: ci("https://images.unsplash.com/photo-1596401057633-54a8fe8ef4da"),
        ratePerNight: 125,
        totalRoomInventory: 5,
        hasFreeDriverQuarters: false,
        bbRate: 15,
        hbRate: 35,
        fbRate: 55,
        roomTypes: [
          {
            id: "room_kandy_eco_chalet",
            name: "Cloud Forest Chalet",
            maxBedsPerRoom: 2,
            nightlyRate: 125,
            roomSizeM2: 45,
            totalAvailable: 3,
            amenities: ["Queen Bed", "Mountain Valley Balcony", "Ayurvedic Amenities"],
          },
          {
            id: "room_kandy_eco_family",
            name: "Two-Bedroom Mountain Chalet",
            maxBedsPerRoom: 4,
            nightlyRate: 215,
            roomSizeM2: 82,
            totalAvailable: 2,
            amenities: ["1 King + 2 Twin Beds", "Two Bathrooms", "Sun Deck"],
          },
        ],
      },
      {
        id: "kandy_own",
        destinationId: 3,
        ownerEmail: "self@customer.lk",
        n: "Customer's Own Hotel",
        tag: "SELF-ARRANGED · $0/NIGHT",
        priceLabel: "$0/night",
        e: "🔑",
        d: "Use your own Kandy heritage hotel or villa - we provide private hill-country chauffeurs and cultural guides.",
        img: ci("https://images.unsplash.com/photo-1455587734955-081b22074882"),
        ratePerNight: 0,
        totalRoomInventory: 99,
        hasFreeDriverQuarters: false,
        bbRate: 0,
        hbRate: 0,
        fbRate: 0,
        roomTypes: [
          {
            id: "room_kandy_own",
            name: "Self-Arranged Accommodation",
            maxBedsPerRoom: 10,
            nightlyRate: 0,
            totalAvailable: 99,
          },
        ],
      },
    ],
  },
  {
    id: 4,
    route_order_index: 80,
    n: "Mirissa",
    lat: 5.9483,
    lng: 80.4716,
    tag: "OCEAN",
    e: "🐋",
    d: "Blue whale and spinner dolphin encounters in warm crystal-clear Indian Ocean waters.",
    img: ci("https://images.unsplash.com/photo-1516426122078-c23e76319801"),
    galleryImages: [
      ci("https://images.unsplash.com/photo-1516426122078-c23e76319801"),
      ci("https://images.unsplash.com/photo-1512343879784-a960bf40e7f2"),
    ],
    fullStory: "Famed worldwide as one of the best locations on earth for encountering Blue Whales, Sperm Whales, and spinner dolphins right off the continental shelf.",
    bestSeason: "November to April (Calm blue waters and peak whale migration)",
    recommendedMinHours: 8,
    entryTicketFee: 30,
    recommendedPlaces: [
      "Blue Whale & Dolphin Yacht Charter",
      "Coconut Tree Hill Golden Sunset",
      "Secret Beach Lagoon & Parrot Rock",
      "Galle Dutch Fort Coastal Excursion",
    ],
    defaultTransportId: "car",
    attractions: [
      {
        id: "attr_mirissa_whale",
        destinationId: 4,
        name: "Mirissa Blue Whale Watching",
        category: "Marine Ocean Expedition",
        emoji: "🐋",
        img: ci("https://images.unsplash.com/photo-1516426122078-c23e76319801"),
        description: "Board a catamaran to encounter blue whales, the largest creatures on earth, migrating along Sri Lanka's southern coastline.",
        difficulty: "Easy",
        typicalHours: 5,
        packages: [
          {
            id: "pkg_miri_whale_catamaran",
            name: "Luxury Catamaran Whale Watching",
            durationHours: 5,
            adultPrice: 65,
            childPrice: 35,
            includesTicket: true,
          },
        ],
      },
      {
        id: "attr_mirissa_coconuthill",
        destinationId: 4,
        name: "Coconut Tree Hill & Secret Beach",
        category: "Scenic Coastal Spot",
        emoji: "🌴",
        img: ci("https://images.unsplash.com/photo-1512343879784-a960bf40e7f2"),
        description: "Visit the postcard-famous red cliff promontory crowned with palm trees extending into the sea, followed by a swim in a tranquil cove.",
        difficulty: "Easy",
        typicalHours: 2.5,
        packages: [
          {
            id: "pkg_miri_coastal_stroll",
            name: "Scenic Coastal Stroll & Refreshment",
            durationHours: 2.5,
            adultPrice: 15,
            childPrice: 10,
            includesTicket: false,
          },
        ],
      },
      {
        id: "attr_mirissa_gallefort",
        destinationId: 4,
        name: "Galle Dutch Fort Ramparts & Lighthouse",
        category: "UNESCO Colonial Fortress",
        emoji: "🏰",
        img: ci("https://images.unsplash.com/photo-1586861635167-e5223aadc9fe"),
        description: "Walk the 17th-century cobblestone alleys, boutique gem galleries, rampart cannons, and the iconic white lighthouse built by the Dutch.",
        difficulty: "Easy",
        typicalHours: 3.5,
        packages: [
          {
            id: "pkg_miri_galle_walk",
            name: "Curator-Guided Ramparts & Lighthouse Walk",
            durationHours: 3.5,
            adultPrice: 30,
            childPrice: 15,
            includesTicket: true,
          },
        ],
      },
    ],
    hotels: [
      {
        id: "mirissa_luxury",
        destinationId: 4,
        ownerEmail: "gm@grandudawalawe.lk",
        n: "5-Star Luxury Lodge",
        tag: "ULTRA LUXURY · $230/NIGHT",
        priceLabel: "$230/night",
        e: "🏰",
        d: "Cape Weligama Cliffside Resort - panoramic crescent infinity pools perched 40 m above the Indian Ocean surf.",
        img: ci("https://images.unsplash.com/photo-1540541338287-41700207dee6"),
        ratePerNight: 230,
        totalRoomInventory: 8,
        hasFreeDriverQuarters: true,
        bbRate: 15,
        hbRate: 35,
        fbRate: 55,
        roomTypes: [
          {
            id: "room_miri_lux_suite",
            name: "Ocean View Prestige Suite",
            maxBedsPerRoom: 2,
            nightlyRate: 230,
            roomSizeM2: 58,
            totalAvailable: 5,
            amenities: ["King Bed", "Ocean View Terrace", "Stone Bathtub", "A/C"],
          },
          {
            id: "room_miri_lux_family",
            name: "Two-Bedroom Ocean Villa",
            maxBedsPerRoom: 4,
            nightlyRate: 360,
            roomSizeM2: 105,
            totalAvailable: 3,
            amenities: ["1 King + 2 Twin Beds", "Private Garden", "Butler Service", "A/C"],
          },
        ],
      },
      {
        id: "mirissa_eco",
        destinationId: 4,
        ownerEmail: "gm@grandudawalawe.lk",
        n: "Boutique Eco Resort",
        tag: "ECO SANCTUARY · $130/NIGHT",
        priceLabel: "$130/night",
        e: "🌿",
        d: "Ubuntu Beach Villas by Lantern - barefoot tropical suites steps from sea-turtle nesting coves.",
        img: ci("https://images.unsplash.com/photo-1596401057633-54a8fe8ef4da"),
        ratePerNight: 130,
        totalRoomInventory: 6,
        hasFreeDriverQuarters: false,
        bbRate: 15,
        hbRate: 35,
        fbRate: 55,
        roomTypes: [
          {
            id: "room_miri_eco_bungalow",
            name: "Beachside Eco Bungalow",
            maxBedsPerRoom: 2,
            nightlyRate: 130,
            roomSizeM2: 40,
            totalAvailable: 4,
            amenities: ["Queen Bed", "Sea Breeze Deck", "En-suite Solar Shower"],
          },
          {
            id: "room_miri_eco_family",
            name: "Family Beach Loft",
            maxBedsPerRoom: 4,
            nightlyRate: 215,
            roomSizeM2: 70,
            totalAvailable: 2,
            amenities: ["1 King + 2 Single Beds", "Direct Sand Access"],
          },
        ],
      },
      {
        id: "mirissa_own",
        destinationId: 4,
        ownerEmail: "self@customer.lk",
        n: "Customer's Own Hotel",
        tag: "SELF-ARRANGED · $0/NIGHT",
        priceLabel: "$0/night",
        e: "🔑",
        d: "Booked your own southern coast villa? We handle harbour transfers and coastal sightseeing seamlessness.",
        img: ci("https://images.unsplash.com/photo-1455587734955-081b22074882"),
        ratePerNight: 0,
        totalRoomInventory: 99,
        hasFreeDriverQuarters: false,
        bbRate: 0,
        hbRate: 0,
        fbRate: 0,
        roomTypes: [
          {
            id: "room_miri_own",
            name: "Self-Arranged Accommodation",
            maxBedsPerRoom: 10,
            nightlyRate: 0,
            totalAvailable: 99,
          },
        ],
      },
    ],
  },
  {
    id: 5,
    route_order_index: 30,
    n: "Trincomalee",
    lat: 8.5874,
    lng: 81.2334,
    tag: "BEACHES",
    e: "🌊",
    d: "Crystal turquoise bays and the ancient Koneswaram hilltop temple on the northeast coast.",
    img: ci("https://images.unsplash.com/photo-1547471080-7cc2caa01a7e"),
    galleryImages: [
      ci("https://images.unsplash.com/photo-1547471080-7cc2caa01a7e"),
      ci("https://images.unsplash.com/photo-1507525428034-b723cf961d3e"),
    ],
    fullStory: "Boasting one of the world's finest natural deep-water harbors, Trincomalee combines ancient Hindu culture at Koneswaram with untouched marine life and turquoise waters at Pigeon Island.",
    bestSeason: "May to October (Calm seas and exceptional underwater visibility)",
    recommendedMinHours: 8,
    entryTicketFee: 25,
    recommendedPlaces: [
      "Pigeon Island Coral Reef Snorkeling",
      "Koneswaram Swami Rock Cliff Temple",
      "Nilaveli & Uppuveli White Sand Bays",
      "Fort Frederick & Kanniya Hot Springs",
    ],
    defaultTransportId: "van",
    attractions: [
      {
        id: "attr_trinco_pigeon",
        destinationId: 5,
        name: "Pigeon Island Coral Reef Snorkeling",
        category: "Coral Reef Snorkeling",
        emoji: "🤿",
        img: ci("https://images.unsplash.com/photo-1507525428034-b723cf961d3e"),
        description: "Speedboat across crystal waters to snorkel live coral gardens populated by docile blacktip reef sharks, hawksbill turtles, and clownfish.",
        difficulty: "Moderate",
        typicalHours: 4,
        packages: [
          {
            id: "pkg_trinco_pigeon_snorkel",
            name: "Speedboat Transfer & Guided Reef Snorkel",
            durationHours: 4,
            adultPrice: 60,
            childPrice: 30,
            includesTicket: true,
          },
        ],
      },
      {
        id: "attr_trinco_koneswaram",
        destinationId: 5,
        name: "Koneswaram Swami Rock Cliff Temple",
        category: "Clifftop Sacred Temple",
        emoji: "🛕",
        img: ci("https://images.unsplash.com/photo-1547471080-7cc2caa01a7e"),
        description: "Spectacular classical-medieval Hindu temple complex standing sheer 130 meters above the sea on Swami Rock, known as Lover's Leap.",
        difficulty: "Easy",
        typicalHours: 2.5,
        packages: [
          {
            id: "pkg_trinco_kones_tour",
            name: "Spiritual Clifftop Exploration",
            durationHours: 2.5,
            adultPrice: 20,
            childPrice: 10,
            includesTicket: true,
          },
        ],
      },
    ],
    hotels: [
      {
        id: "trinco_luxury",
        destinationId: 5,
        ownerEmail: "gm@grandudawalawe.lk",
        n: "5-Star Luxury Lodge",
        tag: "ULTRA LUXURY · $215/NIGHT",
        priceLabel: "$215/night",
        e: "🏰",
        d: "Jungle Beach by Uga Escapes - secluded oceanfront cabins tucked between tropical mangroves and sapphire waters.",
        img: ci("https://images.unsplash.com/photo-1540541338287-41700207dee6"),
        ratePerNight: 215,
        totalRoomInventory: 8,
        hasFreeDriverQuarters: true,
        bbRate: 15,
        hbRate: 35,
        fbRate: 55,
        roomTypes: [
          {
            id: "room_trinco_lux_ocean",
            name: "Beach Cabin Suite",
            maxBedsPerRoom: 2,
            nightlyRate: 215,
            roomSizeM2: 52,
            totalAvailable: 5,
            amenities: ["King Bed", "Private Beach Walkway", "Outdoor Shower", "A/C"],
          },
          {
            id: "room_trinco_lux_family",
            name: "Family Jungle Villa",
            maxBedsPerRoom: 4,
            nightlyRate: 335,
            roomSizeM2: 90,
            totalAvailable: 3,
            amenities: ["1 King + 2 Twin Beds", "Private Plunge Pool", "Terrace", "A/C"],
          },
        ],
      },
      {
        id: "trinco_eco",
        destinationId: 5,
        ownerEmail: "gm@grandudawalawe.lk",
        n: "Boutique Eco Resort",
        tag: "ECO SANCTUARY · $120/NIGHT",
        priceLabel: "$120/night",
        e: "🌿",
        d: "Trinco Blu Eco Beach Chalets - breezy coastal verandas with direct boat launches to Pigeon Island.",
        img: ci("https://images.unsplash.com/photo-1596401057633-54a8fe8ef4da"),
        ratePerNight: 120,
        totalRoomInventory: 6,
        hasFreeDriverQuarters: false,
        bbRate: 15,
        hbRate: 35,
        fbRate: 55,
        roomTypes: [
          {
            id: "room_trinco_eco_chalet",
            name: "Superior Beach Chalet",
            maxBedsPerRoom: 2,
            nightlyRate: 120,
            roomSizeM2: 42,
            totalAvailable: 4,
            amenities: ["Queen Bed", "Sea Breeze Veranda", "En-suite Bath"],
          },
          {
            id: "room_trinco_eco_family",
            name: "Family Beach Loft",
            maxBedsPerRoom: 4,
            nightlyRate: 205,
            roomSizeM2: 74,
            totalAvailable: 2,
            amenities: ["1 Double + 2 Single Beds", "Two Levels", "Ocean View"],
          },
        ],
      },
      {
        id: "trinco_own",
        destinationId: 5,
        ownerEmail: "self@customer.lk",
        n: "Customer's Own Hotel",
        tag: "SELF-ARRANGED · $0/NIGHT",
        priceLabel: "$0/night",
        e: "🔑",
        d: "Have your own Nilaveli or Trincomalee beachfront stay? We provide full-day private transport and boat charters.",
        img: ci("https://images.unsplash.com/photo-1455587734955-081b22074882"),
        ratePerNight: 0,
        totalRoomInventory: 99,
        hasFreeDriverQuarters: false,
        bbRate: 0,
        hbRate: 0,
        fbRate: 0,
        roomTypes: [
          {
            id: "room_trinco_own",
            name: "Self-Arranged Accommodation",
            maxBedsPerRoom: 10,
            nightlyRate: 0,
            totalAvailable: 99,
          },
        ],
      },
    ],
  },
];

/* ── Transport Catalog (Enhanced with Capacity, Luggage & Fleet Features) ─── */
export const INITIAL_TRANSPORT_CATALOG: TransportOption[] = [
  {
    id: "jeep",
    n: "Luxury 4x4 Safari Jeep",
    tag: "OFF-ROAD · $85/DAY",
    priceLabel: "$85/day",
    e: "🚙",
    d: "Custom elevated Land Cruiser 4x4 with tiered photography seats, cooler box, and DWC-certified naturalist tracker.",
    img: ci("https://images.unsplash.com/photo-1551649001-7a2482d98d05"),
    ratePerDay: 85,
    maxPax: 6,
    maxSeats: 6,
    maxSuitcases: 4,
    maxCabinBags: 6,
    totalFleetInventory: 5,
    driverName: "Kamal Perera (DWC Senior Tracker)",
    driverContact: "+94 77 412 8890",
    ownerEmail: "dispatch@safarijeeps.lk",
    features: [
      "Elevated Tiered Safari Seating",
      "Pop-Up Photography Roof",
      "Chilled Ice Box & Water",
      "DWC Licensed Senior Naturalist",
      "Wildlife Binoculars & Field Guides",
    ],
  },
  {
    id: "van",
    n: "Luxury A/C Touring Van",
    tag: "CHAUFFEUR VAN · $70/DAY",
    priceLabel: "$70/day",
    e: "🚐",
    d: "Executive high-roof Toyota KDH with plush captain seats, dual-zone climate control, Wi-Fi, and chilled refreshments.",
    img: ci("https://images.unsplash.com/photo-1544620347-c4fd4a3d5957"),
    ratePerDay: 70,
    maxPax: 10,
    maxSeats: 10,
    maxSuitcases: 8,
    maxCabinBags: 10,
    totalFleetInventory: 6,
    driverName: "Nalin Jayawardena (Chauffeur Guide)",
    driverContact: "+94 71 890 3312",
    ownerEmail: "dispatch@safarijeeps.lk",
    features: [
      "High-Roof Ergonomic Captain Seats",
      "Dual A/C Climate Zones",
      "Complimentary High-Speed Wi-Fi",
      "USB Charging Ports for Every Seat",
      "Chauffeur Tourism Authority Certified",
    ],
  },
  {
    id: "car",
    n: "Private Comfort Sedan",
    tag: "PRIVATE SEDAN · $50/DAY",
    priceLabel: "$50/day",
    e: "🚗",
    d: "Whisper-quiet hybrid luxury sedan ideal for couples and small families cruising between highland and coastal towns.",
    img: ci("https://images.unsplash.com/photo-1549317661-bd32c8ce0db2"),
    ratePerDay: 50,
    maxPax: 3,
    maxSeats: 3,
    maxSuitcases: 2,
    maxCabinBags: 3,
    totalFleetInventory: 6,
    driverName: "Roshan Silva (Executive Chauffeur)",
    driverContact: "+94 76 225 4910",
    ownerEmail: "dispatch@safarijeeps.lk",
    features: [
      "Ultra-Quiet Hybrid Engine",
      "Plush Leather Upholstery",
      "Air Conditioned Comfort",
      "Bottled Highland Spring Water",
    ],
  },
  {
    id: "train",
    n: "Scenic 1st Class Train + Baggage Van",
    tag: "RAIL + CHAUFFEUR · $40/DAY",
    priceLabel: "$40/day",
    e: "🚂",
    d: "Reserved observation saloon rail tickets through misty tea valleys while our support van transfers your luggage ahead.",
    img: ci("https://images.unsplash.com/photo-1474487548417-781cb71495f3"),
    ratePerDay: 40,
    maxPax: 12,
    maxSeats: 12,
    maxSuitcases: 12,
    maxCabinBags: 12,
    totalFleetInventory: 8,
    driverName: "Ceylon Rail & Baggage Concierge",
    driverContact: "+94 70 177 5656",
    ownerEmail: "dispatch@safarijeeps.lk",
    features: [
      "1st Class Reserved Observation Saloon",
      "Dedicated Luggage Chase Van",
      "Station VIP Meet & Transfer",
      "Scenic Tea Country Photography Stops",
    ],
  },
  {
    id: "bus",
    n: "Private Mini Coach Bus",
    tag: "GROUP LUXURY · $120/DAY",
    priceLabel: "$120/day",
    e: "🚌",
    d: "Spacious VIP touring coaster with panoramic windows, reclining lounge seats, and dedicated baggage bay for large groups.",
    img: ci("https://images.unsplash.com/photo-1570125909232-eb263c188f7e"),
    ratePerDay: 120,
    maxPax: 24,
    maxSeats: 24,
    maxSuitcases: 24,
    maxCabinBags: 24,
    totalFleetInventory: 3,
    driverName: "Saman Kumara (Senior Coach Captain)",
    driverContact: "+94 77 901 2245",
    ownerEmail: "dispatch@safarijeeps.lk",
    features: [
      "Reclining Ergonomic Lounge Seats",
      "Central PA & Tour Guide Microphone",
      "Massive Underfloor Luggage Bay",
      "Overhead Personal Air Vents",
    ],
  },
  {
    id: "own",
    n: "Own Transport / Self-Arranged",
    tag: "FLEXIBLE · $0/DAY",
    priceLabel: "$0/day",
    e: "🧭",
    d: "Travelling in your own vehicle? We still curate your daily itinerary, park permits, and local safari trackers.",
    img: ci("https://images.unsplash.com/photo-1469854523086-cc02fe5d8800"),
    ratePerDay: 0,
    maxPax: 99,
    maxSeats: 99,
    maxSuitcases: 99,
    maxCabinBags: 99,
    totalFleetInventory: 99,
    driverName: "Self-Driven / Own Chauffeur",
    driverContact: "N/A",
    ownerEmail: "self@customer.lk",
    features: ["Self-Managed Logistics", "Free Park Entrance Coordination"],
  },
];

/* ── Meal Plan Catalog ───────────────────────────────────────────────── */
export const INITIAL_MEAL_CATALOG: MealOption[] = [
  {
    id: "bb",
    n: "Bed & Breakfast (BB)",
    tag: "$15 / PAX",
    e: "🥐",
    d: "Artisanal Ceylon breakfast spread with tropical fruits, egg hoppers, and estate tea.",
    ratePerPax: 15,
    addPerPerson: 15,
  },
  {
    id: "hb",
    n: "Half Board (HB)",
    tag: "$35 / PAX",
    e: "🍽️",
    d: "Daily gourmet breakfast plus a signature candlelit 3-course dinner or bush BBQ.",
    ratePerPax: 35,
    addPerPerson: 35,
  },
  {
    id: "fb",
    n: "Full Board (FB)",
    tag: "$55 / PAX",
    e: "🥂",
    d: "All-inclusive breakfast, authentic rice & curry plantation lunch, and fine-dining dinner.",
    ratePerPax: 55,
    addPerPerson: 55,
  },
  {
    id: "own_food",
    n: "Own Food / A La Carte",
    tag: "$0 / PAX",
    e: "🥥",
    d: "Dine freely at local cafes and hotel restaurants at your own pace and preference.",
    ratePerPax: 0,
    addPerPerson: 0,
  },
];

/* ── Point-to-Point Route Pricing Matrix (Module 2) ──────────────────── */
export const INITIAL_ROUTE_PRICING_MATRIX: RouteMatrixLeg[] = [
  {
    id: "bia_sigiriya",
    originId: "BIA",
    originName: "Bandaranaike International Airport (BIA)",
    destinationId: 2,
    destinationName: "Sigiriya",
    rates: { car: 75, van: 95, jeep: 110, bus: 180, train: 60, own: 0 },
    localDayRate: 45,
  },
  {
    id: "bia_kandy",
    originId: "BIA",
    originName: "Bandaranaike International Airport (BIA)",
    destinationId: 3,
    destinationName: "Kandy",
    rates: { car: 65, van: 85, jeep: 95, bus: 160, train: 50, own: 0 },
    localDayRate: 40,
  },
  {
    id: "bia_udawalawe",
    originId: "BIA",
    originName: "Bandaranaike International Airport (BIA)",
    destinationId: 0,
    destinationName: "Udawalawe",
    rates: { car: 85, van: 110, jeep: 130, bus: 210, train: 70, own: 0 },
    localDayRate: 50,
  },
  {
    id: "sigiriya_trincomalee",
    originId: 2,
    originName: "Sigiriya",
    destinationId: 5,
    destinationName: "Trincomalee",
    rates: { car: 55, van: 75, jeep: 85, bus: 140, train: 45, own: 0 },
    localDayRate: 45,
  },
  {
    id: "trincomalee_kandy",
    originId: 5,
    originName: "Trincomalee",
    destinationId: 3,
    destinationName: "Kandy",
    rates: { car: 80, van: 105, jeep: 120, bus: 190, train: 65, own: 0 },
    localDayRate: 40,
  },
  {
    id: "sigiriya_kandy",
    originId: 2,
    originName: "Sigiriya",
    destinationId: 3,
    destinationName: "Kandy",
    rates: { car: 50, van: 70, jeep: 80, bus: 130, train: 40, own: 0 },
    localDayRate: 40,
  },
  {
    id: "kandy_udawalawe",
    originId: 3,
    originName: "Kandy",
    destinationId: 0,
    destinationName: "Udawalawe",
    rates: { car: 70, van: 90, jeep: 105, bus: 175, train: 55, own: 0 },
    localDayRate: 50,
  },
  {
    id: "udawalawe_yala",
    originId: 0,
    originName: "Udawalawe",
    destinationId: 1,
    destinationName: "Yala",
    rates: { car: 50, van: 70, jeep: 85, bus: 135, train: 45, own: 0 },
    localDayRate: 55,
  },
  {
    id: "yala_mirissa",
    originId: 1,
    originName: "Yala",
    destinationId: 4,
    destinationName: "Mirissa",
    rates: { car: 60, van: 80, jeep: 95, bus: 150, train: 50, own: 0 },
    localDayRate: 45,
  },
  {
    id: "mirissa_bia",
    originId: 4,
    originName: "Mirissa",
    destinationId: "BIA",
    destinationName: "Bandaranaike International Airport (BIA)",
    rates: { car: 70, van: 90, jeep: 100, bus: 170, train: 55, own: 0 },
    localDayRate: 45,
  },
  {
    id: "yala_bia",
    originId: 1,
    originName: "Yala",
    destinationId: "BIA",
    destinationName: "Bandaranaike International Airport (BIA)",
    rates: { car: 95, van: 125, jeep: 145, bus: 230, train: 75, own: 0 },
    localDayRate: 55,
  },
  {
    id: "udawalawe_bia",
    originId: 0,
    originName: "Udawalawe",
    destinationId: "BIA",
    destinationName: "Bandaranaike International Airport (BIA)",
    rates: { car: 85, van: 110, jeep: 130, bus: 210, train: 70, own: 0 },
    localDayRate: 50,
  },
];

/* ── Live mutable references synced with dbService ───────────────────── */
export const DEST: DestinationItem[] = INITIAL_DEST.map((d) => ({
  ...d,
  recommendedPlaces: [...d.recommendedPlaces],
  hotels: d.hotels.map((h) => ({ ...h })),
  attractions: d.attractions.map((a) => ({ ...a, packages: [...a.packages] })),
}));

export const TRANSPORT_CATALOG: TransportOption[] =
  INITIAL_TRANSPORT_CATALOG.map((t) => ({ ...t }));

export const MEAL_CATALOG: MealOption[] = INITIAL_MEAL_CATALOG.map((m) => ({
  ...m,
}));

export const ROUTE_PRICING_MATRIX: RouteMatrixLeg[] =
  INITIAL_ROUTE_PRICING_MATRIX.map((m) => ({ ...m, rates: { ...m.rates } }));

export function syncCatalogMemory(
  nextDest: DestinationItem[],
  nextTransports: TransportOption[],
  nextMeals?: MealOption[],
  nextMatrix?: RouteMatrixLeg[]
) {
  DEST.splice(0, DEST.length, ...nextDest);
  TRANSPORT_CATALOG.splice(0, TRANSPORT_CATALOG.length, ...nextTransports);
  if (nextMeals) {
    MEAL_CATALOG.splice(0, MEAL_CATALOG.length, ...nextMeals);
  }
  if (nextMatrix) {
    ROUTE_PRICING_MATRIX.splice(0, ROUTE_PRICING_MATRIX.length, ...nextMatrix);
  }
}

/* ── Helper: Point-to-Point Route Matrix Price Lookups ─────────────────── */
export function getRouteLegRate(
  originId: number | "BIA",
  destinationId: number | "BIA",
  vehicleId: string = "van",
  matrix: RouteMatrixLeg[] = ROUTE_PRICING_MATRIX
): number {
  if (vehicleId === "own") return 0;
  const match = matrix.find(
    (m) =>
      (m.originId === originId && m.destinationId === destinationId) ||
      (m.originId === destinationId && m.destinationId === originId)
  );
  if (match && typeof match.rates[vehicleId] === "number") {
    return match.rates[vehicleId];
  }
  // Safe distance-based fallback if leg isn't explicitly enumerated
  return vehicleId === "bus" ? 170 : vehicleId === "jeep" ? 105 : vehicleId === "van" ? 85 : 65;
}

export function getLocalDayRate(
  destinationId: number,
  vehicleId: string = "van",
  matrix: RouteMatrixLeg[] = ROUTE_PRICING_MATRIX
): number {
  if (vehicleId === "own") return 0;
  const match = matrix.find((m) => m.originId === destinationId || m.destinationId === destinationId);
  return match?.localDayRate ?? 45;
}

/* ── Helper: Automatically Sort Selected Stops by Geographic Route ───── */
export function sortDestinationsByRoute<T extends { destinationId?: number; id?: number | string }>(
  items: T[],
  catalog: DestinationItem[] = DEST
): T[] {
  return [...items].sort((a, b) => {
    const destAId = typeof a.destinationId === "number" ? a.destinationId : Number(a.id);
    const destBId = typeof b.destinationId === "number" ? b.destinationId : Number(b.id);
    const dA = catalog.find((c) => c.id === destAId);
    const dB = catalog.find((c) => c.id === destBId);
    const orderA = dA?.route_order_index ?? 999;
    const orderB = dB?.route_order_index ?? 999;
    return orderA - orderB;
  });
}

/* ── Helper: Find Nearby Unselected Places for Suggestion Strip ──────── */
export function getNearbyUnselectedPlaces(
  selectedDestinationIds: number[],
  activeDestinationId: number,
  catalog: DestinationItem[] = DEST
): DestinationItem[] {
  const activeDest = catalog.find((d) => d.id === activeDestinationId) || catalog[0];
  const activeOrder = activeDest?.route_order_index ?? 50;

  return catalog
    .filter((d) => !selectedDestinationIds.includes(d.id))
    .filter((d) => Math.abs(d.route_order_index - activeOrder) <= 35) // Adjacent step filter
    .sort((a, b) => Math.abs(a.route_order_index - activeOrder) - Math.abs(b.route_order_index - activeOrder));
}

/* ── Helper: Calculate Days for a Stop from Attraction Hours ─────────── */
export function calculateStopDaysFromHours(
  selectedPackageIds: string[] = [],
  attractions: AttractionItem[] = []
): number {
  if (!selectedPackageIds.length) return 1;
  let totalHours = 0;
  for (const pkgId of selectedPackageIds) {
    for (const attr of attractions) {
      const foundPkg = attr.packages?.find((p) => p.id === pkgId);
      if (foundPkg) {
        totalHours += foundPkg.durationHours;
      }
    }
  }
  // Module 1 Formula: 1 touring day = 8 activity hours
  return Math.max(1, Math.ceil(totalHours / 8));
}

/* ── Helper: Create Recommended Day Plan ─────────────────────────────── */
export function createRecommendedDay(dayNumber: number, destId = 0): DayPlan {
  const dest = DEST.find((d) => d.id === destId) || DEST[0];
  const defaultPkgId = dest.attractions?.[0]?.packages?.[0]?.id;
  return {
    dayNumber,
    planMode: "RECOMMENDED",
    destinationId: dest.id,
    selectedPlaces: [...dest.recommendedPlaces],
    customPlaceText: "",
    selectedAttractionPackageIds: defaultPkgId ? [defaultPkgId] : [],
    calculatedDays: 1,
    transportId: dest.defaultTransportId,
    vehicleQuantity: 1,
    hotelId: dest.hotels[0]?.id || "udawalawe_luxury",
    roomTypeId: dest.hotels[0]?.roomTypes?.[0]?.id || "room_uda_lux_deluxe",
    roomQuantity: 1,
    mealPlanId: "hb",
  };
}

