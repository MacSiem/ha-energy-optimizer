'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'generated-sources.json'), 'utf8'));
const expected = ['src/optimizer.js', 'src/energy-insights.js', 'src/energy-email.js', 'src/chart-vendor.js'];
if (manifest.schema !== 1 || JSON.stringify(manifest.sources.map(s => s.path)) !== JSON.stringify(expected)) throw new Error('Unexpected bundle source list');
const sources = manifest.sources.map(source => {
  const text = fs.readFileSync(path.join(root, source.path), 'utf8');
  const digest = crypto.createHash('sha256').update(text).digest('hex');
  if (digest !== source.sha256) throw new Error(`Source provenance mismatch: ${source.path}`);
  return text;
});
const sharedPath = 'shared/ha-tools-email-schedules.js';
const shared = fs.readFileSync(path.join(root, sharedPath), 'utf8');
const inline = shared.replace(/^export function /gm, 'function ').trimEnd() + '\n';
const digest = value => crypto.createHash('sha256').update(value).digest('hex');
const provenance = { path: sharedPath, sha256: digest(shared), inlineSha256: digest(inline) };
const matches = [...sources[2].matchAll(/\/\/ BEGIN vendored ha-tools-email-schedules factory\n([\s\S]*?)\/\/ END vendored ha-tools-email-schedules factory/g)];
if (matches.length !== 1 || matches[0][1] !== inline || JSON.stringify(manifest.sharedEmailSchedules) !== JSON.stringify(provenance))
  throw new Error('Schedules factory source/provenance mismatch; run scripts/sync-email-schedules.cjs --write');
const optionsPath = 'shared/ha-tools-energy-card-options.js';
const optionsSource = fs.readFileSync(path.join(root, optionsPath), 'utf8');
const optionsProvenance = { path: optionsPath, sha256: digest(optionsSource) };
if (JSON.stringify(manifest.sharedCardOptions) !== JSON.stringify(optionsProvenance)) throw new Error('Card options provenance mismatch; run scripts/sync-card-options.cjs --write');
for (const source of sources.slice(0, 3)) {
  const embedded = source.match(/\/\/ HA_ENERGY_CARD_OPTIONS_V5_START\n([\s\S]*?)\/\/ HA_ENERGY_CARD_OPTIONS_V5_END/);
  if (!embedded || embedded[1] !== optionsSource) throw new Error('Card options source parity mismatch');
}
const placementPath = 'shared/ha-tools-dashboard-placement.js';
const placementSource = fs.readFileSync(path.join(root, placementPath), 'utf8');
const placementProvenance = { path: placementPath, sha256: digest(placementSource) };
if (JSON.stringify(manifest.sharedDashboardPlacement) !== JSON.stringify(placementProvenance)) throw new Error('Placement provenance mismatch; run scripts/sync-card-options.cjs --write');
for (const source of sources.slice(0, 3)) {
  const matches = [...source.matchAll(/\/\/ HA_DASHBOARD_PLACEMENT_V53_START\n([\s\S]*?)\/\/ HA_DASHBOARD_PLACEMENT_V53_END/g)];
  if (matches.length !== 1 || matches[0][1] !== placementSource) throw new Error('Placement source parity mismatch');
  const end = source.indexOf('// HA_DASHBOARD_PLACEMENT_V53_END') + '// HA_DASHBOARD_PLACEMENT_V53_END'.length;
  const start = source.indexOf('// HA_ENERGY_CARD_OPTIONS_V5_START');
  if (source.slice(end, start) !== '\n') throw new Error('Placement must precede card options in the outer card scope');
}
// DB1 card layout module: a byte copy of ha-tools-shared, vendored once into each card scope with its source hash.
const layoutPath = 'shared/ha-tools-card-layout.js';
const layoutRaw = fs.readFileSync(path.join(root, layoutPath));
const layoutInline = layoutRaw.toString('utf8').split('// Node tests use the canonical factory;')[0].trimEnd();
const layoutProvenance = { path: layoutPath, version: '1.0.0', sha256: digest(layoutRaw) };
if (JSON.stringify(manifest.sharedCardLayout) !== JSON.stringify(layoutProvenance)) throw new Error('Card layout provenance mismatch; run scripts/sync-card-options.cjs --write');
for (const source of sources.slice(0, 3)) {
  const matches = [...source.matchAll(/^\/\/ Provenance: ha-tools-shared shared\/ha-tools-card-layout\.js (\S+) SHA256 ([0-9a-f]{64})\n\/\/ HA_CARD_LAYOUT_START\n([\s\S]*?)\n\/\/ HA_CARD_LAYOUT_END\n\/\/ HA_DASHBOARD_PLACEMENT_V53_START$/gm)];
  if (matches.length !== 1 || matches[0][1] !== layoutProvenance.version || matches[0][2] !== layoutProvenance.sha256 || matches[0][3] !== layoutInline)
    throw new Error('Card layout source parity mismatch; run scripts/sync-card-options.cjs --write');
}
// The shipped bundle holds the layout module once. The optimizer source runs at the
// bundle's top level, so its function declaration is in scope for the insights and
// email IIFEs that follow; their own copies stay in the sources for standalone use.
const layoutBlock = `// Provenance: ha-tools-shared shared/ha-tools-card-layout.js ${layoutProvenance.version} SHA256 ${layoutProvenance.sha256}\n// HA_CARD_LAYOUT_START\n${layoutInline}\n// HA_CARD_LAYOUT_END\n`;
if (!/^\/\/ Provenance: ha-tools-shared shared\/ha-tools-card-layout\.js /m.test(sources[0]) || !sources[0].includes(`\n${layoutBlock}`))
  throw new Error('The optimizer source must carry the top-level card layout block');
const withoutLayout = source => {
  const at = source.indexOf(layoutBlock);
  if (at < 0 || source.indexOf(layoutBlock, at + 1) >= 0) throw new Error('Card layout block must appear once per source');
  return source.slice(0, at) + source.slice(at + layoutBlock.length);
};
const bundle = [sources[0], withoutLayout(sources[1]), withoutLayout(sources[2]), sources[3]].join('');
const bundleBlocks = [...bundle.matchAll(/^\/\/ Provenance: ha-tools-shared shared\/ha-tools-card-layout\.js (\S+) SHA256 ([0-9a-f]{64})\n\/\/ HA_CARD_LAYOUT_START\n([\s\S]*?)\n\/\/ HA_CARD_LAYOUT_END$/gm)];
if (bundleBlocks.length !== 1 || bundleBlocks[0][1] !== layoutProvenance.version || bundleBlocks[0][2] !== layoutProvenance.sha256 || bundleBlocks[0][3] !== layoutInline
  || bundle.split('// HA_CARD_LAYOUT_START').length !== 2 || bundle.split('function createCardLayoutV1(').length !== 2)
  throw new Error('The bundle must hold exactly one card layout block');
const artifact = path.join(root, 'ha-energy-optimizer.js');
if (process.argv.includes('--write')) fs.writeFileSync(artifact, bundle);
else if (fs.readFileSync(artifact, 'utf8') !== bundle) throw new Error('Bundle does not match canonical component sources');
