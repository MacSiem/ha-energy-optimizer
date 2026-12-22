const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { createHash } = require('node:crypto');
const { buildSync } = require('esbuild');

// Chart.js is vendored as src/chart-vendor.js, the last bundle source. The served
// file is built from the sources (scripts/build-bundle.cjs) and keeps this part byte
// for byte, so this script writes and checks the source, not the served file.
// After --write, run node scripts/build-bundle.cjs --write.
//
// Since 4.1.3 only the parts of the pinned chart.js that the card draws with are
// built in: the hourly bar chart, its two axes, the legend switch and the tooltip.
// Another chart type or plugin has to be added to PARTS first.
const PARTS = ['BarController', 'BarElement', 'CategoryScale', 'LinearScale', 'Legend', 'Tooltip'];
const root = join(__dirname, '..');
const target = join(root, 'src/chart-vendor.js');
const version = JSON.parse(readFileSync(join(root, 'node_modules/chart.js/package.json'), 'utf8')).version;
if (version !== JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).devDependencies['chart.js'])
  throw new Error('Installed chart.js differs from the pinned version; run npm ci');
const chart = buildSync({
  stdin: { contents: `import { Chart, ${PARTS.join(', ')} } from 'chart.js';\nChart.register(${PARTS.join(', ')});\nexport { Chart };\n`, resolveDir: root },
  bundle: true, minify: true, write: false, format: 'iife', globalName: 'chartModule', charset: 'utf8', legalComments: 'inline', target: 'es2022',
}).outputFiles[0].text.trim();
const source = `/* HA_ENERGY_CHART_VENDOR_START: generated from chart.js ${version} */\n` +
  'const HA_ENERGY_CHART = (() => {\n' +
  chart + '\n' +
  '  return chartModule.Chart;\n' +
  '})();\n';

if (process.argv.includes('--write')) {
  writeFileSync(target, source);
  const manifestPath = join(root, 'generated-sources.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  manifest.sources.find(entry => entry.path === 'src/chart-vendor.js').sha256 = createHash('sha256').update(source).digest('hex');
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
} else if (readFileSync(target, 'utf8') !== source) {
  console.error(`Vendored Chart.js differs from pinned chart.js ${version}; run npm run build:chart`);
  process.exitCode = 1;
}
