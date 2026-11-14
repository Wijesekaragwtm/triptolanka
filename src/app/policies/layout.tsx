import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Policies, Tiered Cancellations & Privacy Safeguards",
  description:
    "Review transparent booking guarantees, structured cancellation fee schedules, guest privacy safeguards, and emergency dispatch protocols.",
  alternates: {
    canonical: "/policies",
  },
  openGraph: {
    title: "TripToLanka Policies & Legal Terms",
    description:
      "Review transparent booking guarantees and structured cancellation fee schedules.",
    url: "/policies",
  },
};

export default function PoliciesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
