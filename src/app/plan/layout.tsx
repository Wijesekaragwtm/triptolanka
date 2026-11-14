import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Bespoke Tour Builder & Instant Pricing Engine",
  description:
    "Design your custom multi-stop Sri Lanka journey with comfort-first route planning, instant, transparent pricing, and verified chauffeur vehicles.",
  alternates: {
    canonical: "/plan",
  },
  openGraph: {
    title: "Bespoke Sri Lanka Tour Builder | TripToLanka",
    description:
      "Design your custom multi-stop Sri Lanka journey with comfort-first route planning and instant, transparent pricing.",
    url: "/plan",
  },
};

export default function PlanLayout({ children }: { children: React.ReactNode }) {
  return children;
}
