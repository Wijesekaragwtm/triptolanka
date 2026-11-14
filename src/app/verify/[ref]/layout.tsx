import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Verify a Booking | TripToLanka",
  description: "Official voucher verification endpoint for TripToLanka bookings.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function VerifyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
