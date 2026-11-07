import { assertPageAccess } from "@/lib/auth/server-session";
import { VehiclesCatalogView } from "./VehiclesCatalogView";

export default async function VehiclesCatalogViewPage() {
  await assertPageAccess(["ADMIN","WEBSITE_MANAGER"], { returnUrl: "/admin/catalog/vehicles" });
  return <VehiclesCatalogView />;
}
