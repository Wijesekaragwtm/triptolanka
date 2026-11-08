import { execSync } from "child_process";
import { checkMediaGate } from "./scripts/check-media-gate.mjs";

// Production Release Media Gate (Item 6): Enforce that no SAMPLE or Unsplash assets can be built into production
const mediaGateResult = checkMediaGate();
if (!mediaGateResult.ok) {
  throw new Error(`[MEDIA QUALITY GATE FAILED]\n${mediaGateResult.error}`);
}

/** @type {import('next').NextConfig} */
const supabaseRemotePatterns = [];
if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
  try {
    const supabaseUrl = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
    if (supabaseUrl.protocol === "https:" && supabaseUrl.hostname.endsWith(".supabase.co") && !supabaseUrl.hostname.startsWith("*")) {
      supabaseRemotePatterns.push({
        protocol: "https",
        pathname: "/storage/v1/object/public/**",
      });
    }
  } catch {
    // Ignore invalid URL during local unconfigured boot
  }
}

let resolvedCommitSha =
  process.env.NEXT_PUBLIC_BUILD_COMMIT_SHA ||
  process.env.COMMIT_REF ||
  process.env.GITHUB_SHA ||
  "";

if (!resolvedCommitSha) {
  try {
    resolvedCommitSha = execSync("git rev-parse --short HEAD", {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    resolvedCommitSha = "unknown";
  }
}

const resolvedBuildTime =
  process.env.NEXT_PUBLIC_BUILD_TIMESTAMP || new Date().toISOString();

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  env: {
    NEXT_PUBLIC_BUILD_COMMIT_SHA: resolvedCommitSha,
    NEXT_PUBLIC_BUILD_TIMESTAMP: resolvedBuildTime,
  },
  images: {
    formats: ["image/avif", "image/webp"],
    dangerouslyAllowSVG: false,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [
      ...supabaseRemotePatterns,
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
    ],
  },
  async redirects() {
    return [
      {
        source: "/builder",
        destination: "/plan",
        permanent: true,
      },
      {
        source: "/builder/:path*",
        destination: "/plan",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
