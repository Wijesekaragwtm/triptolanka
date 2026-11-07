export interface PlaceDetail {
  slug: string;
  name: string;
  region: string;
  drivingDistanceBiaKm: number;
  drivingHoursBia: number;
  recommendedStayDays: number;
  overview: string;
  historyAndCulture: string;
  insiderTips: string[];
  mustSeeHighlights: string[];
  destinationStop: { id: string; name: string; routeOrderIndex: number; lat: number; lng: number };
}

export const PLACES_DATA: Record<string, PlaceDetail> = {
  sigiriya: {
    slug: "sigiriya",
    name: "Sigiriya Rock Citadel & Minneriya",
    region: "Central Cultural Triangle (Matale District)",
    drivingDistanceBiaKm: 148,
    drivingHoursBia: 3.5,
    recommendedStayDays: 2,
    overview:
      "Rising abruptly 200 meters from the surrounding jungle plains, Sigiriya is an extraordinary UNESCO World Heritage site conceived in the 5th century by King Kashyapa as both an impregnable royal fortress and an audacious pleasure palace.",
    historyAndCulture:
      "Famed for its polished Mirror Wall inscribed with pre-modern poetic graffiti, the celestial frescoes of courtly maidens, and the colossal carved Lion Paws guarding the staircase to the summit palace.",
    insiderTips: [
      "Begin the summit ascent by 06:45 AM to beat afternoon heat and crowd queues.",
      "Climb adjacent Pidurangala Rock at sunset for the most photogenic panoramic view of Sigiriya monolith.",
      "Pair with an afternoon safari at Minneriya National Park to witness the seasonal gathering of 300+ wild Asian elephants.",
    ],
    mustSeeHighlights: [
      "Royal Water Gardens & Hydraulic Moats",
      "Sigiriya Cloud Maiden Frescoes",
      "Summit Palace Foundations & Royal Throne",
      "Pidurangala Sunset Monolith Panorama",
    ],
    destinationStop: { id: "dest-2", name: "Sigiriya", routeOrderIndex: 20, lat: 7.957, lng: 80.7603 },
  },
  kandy: {
    slug: "kandy",
    name: "Kandy Royal Capital & Hill Country Gateway",
    region: "Central Highlands (Kandy District)",
    drivingDistanceBiaKm: 104,
    drivingHoursBia: 2.8,
    recommendedStayDays: 2,
    overview:
      "Encircled by forested mountain ranges, Kandy was the last independent royal kingdom of Sri Lanka, resisting Portuguese and Dutch colonial forces for over three centuries before British annexation in 1815.",
    historyAndCulture:
      "The city centers around the Sacred Temple of the Tooth Relic (Sri Dalada Maligawa), housing Gautama Buddha's sacred tooth, revered as the palladium of Sri Lankan sovereignty.",
    insiderTips: [
      "Attend the evening Thewawa (puja drum ceremony) at the Temple of the Tooth at 18:30 PM.",
      "Spend a quiet morning exploring the world-renowned Royal Botanical Gardens in Peradeniya.",
      "This is the starting terminus for the world's most scenic mountain train journey through Nuwara Eliya and Ella.",
    ],
    mustSeeHighlights: [
      "Temple of the Sacred Tooth Relic",
      "Peradeniya Royal Botanical Gardens",
      "Kandyan Cultural Drumming & Fire Walking",
      "Scenic Mountain Railway Departure",
    ],
    destinationStop: { id: "dest-3", name: "Kandy", routeOrderIndex: 40, lat: 7.2906, lng: 80.6337 },
  },
  "nuwara-eliya": {
    slug: "nuwara-eliya",
    name: "Nuwara Eliya & Ella Hill Country",
    region: "High Central Ridge (Badulla & Nuwara Eliya Districts)",
    drivingDistanceBiaKm: 175,
    drivingHoursBia: 4.5,
    recommendedStayDays: 3,
    overview:
      "Perched at nearly 2,000 meters above sea level, Sri Lanka's tea country features crisp mountain air, cascading alpine waterfalls, and thousands of hectares of manicured emerald tea plantations.",
    historyAndCulture:
      "Known historically as 'Little England', the region blends colonial Tudor architecture, heritage golf links, and the historic British Ceylon Railway, engineered in the 19th century to transport high-grown pure Ceylon tea to Colombo harbor.",
    insiderTips: [
      "Book observation saloon or 1st class tickets for the iconic Kandy-to-Ella railway segment at least 30 days in advance.",
      "Wake early for the sunrise walk across the Nine Arch Demodara Viaduct when the morning train crosses.",
      "Hike Little Adam's Peak at golden hour for 360-degree views across the southern coastal plain gap.",
    ],
    mustSeeHighlights: [
      "Demodara Nine Arch Bridge Railway Crossing",
      "Artisan Single-Estate Tea Factory Tour & Tasting",
      "Little Adam's Peak & Ella Rock Viewpoints",
      "Ravana Ella Natural Waterfall",
    ],
    destinationStop: { id: "dest-4", name: "Nuwara Eliya & Ella", routeOrderIndex: 50, lat: 6.9497, lng: 80.7891 },
  },
  yala: {
    slug: "yala",
    name: "Yala National Park Safari Region",
    region: "Southern Coastal Wilderness (Hambantota District)",
    drivingDistanceBiaKm: 260,
    drivingHoursBia: 4.8,
    recommendedStayDays: 2,
    overview:
      "Spanning over 978 square kilometers of arid scrubland, coastal lagoons, and rocky inselbergs, Yala is Sri Lanka's premier wildlife sanctuary with the highest density of wild leopards in the world.",
    historyAndCulture:
      "Home to ancient Buddhist monasteries like Sithulpawwa dating back 2,200 years, nestled amidst roaming herds of wild elephants, elusive sloth bears, and saltwater crocodiles.",
    insiderTips: [
      "Book private full-day or early-morning safari game drives with registered naturalist chauffeurs.",
      "Block 1 offers the greatest leopard sightings, while quiet Block 5 offers wild elephant encounters away from safari jeep convoys.",
      "Bring binoculars and 200mm+ telephoto lenses for birdwatching around the coastal saline lagoons.",
    ],
    mustSeeHighlights: [
      "Sri Lankan Leopard Tracking Game Drives",
      "Wild Asian Elephant Herds at Waterholes",
      "Sithulpawwa Ancient Rock Hermitage",
      "Scenic Sand Dunes & Indian Ocean Coastline",
    ],
    destinationStop: { id: "dest-5", name: "Yala National Park", routeOrderIndex: 70, lat: 6.3725, lng: 81.4074 },
  },
  galle: {
    slug: "galle",
    name: "Galle Dutch Fort & Southern Coast",
    region: "Southern Maritime Coast (Galle District)",
    drivingDistanceBiaKm: 155,
    drivingHoursBia: 2.2,
    recommendedStayDays: 2,
    overview:
      "Founded by the Portuguese in 1588 and extensively fortified by the Dutch throughout the 17th century, Galle Fort is the best preserved European colonial fortified city in South and Southeast Asia.",
    historyAndCulture:
      "A living UNESCO heritage city where centuries-old Dutch churches, boutique gem ateliers, maritime museums, and spice trading houses line cobbled streets guarded by massive ocean bastions.",
    insiderTips: [
      "Walk the fortified seawall ramparts at 17:30 PM for breathtaking Indian Ocean sunsets beside the Galle Lighthouse.",
      "Discover authentic blue sapphires, Ceylon cinnamon, and colonial antiques in pedestrian-only lanes.",
      "Take an early morning boat excursion from nearby Mirissa for blue whale and spinner dolphin watching.",
    ],
    mustSeeHighlights: [
      "Historic Seaward Bastion & White Lighthouse",
      "1755 Dutch Reformed Groote Kerk",
      "Boutique Heritage Cafes & Artisan Gem Ateliers",
      "Mirissa Indian Ocean Whale Watching",
    ],
    destinationStop: { id: "dest-6", name: "Galle Fort", routeOrderIndex: 90, lat: 6.0535, lng: 80.221 },
  },
};
