import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create an Account | TripToLanka Sri Lanka",
  description:
    "Register for a TripToLanka guest account to customize bespoke journeys, view transparent Sri Lanka tour quotes, and manage bookings.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function SignUpLayout({ children }: { children: React.ReactNode }) {
  return children;
}
