import { notFound } from "next/navigation";
import { assertPageAccess } from "@/lib/auth/server-session";
import { getBookingWithOwnershipCheck } from "@/lib/bookings/server-booking-service";
import { TourDetailView } from "./TourDetailView";

export default async function CustomerTourDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await assertPageAccess(["CUSTOMER", "ADMIN", "WEBSITE_MANAGER"], {
    returnUrl: `/account/tours/${id}`,
  });

  const booking = await getBookingWithOwnershipCheck(id, session);
  if (!booking) {
    // IDOR protection: return 404 (not 403) so attackers cannot enumerate valid booking references
    notFound();
  }

  return <TourDetailView booking={booking} />;
}
