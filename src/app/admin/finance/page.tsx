import { assertPageAccess } from "@/lib/auth/server-session";
import { AdminFinanceView } from "./AdminFinanceView";

export default async function AdminFinanceViewPage() {
  await assertPageAccess(["ADMIN"], { returnUrl: "/admin/finance" });
  return <AdminFinanceView />;
}
