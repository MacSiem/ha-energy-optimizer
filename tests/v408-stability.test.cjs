'use strict';
// 4.0.8 regressions: editor power sensor, theme reads, refresh flicker,
// narrow layout CSS and card-picker registration, on the shipped bundle.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {JSDOM,VirtualConsole}=require('jsdom'),{readFileSync}=require('node:fs'),path=require('node:path');
const bundle=readFileSync(path.join(__dirname,'../ha-energy-optimizer.js'),'utf8');
// CSS text checks read the readable bundle the shipped file is minified from.
const readable=require('./helpers/readable-bundle.cjs')();
const fixture=JSON.parse(readFileSync(path.join(__dirname,'fixtures/build1/golden-energy-2026-10-17.json'),'utf8')).model;
const tick=async()=>{for(let i=0;i<200;i++)await Promise.resolve();};

function windowWith(before){
 const dom=new JSDOM('<body></body>',{url:'http://localhost/',pretendToBeVisual:true,runScripts:'outside-only',virtualConsole:new VirtualConsole()}),w=dom.window;
 w.structuredClone=structuredClone;w.ResizeObserver=class{observe(){} disconnect(){} unobserve(){}};w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
 w.HTMLCanvasElement.prototype.getContext=()=>null;w.fetch=()=>{throw Error('network forbidden');};
 before?.(w);w.eval(bundle);
 let styleReads=0;const original=w.getComputedStyle.bind(w);w.getComputedStyle=(...args)=>{styleReads++;return original(...args);};
 return {dom,w,styleReads:()=>styleReads};
}
function hassFor({admin=true,language='en',hold,legacy=false}={}){
 let listener;const calls=[];
 const caps={status:'ready',revision:1,energy_model_schema:'ha_tools.energy_report/1',capabilities:{energy_analysis:{visible:true,read:true},energy_tariff:{visible:true,read:true,execute:false},energy_reports:{visible:true,read:true,execute:false}}};
 const connection={connected:true,subscribeMessage:async(fn,q)=>{if(q.type.endsWith('subscribe_analysis_updates'))listener=fn;return()=>{};},subscribeEvents:async()=>()=>{},addEventListener(){},removeEventListener(){}};
 const hass={language,locale:{language,time_format:'24'},themes:{themes:{},darkMode:false},config:{time_zone:'Europe/Warsaw',currency:'PLN'},user:{id:'fixture',is_admin:admin,is_active:true},states:{},connected:true,connection,
  callService(){throw Error('write forbidden');},callApi:async()=>[],
  callWS:async q=>{calls.push(q);if(legacy&&q.type.startsWith('ha_tools_email/'))throw {code:'unknown_command'};if(q.type.endsWith('feature_capabilities')){if(hold.caps)await hold.caps;return structuredClone(caps);}
   if(q.type.endsWith('/energy_report')&&q.representation==='model')return structuredClone(fixture);
   if(q.type.endsWith('/get_tariff'))return {profile:{schema:0},revision:0};if(q.type==='energy/get_prefs')return null;if(q.type==='energy/info')return {cost_sensors:{}};throw {code:'unknown_command'};}};
 return {hass,calls,signal:()=>listener?.({})};
}
function mount(name,config={},options={}){
 const env=windowWith(options.before),hold={};
 const h=hassFor({...options,hold});
 const card=env.w.document.createElement(name);card.setConfig({show_support:false,show_help:false,...config});env.w.document.body.append(card);card.hass=h.hass;
 return {...env,...h,card,hold,close:()=>{card.remove();env.dom.window.close();}};
}
const withStates=(hass,extra)=>({...hass,states:{...hass.states,...extra}});

for(const name of ['ha-energy-optimizer','ha-energy-insights','ha-energy-email'])test(`${name}: a background server update keeps the current view instead of a loading placeholder`,async()=>{
 const f=mount(name);try{
  await tick();const root=f.card.shadowRoot;
  const panel=root.querySelector('[data-build1-content]');assert.ok(panel,'modern view mounted');
  assert.equal(panel.querySelector('.skeleton'),null);
  const section=panel.querySelector('[data-energy-build1-section]');assert.ok(section);
  const tab=panel.querySelector('[data-energy-build1="section"][aria-current="page"]')||panel.querySelector('[data-energy-build1="section"]');tab.focus();
  let release;f.hold.caps=new Promise(r=>release=r);const reads=f.calls.length;
  f.signal();await tick();
  assert.equal(panel.querySelector('.skeleton'),null,'no spinner while revalidating');
  assert.equal(panel.querySelector('[data-energy-build1-section]'),section,'unchanged markup is not rewritten');
  assert.equal(root.activeElement,tab);
  f.hold.caps=null;release();await tick();
  assert.ok(f.calls.length>reads,'the update was actually re-read');
  assert.equal(panel.querySelector('.skeleton'),null);
  assert.equal(panel.querySelector('[data-energy-build1-section]'),section,'identical model keeps the DOM');
  assert.equal(root.activeElement,tab);
 }finally{f.close();}
});

test('a background update keeps the extra actions row and its focused button',async()=>{
 const f=mount('ha-energy-optimizer');try{
  await tick();const root=f.card.shadowRoot;
  root.querySelector('[data-energy-build1="more"]')?.click();
  if(!f.card._build1OverflowV53){f.card._build1OverflowV53=true;f.card.hass={...f.hass};}
  await tick();
  const extra=root.querySelector('[data-build1-extra]');const button=extra.querySelector('button');assert.ok(button,'overflow actions shown');
  button.focus();let release;f.hold.caps=new Promise(r=>release=r);f.signal();await tick();
  assert.equal(extra.querySelector('button'),button);assert.equal(root.activeElement,button);
  f.hold.caps=null;release();await tick();
  assert.equal(extra.querySelector('button'),button);assert.equal(root.activeElement,button);
 }finally{f.close();}
});

test('revoked analysis during a background update drops the kept model',async()=>{
 const f=mount('ha-energy-optimizer');try{
  await tick();assert.ok(f.card._build1ClientV53.state().model);
  f.hass.callWS=(original=>async q=>{if(q.type.endsWith('feature_capabilities'))return {status:'ready',revision:2,energy_model_schema:'ha_tools.energy_report/1',capabilities:{energy_analysis:{visible:true,read:false},energy_tariff:{visible:true,read:false},energy_reports:{visible:true,read:false}}};return original(q);})(f.hass.callWS);
  f.signal();await tick();
  assert.equal(f.card._build1ClientV53.state().model,null);
 }finally{f.close();}
});

for(const [name,config] of [['ha-energy-optimizer',{}],['ha-energy-insights',{}],['ha-energy-email',{}],['ha-energy-optimizer',{variant:'compact'}],['ha-energy-insights',{variant:'tile'}]])
 test(`${name} ${config.variant||'full'}: state pushes do not read computed theme styles; a new themes object does`,async()=>{
  const f=mount(name,config);try{
   await tick();
   let hass=f.hass;const before=f.styleReads();
   for(let i=0;i<5;i++){hass=withStates(hass,{[`sensor.noise_${i}`]:{entity_id:`sensor.noise_${i}`,state:String(i),attributes:{}}});f.card.hass=hass;await tick();}
   assert.equal(f.styleReads()-before,0,'ordinary hass pushes must not call getComputedStyle');
   hass={...hass,themes:{themes:{},darkMode:true}};f.card.hass=hass;await tick();
   assert.ok(f.styleReads()>before,'a themes change is detected');
   const after=f.styleReads();f.card.remove();f.w.document.body.append(f.card);await tick();
   assert.ok(f.styleReads()>after,'reconnection recomputes the theme');
  }finally{f.close();}
 });

test('compact and tile surfaces ignore unrelated entity updates but follow language changes',async()=>{
 for(const variant of ['compact','tile'])for(const name of ['ha-energy-optimizer','ha-energy-email']){
  const f=mount(name,{variant});try{
   // 4.1.1: the tile is the shared module's surface, the compact keeps its 4.0 surface.
   const selector=variant==='tile'?'.hat-l[data-variant=tile]':'[data-energy-simple]';
   await tick();const surface=f.card.shadowRoot.querySelector(selector);assert.ok(surface);
   const original=f.card._render;let renders=0;f.card._render=function(...args){renders++;return original.apply(this,args);};
   let hass=f.hass;for(let i=0;i<4;i++){hass=withStates(hass,{[`sensor.other_${i}`]:{state:'1',attributes:{}}});f.card.hass=hass;}
   await tick();
   assert.equal(renders,0,`${name} ${variant}: unrelated states do not repaint`);
   assert.equal(f.card.shadowRoot.querySelector(selector),surface);
   f.card.hass={...hass,language:'pl',locale:{language:'pl',time_format:'24'}};await tick();
   assert.ok(renders>0,'language change repaints');
  }finally{f.close();}
 }
});

test('Optimizer editor offers live power sensors, saves power_entity and survives hass pushes',async()=>{
 const env=windowWith();try{
  const {w}=env;const editor=w.customElements.get('ha-energy-optimizer').getConfigElement();
  const states={'sensor.house_power':{state:'420',attributes:{unit_of_measurement:'W',friendly_name:'House power'}},'sensor.grid_kw':{state:'1.2',attributes:{unit_of_measurement:'kW'}},'sensor.energy':{state:'10',attributes:{unit_of_measurement:'kWh'}}};
  const hass={language:'en',locale:{language:'en'},config:{currency:'EUR'},states};
  editor.setConfig({type:'custom:ha-energy-optimizer',title:'Energy',keep:{me:true}});w.document.body.append(editor);editor.hass=hass;
  const events=[];w.document.body.addEventListener('config-changed',event=>{events.push(JSON.parse(JSON.stringify(event.detail.config)));editor.setConfig(event.detail.config);});
  const root=editor.shadowRoot,select=root.getElementById('cf_power_entity');
  assert.ok(select,'power_entity field present');
  assert.equal(root.querySelector('label[for="cf_power_entity"]').textContent,'Live power sensor');
  assert.deepEqual([...select.options].map(o=>o.value),['','sensor.grid_kw','sensor.house_power']);
  select.value='sensor.house_power';select.dispatchEvent(new w.Event('change',{bubbles:true}));
  assert.equal(events.at(-1).power_entity,'sensor.house_power');assert.deepEqual(events.at(-1).keep,{me:true});
  assert.equal(root.getElementById('cf_power_entity'),select);assert.equal(select.value,'sensor.house_power');
  // A draft in another field and its focus survive ordinary state pushes.
  const title=root.getElementById('cf_title');title.focus();title.value='Draft';
  let renders=0;const original=editor._render;editor._render=function(...args){renders++;return original.apply(this,args);};
  for(let i=0;i<3;i++)editor.hass={...hass,states:{...states,'sensor.house_power':{...states['sensor.house_power'],state:String(500+i)}}};
  assert.equal(renders,0,'hass pushes do not redraw the editor');
  assert.equal(root.activeElement,title);assert.equal(title.value,'Draft');
  editor.hass={...hass,language:'pl',locale:{language:'pl'}};
  assert.equal(renders,1,'a language change redraws once');
  assert.equal(root.querySelector('label[for="cf_power_entity"]').textContent,'Czujnik mocy chwilowej');
  assert.match(select.options[0].textContent,/Brak/);
  select.value='';select.dispatchEvent(new w.Event('change',{bubbles:true}));
  assert.equal(Object.hasOwn(events.at(-1),'power_entity'),false,'None removes the key');
  editor.setConfig({type:'custom:ha-energy-optimizer',power_entity:'sensor.missing'});
  assert.equal(select.value,'sensor.missing','an unavailable configured sensor stays visible');
  // 4.1.2: a sensor that no longer exists is named as such; one in another unit stays "unavailable or not in W/kW".
  assert.match(select.selectedOptions[0].textContent,/^sensor\.missing — nie znaleziono \(przemianowany lub usunięty\?\)$/);
  editor.setConfig({type:'custom:ha-energy-optimizer',power_entity:'sensor.energy'});
  assert.equal(select.value,'sensor.energy');assert.match(select.selectedOptions[0].textContent,/niedostępny lub nie w W\/kW/);
 }finally{env.dom.window.close();}
});

for(const name of ['ha-energy-insights','ha-energy-email'])test(`${name} editor does not redraw on ordinary hass pushes`,()=>{
 const env=windowWith();try{
  const {w}=env;const editor=w.customElements.get(name).getConfigElement();editor.setConfig({type:'custom:'+name});w.document.body.append(editor);
  const hass={language:'en',locale:{language:'en'},config:{currency:'EUR'},states:{}};editor.hass=hass;
  let renders=0;const original=editor._render;editor._render=function(...args){renders++;return original.apply(this,args);};
  editor.hass={...hass,states:{'sensor.x':{state:'1',attributes:{}}}};editor.hass={...hass};
  assert.equal(renders,0);
  editor.hass={...hass,language:'pl',locale:{language:'pl'}};assert.equal(renders,1);
 }finally{env.dom.window.close();}
});

test('Insights background refresh keeps measured content and restores scroll positions',()=>{
 const env=windowWith();try{
  const {w}=env;const store=new WeakMap();
  for(const key of ['scrollTop','scrollLeft'])Object.defineProperty(w.Element.prototype,key,{configurable:true,get(){return store.get(this)?.[key]||0;},set(v){store.set(this,{...store.get(this),[key]:v});}});
  const card=w.document.createElement('ha-energy-insights');
  card.shadowRoot.innerHTML='<div class="panel-body"><p id="kept">measured</p></div>';
  card._data={sensors:[]};card._loading=true;card._updateLoadingState();
  assert.ok(card.shadowRoot.getElementById('kept'),'existing data stays during a refresh');
  card._data=null;card._updateLoadingState();
  assert.equal(card.shadowRoot.getElementById('kept'),null,'first read still shows loading');
  assert.equal(card._showLoadingV408(),true);card._data={};assert.equal(card._showLoadingV408(),false);
  // Same-tab repaint restores the panel scroller synchronously.
  card._loading=false;card._domBuilt=true;card._activeTab='tips';card._hass={language:'en',locale:{language:'en'},config:{time_zone:'UTC'},states:{}};
  card._updateContent();const body=card.shadowRoot.querySelector('.panel-body');body.scrollTop=240;
  card._updateContent();assert.equal(body.scrollTop,240);
 }finally{env.dom.window.close();}
});

test('Optimizer redraws charts without replaying the entrance animation',()=>{
 const env=windowWith();try{
  const card=env.w.document.createElement('ha-energy-optimizer');
  const first=card._applyChartTheme({options:{plugins:{legend:{}},scales:{}}});assert.equal(first.options.animation,undefined);
  const second=card._applyChartTheme({options:{plugins:{legend:{}},scales:{}}});assert.equal(second.options.animation,false);
 }finally{env.dom.window.close();}
});

test('Optimizer legacy card skips a full repaint when nothing it shows has changed',async()=>{
 const f=mount('ha-energy-optimizer',{},{legacy:true});try{
  await tick();const card=f.card;
  assert.ok(card.shadowRoot.querySelector('.card-container'),'legacy card rendered');
  card.shadowRoot.innerHTML='<div class="card-container">legacy</div>';
  card._firstHassRender=true;card._currentTab='patterns';card._lastRenderTime=0;card._lastStateHash=card._presentationStateHashV85();card._lastStatsFetch=Date.now();
  let renders=0;card._render=()=>{renders++;};
  card.hass={...f.hass};
  assert.equal(renders,0);
  card._lastRenderTime=0;card.hass=withStates(f.hass,{'sun.sun':{state:'below_horizon',attributes:{}}});
  assert.equal(renders,1,'a shown change still repaints');
 }finally{f.close();}
});

test('card picker registration tolerates foreign entries and stays unique; descriptions match the cards',()=>{
 const env=windowWith(w=>{w.customCards=[null,undefined,{type:'other-card'}];});try{
  const {w}=env;w.eval(bundle);
  const types=w.customCards.filter(Boolean).map(c=>c.type);
  for(const type of ['ha-energy-optimizer','ha-energy-insights','ha-energy-email'])assert.equal(types.filter(t=>t===type).length,1,type);
  const by=Object.fromEntries(w.customCards.filter(Boolean).map(c=>[c.type,c.description]));
  assert.doesNotMatch(by['ha-energy-optimizer'],/schedules/);assert.match(by['ha-energy-optimizer'],/Energy Dashboard/);
  assert.doesNotMatch(by['ha-energy-email'],/Auto-discovers/);assert.match(by['ha-energy-email'],/HA Tools Email/);
 }finally{env.dom.window.close();}
});

test('narrow layout: prose breaks between words, actions wrap and pills stay whole',()=>{
 // Remaining 'anywhere' is limited to code, IDs and timestamps (JSON, YAML, schedule IDs, ISO bounds)
 // and the card layout notice, which names entity IDs.
 for(const match of readable.matchAll(/overflow-wrap:\s*anywhere/g)){
  const context=readable.slice(Math.max(0,match.index-90),match.index+match[0].length+40);
  assert.match(context,/JSON\.stringify\(p|\.power-setup pre|legacy-schedule-ids|data\.period\?\.start|white-space:normal;overflow-wrap:anywhere;min-inline-size:0\}/,`unexpected anywhere on prose: ${context}`);
 }
 assert.doesNotMatch(readable,/word-break:\s*break-all/);
 const css=readable.match(/const BUILD1_STYLES_V53=`([\s\S]*?)`;/)[1];
 assert.match(css,/\.build1\{[^}]*overflow-wrap:break-word/);
 assert.match(css,/\.build1 button\{[^}]*white-space:normal;overflow-wrap:break-word/);
 assert.match(css,/\.build1 \.seg2 button\{[^}]*white-space:nowrap;flex:0 0 auto/);
 assert.match(css,/\.build1 \.txt\{flex:1 1 160px;min-width:0\}/);
 assert.match(css,/\.build1 \.list \.it\{display:flex;flex-wrap:wrap/);
 assert.match(css,/\.build1 \.list \.it>\.status\{white-space:nowrap;flex:0 0 auto\}/);
 assert.match(css,/@container\(max-width:520px\)\{[^`]*\.build1 \.hat-acts>button,\.build1 \.preview-controls>button\{flex:1 1 140px\}/);
 assert.match(readable,/\[data-energy-simple\] button,\[data-energy-back\]\{[^}]*max-width:100%;overflow-wrap:break-word/);
});
