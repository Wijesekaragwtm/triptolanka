import { notFound } from "next/navigation";
import { assertPageAccess } from "@/lib/auth/server-session";
import { getBookingWithOwnershipCheck } from "@/lib/bookings/server-booking-service";
import { FeedbackView } from "./FeedbackView";

export default async function PostTourFeedbackPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await assertPageAccess(["CUSTOMER", "ADMIN", "WEBSITE_MANAGER"], {
    returnUrl: `/account/tours/${id}/feedback`,
  });

  const booking = await getBookingWithOwnershipCheck(id, session);
  if (!booking) {
    // IDOR protection: return 404 (not 403) to prevent booking reference enumeration
    notFound();
  }

  return <FeedbackView bookingId={id} booking={booking} />;
}
