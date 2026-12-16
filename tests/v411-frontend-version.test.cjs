'use strict';
// The frontend publish check reads a plugin's version from every
// `const VERSION = 'x.y.z'` literal in the served asset and rejects the asset
// when they disagree. Vendored modules must therefore not declare their own
// `VERSION` constant (card layout 1.0.3 calls it LAYOUT_VERSION). Same pattern
// as the check, kept here because CI has no access to the release scripts.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const FRONTEND_VERSION=/const VERSION = ['"]([0-9]+\.[0-9]+\.[0-9]+)['"]/g;

test('the served asset declares exactly one frontend version, the release version',()=>{
 const hacs=JSON.parse(fs.readFileSync(path.join(root,'hacs.json'),'utf8'));
 assert.equal(hacs.filename,'ha-energy-optimizer.js');assert.equal(hacs.content_in_root,true);
 const source=fs.readFileSync(path.join(root,hacs.filename),'utf8');
 const found=[...source.matchAll(FRONTEND_VERSION)].map(m=>m[1]);
 assert.equal(found.length,1,`one VERSION literal, found ${JSON.stringify(found)}`);
 // The same release is named by the bundle banner and the newest changelog entry.
 const release=found[0];
 assert.equal(source.match(/^\/\/ HA Energy Optimizer Bundle v(\S+)$/m)[1],release);
 assert.equal(fs.readFileSync(path.join(root,'CHANGELOG.md'),'utf8').match(/^## (\d+\.\d+\.\d+) /m)[1],release);
 // The literal lives in its own scope: no global VERSION that could meet another plugin's.
 assert.match(source,/^const HA_ENERGY_OPTIMIZER_VERSION = \(\(\) => \{ const VERSION = '[0-9.]+'; return VERSION; \}\)\(\);$/m);
 // The source the bundle is built from carries the same literal once.
 assert.equal([...fs.readFileSync(path.join(root,'src/optimizer.js'),'utf8').matchAll(FRONTEND_VERSION)].length,1);
 for(const other of ['src/energy-insights.js','src/energy-email.js'])
  assert.equal([...fs.readFileSync(path.join(root,other),'utf8').matchAll(FRONTEND_VERSION)].length,0,other);
});

test('the vendored card layout keeps its version under a different name',()=>{
 // Readable form of the minified asset (4.1.2); the minified asset itself is checked above.
 const card=require('./helpers/readable-bundle.cjs')();
 const blocks=card.split('// HA_CARD_LAYOUT_START\n').slice(1).map(part=>part.split('\n// HA_CARD_LAYOUT_END')[0]);
 assert.ok(blocks.length>=1);
 for(const block of blocks){
  assert.equal([...block.matchAll(FRONTEND_VERSION)].length,0);
  assert.match(block,/^  const LAYOUT_VERSION = '\d+\.\d+\.\d+';$/m);
 }
});
