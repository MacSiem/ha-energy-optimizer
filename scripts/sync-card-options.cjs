'use strict';
const fs=require('node:fs'),crypto=require('node:crypto');
const path=require('node:path'),root=path.resolve(__dirname,'..');
const helper=fs.readFileSync(path.join(root,'shared/ha-tools-energy-card-options.js'),'utf8').trimEnd();
const placement=fs.readFileSync(path.join(root,'shared/ha-tools-dashboard-placement.js'),'utf8').trimEnd();
// DB1 card layout: byte copy of ha-tools-shared shared/ha-tools-card-layout.js; never edited here.
const LAYOUT_VERSION='1.0.3';
// ha-tools-shared d057bff (shared-manifest.json) plus the EO 4.1.2 name title (the full name in the
// title of a cut-off button/tile name). That change goes to ha-tools-shared 1.0.4 at the next shared
// release; until then this local copy is pinned here. A different copy fails before anything is written.
const LAYOUT_SHA256='45e4c96468c05c4225e7baae58ec27b3c5b5a34ce98ee563c569f4849acfed14';
const layoutRaw=fs.readFileSync(path.join(root,'shared/ha-tools-card-layout.js'));
const layoutInline=layoutRaw.toString('utf8').split('// Node tests use the canonical factory;')[0].trimEnd();
const manifestPath=path.join(root,'generated-sources.json'),manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8'));
const digest=value=>crypto.createHash('sha256').update(value).digest('hex');
if(digest(layoutRaw)!==LAYOUT_SHA256)throw new Error('Card layout is not the pinned ha-tools-shared copy');
const placementBlock=`// HA_DASHBOARD_PLACEMENT_V53_START\n${placement}\n// HA_DASHBOARD_PLACEMENT_V53_END`;
const layoutBlock=`// Provenance: ha-tools-shared shared/ha-tools-card-layout.js ${LAYOUT_VERSION} SHA256 ${digest(layoutRaw)}\n// HA_CARD_LAYOUT_START\n${layoutInline}\n// HA_CARD_LAYOUT_END\n`;
const optionsBlock=`// HA_ENERGY_CARD_OPTIONS_V5_START\n${helper}\n// HA_ENERGY_CARD_OPTIONS_V5_END`;
for(const source of manifest.sources.filter(row=>/src\/(optimizer|energy-insights|energy-email)\.js/.test(row.path))){
  const full=path.join(root,source.path),text=fs.readFileSync(full,'utf8');
  if(!text.includes('// HA_ENERGY_CARD_OPTIONS_V5_START'))throw new Error('Missing options consumer '+source.path);
  const existing=[...text.matchAll(/\/\/ HA_DASHBOARD_PLACEMENT_V53_START\n[\s\S]*?\/\/ HA_DASHBOARD_PLACEMENT_V53_END\n?/g)];
  if(existing.length>1)throw new Error('Duplicate placement consumer '+source.path);
  // Both factories share the card class's outer scope, outside tariff-constructor runtime.
  // The layout module precedes placement and options in the same outer card scope.
  const clean=text.replace(/\/\/ HA_DASHBOARD_PLACEMENT_V53_START\n[\s\S]*?\/\/ HA_DASHBOARD_PLACEMENT_V53_END\n?/g,'')
    .replace(/(?:\/\/ Provenance: ha-tools-shared shared\/ha-tools-card-layout\.js [^\n]*\n)?\/\/ HA_CARD_LAYOUT_START\n[\s\S]*?\/\/ HA_CARD_LAYOUT_END\n?/g,'');
  const next=clean.replace(/\/\/ HA_ENERGY_CARD_OPTIONS_V5_START\n[\s\S]*?\/\/ HA_ENERGY_CARD_OPTIONS_V5_END/,()=>layoutBlock+placementBlock+'\n'+optionsBlock);
  if(process.argv.includes('--write')){fs.writeFileSync(full,next);source.sha256=digest(next);}
  else if(text!==next)throw new Error('Card options/placement parity '+source.path);
}
const entry={path:'shared/ha-tools-energy-card-options.js',sha256:digest(helper+'\n')};
const placementEntry={path:'shared/ha-tools-dashboard-placement.js',sha256:digest(placement+'\n')};
const layoutEntry={path:'shared/ha-tools-card-layout.js',version:LAYOUT_VERSION,sha256:digest(layoutRaw)};
if(process.argv.includes('--write')){
  manifest.sharedCardOptions=entry;manifest.sharedDashboardPlacement=placementEntry;manifest.sharedCardLayout=layoutEntry;
  fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');
}else{
  if(JSON.stringify(manifest.sharedCardOptions)!==JSON.stringify(entry))throw new Error('Card options provenance mismatch');
  if(JSON.stringify(manifest.sharedDashboardPlacement)!==JSON.stringify(placementEntry))throw new Error('Placement provenance mismatch');
  if(JSON.stringify(manifest.sharedCardLayout)!==JSON.stringify(layoutEntry))throw new Error('Card layout provenance mismatch');
}
