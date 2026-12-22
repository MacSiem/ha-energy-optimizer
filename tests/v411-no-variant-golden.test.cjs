'use strict';
// A card configured without `variant` (the earlier layout, including legacy
// `compact: true`) renders exactly as Energy Optimizer 4.1.0. The golden file was
// written from the released 4.1.0 bundle by tests/helpers/no-variant-render.cjs
// with a stopped clock; the version string is the only part replaced.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const golden=require('./fixtures/no-variant-render-4.1.0.json');
const {renderNoVariant}=require('./helpers/no-variant-render.cjs');
// 4.1.2 kit fixes that change only styles of the 4.1.0 render, each named; nothing else may differ.
const FIXES=[
 // Round 7: the header separates the tariff from its name ("Taryfa: brak danych").
 ['<div class="s">Tariff G12 · ','<div class="s">Tariff: G12 · '],
 ['<div class="s">Taryfa G12 · ','<div class="s">Taryfa: G12 · '],
 ['<div class="s">Taryfa Brak danych · ','<div class="s">Taryfa: brak danych · '],
 // D5: at 520 px or less the date arrows and the date stay in one row.
 ['.build1 .nav{flex-wrap:wrap}','.build1 .nav{flex-wrap:nowrap;flex:1 1 100%}.build1 .nav>button{flex:0 0 auto}.build1 .nav b{flex:1 1 auto;text-align:center;overflow-wrap:break-word}'],
 // D4: the dashboard footer has the card's horizontal padding.
 ['[data-energy-dashboard-footer]{margin-block-start:12px;padding:8px 0;','[data-energy-dashboard-footer]{margin-block-start:12px;padding:8px 16px 16px;'],
 // D4: report buttons use the tool's button style instead of the native one.
 ['[data-build1-reports-host] fieldset{min-width:0;margin:12px 0}</style>','[data-build1-reports-host] fieldset{min-width:0;margin:12px 0}[data-build1-reports-host] button{color:var(--primary-text-color,#111827);border:1px solid var(--divider-color,#e5e7eb);background:var(--secondary-background-color,#f3f4f6);border-radius:999px;padding:6px 16px;margin:4px 8px 4px 0;cursor:pointer;white-space:normal;overflow-wrap:break-word}[data-build1-reports-host] button:disabled{opacity:.5;cursor:not-allowed}[data-build1-reports-host] button:focus-visible{outline:2px solid var(--primary-color,#03a9f4);outline-offset:2px}</style>'],
 // D4: the report actions under Reports have the card's horizontal padding.
 ['<style>[data-build1-reports-host] label{','<style>[data-build1-reports-host]{padding:0 16px}[data-build1-reports-host] label{'],
 // Section tabs keep their natural width; 12 px gap at 400 px or less (EN 360).
 ['.build1 .preview-controls>button{flex:1 1 140px}} </style>','.build1 .preview-controls>button{flex:1 1 140px}} @container(max-width:400px){.build1 .tabs2{gap:8px}} [data-build1-extra]{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:0 16px}[data-build1-extra]:empty{display:none}[data-build1-extra]>p{flex:1 1 100%;margin:8px 0 0}[data-build1-extra] button{font:inherit;color:var(--primary-text-color,#111827);border:1px solid var(--divider-color,#e5e7eb);background:var(--secondary-background-color,#f3f4f6);border-radius:999px;padding:6px 16px;min-height:44px;font-size:14px;max-width:100%;margin:4px 0;cursor:pointer;white-space:normal;overflow-wrap:break-word}[data-build1-extra] button:focus-visible{outline:2px solid var(--primary-color,#03a9f4);outline-offset:2px} </style>'],
 ['.build1 .tabs2 button{background:none;border:0;border-radius:0;padding:10px 0;white-space:nowrap;color:var(--hat-text-2)}','.build1 .tabs2 button{background:none;border:0;border-radius:0;padding:10px 0;white-space:nowrap;color:var(--hat-text-2);flex:0 0 auto;max-width:none}'],
 // 4.1.3: styles of the hint a long read shows; only the style sheet grows.
 ['.build1 .skeleton{min-height:420px;background:var(--hat-chip);padding:16px;border-radius:12px}','.build1 .skeleton{min-height:420px;background:var(--hat-chip);padding:16px;border-radius:12px}.build1 .skeleton .wait{visibility:hidden;animation:build1-wait 0s linear 6s forwards}.build1 .skeleton .wait p{margin:8px 0 12px}.build1 .skeleton .wait i{display:block;height:4px;border-radius:999px;background:linear-gradient(90deg,transparent,var(--hat-primary),transparent) 0 0/40% 100% no-repeat var(--hat-border);animation:build1-progress 1.8s ease-in-out infinite}@keyframes build1-wait{to{visibility:visible}}@keyframes build1-progress{from{background-position:-70% 0}to{background-position:170% 0}}@media (prefers-reduced-motion:reduce){.build1 .skeleton .wait i{animation:none;background-position:50% 0}}'],
 // 4.1.3: plain wording; a list says "Loading…" until it has been read.
 ['Zone classification unavailable','No information which zone is cheap'],['Brak klasyfikacji stref','Brak informacji, która strefa jest tania'],
 ['N/A is not zero','Missing data is not zero'],['N/A nie oznacza zera','Brak danych nie oznacza zera'],
 ['view only. N/A means unavailable data. Hour','view only. Hour'],['tylko widok. N/A oznacza brak danych. Limit','tylko widok. Limit'],
 // The fixture's schedule read fails; the list now says so.
 ['No schedules supplied.','This list could not be loaded.'],['Nie dostarczono harmonogramów.','Nie udało się wczytać tej listy.'],
 ['No delivery history supplied.','This list could not be loaded.'],['Nie dostarczono historii wysyłek.','Nie udało się wczytać tej listy.'],
 ...['cost','zone','next'].map(k=>[`<dd data-${k}="">N/A</dd>`,`<dd data-${k}="">No data</dd>`]),
];
const polish=(html,name)=>name.endsWith('Polish')?html.replace(/(<dd data-(?:cost|zone|next)="">)No data</g,'$1Brak danych<'):html;
const fixed=html=>FIXES.reduce((text,[from,to])=>text.split(from).join(to),html);

test('cards without variant render byte for byte as 4.1.0 (DOM, grid and card size)',async()=>{
 const now=await renderNoVariant(path.join(__dirname,'../ha-energy-optimizer.js'));
 assert.deepEqual(now.map(r=>r.name),golden.map(r=>r.name));
 for(const [i,expected] of golden.entries()){
  assert.deepEqual(now[i].grid,expected.grid,expected.name);
  assert.equal(now[i].size,expected.size,expected.name);
  assert.equal(now[i].html,polish(fixed(expected.html),expected.name),expected.name);
 }
 // Every fix is used: the golden still holds each 4.1.0 original.
 for(const [from] of FIXES)assert.ok(golden.some(row=>row.html.includes(from)),from);
});
