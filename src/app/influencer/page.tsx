import { assertPageAccess } from "@/lib/auth/server-session";
import { InfluencerPortalView } from "./InfluencerPortalView";

export default async function InfluencerPortalViewPage() {
  await assertPageAccess(["INFLUENCER","ADMIN"], { returnUrl: "/influencer" });
  return <InfluencerPortalView />;
}
