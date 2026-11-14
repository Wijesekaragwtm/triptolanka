import fs from 'node:fs';

const files = [
  'README.md',
  'scripts/capture-baseline.js',
  'scripts/generate-commit-test-progression.mjs',
  'scripts/inspect-production-schema.sql',
  'scripts/pre-deploy-check.mjs',
  'scripts/seed-mock-data.mjs',
  'scripts/verify-staging-postgres.mjs',
  'src/app/auth/sign-in/layout.tsx',
  'src/app/auth/sign-up/layout.tsx',
  'src/lib/bookings/admin-bookings-service.ts',
  'src/lib/security/password-policy.ts'
];

for (const file of files) {
  if (!fs.existsSync(file)) continue;
  let text = fs.readFileSync(file, 'utf8');
  let orig = text;

  text = text.replace(/pearlians\.lk/g, 'triptolanka.lk');
  text = text.replace(/pearlians\.demo/g, 'triptolanka.demo');
  text = text.replace(/staging-test\.pearlians\.com/g, 'staging-test.triptolanka.lk');
  text = text.replace(/pearlians\.com/g, 'triptolanka.lk');
  text = text.replace(/dev_session_hmac_secret_32bytes_pearlians!/g, 'dev_session_hmac_secret_32bytes_triptolanka!');
  text = text.replace(/PEARLIANS TEST SUITE/g, 'TRIPTOLANKA TEST SUITE');
  text = text.replace(/PEARLIANS READ-ONLY/g, 'TRIPTOLANKA READ-ONLY');
  text = text.replace(/PEARLIANS PRE-DEPLOY/g, 'TRIPTOLANKA PRE-DEPLOY');
  text = text.replace(/PEARLIANS REAL POSTGRESQL/g, 'TRIPTOLANKA REAL POSTGRESQL');
  text = text.replace(/PEARLIANS DMC ERP/g, 'TRIPTOLANKA DMC ERP');
  text = text.replace(/Pearlians V2/g, 'TripToLanka V2');
  text = text.replace(/pearlians-prod/g, 'triptolanka-prod');
  text = text.replace(/pearlians-luxury-safaris-api/g, 'triptolanka-api');
  text = text.replace(/Pearlians Sri Lanka/g, 'TripToLanka Sri Lanka');
  text = text.replace(/Pearlians account/g, 'TripToLanka account');
  text = text.replace(/Pearlians guest/g, 'TripToLanka guest');
  text = text.replace(/Pearlians-Initiated/g, 'TripToLanka-Initiated');
  text = text.replace(/Pearlians Force Majeure/g, 'TripToLanka Force Majeure');
  text = text.replace(/"pearlians2026"/g, '"triptolanka2026"');

  if (text !== orig) {
    fs.writeFileSync(file, text, 'utf8');
    console.log('Sanitized: ' + file);
  }
}
