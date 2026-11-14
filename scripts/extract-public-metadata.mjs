import fs from 'node:fs';

const publicMetadataFiles = [
  { path: 'src/app/layout.tsx', name: '/' },
  { path: 'src/app/plan/layout.tsx', name: '/plan' },
  { path: 'src/app/packages/layout.tsx', name: '/packages' },
  { path: 'src/app/gallery/layout.tsx', name: '/gallery' },
  { path: 'src/app/policies/layout.tsx', name: '/policies' },
  { path: 'src/app/auth/sign-in/layout.tsx', name: '/auth/sign-in' },
  { path: 'src/app/auth/sign-up/layout.tsx', name: '/auth/sign-up' },
  { path: 'src/app/verify/[ref]/layout.tsx', name: '/verify/[ref]' },
  { path: 'src/app/unavailable/page.tsx', name: '/unavailable' }
];

console.log('=== Public Route Titles and Meta Descriptions ===');
for (const item of publicMetadataFiles) {
  if (!fs.existsSync(item.path)) {
    console.log(`${item.name} (${item.path}): Not found`);
    continue;
  }
  const content = fs.readFileSync(item.path, 'utf8');
  const titleMatch = content.match(/title:\s*["'`]([^"'`]+)["'`]/);
  const descMatch = content.match(/description:\s*["'`]([^"'`]+)["'`]/);
  console.log(`Route: ${item.name}`);
  console.log(`  Title: ${titleMatch ? titleMatch[1] : '(default from layout)'}`);
  console.log(`  Meta Description: ${descMatch ? descMatch[1] : '(default from layout)'}`);
}
