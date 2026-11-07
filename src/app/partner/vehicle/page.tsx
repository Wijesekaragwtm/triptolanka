import { assertPageAccess } from "@/lib/auth/server-session";
import { PartnerVehicleView } from "./PartnerVehicleView";

export default async function PartnerVehicleViewPage() {
  await assertPageAccess(["VEHICLE_OWNER","ADMIN"], { returnUrl: "/partner/vehicle" });
  return <PartnerVehicleView />;
}
