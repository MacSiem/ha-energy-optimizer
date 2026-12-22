'use strict';
// 4.1.2 (V8): the served file holds every shared block once and is minified with the
// pinned esbuild. These checks prove the build is reproducible, that leaving the
// duplicate copies out cannot change which code a name refers to, and that every
// card instance still gets its own tariff closures.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const acorn=require('acorn'),eslintScope=require('eslint-scope');
const {JSDOM}=require('jsdom');
const root=path.join(__dirname,'..');
const build=require('../scripts/build-bundle.cjs');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const shipped=read('ha-energy-optimizer.js');
const SOURCES=['src/optimizer.js','src/energy-insights.js','src/energy-email.js'];
const SHARED=['HA_FORMAT_UI','HA_ENERGY_BUILD1_V53','HA_DASHBOARD_PLACEMENT_V53','HA_ENERGY_CARD_OPTIONS_V5','HA_CARD_LAYOUT'];
const analyze=text=>{
 const ast=acorn.parse(text,{ecmaVersion:'latest',sourceType:'script',ranges:true});
 return eslintScope.analyze(ast,{ecmaVersion:2022,sourceType:'script'});
};
const span=(text,name)=>{const start=text.indexOf(`// ${name}_START`),end=text.indexOf(`// ${name}_END`);assert.ok(start>=0&&end>start,name);return [start,end];};

test('the committed file is the minified build of the sources, byte for byte',()=>{
 assert.equal(shipped,build.shipped,'run node scripts/build-bundle.cjs --write');
 assert.equal(JSON.parse(read('generated-sources.json')).minifier.version,require('esbuild/package.json').version);
 assert.equal(JSON.parse(read('package.json')).devDependencies.esbuild,require('esbuild/package.json').version,'esbuild is pinned exactly');
 // Banner, strict directive and the one release literal stay readable; Chart.js stays byte for byte.
 assert.match(shipped,/^\/\/ HA Energy Optimizer Bundle v(\d+\.\d+\.\d+)\n(?:\/\/[^\n]*\n)*'use strict';\nconst HA_ENERGY_OPTIMIZER_VERSION = \(\(\) => \{ const VERSION = '\1'; return VERSION; \}\)\(\);\n/);
 assert.equal([...shipped.matchAll(/\bVERSION\s*=\s*['"]/g)].length,1,'one VERSION literal for the frontend publish check');
 assert.ok(shipped.endsWith(read('src/chart-vendor.js')));
});

test('the served file is less than half of 4.1.1 and smaller than 4.1.2 (1 082 606 bytes raw, 329 770 gzip)',()=>{
 const raw=Buffer.byteLength(shipped),gzip=zlib.gzipSync(shipped,{level:9}).length;
 assert.ok(raw<1030000,`raw ${raw}`);
 assert.ok(gzip<315000,`gzip ${gzip}`);
 assert.ok(Buffer.byteLength(build.readable)<1450000,'readable bundle holds each shared block once');
});

test('each shared block appears once in the bundle, the tariff declarations once as a factory',()=>{
 for(const name of SHARED)assert.equal(build.readable.split(`// ${name}_START`).length,2,name);
 for(const fn of ['createFormatUi','createCardLayoutV1','createDashboardPlacementV53','createEnergyCardOptionsV5','installEnergyBuild1HostV53','createTariffHostV3','createEnergyTariffV3','createTariffSettingsV3','createUiV3','createTariffGuardV3'])
  assert.equal(build.readable.split(`function ${fn}(`).length,2,fn);
 assert.equal(build.readable.split('function haEnergyTariffScopeV3(').length,2);
 // Each card's _getTariffHostV3 keeps its own closing statements (its kind) and calls the factory.
 for(const kind of ['optimizer','insights','email'])
  assert.match(build.readable,new RegExp(`const \\{ [^}]+ \\} = haEnergyTariffScopeV3\\(\\);\\nthis\\._tariffHostController = createTariffHostV3\\(\\{ card: this, kind: '${kind}'`));
});

test('the shared blocks only use their own names, globals and other shared blocks, so one copy serves all cards',()=>{
 // Names that the shared blocks declare and that are reachable from the bundle's top level.
 const sharedNames=new Set();
 const optimizer=read('src/optimizer.js'),optimizerScope=analyze(optimizer);
 for(const name of SHARED){const [start,end]=span(optimizer,name);for(const v of optimizerScope.globalScope.variables)if(v.defs.some(d=>d.name.range[0]>=start&&d.name.range[1]<=end))sharedNames.add(v.name);}
 assert.ok(sharedNames.has('createFormatUi')&&sharedNames.has('createCardLayoutV1'));
 for(const file of SOURCES){
  const text=read(file),manager=analyze(text);
  for(const name of [...SHARED,'HA_TARIFF_V3']){
   const [start,end]=span(text,name),inside=d=>d.name.range[0]>=start&&d.name.range[1]<=end;
   for(const scope of manager.scopes)for(const ref of scope.references){
    const at=ref.identifier.range[0];
    if(at<start||at>end||!ref.resolved||ref.resolved.scope.type==='global')continue;
    const v=ref.resolved;
    if(v.defs.every(inside))continue;
    // Outside the block only another shared block (resolved at the bundle's top level once they are left out).
    assert.ok(sharedNames.has(v.name),`${file} ${name} uses ${v.name} from its card scope`);
    // Email vendors the schedule factories twice; both copies are the same text.
    if(v.defs.length>1)assert.equal(new Set(v.defs.map(d=>text.slice(...d.node.range))).size,1,`${file} ${v.name}`);
   }
  }
  // Top-level statements of the blocks hold no state shared between cards (functions and one CSS string only).
  if(file==='src/optimizer.js')continue;
  for(const name of SHARED.filter(n=>n!=='HA_CARD_LAYOUT')){
   const [start,end]=span(text,name);
   const body=acorn.parse(`(function(){${text.slice(text.indexOf('\n',start)+1,end)}\n})`,{ecmaVersion:'latest'}).body[0].expression.body.body;
   for(const node of body)assert.ok(node.type==='FunctionDeclaration'
    ||node.type==='VariableDeclaration'&&node.kind==='const'&&node.declarations.every(d=>d.init?.type==='TemplateLiteral'&&!d.init.expressions.length)
    ||node.type==='ExpressionStatement'&&node.expression.type==='AssignmentExpression'&&node.expression.left.object?.name==='createFormatUi',`${file} ${name}: ${node.type}`);
  }
 }
});

test('leaving the copies out adds no unresolved name to the bundle',()=>{
 const unresolved=text=>{
  const manager=analyze(text),declared=new Set(manager.globalScope.variables.map(v=>v.name));
  return new Set(manager.globalScope.through.map(r=>r.identifier.name).filter(name=>!declared.has(name)));
 };
 const before=unresolved(build.legacy);
 for(const [label,text] of [['readable',build.readable],['shipped',shipped]]){
  const after=unresolved(text);
  assert.deepEqual([...after].filter(name=>!before.has(name)),[],label);
 }
});

test('every card instance still gets its own tariff closures',async()=>{
 const dom=new JSDOM('<!doctype html><body></body>',{runScripts:'dangerously',url:'http://localhost/'});
 try{
  // The strict bundle keeps its top-level names to itself (as the module Home Assistant loads does).
  const w=dom.window;w.eval(shipped);
  assert.equal(typeof w.haEnergyTariffScopeV3,'undefined');
  const hosts=[];
  for(const tag of ['ha-energy-optimizer','ha-energy-optimizer','ha-energy-insights','ha-energy-email']){
   const card=w.document.createElement(tag);card._hass={user:{id:'u',is_admin:true},connection:{connected:true},config:{time_zone:'UTC',currency:'EUR'},states:{},callWS:async()=>({})};
   hosts.push(card._getTariffHostV3());assert.equal(card._getTariffHostV3(),hosts.at(-1),'cached per instance');
  }
  assert.equal(new Set(hosts).size,4);
  assert.equal(new Set(hosts.map(host=>host.guard)).size,4,'each card has its own guard');
  for(const host of hosts)host.guard?.dispose?.();
 }finally{dom.window.close();}
});
