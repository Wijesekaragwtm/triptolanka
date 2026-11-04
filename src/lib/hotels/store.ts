import { DestinationHotel } from "./types";

export const DESTINATION_HOTELS: DestinationHotel[] = [
  // dest-1: Negombo & BIA
  {
    id: "h-negombo-01",
    destinationId: "dest-1",
    name: "Heritance Negombo",
    starRating: 5,
    tier: "BOUTIQUE_HERITAGE",
    tierLabel: "5★ Coastal Luxury",
    baseRateUsd: 140,
    description: "Beachfront sanctuary 15 minutes from BIA Airport with ocean-view balconies and infinity pool.",
    features: ["Oceanfront", "Close to BIA Airport", "Spa", "Chauffeur Quarters"],
    roomTypes: [
      { id: "rt-neg-dlx", name: "Deluxe Ocean View", extraRateUsd: 0, maxAdults: 2, maxChildren: 1 },
      { id: "rt-neg-ste", name: "Governor's Suite", extraRateUsd: 60, maxAdults: 3, maxChildren: 2 },
    ],
    mealPlans: [
      { id: "bb", label: "Bed & Breakfast", pricePerAdultUsd: 15, pricePerChildUsd: 8 },
      { id: "hb", label: "Half Board (Dinner & B/F)", pricePerAdultUsd: 35, pricePerChildUsd: 18 },
      { id: "fb", label: "Full Board (All Meals)", pricePerAdultUsd: 55, pricePerChildUsd: 28 },
    ],
  },
  {
    id: "h-negombo-02",
    destinationId: "dest-1",
    name: "Jetwing Blue Negombo",
    starRating: 4,
    tier: "ECO_LUXURY",
    tierLabel: "4★ Beachfront Resort",
    baseRateUsd: 95,
    description: "Expansive beach resort featuring tropical architecture and fresh seafood dining.",
    features: ["Beach Access", "2 Swimming Pools", "Tennis Court"],
    roomTypes: [
      { id: "rt-neg-std", name: "Superior Room", extraRateUsd: 0, maxAdults: 2, maxChildren: 1 },
      { id: "rt-neg-fam", name: "Family Room", extraRateUsd: 40, maxAdults: 4, maxChildren: 2 },
    ],
    mealPlans: [
      { id: "bb", label: "Bed & Breakfast", pricePerAdultUsd: 12, pricePerChildUsd: 6 },
      { id: "hb", label: "Half Board", pricePerAdultUsd: 28, pricePerChildUsd: 14 },
    ],
  },

  // dest-2: Sigiriya & Cultural Triangle
  {
    id: "h-sigiriya-01",
    destinationId: "dest-2",
    name: "Heritance Kandalama",
    starRating: 5,
    tier: "BOUTIQUE_HERITAGE",
    tierLabel: "5★ Bawa Architectural Wonder",
    baseRateUsd: 180,
    description: "Geoffrey Bawa's world-renowned jungle resort carved into rock face overlooking Sigiriya citadel.",
    features: ["Bawa Architecture", "Lake & Rock Views", "Ayurvedic Spa", "Driver Rest Rooms"],
    roomTypes: [
      { id: "rt-deluxe-01", name: "Deluxe Forest Pavilion", extraRateUsd: 0, maxAdults: 2, maxChildren: 1 },
      { id: "rt-panoramic-02", name: "Panoramic Rock View", extraRateUsd: 45, maxAdults: 2, maxChildren: 1 },
      { id: "rt-family-03", name: "Royal Forest Suite", extraRateUsd: 90, maxAdults: 4, maxChildren: 2 },
    ],
    mealPlans: [
      { id: "bb", label: "Bed & Breakfast", pricePerAdultUsd: 18, pricePerChildUsd: 9 },
      { id: "hb", label: "Half Board (Dinner & B/F)", pricePerAdultUsd: 40, pricePerChildUsd: 20 },
      { id: "fb", label: "Full Board (All Meals)", pricePerAdultUsd: 65, pricePerChildUsd: 32 },
    ],
  },
  {
    id: "h-sigiriya-02",
    destinationId: "dest-2",
    name: "Aliya Resort & Spa",
    starRating: 4,
    tier: "ECO_LUXURY",
    tierLabel: "4★ Cultural Eco-Resort",
    baseRateUsd: 110,
    description: "Themed resort facing Sigiriya rock featuring infinity pool, paddy fields, and traditional cuisine.",
    features: ["Direct Sigiriya View", "Infinity Pool", "Ayurveda Wellness"],
    roomTypes: [
      { id: "rt-aliya-deluxe", name: "Deluxe Chalet", extraRateUsd: 0, maxAdults: 2, maxChildren: 1 },
      { id: "rt-aliya-suite", name: "Paddy View Suite", extraRateUsd: 40, maxAdults: 3, maxChildren: 2 },
    ],
    mealPlans: [
      { id: "bb", label: "Bed & Breakfast", pricePerAdultUsd: 15, pricePerChildUsd: 8 },
      { id: "hb", label: "Half Board", pricePerAdultUsd: 32, pricePerChildUsd: 16 },
    ],
  },

  // dest-3: Kandy
  {
    id: "h-kandy-01",
    destinationId: "dest-3",
    name: "Earl's Regency Kandy",
    starRating: 5,
    tier: "BOUTIQUE_HERITAGE",
    tierLabel: "5★ Royal Hillside Resort",
    baseRateUsd: 150,
    description: "Perched above the Mahaweli River in the cultural capital of the last Sri Lankan kingdom.",
    features: ["Mahaweli River View", "Fine Dining", "Driver Accommodation", "Pool"],
    roomTypes: [
      { id: "rt-kandy-deluxe", name: "Premium River Room", extraRateUsd: 0, maxAdults: 2, maxChildren: 1 },
      { id: "rt-kandy-suite", name: "Regency Suite", extraRateUsd: 55, maxAdults: 3, maxChildren: 2 },
    ],
    mealPlans: [
      { id: "bb", label: "Bed & Breakfast", pricePerAdultUsd: 16, pricePerChildUsd: 8 },
      { id: "hb", label: "Half Board", pricePerAdultUsd: 36, pricePerChildUsd: 18 },
      { id: "fb", label: "Full Board", pricePerAdultUsd: 58, pricePerChildUsd: 29 },
    ],
  },
  {
    id: "h-kandy-02",
    destinationId: "dest-3",
    name: "Cinnamon Citadel Kandy",
    starRating: 4,
    tier: "ECO_LUXURY",
    tierLabel: "4★ Riverfront Haven",
    baseRateUsd: 100,
    description: "Quiet riverside haven tucked among misty green hills with authentic Kandyan touches.",
    features: ["River Cruises", "Art Gallery", "Lounge"],
    roomTypes: [
      { id: "rt-citadel-sup", name: "Superior River Room", extraRateUsd: 0, maxAdults: 2, maxChildren: 1 },
      { id: "rt-citadel-dlx", name: "Deluxe Balcony", extraRateUsd: 30, maxAdults: 2, maxChildren: 2 },
    ],
    mealPlans: [
      { id: "bb", label: "Bed & Breakfast", pricePerAdultUsd: 14, pricePerChildUsd: 7 },
      { id: "hb", label: "Half Board", pricePerAdultUsd: 30, pricePerChildUsd: 15 },
    ],
  },

  // dest-4: Nuwara Eliya & Ella
  {
    id: "h-nuwara-01",
    destinationId: "dest-4",
    name: "The Grand Hotel Nuwara Eliya",
    starRating: 5,
    tier: "BOUTIQUE_HERITAGE",
    tierLabel: "5★ Colonial Masterpiece",
    baseRateUsd: 170,
    description: "19th-century colonial residence of Governor Sir Edward Barnes, famous for high tea and manicured rose gardens.",
    features: ["Heritage English Garden", "Award-Winning High Tea", "Billiards Room", "Log Fireplaces"],
    roomTypes: [
      { id: "rt-grand-dlx", name: "Deluxe Colonial Room", extraRateUsd: 0, maxAdults: 2, maxChildren: 1 },
      { id: "rt-grand-ste", name: "Governor's Suite", extraRateUsd: 75, maxAdults: 3, maxChildren: 2 },
    ],
    mealPlans: [
      { id: "bb", label: "Bed & Breakfast", pricePerAdultUsd: 20, pricePerChildUsd: 10 },
      { id: "hb", label: "Half Board (Colonial Dinner)", pricePerAdultUsd: 45, pricePerChildUsd: 22 },
      { id: "fb", label: "Full Board", pricePerAdultUsd: 70, pricePerChildUsd: 35 },
    ],
  },
  {
    id: "h-ella-02",
    destinationId: "dest-4",
    name: "98 Acres Resort & Spa Ella",
    starRating: 5,
    tier: "ECO_LUXURY",
    tierLabel: "5★ Scenic Chalets",
    baseRateUsd: 220,
    description: "Eco-friendly luxury chalets on a 98-acre tea estate overlooking Little Adam's Peak.",
    features: ["Little Adam's Peak View", "Helipad", "Private Tea Estate", "Infinity Pool"],
    roomTypes: [
      { id: "rt-98-standard", name: "Standard Timber Chalet", extraRateUsd: 0, maxAdults: 2, maxChildren: 1 },
      { id: "rt-98-deluxe", name: "Premium Vista Chalet", extraRateUsd: 65, maxAdults: 3, maxChildren: 2 },
    ],
    mealPlans: [
      { id: "bb", label: "Bed & Breakfast", pricePerAdultUsd: 22, pricePerChildUsd: 11 },
      { id: "hb", label: "Half Board", pricePerAdultUsd: 48, pricePerChildUsd: 24 },
    ],
  },

  // dest-5: Yala National Park
  {
    id: "h-yala-01",
    destinationId: "dest-5",
    name: "Jetwing Yala",
    starRating: 4,
    tier: "ECO_LUXURY",
    tierLabel: "4★ Wildlife & Beach Resort",
    baseRateUsd: 160,
    description: "Bordering Yala National Park with direct dunes and wild ocean access.",
    features: ["Wildlife Dune Access", "Solar Powered", "Outdoor Pool", "Safari Naturalists"],
    roomTypes: [
      { id: "rt-yala-sup", name: "Superior Jungle Chalet", extraRateUsd: 0, maxAdults: 2, maxChildren: 1 },
      { id: "rt-yala-dlx", name: "Deluxe Ocean Chalet", extraRateUsd: 45, maxAdults: 3, maxChildren: 2 },
    ],
    mealPlans: [
      { id: "bb", label: "Bed & Breakfast", pricePerAdultUsd: 18, pricePerChildUsd: 9 },
      { id: "hb", label: "Half Board", pricePerAdultUsd: 42, pricePerChildUsd: 21 },
      { id: "fb", label: "Full Board (Safari Packed Lunch)", pricePerAdultUsd: 68, pricePerChildUsd: 34 },
    ],
  },

  // dest-6: Galle Fort
  {
    id: "h-galle-01",
    destinationId: "dest-6",
    name: "Fort Bazaar Galle Fort",
    starRating: 5,
    tier: "BOUTIQUE_HERITAGE",
    tierLabel: "5★ UNESCO Fort Boutique",
    baseRateUsd: 210,
    description: "Restored 17th-century merchant home in the heart of UNESCO World Heritage Galle Fort.",
    features: ["UNESCO Fort Center", "Middle Eastern Cuisine", "Private Cinema", "Courtyard"],
    roomTypes: [
      { id: "rt-bazaar-banyan", name: "Banyan Bedroom", extraRateUsd: 0, maxAdults: 2, maxChildren: 1 },
      { id: "rt-bazaar-upper", name: "Upper Family Suite", extraRateUsd: 70, maxAdults: 4, maxChildren: 2 },
    ],
    mealPlans: [
      { id: "bb", label: "Bed & Breakfast", pricePerAdultUsd: 20, pricePerChildUsd: 10 },
      { id: "hb", label: "Half Board", pricePerAdultUsd: 45, pricePerChildUsd: 22 },
    ],
  },
  {
    id: "h-galle-02",
    destinationId: "dest-6",
    name: "Jetwing Lighthouse Galle",
    starRating: 5,
    tier: "BOUTIQUE_HERITAGE",
    tierLabel: "5★ Geoffrey Bawa Masterpiece",
    baseRateUsd: 175,
    description: "Dramatic ocean-cliff hotel designed by legendary architect Geoffrey Bawa.",
    features: ["Bawa Architecture", "Ocean Views", "Spa", "Tennis"],
    roomTypes: [
      { id: "rt-lh-deluxe", name: "Deluxe Ocean View", extraRateUsd: 0, maxAdults: 2, maxChildren: 1 },
      { id: "rt-lh-theme", name: "Themed Suite", extraRateUsd: 60, maxAdults: 3, maxChildren: 2 },
    ],
    mealPlans: [
      { id: "bb", label: "Bed & Breakfast", pricePerAdultUsd: 18, pricePerChildUsd: 9 },
      { id: "hb", label: "Half Board", pricePerAdultUsd: 38, pricePerChildUsd: 19 },
    ],
  },
];

export function getHotelsForDestination(destinationId: string): DestinationHotel[] {
  const matches = DESTINATION_HOTELS.filter((h) => h.destinationId === destinationId);
  if (matches.length > 0) return matches;
  // Fallback to first available hotel if non-standard destination
  return [DESTINATION_HOTELS[0]];
}

export function getHotelById(hotelId: string): DestinationHotel | undefined {
  return DESTINATION_HOTELS.find((h) => h.id === hotelId);
}
