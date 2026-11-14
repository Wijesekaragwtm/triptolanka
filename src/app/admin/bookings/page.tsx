import { assertPageAccess } from "@/lib/auth/server-session";
import { getAdminBookingsConsoleData } from "@/lib/bookings/admin-bookings-service";
import { AdminBookingsView } from "./AdminBookingsView";

export const dynamic = "force-dynamic";

export default async function AdminBookingsPage() {
  const session = await assertPageAccess(["ADMIN", "WEBSITE_MANAGER"]);

  const data = await getAdminBookingsConsoleData({
    session,
  });

  return (
    <AdminBookingsView
      initialMetrics={data.metrics}
      initialBookings={data.bookings}
      userRole={session.role as "ADMIN" | "WEBSITE_MANAGER"}
      userEmail={session.email || "Staff User"}
    />
  );
}
