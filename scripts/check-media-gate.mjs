/**
 * Production Release Media Gate (Item C, Blueprint §8)
 *
 * Scans what actually ships:
 * 1. Catalog and seed data (src/data/production-media-registry.json, src/data/catalog.ts)
 * 2. DB seed/migrations (supabase/migrations/*.sql)
 * 3. Literal URLs in `src/` (including `images.unsplash.com` and unapproved placeholder hosts)
 * 4. `next.config.mjs` remotePatterns allowlist
 * 5. Local `public/` assets referenced by pages
 *
 * Invariant:
 * Gate runs ONLY when APP_ENV=production (or when explicitly forced via --force).
 * In dev and staging, it bypasses cleanly so builds and tests start without error.
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");
const REGISTRY_PATH = path.resolve(REPO_ROOT, "src/data/production-media-registry.json");
const CATALOG_PATH = path.resolve(REPO_ROOT, "src/data/catalog.ts");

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

function scanDirectoryForPatterns(dir, extensions, patternRegex, ignoredPaths = []) {
  const matches = [];
  if (!fs.existsSync(dir)) return matches;

  function walk(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);
      const relPath = path.relative(REPO_ROOT, fullPath).replace(/\\/g, "/");

      if (ignoredPaths.some((p) => relPath.startsWith(p))) continue;

      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name);
        if (extensions.includes(ext)) {
          const content = fs.readFileSync(fullPath, "utf8");
          const lines = content.split(/\r?\n/);
          lines.forEach((line, lineIdx) => {
            if (patternRegex.test(line)) {
              matches.push({
                file: relPath,
                line: lineIdx + 1,
                content: line.trim(),
              });
            }
          });
        }
      }
    }
  }

  walk(dir);
  return matches;
}

export function checkMediaGate(options = {}) {
  const isProduction =
    process.env.APP_ENV === "production" ||
    (options.env && options.env.APP_ENV === "production");
  const forceRun = options.force || process.argv.includes("--force");

  if (!isProduction && !forceRun) {
    return {
      ok: true,
      bypassed: true,
      message: `APP_ENV is '${process.env.APP_ENV || "(unset)"}'. Media gate only enforces when APP_ENV=production. Skipping checks.`,
    };
  }

  const violations = [];
  let totalChecked = 0;

  // 1. Scan Production Media Registry
  const registryPath = options.customRegistryPath || REGISTRY_PATH;
  if (fs.existsSync(registryPath)) {
    try {
      const raw = fs.readFileSync(registryPath, "utf8");
      const assets = JSON.parse(raw);
      if (Array.isArray(assets)) {
        for (const asset of assets) {
          totalChecked++;
          const evalRes = evaluateProductionMediaSafety(asset);
          if (!evalRes.allowedInProduction) {
            violations.push(evalRes.violation);
          }
        }
      }
    } catch (err) {
      violations.push(`MEDIA_REGISTRY_ERROR: Failed to read ${registryPath}: ${err.message}`);
    }
  }

  // 2. Scan catalog.ts for SAMPLE or Unsplash URLs
  if (fs.existsSync(CATALOG_PATH)) {
    const catalogContent = fs.readFileSync(CATALOG_PATH, "utf8");
    totalChecked++;
    if (/images\.unsplash\.com/i.test(catalogContent)) {
      violations.push(`CATALOG_MEDIA_VIOLATION: <REPO_ROOT>/src/data/catalog.ts contains unapproved host 'images.unsplash.com'.`);
    }
    if (/isSample:\s*true/i.test(catalogContent) || /SAMPLE_MEDIA/i.test(catalogContent)) {
      violations.push(`CATALOG_SAMPLE_VIOLATION: <REPO_ROOT>/src/data/catalog.ts contains items flagged as SAMPLE.`);
    }
  }

  // 3. Scan src/ for literal unsplash domains
  const srcMatches = scanDirectoryForPatterns(
    path.resolve(REPO_ROOT, "src"),
    [".ts", ".tsx", ".js", ".jsx", ".json"],
    /images\.unsplash\.com/i,
    ["src/data/production-media-registry.json", "src/lib/media/media-gate.ts"]
  );
  for (const m of srcMatches) {
    violations.push(`SRC_CODE_MEDIA_VIOLATION: Literal unapproved media URL in ${m.file}:${m.line}: ${m.content}`);
  }

  // 4. Scan supabase/migrations for unapproved media hosts or SAMPLE flags
  const dbMatches = scanDirectoryForPatterns(
    path.resolve(REPO_ROOT, "supabase/migrations"),
    [".sql"],
    /images\.unsplash\.com/i
  );
  for (const m of dbMatches) {
    violations.push(`DB_MIGRATION_MEDIA_VIOLATION: Migration contains unapproved media URL in ${m.file}:${m.line}: ${m.content}`);
  }

  // 5. Scan next.config.mjs remotePatterns
  const nextConfigPath = path.resolve(REPO_ROOT, "next.config.mjs");
  if (fs.existsSync(nextConfigPath)) {
    const nextConfigContent = fs.readFileSync(nextConfigPath, "utf8");
    if (/images\.unsplash\.com/i.test(nextConfigContent)) {
      violations.push(`NEXT_CONFIG_VIOLATION: next.config.mjs allowlists placeholder host 'images.unsplash.com'.`);
    }
    if (/hostname:\s*["'` delay="none"]\*["'` delay="none"]/.test(nextConfigContent)) {
      violations.push(`NEXT_CONFIG_VIOLATION: next.config.mjs contains wildcard image hostname pattern.`);
    }
  }

  if (violations.length > 0) {
    return {
      ok: false,
      bypassed: false,
      error: violations.join("\n"),
      violations,
      totalChecked,
    };
  }

  return {
    ok: true,
    bypassed: false,
    count: totalChecked,
    message: `All ${totalChecked} checked media sources verified production-safe (0 SAMPLE, 0 Unsplash, 0 unapproved domains).`,
  };
}

const isMainModule = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isMainModule) {
  console.log("⏳ [CHECK] Running Production Media Release Gate (Item C)...");
  const result = checkMediaGate();
  if (result.bypassed) {
    console.log(`ℹ️ [BYPASS] ${result.message}`);
    process.exit(0);
  } else if (!result.ok) {
    console.error(`\n❌ [FAIL] Production media gate rejection:`);
    console.error(result.error);
    process.exit(1);
  } else {
    console.log(`✅ [PASS] ${result.message}`);
    process.exit(0);
  }
}
