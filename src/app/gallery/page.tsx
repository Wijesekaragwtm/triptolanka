"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { useBuilderStore } from "@/lib/builder/store";
import { Sparkles, Compass, ArrowRight, Check } from "lucide-react";

interface GalleryItem {
  id: string;
  name: string;
  slug: string;
  category: "HERITAGE" | "WILDLIFE" | "HIGHLANDS" | "COASTAL";
  tagline: string;
  description: string;
  bestSeason: string;
  altitudeMeters?: number;
  highlightActivities: string[];
  destinationStop: { id: string; name: string; routeOrderIndex: number; lat: number; lng: number };
}

const GALLERY_PLACES: GalleryItem[] = [
  {
    id: "gal-sigiriya",
    name: "Sigiriya Rock Citadel",
    slug: "sigiriya",
    category: "HERITAGE",
    tagline: "UNESCO 5th-century royal palace perched atop a 200m volcanic monolith",
    description: "Ascend the iconic Lion Rock, view ancient frescoes, and wander through Asia's oldest surviving landscaped water gardens.",
    bestSeason: "Year-Round (Best Nov – Apr)",
    highlightActivities: ["Sunrise Summit Climb", "Pidurangala Viewpoint", "Minneriya Elephant Gathering"],
    destinationStop: { id: "dest-2", name: "Sigiriya", routeOrderIndex: 20, lat: 7.957, lng: 80.7603 },
  },
  {
    id: "gal-kandy",
    name: "Kandy Royal Capital",
    slug: "kandy",
    category: "HERITAGE",
    tagline: "Spiritual heart of Sri Lanka encircled by mist-clad mountain ridges",
    description: "Home of the Sacred Relic of the Tooth of the Buddha, Peradeniya Botanical Gardens, and traditional highland drum rituals.",
    bestSeason: "Year-Round",
    altitudeMeters: 500,
    highlightActivities: ["Temple of the Tooth Ceremony", "Royal Botanical Gardens", "Kandyan Cultural Dance"],
    destinationStop: { id: "dest-3", name: "Kandy", routeOrderIndex: 40, lat: 7.2906, lng: 80.6337 },
  },
  {
    id: "gal-nuwara-eliya",
    name: "Nuwara Eliya & Ella",
    slug: "nuwara-eliya",
    category: "HIGHLANDS",
    tagline: "Rolling emerald tea plantations, alpine waterfalls, and scenic railways",
    description: "Experience the cool highland microclimate, ride the world-famous blue train across Nine Arch Bridge, and tour single-estate tea factories.",
    bestSeason: "Dec – May",
    altitudeMeters: 1868,
    highlightActivities: ["Scenic Highland Train", "Nine Arch Bridge Sunset", "Artisan Tea Factory Plucking"],
    destinationStop: { id: "dest-4", name: "Nuwara Eliya & Ella", routeOrderIndex: 50, lat: 6.9497, lng: 80.7891 },
  },
  {
    id: "gal-yala",
    name: "Yala National Park",
    slug: "yala",
    category: "WILDLIFE",
    tagline: "World's highest density of wild leopards and coastal scrubland safaris",
    description: "Track elusive Sri Lankan leopards (Panthera pardus kotiya), sloth bears, Asian elephants, and painted storks by private 4x4 safari jeep.",
    bestSeason: "Feb – Jul",
    highlightActivities: ["Leopard Tracking Game Drives", "Sloth Bear Encounters", "Lagoon Birdwatching"],
    destinationStop: { id: "dest-5", name: "Yala National Park", routeOrderIndex: 70, lat: 6.3725, lng: 81.4074 },
  },
  {
    id: "gal-galle",
    name: "Galle Dutch Fort",
    slug: "galle",
    category: "COASTAL",
    tagline: "Living 17th-century UNESCO maritime fortress on the Indian Ocean",
    description: "Stroll along historic ocean-facing ramparts, discover boutique gem ateliers and colonial architecture, and watch legendary stilt fishermen.",
    bestSeason: "Nov – Apr",
    highlightActivities: ["Fort Sunset Rampart Walk", "Boutique Artisan Shopping", "Mirissa Whale Watching"],
    destinationStop: { id: "dest-6", name: "Galle Fort", routeOrderIndex: 90, lat: 6.0535, lng: 80.221 },
  },
];

export default function GalleryPage() {
  const router = useRouter();
  const store = useBuilderStore();
  const [filter, setFilter] = useState<string>("ALL");
  const [addedNotice, setAddedNotice] = useState<string | null>(null);

  const filtered = filter === "ALL"
    ? GALLERY_PLACES
    : GALLERY_PLACES.filter((p) => p.category === filter);

  const handleAddToTour = (item: GalleryItem) => {
    store.addStop(item.destinationStop);
    setAddedNotice(`✓ ${item.name} added to your tour route! Redirecting to Journey Builder...`);
    setTimeout(() => {
      router.push("/plan");
    }, 1200);
  };

  return (
    <div className="min-h-screen bg-pearl text-ink flex flex-col justify-between transition-colors">
      <PublicHeader />

      <main className="max-w-6xl mx-auto w-full p-6 space-y-8 flex-1">
        <div className="text-center max-w-2xl mx-auto space-y-3 pt-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface border border-muted/20 text-xs font-semibold text-ocean">
            <Sparkles className="w-3.5 h-3.5 text-gold" />
            <span>Sri Lanka Visual Guide & Inspiration</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight">
            Discover the Wonder of Sri Lanka
          </h1>
          <p className="text-sm sm:text-base text-muted">
            Explore ancient kingdoms, wild national parks, and misty highland summits. Select any
            destination to add it instantly to your custom itinerary.
          </p>
        </div>

        {addedNotice && (
          <div className="p-4 rounded-2xl bg-ocean text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-md">
            <Check className="w-4 h-4" />
            <span>{addedNotice}</span>
          </div>
        )}

        {/* Category Filters */}
        <div className="flex flex-wrap items-center justify-center gap-2 border-b border-muted/20 pb-4">
          {[
            { id: "ALL", label: "All Destinations" },
            { id: "HERITAGE", label: "Cultural Heritage" },
            { id: "HIGHLANDS", label: "Tea Highlands & Rails" },
            { id: "WILDLIFE", label: "Wild Safaris" },
            { id: "COASTAL", label: "Southern Coast & Forts" },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilter(cat.id)}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-all min-h-[44px] ${
                filter === cat.id
                  ? "bg-ocean text-white shadow-sm"
                  : "bg-surface border border-muted/25 text-muted hover:text-ink"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Gallery Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((place) => {
            const isAlreadyAdded = store.stops.some((s) => s.destination.id === place.destinationStop.id);
            return (
              <div
                key={place.id}
                className="rounded-3xl bg-surface border border-muted/20 overflow-hidden shadow-sm flex flex-col justify-between transition-all hover:shadow-md hover:border-ocean/40"
              >
                <div className="p-6 space-y-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold px-3 py-1 rounded-full bg-ocean/10 text-ocean">
                      {place.category}
                    </span>
                    <span className="text-muted text-[11px] font-medium">
                      {place.bestSeason}
                    </span>
                  </div>

                  <div>
                    <h2 className="font-serif text-2xl font-bold text-ink leading-snug">
                      {place.name}
                    </h2>
                    <p className="text-xs font-semibold text-ocean mt-1">{place.tagline}</p>
                    <p className="text-xs text-muted mt-2 leading-relaxed">{place.description}</p>
                  </div>

                  {/* Highlights */}
                  <div className="space-y-1.5 pt-2">
                    <span className="text-[10px] font-bold text-muted uppercase tracking-wider block">
                      Curated Experiences
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {place.highlightActivities.map((act, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded-lg bg-pearl text-ink text-[11px] border border-muted/15"
                        >
                          {act}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="p-6 border-t border-muted/15 bg-pearl/40 flex items-center justify-between">
                  <Link
                    href={`/places/${place.slug}`}
                    className="text-xs font-semibold text-ink hover:text-ocean underline flex items-center gap-1 min-h-[44px]"
                  >
                    <span>Read Guide</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>

                  {/* Progressive Enhancement Real Link for Add to Tour (OI-A) */}
                  {isAlreadyAdded ? (
                    <span className="px-4 py-2 rounded-full text-xs font-semibold bg-success/15 text-success border border-success/30 flex items-center gap-1.5 min-h-[44px]">
                      <Check className="w-3.5 h-3.5" />
                      <span>In Your Tour</span>
                    </span>
                  ) : (
                    <Link
                      href={`/plan?addDestination=${place.destinationStop.id}`}
                      onClick={() => handleAddToTour(place)}
                      className="px-4 py-2 rounded-full text-xs font-semibold bg-ocean text-white hover:opacity-90 transition-all flex items-center gap-1.5 shadow-sm min-h-[44px]"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span>Add to Tour</span>
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </main>

      <footer className="border-t border-muted/20 p-6 text-center text-xs text-muted">
        TripToLanka (Pvt) Ltd &copy; 2026. Sri Lanka DMC Engine · SLTDA Registered Operator.
      </footer>
    </div>
  );
}
