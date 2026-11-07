import React from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth/server-session";
import { getDefaultRedirectForRole } from "@/lib/auth/session";
import { SessionProvider } from "@/components/auth/SessionProvider";

export const metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession();

  if (!session) {
    redirect("/auth/sign-in");
  }

  // Customer or staff (RBAC-01..03, Item 4)
  if (
    session.role !== "CUSTOMER" &&
    session.role !== "ADMIN" &&
    session.role !== "WEBSITE_MANAGER"
  ) {
    redirect(getDefaultRedirectForRole(session.role));
  }

  return <SessionProvider session={session}>{children}</SessionProvider>;
}
