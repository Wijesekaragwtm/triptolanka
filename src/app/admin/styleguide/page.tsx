import { notFound } from "next/navigation";
import { assertPageAccess } from "@/lib/auth/server-session";
import { AdminStyleguideView } from "./AdminStyleguideView";

export default async function AdminStyleguidePage() {
  if (process.env.NODE_ENV === "production" || process.env.APP_ENV === "production") {
    notFound();
  }
  await assertPageAccess(["ADMIN"], { returnUrl: "/admin/styleguide" });
  return <AdminStyleguideView />;
}
