import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

/**
 * Builds the Next.js app, extracts the route table, saves sorted route inventory,
 * and generates a clean diff against any previous build route snapshot.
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
  const routes = [];
  let match;

  while ((match = routeLineRegex.exec(buildOutput)) !== null) {
    const type = match[1] === '○' ? 'STATIC' : 'DYNAMIC';
    const pathName = match[2];
    routes.push({ path: pathName, type });
  }

  // Sort deterministically
  routes.sort((a, b) => a.path.localeCompare(b.path));

  // Write current snapshot
  fs.writeFileSync(currentSnapshotFile, JSON.stringify(routes, null, 2), 'utf8');

  // Parse pages vs API
  const uiPages = routes.filter(r => !r.path.startsWith('/api') && !r.path.startsWith('/r/'));
  const apiRoutes = routes.filter(r => r.path.startsWith('/api') || r.path.startsWith('/r/'));
  const staticFiles = routes.filter(r => r.type === 'STATIC');

  console.log('=== BUILD ROUTE PARSER SUMMARY ===');
  console.log(`Total Routes: ${routes.length} (${uiPages.length} UI Pages, ${apiRoutes.length} API Routes, ${staticFiles.length} Static)`);
  console.log(`Saved HEAD route snapshot to: ${currentSnapshotFile}`);

  if (fs.existsSync(baselineSnapshotFile)) {
    const baselineRoutes = JSON.parse(fs.readFileSync(baselineSnapshotFile, 'utf8'));
    const baseMap = new Map(baselineRoutes.map(r => [r.path, r.type]));
    const headMap = new Map(routes.map(r => [r.path, r.type]));

    const added = routes.filter(r => !baseMap.has(r.path));
    const removed = baselineRoutes.filter(r => !headMap.has(r.path));
    const typeChanged = routes.filter(r => baseMap.has(r.path) && baseMap.get(r.path) !== r.type);

    console.log(`\n=== ROUTE DIFF VS BASELINE ===`);
    console.log(`Added Routes (${added.length}):`);
    added.forEach(r => console.log(`  + [${r.type}] ${r.path}`));
    console.log(`Removed Routes (${removed.length}):`);
    removed.forEach(r => console.log(`  - [${r.type}] ${r.path}`));
    console.log(`Type Changed Routes (${typeChanged.length}):`);
    typeChanged.forEach(r => console.log(`  * ${r.path}: ${baseMap.get(r.path)} -> ${r.type}`));
  }

  return routes;
}

if (process.argv[1] && process.argv[1].endsWith('extract-build-routes.mjs')) {
  recordAndDiffBuildRoutes();
}
