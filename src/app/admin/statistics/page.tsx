import { assertPageAccess } from "@/lib/auth/server-session";
import { AdminStatisticsView } from "./AdminStatisticsView";

export default async function AdminStatisticsViewPage() {
  await assertPageAccess(["ADMIN"], { returnUrl: "/admin/statistics" });
  return <AdminStatisticsView />;
}
