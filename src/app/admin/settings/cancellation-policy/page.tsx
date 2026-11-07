import { assertPageAccess } from "@/lib/auth/server-session";
import { CancellationPolicySettingsView } from "./CancellationPolicySettingsView";

export default async function CancellationPolicySettingsViewPage() {
  await assertPageAccess(["ADMIN"], { returnUrl: "/admin/settings/cancellation-policy" });
  return <CancellationPolicySettingsView />;
}
