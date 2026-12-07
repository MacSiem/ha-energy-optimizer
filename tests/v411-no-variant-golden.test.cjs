'use strict';
// A card configured without `variant` (the earlier layout, including legacy
// `compact: true`) renders exactly as Energy Optimizer 4.1.0. The golden file was
// written from the released 4.1.0 bundle by tests/helpers/no-variant-render.cjs
// with a stopped clock; the version string is the only part replaced.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const golden=require('./fixtures/no-variant-render-4.1.0.json');
const {renderNoVariant}=require('./helpers/no-variant-render.cjs');

test('cards without variant render byte for byte as 4.1.0 (DOM, grid and card size)',async()=>{
 const now=await renderNoVariant(path.join(__dirname,'../ha-energy-optimizer.js'));
 assert.deepEqual(now.map(r=>r.name),golden.map(r=>r.name));
 for(const [i,expected] of golden.entries()){
  assert.deepEqual(now[i].grid,expected.grid,expected.name);
  assert.equal(now[i].size,expected.size,expected.name);
  assert.equal(now[i].html,expected.html,expected.name);
 }
});
