/**
 * Production Release Media Gate (Item 6, Blueprint §8, V3 Prompt)
 *
 * Enforces that no placeholder media flagged as `SAMPLE` and no third-party
 * placeholder domains (`images.unsplash.com`) can be deployed to production.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REGISTRY_PATH = path.resolve(__dirname, "../src/data/production-media-registry.json");

export function evaluateProductionMediaSafety(asset) {
  if (
    asset.isSample === true ||
    (asset.label && /SAMPLE/i.test(asset.label)) ||
    /sample/i.test(asset.url)
  ) {
    return {
      allowedInProduction: false,
      violation: `SAMPLE_MEDIA_BLOCKED: Media '${asset.id}' is flagged as SAMPLE and cannot be deployed to production.`,
    };
  }

  try {
    const parsed = new URL(asset.url);
    if (
      parsed.hostname === "images.unsplash.com" ||
      parsed.hostname.endsWith(".unsplash.com")
    ) {
      return {
        allowedInProduction: false,
        violation: `UNSPLASH_HOST_BLOCKED: Production media cannot rely on placeholder host '${parsed.hostname}'. Production assets must be hosted on production CDN/storage.`,
      };
    }
  } catch {
    // Relative URLs like /assets/... are allowed
  }

  return { allowedInProduction: true };
}

export function checkMediaGate(customRegistryPath = REGISTRY_PATH) {
  if (!fs.existsSync(customRegistryPath)) {
    return {
      ok: false,
      error: `MEDIA_REGISTRY_NOT_FOUND: Production media registry missing at ${customRegistryPath}`,
    };
  }

  let assets;
  try {
    const raw = fs.readFileSync(customRegistryPath, "utf8");
    assets = JSON.parse(raw);
  } catch (err) {
    return {
      ok: false,
      error: `MEDIA_REGISTRY_PARSE_ERROR: Failed to parse ${customRegistryPath}: ${err.message}`,
    };
  }

  if (!Array.isArray(assets) || assets.length === 0) {
    return {
      ok: false,
      error: `MEDIA_REGISTRY_EMPTY: Production media registry contains 0 assets.`,
    };
  }

  const violations = [];
  for (const asset of assets) {
    const evalResult = evaluateProductionMediaSafety(asset);
    if (!evalResult.allowedInProduction) {
      violations.push(evalResult.violation);
    }
  }

  if (violations.length > 0) {
    return {
      ok: false,
      error: violations.join("\n"),
      violations,
    };
  }

  return {
    ok: true,
    count: assets.length,
  };
}

const isMainModule = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isMainModule) {
  console.log("⏳ [CHECK] Scanning production media registry for SAMPLE or Unsplash assets (Item 6)...");
  const result = checkMediaGate();
  if (!result.ok) {
    console.error(`\n❌ [FAIL] Production media gate rejection:`);
    console.error(result.error);
    process.exit(1);
  } else {
    console.log(`✅ [PASS] Production media gate: ${result.count} production assets verified (0 SAMPLE, 0 Unsplash).`);
    process.exit(0);
  }
}
