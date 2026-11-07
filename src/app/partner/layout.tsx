import React from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth/server-session";
import { SessionProvider } from "@/components/auth/SessionProvider";

export const metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function PartnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession();

  if (!session) {
    redirect("/auth/sign-in");
  }

  // Partner portal gate (RBAC-07, RBAC-08, Item 6)
  if (
    session.role !== "HOTEL_OWNER" &&
    session.role !== "VEHICLE_OWNER" &&
    session.role !== "ADMIN"
  ) {
    redirect("/auth/sign-in");
  }

  return <SessionProvider session={session}>{children}</SessionProvider>;
}
