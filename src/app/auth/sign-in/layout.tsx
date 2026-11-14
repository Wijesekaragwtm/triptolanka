import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign In | TripToLanka Sri Lanka",
  description:
    "Sign in to your TripToLanka account to access your custom Sri Lanka itineraries, live vouchers, and chauffeur details.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function SignInLayout({ children }: { children: React.ReactNode }) {
  return children;
}
