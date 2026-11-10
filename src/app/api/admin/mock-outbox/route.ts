import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server-session";
import { getMockOutboxMessages, purgeMockOutboxMessages } from "@/lib/notifications/mock-outbox";

export async function GET() {
  if (process.env.APP_ENV === "production" || process.env.MOCK_MODE !== "true") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const session = await getServerSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 403 });
  }

  const messages = await getMockOutboxMessages();
  return NextResponse.json({ messages });
}

export async function DELETE() {
  if (process.env.APP_ENV === "production" || process.env.MOCK_MODE !== "true") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const session = await getServerSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 403 });
  }

  await purgeMockOutboxMessages();
  return NextResponse.json({ success: true });
}
