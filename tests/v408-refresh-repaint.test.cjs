'use strict';
// 4.0.8: the 30 s price/snapshot refresh is stale-while-revalidate. Identical
// backend answers never repaint a mounted card; a changed visible price repaints
// once, and a failed price query is still retried after its back-off.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {JSDOM,VirtualConsole}=require('jsdom'),{readFileSync}=require('node:fs'),path=require('node:path');
const {createEnergyBackendV5}=require('../shared/ha-tools-energy-backend.js');
const {createTariffGuardV3}=require('../shared/ha-tools-tariff-guard.js');
const {createTariffHostV3}=require('../shared/ha-tools-tariff-host.js');
const {createEnergyTariffV3,energyTariffProfileV3}=require('../shared/ha-tools-energy-tariff.js');
const bundle=readFileSync(path.join(__dirname,'../ha-energy-optimizer.js'),'utf8');
const report=JSON.parse(readFileSync(path.join(__dirname,'fixtures/build1/golden-energy-2026-10-17.json'),'utf8')).model;
const profile={schema:1,currency:'CHF',timezone:'UTC',clock:{mode:'civil'},priceBasis:'gross',defaultZone:'a',zones:[{id:'a',energyRate:2,variableRate:0.5,classification:'cheap'}]};
const row=(i=0)=>({from:1792281600000+i*3600000,to:1792285200000+i*3600000,kwh:3});
const tick=()=>new Promise(r=>setImmediate(r));
async function drain(){for(let i=0;i<30;i++)await tick();}
const snapshotReply=(source,revision,current,now)=>({schema:1,generated_at:new Date(now).toISOString(),profile_source:source,tariff_revision:revision,status:'partial',currency:'CHF',
 current:{available:true,zone_class:'cheap',cheap:true,energy_rate:2,variable_rate:0.5,usage_rate:2.5,...current},next_cheap:{status:'unknown',start:null},today:{usage_cost:7.5,energy_cost:6,variable_cost:1.5}});

test('host refresh windows with identical answers do not repaint; a changed price repaints once; failed prices still retry',async t=>{
 t.mock.timers.enable({apis:['setTimeout','Date'],now:1792290000000});
 const card={isConnected:true,_config:{tariff_profile:profile},_hass:{user:{id:'qa'},connection:{connected:true},config:{time_zone:'UTC'}}};
 let current={},failPrices=true;const calls=[];
 card._hass.callWS=async request=>{calls.push(request.type);
  if(request.type.endsWith('energy_snapshot'))return snapshotReply('override',null,current,Date.now());
  if(failPrices)throw {code:'energy_unavailable'};
  return {schema:1,profile_source:'override',tariff_revision:null,results:request.queries.map(q=>createEnergyTariffV3(profile).priceBuckets(q.buckets))};};
 let renders=0;
 const host=createTariffHostV3({card,kind:'optimizer',createModel:createEnergyTariffV3,legacyProfile:energyTariffProfileV3,createSettings:()=>{},createUi:()=>{}});
 // Mirrors the cards: a reprice re-reads the model, re-requests prices and renders.
 card._repriceTariffV3=()=>{host.model().priceBuckets([row()]);renders++;};
 try{
  host.model().priceBuckets([row()]);await drain();
  assert.equal(card._energyPriceStatusV5,'backend_unavailable');
  assert.equal(card._energySnapshotV5.current.usage_rate,2.5);
  const settled=renders;assert.ok(settled>=1,'first answers paint');
  failPrices=false;
  const snapshots=()=>calls.filter(c=>c.endsWith('energy_snapshot')).length,before=snapshots();
  // retryMs (300 s) has not passed: ten refresh windows with identical answers.
  for(let i=0;i<9;i++){t.mock.timers.tick(30000);assert.notEqual(card._energySnapshotV5,null,'last snapshot stays visible while revalidating');await drain();}
  assert.ok(snapshots()-before>=9,'snapshots were really re-read');
  assert.equal(renders,settled,'identical refreshes must not repaint');
  assert.equal(calls.filter(c=>c.endsWith('price_queries')).length,1,'no early price retry');
  // The failed price becomes retryable at 300 s: one nudge, one retry, one repaint of the recovered price.
  t.mock.timers.tick(30000);await drain();
  assert.equal(calls.filter(c=>c.endsWith('price_queries')).length,2,'failed price retried after retryAfter');
  assert.equal(host.model().priceBuckets([row()]).energyCost,6);
  assert.equal(card._energyPriceStatusV5,null);
  const recovered=renders;assert.ok(recovered>settled);
  t.mock.timers.tick(30000);await drain();t.mock.timers.tick(30000);await drain();
  assert.equal(renders,recovered,'recovered prices do not keep repainting');
  current={usage_rate:3.1,zone_class:'expensive',cheap:false};
  t.mock.timers.tick(30000);await drain();
  assert.equal(renders,recovered+1,'a changed visible price repaints exactly once');
  assert.equal(card._energySnapshotV5.current.usage_rate,3.1);
  t.mock.timers.tick(30000);await drain();
  assert.equal(renders,recovered+1);
 }finally{host.guard.dispose();}
});

test('a snapshot failure clears it once and does not repaint on every failing refresh',async t=>{
 t.mock.timers.enable({apis:['setTimeout','Date'],now:1792290000000});
 const calls=[],card={isConnected:true,_hass:{user:{id:'one'},connection:{connected:true},config:{time_zone:'UTC'}},_config:{}};
 let fail=false;card._hass.callWS=async request=>{calls.push(request);if(fail)throw {code:'energy_unavailable'};return snapshotReply('override',null,{},Date.now());};
 const guard=createTariffGuardV3({getHass:()=>card._hass,getContext:()=>card._config,browser:null,timeoutMs:1000});
 let notified=0;const b=createEnergyBackendV5({card,guard,describe:()=>({profile,source:'override',revision:null}),onPrices:()=>notified++,refreshMs:20});
 try{
  b.snapshot();await drain();assert.equal(notified,1);
  fail=true;t.mock.timers.tick(20);await drain();assert.equal(card._energySnapshotV5,null);assert.equal(notified,2,'the loss is shown');
  for(let i=0;i<4;i++){t.mock.timers.tick(20);await drain();}
  assert.ok(calls.length>=6);assert.equal(notified,2,'repeated failures keep the same unavailable view');
  fail=false;t.mock.timers.tick(20);await drain();assert.equal(notified,3);assert.equal(card._energySnapshotV5.today.usage_cost,7.5);
 }finally{guard.dispose();}
});

// Shipped bundle: the refresh timer of each mounted card must not call
// _repriceTariffV3/_render when nothing visible changed.
function mount(name,{legacy=false}={}){
 const dom=new JSDOM('<body></body>',{url:'http://localhost/',pretendToBeVisual:true,runScripts:'outside-only',virtualConsole:new VirtualConsole()}),w=dom.window;
 let now=Date.parse('2026-10-11T12:34:00Z');const NativeDate=w.Date;
 w.Date=class extends NativeDate{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}};
 w.structuredClone=structuredClone;w.ResizeObserver=class{observe(){} disconnect(){} unobserve(){}};w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
 w.HTMLCanvasElement.prototype.getContext=()=>null;w.fetch=()=>{throw Error('network forbidden');};
 // Only the 30 s price refresh is driven manually; every other timer is real.
 const refresh=new Map(),setT=w.setTimeout.bind(w),clearT=w.clearTimeout.bind(w);let id=1e9;
 w.setTimeout=(fn,ms,...a)=>{if(ms===30000){const h=++id;refresh.set(h,fn);return h;}return setT(fn,ms,...a);};
 w.clearTimeout=h=>{if(!refresh.delete(h))clearT(h);};
 w.eval(bundle);
 let current={};const calls=[];
 const caps={status:'ready',revision:1,energy_model_schema:'ha_tools.energy_report/1',capabilities:{energy_analysis:{visible:true,read:true},energy_tariff:{visible:true,read:true,execute:false},energy_reports:{visible:true,read:true,execute:false}}};
 const connection={connected:true,subscribeMessage:async()=>()=>{},subscribeEvents:async()=>()=>{},addEventListener(){},removeEventListener(){}};
 const hass={language:'en',locale:{language:'en',time_format:'24'},themes:{themes:{},darkMode:false},config:{time_zone:'UTC',currency:'CHF'},user:{id:'fixture',is_admin:true,is_active:true},states:{'input_boolean.qa':{entity_id:'input_boolean.qa',state:'off',attributes:{}}},connected:true,connection,
  callService(){throw Error('write forbidden');},callApi:async()=>[],
  callWS:async q=>{calls.push(q.type);
   if(legacy&&q.type.startsWith('ha_tools_email/'))throw {code:'unknown_command'};
   if(q.type.endsWith('feature_capabilities'))return structuredClone(caps);
   if(q.type.endsWith('/energy_report')&&q.representation==='model')return structuredClone(report);
   if(q.type.endsWith('/get_tariff'))return {profile:structuredClone(profile),revision:4,updated_at:null};
   if(q.type.endsWith('/energy_snapshot'))return snapshotReply(q.profile?'override':'shared',q.profile?null:4,current,now);
   if(q.type.endsWith('/energy_price_queries'))return {schema:1,profile_source:q.profile?'override':'shared',tariff_revision:q.profile?null:4,results:q.queries.map(x=>createEnergyTariffV3(profile).priceBuckets(x.buckets))};
   if(q.type==='energy/get_prefs')return null;if(q.type==='energy/info')return {cost_sensors:{}};throw {code:'unknown_command'};}};
 const card=w.document.createElement(name);card.setConfig({show_support:false,show_help:false});w.document.body.append(card);card.hass=hass;
 return {w,card,calls,
  hass,later(ms){now+=ms;},
  advance(){now+=30000;const due=[...refresh.entries()];refresh.clear();for(const [,fn] of due)fn();},
  setCurrent(v){current=v;},
  close(){card.remove();card._tariffHostController?.guard.dispose();dom.window.close();}};
}
for(const name of ['ha-energy-optimizer','ha-energy-insights','ha-energy-email'])test(`${name}: periodic price refresh with unchanged answers does not re-render`,async()=>{
 const f=mount(name);try{
  await drain();await f.card._loadSharedTariffProfile();f.card._getTariffV3();await drain();
  const snapshots=()=>f.calls.filter(c=>c.endsWith('/energy_snapshot')).length;
  assert.ok(snapshots()>=1,'the card reads the household snapshot');
  let reprices=0,renders=0;
  const reprice=f.card._repriceTariffV3,render=f.card._render;
  f.card._repriceTariffV3=function(...a){reprices++;return reprice.apply(this,a);};
  f.card._render=function(...a){renders++;return render.apply(this,a);};
  const before=snapshots();
  for(let i=0;i<4;i++){f.advance();await drain();}
  assert.ok(snapshots()-before>=3,'the refresh really ran');
  assert.equal(reprices,0,'no reprice for identical answers');
  assert.equal(renders,0,'no re-render for identical answers');
  f.setCurrent({usage_rate:3.1,energy_rate:2.6});f.advance();await drain();
  assert.equal(reprices,1,'a changed price reprices once');
  f.advance();await drain();assert.equal(reprices,1);
 }finally{f.close();}
});

// Legacy (no HA Tools Email) Optimizer: the first-paint path must record the
// state hash, or the first unrelated update after the throttle repaints once.
test('ha-energy-optimizer legacy card: the first unrelated state update after mount does not re-render',async()=>{
 const f=mount('ha-energy-optimizer',{legacy:true});try{
  await drain();await drain();
  assert.ok(f.card.shadowRoot.querySelector('.card-container'),'full card rendered');
  let renders=0;const render=f.card._render;f.card._render=function(...a){renders++;return render.apply(this,a);};
  f.later(20000);
  for(const state of ['on','off','on']){f.card.hass={...f.hass,states:{'input_boolean.qa':{entity_id:'input_boolean.qa',state,attributes:{}}}};await drain();f.later(12000);}
  assert.equal(renders,0,'an unrelated toggle keeps the rendered card');
 }finally{f.close();}
});

// Energy Email: every hass update on the Overview tab re-ran _renderTab, which
// rewrote #tab-content even when the page was identical (open sections and
// scroll position inside it were lost). An unchanged overview keeps its nodes;
// a different overview is still written.
test('ha-energy-optimizer-email: live updates with an unchanged overview keep the tab DOM',async()=>{
 const f=mount('ha-energy-optimizer-email',{legacy:true});try{
  await drain();await drain();
  assert.equal(f.card._activeTab,'overview');
  const content=()=>f.card.shadowRoot.querySelector('#tab-content');
  f.card._renderTab();await drain();
  const first=content().firstElementChild;assert.ok(first,'overview rendered');
  for(let i=0;i<5;i++){f.card._updateLiveData();await drain();}
  assert.equal(content().firstElementChild,first,'identical overview keeps its DOM');
  const before=f.card._tabOverview();
  f.card._overviewPeriod=f.card._overviewPeriod==='week'?'month':'week';
  assert.notEqual(f.card._tabOverview(),before,'fixture: another period renders differently');
  f.card._updateLiveData();await drain();
  assert.notEqual(content().firstElementChild,first,'a changed overview is written');
  const second=content().firstElementChild;
  f.card._renderTab(true);assert.notEqual(content().firstElementChild,second,'a full render always rewrites');
 }finally{f.close();}
});

