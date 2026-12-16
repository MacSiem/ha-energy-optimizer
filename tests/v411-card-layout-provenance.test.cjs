'use strict';
// DB1 card layout module: a byte copy of ha-tools-shared, vendored into each card
// source between markers with its source hash on a provenance line, and shipped
// once in the bundle (the optimizer source runs at the bundle's top level).
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.join(__dirname,'..');
// ha-tools-shared d057bff: card layout 1.0.3 (1.0.2 behaviour; its version constant is LAYOUT_VERSION so the
// asset keeps one frontend VERSION).
// 4.1.2: plus the name title of the button/tile variants (goes to ha-tools-shared 1.0.4).
const SHARED_SHA='45e4c96468c05c4225e7baae58ec27b3c5b5a34ce98ee563c569f4849acfed14';
const sha=value=>crypto.createHash('sha256').update(value).digest('hex');
const BLOCK=/^\/\/ Provenance: ha-tools-shared shared\/ha-tools-card-layout\.js (\S+) SHA256 ([0-9a-f]{64})\n\/\/ HA_CARD_LAYOUT_START\n([\s\S]*?)\n\/\/ HA_CARD_LAYOUT_END$/gm;
// ha-energy-optimizer.js is minified (4.1.2); its readable form keeps the markers.
const read=file=>file==='ha-energy-optimizer.js'?require('./helpers/readable-bundle.cjs')():fs.readFileSync(path.join(root,file),'utf8');
const inline=()=>read('shared/ha-tools-card-layout.js').split('// Node tests use the canonical factory;')[0].trimEnd();

test('shared/ha-tools-card-layout.js is the pinned ha-tools-shared 1.0.3 copy, recorded in the manifest',()=>{
 assert.equal(sha(fs.readFileSync(path.join(root,'shared/ha-tools-card-layout.js'))),SHARED_SHA);
 assert.deepEqual(JSON.parse(read('generated-sources.json')).sharedCardLayout,{path:'shared/ha-tools-card-layout.js',version:'1.0.3',sha256:SHARED_SHA});
});

test('each card source and the bundle hold exactly one layout block, identical to the shared source',()=>{
 for(const file of ['src/optimizer.js','src/energy-insights.js','src/energy-email.js','ha-energy-optimizer.js']){
  const blocks=[...read(file).matchAll(BLOCK)];
  assert.equal(blocks.length,1,file);
  assert.equal(blocks[0][1],'1.0.3',file);
  assert.equal(blocks[0][2],SHARED_SHA,file);
  assert.equal(blocks[0][3],inline(),file);
 }
 assert.equal(read('ha-energy-optimizer.js').split('function createCardLayoutV1(').length,2);
});

test('the vendored module is 1.0.3 with dialog behaviour revision 2',()=>{
 const block=read('ha-energy-optimizer.js').split('// HA_CARD_LAYOUT_START\n')[1].split('\n// HA_CARD_LAYOUT_END')[0];
 assert.match(block,/^  const LAYOUT_VERSION = '1\.0\.3';$/m);
 assert.match(block,/^    VERSION:LAYOUT_VERSION, /m,'the VERSION export stays');
 assert.match(block,/^  const DIALOG_REVISION = 2;$/m);
 for(const name of ['showTitle','displayNameFor','returnTarget','tabTrapTarget'])assert.match(block,new RegExp('\\b'+name+'\\b'));
});
