import { assertPageAccess } from "@/lib/auth/server-session";
import { AdminRailwayView } from "./AdminRailwayView";

export default async function AdminRailwayViewPage() {
  await assertPageAccess(["ADMIN","WEBSITE_MANAGER"], { returnUrl: "/admin/railway" });
  return <AdminRailwayView />;
}
