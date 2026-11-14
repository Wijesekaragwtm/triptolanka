import React from "react";
import { assertPageAccess } from "@/lib/auth/server-session";
import { getPlaceholderCheckoutOverrideState } from "@/lib/settings/app-settings";
import { AdminReadinessView } from "./AdminReadinessView";

export const metadata = {
  title: "Launch Readiness Checklist | Admin | TripToLanka",
  robots: { index: false, follow: false },
};

export default async function AdminReadinessPage() {
  await assertPageAccess(["ADMIN"], { returnUrl: "/admin/readiness" });
  const overrideState = await getPlaceholderCheckoutOverrideState();

  return (
    <AdminReadinessView
      initialOverrideActive={overrideState.enabled}
      overrideExpiresAt={overrideState.expiresAt}
      overrideHoursRemaining={overrideState.hoursRemaining}
    />
  );
}
