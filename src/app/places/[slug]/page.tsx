import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCanonicalUrl } from "@/lib/seo/config";
import { PLACES_DATA } from "@/data/places";
import { PlaceDetailView } from "./PlaceDetailView";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const place = PLACES_DATA[slug];
  if (!place) {
    return {
      title: "Destination Not Found | TripToLanka Sri Lanka",
    };
  }

  const canonicalUrl = getCanonicalUrl(`/places/${slug}`);

  return {
    title: `${place.name} Travel Guide`,
    description: place.overview.slice(0, 160),
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `${place.name} Travel Guide | TripToLanka Sri Lanka`,
      description: place.overview.slice(0, 160),
      url: canonicalUrl,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title: `${place.name} Travel Guide | TripToLanka`,
      description: place.overview.slice(0, 160),
    },
  };
}

export default async function PlaceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!PLACES_DATA[slug]) {
    notFound();
  }
  return <PlaceDetailView slug={slug} />;
}
