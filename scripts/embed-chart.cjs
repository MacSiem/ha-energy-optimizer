const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { createHash } = require('node:crypto');

// Chart.js is vendored as src/chart-vendor.js, the last bundle source. Since 4.1.2
// the served file is built from the sources (scripts/build-bundle.cjs) and keeps
// this part byte for byte, so this script writes and checks the source, not the
// served file. After --write, run node scripts/build-bundle.cjs --write.
const root = join(__dirname, '..');
const target = join(root, 'src/chart-vendor.js');
const vendor = join(root, 'node_modules/chart.js/dist/chart.umd.min.js');
const chart = readFileSync(vendor, 'utf8').trim();
const source = '/* HA_ENERGY_CHART_VENDOR_START: generated from chart.js 4.5.1 */\n' +
  'const HA_ENERGY_CHART = (() => {\n' +
  '  const module = { exports: {} };\n' +
  '  const exports = module.exports;\n' +
  chart + '\n' +
  '  return module.exports.Chart || module.exports;\n' +
  '})();\n';

if (process.argv.includes('--write')) {
  writeFileSync(target, source);
  const manifestPath = join(root, 'generated-sources.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  manifest.sources.find(entry => entry.path === 'src/chart-vendor.js').sha256 = createHash('sha256').update(source).digest('hex');
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
} else if (readFileSync(target, 'utf8') !== source) {
  console.error('Vendored Chart.js differs from pinned chart.js 4.5.1; run npm run build:chart');
  process.exitCode = 1;
}
