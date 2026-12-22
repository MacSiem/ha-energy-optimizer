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
const layoutProvenance = { path: layoutPath, version: '1.0.4', sha256: digest(layoutRaw) };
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

// 4.1.2 (V8): the served file holds every shared block once and is minified.
//
// 1. Blocks the three cards vendor at their outer scope (format, Build1, dashboard
//    placement, card options) are byte-identical; the optimizer copy runs at the
//    bundle's top level, so the insights and email copies are left out, as the
//    card layout block already was. tests/v412-bundle-size.test.cjs proves the
//    blocks only use their own names, globals or other shared blocks.
// 2. The tariff block is declared inside each card's _getTariffHostV3(). Its
//    declarations are byte-identical, so they are written once as a top-level
//    factory that the method calls; every card instance still gets its own
//    closures, as before. Only the two closing statements (they name the card
//    kind) stay in each card.
// 3. The result (readable bundle) is minified with the pinned esbuild. The header
//    with the release version literal and the vendored Chart.js are kept byte for byte.
// The result is one self-contained file on purpose: with "filename" and
// "content_in_root" in hacs.json HACS downloads only ha-energy-optimizer.js, so a
// second file next to it would be missing after an update.
const OUTER_BLOCKS = ['HA_FORMAT_UI', 'HA_ENERGY_BUILD1_V53', 'HA_DASHBOARD_PLACEMENT_V53', 'HA_ENERGY_CARD_OPTIONS_V5'];
const blockOf = (source, name) => {
  const start = source.indexOf(`// ${name}_START`), end = source.indexOf(`// ${name}_END`);
  if (start < 0 || end < start || source.indexOf(`// ${name}_START`, start + 1) >= 0) throw new Error(`Block ${name} must appear once`);
  const stop = source.indexOf('\n', end) + 1;
  return { start, end: stop, text: source.slice(start, stop) };
};
for (const name of OUTER_BLOCKS) {
  const texts = sources.slice(0, 3).map(source => blockOf(source, name).text);
  if (texts[1] !== texts[0] || texts[2] !== texts[0]) throw new Error(`Shared block ${name} differs between the cards`);
}
const TARIFF_TAIL = /\nthis\._tariffHostController = createTariffHostV3\(\{ card: this, kind: '(optimizer|insights|email)', [^\n]*\nthis\._installTariffConsumerV3\(\);\n\/\/ HA_TARIFF_V3_END\n$/;
const tariffParts = source => {
  const block = blockOf(source, 'HA_TARIFF_V3');
  const open = block.text.indexOf('\n') + 1, tail = block.text.match(TARIFF_TAIL);
  if (!tail) throw new Error('Tariff block must end with the card host statements');
  return { ...block, head: block.text.slice(0, open), declarations: block.text.slice(open, tail.index + 1), tail: block.text.slice(tail.index + 1) };
};
const tariff = sources.slice(0, 3).map(tariffParts);
if (tariff[1].declarations !== tariff[0].declarations || tariff[2].declarations !== tariff[0].declarations) throw new Error('Tariff declarations differ between the cards');
const declared = [...tariff[0].declarations.matchAll(/^(?:async )?function (\w+)\(/gm)].map(match => match[1]);
const tailNames = [...new Set(tariff.flatMap(part => declared.filter(name => new RegExp(`\\b${name}\\b`).test(part.tail))))];
if (!tailNames.length) throw new Error('Tariff host statements use no tariff declarations');
const TARIFF_SCOPE = 'haEnergyTariffScopeV3';
if (sources.some(source => source.includes(TARIFF_SCOPE))) throw new Error(`${TARIFF_SCOPE} is reserved for the bundle`);
const tariffScope = `// HA_TARIFF_V3_SCOPE_START: the tariff declarations of the three cards, called once per card instance\n`
  + `function ${TARIFF_SCOPE}() {\n'use strict';\n${tariff[0].declarations}return { ${tailNames.join(', ')} };\n}\n// HA_TARIFF_V3_SCOPE_END\n`;
const useTariffScope = (source, part) => source.slice(0, part.start) + part.head
  + `const { ${tailNames.join(', ')} } = ${TARIFF_SCOPE}();\n` + part.tail + source.slice(part.end);
// 4.1.3: Build1 already declares the schedule and mail preview factories at the bundle's
// top level, from the same shared file, so the e-mail card's second copy is left out.
const SCHEDULES_BLOCK = `// BEGIN vendored ha-tools-email-schedules factory\n${inline}// END vendored ha-tools-email-schedules factory\n`;
const functionsOf = text => text.split(/^(?=function \w+\()/m).filter(part => part.startsWith('function ')).map(part => part.slice(0, part.lastIndexOf('\n}') + 2));
const build1Text = blockOf(sources[0], 'HA_ENERGY_BUILD1_V53').text;
if (!functionsOf(inline).length || !functionsOf(inline).every(text => build1Text.includes(`${text}\n`)))
  throw new Error('Build1 must declare the same e-mail schedule factories as shared/ha-tools-email-schedules.js');
const withoutSchedules = source => {
  if (source.split(SCHEDULES_BLOCK).length !== 2) throw new Error('The e-mail source must carry the schedule factories once');
  return source.replace(SCHEDULES_BLOCK, () => '');
};
const withoutOuterBlocks = source => OUTER_BLOCKS.reduce((text, name) => { const block = blockOf(text, name); return text.slice(0, block.start) + text.slice(block.end); }, source);
const HEADER = /^(\/\/ HA Energy Optimizer Bundle v\S+\n(?:\/\/[^\n]*\n)*)(const HA_ENERGY_OPTIMIZER_VERSION = \(\(\) => \{ const VERSION = '[0-9]+\.[0-9]+\.[0-9]+'; return VERSION; \}\)\(\);\n)/;
const header = sources[0].match(HEADER);
if (!header) throw new Error('The optimizer source must start with the banner and the version literal');
const optimizerBody = useTariffScope(sources[0], tariff[0]).slice(header[0].length);
const cards = [optimizerBody + tariffScope,
  withoutOuterBlocks(withoutLayout(useTariffScope(sources[1], tariffParts(sources[1])))),
  withoutSchedules(withoutOuterBlocks(withoutLayout(useTariffScope(sources[2], tariffParts(sources[2])))))].join('');
// Readable form of the served file: one strict script, as Home Assistant runs a module.
const readable = `${header[1]}'use strict';\n${header[2]}${cards}${sources[3]}`;
const esbuildVersion = require('esbuild/package.json').version;
if (!manifest.minifier || manifest.minifier.name !== 'esbuild' || manifest.minifier.version !== esbuildVersion)
  throw new Error(`generated-sources.json minifier must name the installed esbuild ${esbuildVersion}; run npm ci`);
const minified = require('esbuild').transformSync(`'use strict';\n${cards}`, { minify: true, legalComments: 'inline', charset: 'utf8' }).code;
if (!minified.startsWith('"use strict";')) throw new Error('Minified code lost its strict directive');
const shipped = `${header[1]}'use strict';\n${header[2]}${minified.slice('"use strict";'.length).replace(/^\n/, '')}${minified.endsWith('\n') ? '' : '\n'}${sources[3]}`;
module.exports = { readable, shipped, legacy: bundle };
const artifact = path.join(root, 'ha-energy-optimizer.js');
if (require.main === module) {
  if (process.argv.includes('--write')) fs.writeFileSync(artifact, shipped);
  else if (fs.readFileSync(artifact, 'utf8') !== shipped) throw new Error('Bundle does not match canonical component sources; run node scripts/build-bundle.cjs --write');
}
