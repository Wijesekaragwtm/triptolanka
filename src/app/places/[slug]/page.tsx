"use client";

import React, { use } from "react";
import Link from "next/link";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { useBuilderStore } from "@/lib/builder/store";
import {
  Compass,
  ArrowLeft,
  ArrowRight,
  Clock,
  MapPin,
  CheckCircle2,
  Sparkles,
} from "lucide-react";

interface PlaceDetail {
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

const PLACES_DATA: Record<string, PlaceDetail> = {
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

export default function PlaceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const store = useBuilderStore();

  const place = PLACES_DATA[slug] || PLACES_DATA["sigiriya"];
  const isAlreadyAdded = store.stops.some((s) => s.destination.id === place.destinationStop.id);

  const handleAddStopAndBuild = () => {
    store.addStop(place.destinationStop);
  };

  return (
    <div className="min-h-screen bg-pearl text-ink flex flex-col justify-between transition-colors">
      <PublicHeader />

      <main className="max-w-5xl mx-auto w-full p-6 space-y-8 flex-1">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-muted">
          <Link href="/gallery" className="hover:text-ink flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Visual Guide</span>
          </Link>
          <span>/</span>
          <span className="text-ink font-semibold">{place.name}</span>
        </div>

        {/* Hero Header */}
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface border border-muted/20 text-xs font-semibold text-ocean">
            <Sparkles className="w-3.5 h-3.5 text-gold" />
            <span>{place.region}</span>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-ink">
            {place.name}
          </h1>

          <p className="text-sm sm:text-lg text-muted max-w-3xl leading-relaxed">
            {place.overview}
          </p>
        </div>

        {/* Key Logistics Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-5 rounded-3xl bg-surface border border-muted/20 shadow-sm text-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-pearl flex items-center justify-center text-ocean">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <span className="text-muted block text-[11px]">Distance from Airport</span>
              <span className="font-bold text-ink text-sm">
                {place.drivingDistanceBiaKm} km (~{place.drivingHoursBia}h Drive)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-pearl flex items-center justify-center text-gold">
              <Clock className="w-5 h-5 text-ocean" />
            </div>
            <div>
              <span className="text-muted block text-[11px]">Recommended Duration</span>
              <span className="font-bold text-ink text-sm">
                {place.recommendedStayDays} Days / {place.recommendedStayDays - 1} Nights
              </span>
            </div>
          </div>

          {/* Progressive Enhancement Real Link for Add to Tour (OI-A) */}
          <div className="flex items-center justify-end">
            {isAlreadyAdded ? (
              <span className="w-full sm:w-auto px-6 py-3 rounded-full text-xs font-semibold bg-success/20 text-success border border-success/30 flex items-center justify-center gap-2 min-h-[44px]">
                <CheckCircle2 className="w-4 h-4" />
                <span>Stop Added to Route</span>
              </span>
            ) : (
              <Link
                href={`/plan?addDestination=${place.destinationStop.id}`}
                onClick={handleAddStopAndBuild}
                className="w-full sm:w-auto px-6 py-3 rounded-full text-xs font-semibold bg-ocean text-white hover:opacity-90 transition-all shadow-sm flex items-center justify-center gap-2 min-h-[44px]"
              >
                <Compass className="w-4 h-4" />
                <span>Add to Custom Tour Route</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>

        {/* Content Sections */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* History & Culture */}
          <div className="space-y-4">
            <h2 className="font-serif text-2xl font-bold text-ink">Heritage & Atmosphere</h2>
            <p className="text-xs sm:text-sm text-muted leading-relaxed">
              {place.historyAndCulture}
            </p>

            <div className="space-y-2 pt-2">
              <span className="text-xs font-bold text-ink uppercase tracking-wider block">
                Must-See Highlights
              </span>
              <ul className="space-y-2">
                {place.mustSeeHighlights.map((item, i) => (
                  <li key={i} className="text-xs text-ink flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-ocean flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Concierge & Insider Tips */}
          <div className="p-6 rounded-3xl bg-surface border border-muted/20 shadow-sm space-y-4">
            <h2 className="font-serif text-xl font-bold text-ink">Pearlians Concierge Tips</h2>
            <ul className="space-y-3">
              {place.insiderTips.map((tip, i) => (
                <li key={i} className="text-xs text-muted leading-relaxed flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-gold/20 text-ink text-[11px] font-bold flex items-center justify-center flex-shrink-0">
                    {i + 1}
                  </span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>

            <div className="pt-4 border-t border-muted/15">
              <div className="p-4 rounded-2xl bg-pearl border border-muted/15 space-y-1">
                <span className="text-[11px] font-semibold text-ocean block">
                  Private Chauffeur Included
                </span>
                <p className="text-[11px] text-muted">
                  All Pearlians tours include door-to-door air-conditioned transport with an SLTDA
                  licensed tourist chauffeur guide.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-muted/20 p-6 text-center text-xs text-muted">
        Pearlians (Pvt) Ltd &copy; 2026. Sri Lanka DMC Engine · SLTDA Registered Operator.
      </footer>
    </div>
  );
}
