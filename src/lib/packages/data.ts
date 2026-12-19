export interface CuratedPackage {
  id: string;
  title: string;
  days: number;
  nights: number;
  category: "HERITAGE" | "WILDLIFE" | "COASTAL" | "CLASSIC";
  imageUrl: string;
  description: string;
  destinations: { id: string; name: string; routeOrderIndex: number; lat: number; lng: number }[];
  highlights: string[];
}

export const CURATED_PACKAGES: CuratedPackage[] = [
  {
    id: "pkg-cultural-triangle",
    title: "7-Day Cultural Triangle & Hill Country",
    days: 7,
    nights: 6,
    category: "HERITAGE",
    imageUrl: "/images/destinations/ella.jpg",
    description:
      "Ascend the iconic Sigiriya Rock Citadel, explore the Sacred Temple of the Tooth in Kandy, and wind through misty Nuwara Eliya tea hills.",
    destinations: [
      { id: "dest-1", name: "Negombo & BIA", routeOrderIndex: 10, lat: 7.1801, lng: 79.8841 },
      { id: "dest-2", name: "Sigiriya", routeOrderIndex: 20, lat: 7.957, lng: 80.7603 },
      { id: "dest-3", name: "Kandy", routeOrderIndex: 40, lat: 7.2906, lng: 80.6337 },
      { id: "dest-4", name: "Nuwara Eliya & Ella", routeOrderIndex: 50, lat: 6.9497, lng: 80.7891 },
    ],
    highlights: [
      "Sigiriya Fortress Sunrise",
      "Kandy Temple of the Tooth",
      "Scenic Hill Country Train",
      "Pure Ceylon Tea Factory Tasting",
    ],
  },
  {
    id: "pkg-wildlife-coast",
    title: "10-Day Wildlife Safari & Southern Coast",
    days: 10,
    nights: 9,
    category: "WILDLIFE",
    imageUrl: "/images/destinations/yala.jpg",
    description:
      "Venture deep into Yala National Park for leopard tracking, ride the scenic mountain train, and unwind inside historic Galle Fort by the Indian Ocean.",
    destinations: [
      { id: "dest-1", name: "Negombo & BIA", routeOrderIndex: 10, lat: 7.1801, lng: 79.8841 },
      { id: "dest-2", name: "Sigiriya", routeOrderIndex: 20, lat: 7.957, lng: 80.7603 },
      { id: "dest-3", name: "Kandy", routeOrderIndex: 40, lat: 7.2906, lng: 80.6337 },
      { id: "dest-4", name: "Nuwara Eliya & Ella", routeOrderIndex: 50, lat: 6.9497, lng: 80.7891 },
      { id: "dest-5", name: "Yala National Park", routeOrderIndex: 70, lat: 6.3725, lng: 81.4074 },
      { id: "dest-6", name: "Galle Fort", routeOrderIndex: 90, lat: 6.0535, lng: 80.221 },
    ],
    highlights: [
      "Yala 4x4 Leopard Safari",
      "Galle Dutch Fort Walking Tour",
      "Scenic Ella Odyssey Train Segment",
      "Southern Coast Whale Watching",
    ],
  },
  {
    id: "pkg-heritage-classic",
    title: "5-Day Highlights of Sri Lanka",
    days: 5,
    nights: 4,
    category: "CLASSIC",
    imageUrl: "/images/destinations/sigiriya.jpg",
    description:
      "The quintessential first-timer circuit connecting ancient royal kingdoms, cultural capitals, and pristine mountain valleys.",
    destinations: [
      { id: "dest-1", name: "Negombo & BIA", routeOrderIndex: 10, lat: 7.1801, lng: 79.8841 },
      { id: "dest-2", name: "Sigiriya", routeOrderIndex: 20, lat: 7.957, lng: 80.7603 },
      { id: "dest-3", name: "Kandy", routeOrderIndex: 40, lat: 7.2906, lng: 80.6337 },
    ],
    highlights: [
      "Dambulla Royal Cave Temple",
      "Sigiriya Lion Rock",
      "Royal Botanical Gardens Peradeniya",
      "Cultural Dance Performance",
    ],
  },
];
