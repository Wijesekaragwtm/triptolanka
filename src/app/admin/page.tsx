import { assertPageAccess } from "@/lib/auth/server-session";
import { AdminOverviewView } from "./AdminOverviewView";

export default async function AdminOverviewViewPage() {
  await assertPageAccess(["ADMIN","WEBSITE_MANAGER"], { returnUrl: "/admin" });
  return <AdminOverviewView />;
}
