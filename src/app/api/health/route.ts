import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getObservedRequestHeaderNames, getDegradedMissingIpCount } from "@/lib/security/client-ip";
import { constantTimeCompare } from "@/lib/security/crypto";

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
    const isProd = process.env.NODE_ENV === "production";
    const configuredSecret = process.env.HEALTH_INSPECT_SECRET?.trim() || "";

    if (isProd) {
      // In production, header inspection is disabled unless HEALTH_INSPECT_SECRET (>= 16 chars)
      // is explicitly configured AND matched in constant time via `x-health-inspect-token`.
      if (configuredSecret.length < 16) {
        return NextResponse.json(
          { error: "FORBIDDEN", message: "Header inspection is disabled." },
          { status: 403 }
        );
      }
      const providedToken = request.headers.get("x-health-inspect-token")?.trim() || "";
      if (!providedToken || !constantTimeCompare(providedToken, configuredSecret)) {
        return NextResponse.json(
          { error: "FORBIDDEN", message: "Invalid or missing header inspection token." },
          { status: 403 }
        );
      }
    } else if (configuredSecret.length >= 16) {
      // In non-production, if HEALTH_INSPECT_SECRET is configured and a token is provided, validate it
      const providedToken = request.headers.get("x-health-inspect-token")?.trim() || "";
      if (providedToken && !constantTimeCompare(providedToken, configuredSecret)) {
        return NextResponse.json(
          { error: "FORBIDDEN", message: "Invalid header inspection token." },
          { status: 403 }
        );
      }
    }

    const observedHeaderNames = getObservedRequestHeaderNames(request);
    console.info(
      `[HEALTH HEADER INSPECTION] observedHeaderNames=${JSON.stringify(observedHeaderNames)}`
    );
    return NextResponse.json(
      {
        status: "ok",
        commitSha,
        buildTime,
        observedHeaderNames,
        hasNetlifyClientIpHeader: observedHeaderNames.includes("x-nf-client-connection-ip"),
        degradedMissingIpCount: getDegradedMissingIpCount(),
      },
      { status: 200 }
    );
  }

  // Normal health response: exposes ONLY status, commitSha, and buildTime (Hotfix-5 Item 4)
  return NextResponse.json(
    {
      status: "ok",
      commitSha,
      buildTime,
    },
    { status: 200 }
  );
}
