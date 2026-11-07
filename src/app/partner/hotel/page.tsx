import { assertPageAccess } from "@/lib/auth/server-session";
import { PartnerHotelView } from "./PartnerHotelView";

export default async function PartnerHotelViewPage() {
  await assertPageAccess(["HOTEL_OWNER","ADMIN"], { returnUrl: "/partner/hotel" });
  return <PartnerHotelView />;
}
