import { assertPageAccess } from "@/lib/auth/server-session";
import { AccountPortalView } from "./AccountPortalView";

export default async function AccountPage() {
  await assertPageAccess(["CUSTOMER", "ADMIN"], { returnUrl: "/account" });
  return <AccountPortalView />;
}
