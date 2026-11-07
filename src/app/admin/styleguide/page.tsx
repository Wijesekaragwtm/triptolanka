import { assertPageAccess } from "@/lib/auth/server-session";
import { AdminStyleguideView } from "./AdminStyleguideView";

export default async function AdminStyleguidePage() {
  await assertPageAccess(["ADMIN", "WEBSITE_MANAGER"], { returnUrl: "/admin/styleguide" });
  return <AdminStyleguideView />;
}
