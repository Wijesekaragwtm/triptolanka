import { assertPageAccess } from "@/lib/auth/server-session";
import { DestinationsCatalogView } from "./DestinationsCatalogView";

export default async function DestinationsCatalogViewPage() {
  await assertPageAccess(["ADMIN","WEBSITE_MANAGER"], { returnUrl: "/admin/catalog/destinations" });
  return <DestinationsCatalogView />;
}
