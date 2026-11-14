import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sri Lanka Destination Gallery & Visual Journey",
  description:
    "Explore iconic Sri Lanka destinations: Sigiriya rock fortress, Kandy royal hill capital, Ella mountain railway, and Yala wildlife safaris.",
  alternates: {
    canonical: "/gallery",
  },
  openGraph: {
    title: "Sri Lanka Destination Gallery | TripToLanka",
    description:
      "Explore iconic Sri Lanka destinations with verified photography and travel insights.",
    url: "/gallery",
  },
};

export default function GalleryLayout({ children }: { children: React.ReactNode }) {
  return children;
}
