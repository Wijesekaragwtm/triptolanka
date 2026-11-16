import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

/**
 * Discovers authoritative routes from the filesystem (src/app):
 * - Page: page.tsx or not-found.tsx -> kind: "PAGE"
 * - API: route.ts -> kind: "API"
 * - Metadata: robots.ts, sitemap.ts -> kind: "METADATA"
 *
 * Each route is classified into exactly one mutually exclusive kind.
 */
export function getFilesystemRoutes(rootDir = process.cwd()) {
  const appDir = path.join(rootDir, 'src/app');
  const routes = [];

  function walk(dir) {
    for (const f of fs.readdirSync(dir)) {
      const full = path.join(dir, f);
      const stat = fs.statSync(full);
      if (stat.isDirectory()) {
        walk(full);
      } else {
        const rel = path.relative(appDir, full).split(path.sep).join('/');
        if (rel.endsWith('page.tsx')) {
          let p = '/' + rel.replace(/\/page\.tsx$/, '').replace(/^page\.tsx$/, '');
          routes.push({ path: p || '/', kind: 'PAGE' });
        } else if (rel.endsWith('route.ts')) {
          let p = '/' + rel.replace(/\/route\.ts$/, '');
          routes.push({ path: p, kind: 'API' });
        } else if (rel === 'robots.ts') {
          routes.push({ path: '/robots.txt', kind: 'METADATA' });
        } else if (rel === 'sitemap.ts') {
          routes.push({ path: '/sitemap.xml', kind: 'METADATA' });
        } else if (rel === 'not-found.tsx') {
          routes.push({ path: '/_not-found', kind: 'PAGE' });
        }
      }
    }
  }

  walk(appDir);
  routes.sort((a, b) => a.path.localeCompare(b.path));
  return routes;
}

/**
 * Builds the Next.js app, extracts the route table, cross-checks against filesystem routes,
 * ensures 100% agreement, and saves the verified inventory.
 */
export function recordAndDiffBuildRoutes(options = {}) {
  const rootDir = options.rootDir || process.cwd();
  const evidenceDir = path.join(rootDir, 'docs/evidence/prod-readiness');
  fs.mkdirSync(evidenceDir, { recursive: true });

  const currentSnapshotFile = path.join(evidenceDir, 'build-routes-head.json');
  const baselineSnapshotFile = path.join(evidenceDir, 'build-routes-baseline.json');

  let buildOutput = options.buildOutput;
  if (!buildOutput) {
    try {
      buildOutput = execSync('npm run build', { cwd: rootDir, encoding: 'utf8' });
    } catch (err) {
      console.error('Build execution failed:', err);
      process.exit(1);
    }
  }

  // Regex parses lines like: "┌ ƒ /                                    3.11 kB         113 kB" or "├ ○ /robots.txt"
  const routeLineRegex = /^[┌├└│]\s*([ƒ○])\s+([^\s]+)/gm;
  const buildRoutes = [];
  let match;

  while ((match = routeLineRegex.exec(buildOutput)) !== null) {
    const renderMode = match[1] === '○' ? 'STATIC' : 'DYNAMIC';
    const pathName = match[2];
    buildRoutes.push({ path: pathName, renderMode });
  }

  // Sort deterministically
  buildRoutes.sort((a, b) => a.path.localeCompare(b.path));

  // Cross-check against authoritative filesystem routes
  const fsRoutes = getFilesystemRoutes(rootDir);
  const fsMap = new Map(fsRoutes.map(r => [r.path, r.kind]));

  if (buildRoutes.length !== fsRoutes.length) {
    throw new Error(
      `Route count mismatch between build output (${buildRoutes.length}) and filesystem (${fsRoutes.length})!`
    );
  }

  // Combine build renderMode and filesystem kind with exact 1-to-1 classification
  const unifiedRoutes = buildRoutes.map(br => {
    const kind = fsMap.get(br.path);
    if (!kind) {
      throw new Error(`Build route ${br.path} not found in filesystem routes!`);
    }
    return {
      path: br.path,
      kind, // Exactly one of 'PAGE', 'API', 'METADATA'
      renderMode: br.renderMode // 'STATIC' or 'DYNAMIC'
    };
  });

  // Write current snapshot
  fs.writeFileSync(currentSnapshotFile, JSON.stringify(unifiedRoutes, null, 2), 'utf8');

  // Breakdown counts
  const pages = unifiedRoutes.filter(r => r.kind === 'PAGE');
  const apis = unifiedRoutes.filter(r => r.kind === 'API');
  const metadata = unifiedRoutes.filter(r => r.kind === 'METADATA');

  console.log('=== BUILD ROUTE PARSER SUMMARY ===');
  console.log(
    `Total Routes: ${unifiedRoutes.length} (${pages.length} UI Pages + ${apis.length} API Routes + ${metadata.length} Static Metadata = ${pages.length + apis.length + metadata.length})`
  );
  console.log(`Saved HEAD route snapshot to: ${currentSnapshotFile}`);

  if (fs.existsSync(baselineSnapshotFile)) {
    const baselineRoutes = JSON.parse(fs.readFileSync(baselineSnapshotFile, 'utf8'));
    const baseMap = new Map(baselineRoutes.map(r => [r.path, r]));
    const headMap = new Map(unifiedRoutes.map(r => [r.path, r]));

    const added = unifiedRoutes.filter(r => !baseMap.has(r.path));
    const removed = baselineRoutes.filter(r => !headMap.has(r.path));

    console.log(`\n=== ROUTE DIFF VS BASELINE ===`);
    console.log(`Added Routes (${added.length}):`);
    added.forEach(r => console.log(`  + [${r.kind}] ${r.path} (${r.renderMode})`));
    console.log(`Removed Routes (${removed.length}):`);
    removed.forEach(r => console.log(`  - [${r.kind}] ${r.path}`));
  }

  return unifiedRoutes;
}

if (process.argv[1] && process.argv[1].endsWith('extract-build-routes.mjs')) {
  recordAndDiffBuildRoutes();
}
