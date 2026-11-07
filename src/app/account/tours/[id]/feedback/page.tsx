import { assertPageAccess } from "@/lib/auth/server-session";
import { FeedbackView } from "./FeedbackView";

export default async function PostTourFeedbackPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await assertPageAccess(["CUSTOMER", "ADMIN", "WEBSITE_MANAGER"], {
    returnUrl: `/account/tours/${id}/feedback`,
  });

  return <FeedbackView bookingId={id} />;
}
