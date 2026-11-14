import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Bespoke Tour Builder & Instant Pricing Engine",
  description:
    "Design your custom multi-stop Sri Lanka journey with fatigue-aware routing, instant guaranteed pricing, and verified chauffeur vehicles.",
  alternates: {
    canonical: "/plan",
  },
  openGraph: {
    title: "Bespoke Sri Lanka Tour Builder | TripToLanka",
    description:
      "Design your custom multi-stop Sri Lanka journey with fatigue-aware routing and instant guaranteed pricing.",
    url: "/plan",
  },
};

export default function PlanLayout({ children }: { children: React.ReactNode }) {
  return children;
}
