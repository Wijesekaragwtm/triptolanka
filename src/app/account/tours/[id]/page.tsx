import { assertPageAccess } from "@/lib/auth/server-session";
import { TourDetailView } from "./TourDetailView";

export default async function CustomerTourDetailPage() {
  await assertPageAccess(["CUSTOMER", "ADMIN"], { returnUrl: "/account" });
  return <TourDetailView />;
}
