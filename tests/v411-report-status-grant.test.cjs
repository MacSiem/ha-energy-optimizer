'use strict';
// 4.1.1: an account that is not an administrator reads its grant (feature_capabilities) first and
// asks for the report status only with visible+read on the report feature. Without that grant the
// status is never requested and the Energy Email cards show a calm read-only state.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {createTariffGuardV3}=require('../shared/ha-tools-tariff-guard.js');
const {createReportStatusV53}=require('../shared/ha-tools-report-status.js');
const {frozenWindow,readyHass}=require('./helpers/no-variant-render.cjs');
const bundle=fs.readFileSync(path.join(__dirname,'../ha-energy-optimizer.js'),'utf8');
const clone=x=>JSON.parse(JSON.stringify(x));
const tick=async(n=12)=>{for(let i=0;i<n;i++)await new Promise(resolve=>setImmediate(resolve));};
const facts=()=>({schema:1,purpose:'energy_report',generated_at:'2026-10-19T08:00:00+00:00',schedule_state:'enabled',next_report_at:'2026-10-20T05:00:00+00:00',history_state:'ready',last_attempt:{timestamp:'2026-10-19T07:30:00+00:00',outcome:'accepted_by_smtp',recipient_count:1}});
const STATUS='ha_tools_email/get_report_status',CAPS='ha_tools_email/feature_capabilities';

// The driver on its own: admin flag and the answer to feature_capabilities are the inputs.
function driver({admin=false,grant,capsError=null,purpose='energy_report'}){
 const calls=[],connection=new EventTarget();connection.connected=true;
 connection.subscribeMessage=async()=>()=>{};
 const feature=purpose==='energy_report'?'energy_reports':'log_reports';
 const card={isConnected:true,preview:false,_hass:{user:{id:'u',is_admin:admin,is_active:true,groups:[]},connected:true,connection,config:{time_zone:'Europe/Warsaw'},
  callWS:async request=>{calls.push(clone(request));
   if(request.type===CAPS){if(capsError)throw capsError;return {status:'ready',revision:0,capabilities:{[feature]:grant}};}
   if(request.type===STATUS)return {...facts(),purpose};
   throw Error('unexpected '+request.type);}}};
 const guard=createTariffGuardV3({getHass:()=>card._hass,getContext:()=>null,browser:null,timeoutMs:1000});
 const c=createReportStatusV53({card,guard,purpose,isActive:()=>true});
 return {c,calls,close(){c.stop();guard.dispose();}};
}
const count=(f,type)=>f.calls.filter(q=>q.type===type).length;

test('household with the default projection (no report read): the grant is read, the status never',async()=>{
 const f=driver({grant:{visible:false,read:false,execute:false}});try{
  f.c.update();await tick();const s=f.c.state();await tick();
  assert.equal(count(f,CAPS),1);assert.equal(count(f,STATUS),0);assert.equal(f.c.state().status,'not_permitted');assert.equal(f.c.state().snapshot,null);
 }finally{f.close();}
});
test('household that sees the report feature but may not read it gets no status read either',async()=>{
 const f=driver({grant:{visible:true,read:false,execute:false}});try{f.c.update();await tick();assert.equal(count(f,STATUS),0);assert.equal(f.c.state().status,'not_permitted');}finally{f.close();}
});
test('household with a read grant: one grant read, one status read',async()=>{
 const f=driver({grant:{visible:true,read:true,execute:false}});try{
  f.c.update();await tick();f.c.state();await tick();
  assert.equal(count(f,CAPS),1);assert.equal(count(f,STATUS),1);assert.equal(f.c.state().status,'ready');assert.equal(f.c.state().snapshot.last_attempt.outcome,'accepted_by_smtp');
 }finally{f.close();}
});
test('the log digest purpose reads its own feature grant',async()=>{
 const f=driver({purpose:'log_digest',grant:{visible:true,read:false,execute:false}});try{f.c.update();await tick();assert.equal(count(f,STATUS),0);assert.equal(f.c.state().status,'not_permitted');}finally{f.close();}
});
test('administrator: the status as before, no grant read',async()=>{
 const f=driver({admin:true,grant:{visible:false,read:false,execute:false}});try{
  f.c.update();await tick();f.c.state();await tick();
  assert.equal(count(f,CAPS),0);assert.equal(count(f,STATUS),1);assert.equal(f.c.state().status,'ready');
 }finally{f.close();}
});
test('a backend without feature_capabilities behaves as 4.1.0: the status read decides, nothing throws',async()=>{
 const f=driver({capsError:{code:'unknown_command'},grant:null});try{
  f.c.update();await tick();f.c.state();await tick();
  assert.equal(count(f,CAPS),1);assert.equal(count(f,STATUS),1);assert.equal(f.c.state().status,'ready');
 }finally{f.close();}
});
test('a refused grant read is a denied state without a status read',async()=>{
 const f=driver({capsError:{code:'unauthorized'},grant:null});try{f.c.update();await tick();assert.equal(count(f,STATUS),0);assert.equal(f.c.state().status,'denied');}finally{f.close();}
});

// The cards: household, default projection (energy_reports read false, as readyHass gives it).
const tickP=async(n=300)=>{for(let i=0;i<n;i++)await Promise.resolve();};
const settle=async()=>{for(let i=0;i<8;i++){await tickP();await new Promise(r=>setTimeout(r,5));}};
async function mount(config,{admin=false,reportsRead=false,entities=true}={}){
 const {dom,w}=frozenWindow(bundle),{hass}=readyHass({admin,language:'pl'}),requests=[],errors=[];
 if(!entities){hass.entities={};hass.states={};}
 const callWS=hass.callWS;
 hass.callWS=q=>{requests.push(q.type);
  if(q.type===CAPS&&reportsRead)return callWS(q).then(r=>{r.capabilities.energy_reports={visible:true,read:true,execute:false};return r;});
  return callWS(q);};
 w.addEventListener('error',e=>errors.push(String(e.message)));
 const card=w.document.createElement('ha-energy-email');card.setConfig({type:'custom:ha-energy-email',...config});w.document.body.append(card);card.hass=hass;await settle();
 const text=()=>[...card.shadowRoot.children].filter(n=>n.localName!=='style').map(n=>n.textContent).join(' ').replace(/\s+/g,' ');
 return {w,card,requests,errors,text,close(){card.remove();dom.window.close();}};
}
const quiet=f=>{assert.equal(f.requests.filter(t=>t===STATUS).length,0,'no get_report_status');assert.equal(f.card.shadowRoot.querySelector('hui-error-card'),null);assert.deepEqual(f.errors,[]);assert.doesNotMatch(f.text(),/Błąd|Error|unavailable/);};
for(const variant of ['button','tile','compact',undefined])for(const entities of [true,false])test(`Energy Email ${variant||'full'}${entities?'':' without entities'}, household without the report grant: no status read, calm state, no error`,async()=>{
 const f=await mount(variant?{variant}:{},{entities});try{
  quiet(f);
  // With the HA Tools Email entities the card shows their facts (4.1.0 source); without them it says where reports live.
  if(!entities&&variant==='compact')assert.match(f.text(),/Raporty dostępne dla administratora/);
  // 4.1.2: the tile line has about 90 px at 360 px; the full sentence is in the title and the spoken label.
  if(!entities&&variant==='tile'){assert.match(f.text(),/Tylko admin/);assert.doesNotMatch(f.text(),/Raporty dostępne/);const open=f.card.shadowRoot.querySelector('[data-hat-open]');assert.match(open.getAttribute('title'),/Raporty dostępne dla administratora/);assert.match(open.getAttribute('aria-label'),/Raporty dostępne dla administratora/);}
  if(!entities)assert.doesNotMatch(f.text(),/Następny \d/);
 }finally{f.close();}
});
test('Energy Email compact, household with a read grant: one status read',async()=>{
 const f=await mount({variant:'compact'},{reportsRead:true,entities:false});try{assert.equal(f.requests.filter(t=>t===STATUS).length,1);}finally{f.close();}
});
test('Energy Email compact, administrator: the status is read as before and no grant read is made for it',async()=>{
 const f=await mount({variant:'compact'},{admin:true,entities:false});try{assert.equal(f.requests.filter(t=>t===STATUS).length,1);}finally{f.close();}
});
test('Energy Email button and tile keep the report date whole on a narrow surface: the word before it is its own droppable part',async()=>{
 for(const variant of ['button','tile']){
  const f=await mount({variant});try{
   const value=f.card.shadowRoot.querySelector('.hat-l-value'),long=value.querySelector('[data-energy-long]');
   assert.ok(long,`${variant}: the leading word is a droppable part`);assert.equal(long.textContent,'Następny ');
   const kept=value.cloneNode(true);kept.querySelectorAll('[data-energy-rest]').forEach(n=>n.remove());
   assert.match(kept.textContent,/\d{1,2} [a-zżźćńółęąś]+\.? \d{2}:\d{2}/i,`${variant}: the date and clock stay whole`);
   const css=[...f.card.shadowRoot.querySelectorAll('style')].map(n=>n.textContent).join('\n');
   assert.match(css,/@container \(max-width:279px\)\{\.hat-l:is\(\[data-variant=tile\],\[data-variant=button\]\) \[data-energy-long\]\{display:none\}\}/);
  }finally{f.close();}
 }
});
