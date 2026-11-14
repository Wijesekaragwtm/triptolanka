import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Curated Sri Lanka Tour Packages",
  description:
    "Explore bespoke multi-day Sri Lanka itineraries with transparent instant pricing, private chauffeur transport, boutique stays, and guaranteed operations.",
  alternates: {
    canonical: "/packages",
  },
  openGraph: {
    title: "Curated Sri Lanka Tour Packages | TripToLanka",
    description:
      "Explore bespoke multi-day Sri Lanka itineraries with transparent instant pricing and private chauffeur transport.",
    url: "/packages",
  },
};

export default function PackagesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
