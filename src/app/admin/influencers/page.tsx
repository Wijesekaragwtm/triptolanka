import { assertPageAccess } from "@/lib/auth/server-session";
import { AdminInfluencersView } from "./AdminInfluencersView";

export default async function AdminInfluencersViewPage() {
  await assertPageAccess(["ADMIN","WEBSITE_MANAGER"], { returnUrl: "/admin/influencers" });
  return <AdminInfluencersView />;
}
