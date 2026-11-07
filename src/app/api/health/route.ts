import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getObservedRequestHeaderNames, getDegradedMissingIpCount } from "@/lib/security/client-ip";

export async function GET(request: NextRequest) {
  const commitSha =
    process.env.NEXT_PUBLIC_BUILD_COMMIT_SHA ||
    process.env.COMMIT_REF ||
    process.env.GITHUB_SHA ||
    "unknown";
  const buildTime = process.env.NEXT_PUBLIC_BUILD_TIMESTAMP || "unknown";

  const inspectHeaders =
    request?.nextUrl?.searchParams?.get("inspectHeaders") === "1" ||
    request?.nextUrl?.searchParams?.get("inspectHeaders") === "true";

  if (inspectHeaders && request) {
    const observedHeaderNames = getObservedRequestHeaderNames(request);
    console.info(
      `[HEALTH HEADER INSPECTION] observedHeaderNames=${JSON.stringify(observedHeaderNames)}`
    );
    return NextResponse.json(
      {
        status: "ok",
        service: "pearlians",
        commitSha,
        buildTime,
        timestamp: new Date().toISOString(),
        mode: process.env.NODE_ENV || "development",
        observedHeaderNames,
        hasNetlifyClientIpHeader: observedHeaderNames.includes("x-nf-client-connection-ip"),
        degradedMissingIpCount: getDegradedMissingIpCount(),
      },
      { status: 200 }
    );
  }

  return NextResponse.json(
    {
      status: "ok",
      service: "pearlians",
      commitSha,
      buildTime,
      timestamp: new Date().toISOString(),
      mode: process.env.NODE_ENV || "development",
    },
    { status: 200 }
  );
}
