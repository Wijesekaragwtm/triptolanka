import { notFound } from "next/navigation";
import { assertPageAccess } from "@/lib/auth/server-session";
import { MockOutboxConsole } from "./MockOutboxConsole";

export const metadata = {
  title: "Mock Communications Outbox | TripToLanka Sandbox",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function MockOutboxPage() {
  if (process.env.APP_ENV === "production" || process.env.MOCK_MODE !== "true") {
    notFound();
  }

  await assertPageAccess(["ADMIN"], { returnUrl: "/admin/mock-outbox" });

  return <MockOutboxConsole />;
}
