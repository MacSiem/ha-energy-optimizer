'use strict';
// 4.1.0 shared card layout on the shipped bundle: sizes, the button summary,
// household read-only data, the editor form, the full-card dialog and escaping.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {JSDOM,VirtualConsole}=require('jsdom'),{readFileSync}=require('node:fs'),path=require('node:path');
const bundle=readFileSync(path.join(__dirname,'../ha-energy-optimizer.js'),'utf8');
const tick=async()=>{for(let i=0;i<200;i++)await Promise.resolve();};
const CARDS=['ha-energy-optimizer','ha-energy-insights','ha-energy-email'];

function env(){
 const dom=new JSDOM('<body></body>',{url:'http://localhost/lovelace/energia',pretendToBeVisual:true,runScripts:'outside-only',virtualConsole:new VirtualConsole()}),w=dom.window;
 w.structuredClone=structuredClone;w.ResizeObserver=class{observe(){} disconnect(){} unobserve(){}};
 w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
 w.HTMLCanvasElement.prototype.getContext=()=>null;w.fetch=()=>{throw Error('network forbidden');};
 w.HTMLDialogElement.prototype.showModal??=function(){this.setAttribute('open','');};
 w.HTMLDialogElement.prototype.close??=function(){this.removeAttribute('open');};
 w.eval(bundle);
 return {dom,w};
}
const future=new Date(Date.now()+3*3600000).toISOString();
// HA Tools Email sensors as the registry exposes them to every signed-in user.
function toolEntities({expensive=false,label='Dzienna',kwh='12.4',cost='48.0'}={}){
 const rows=[
  ['sensor.ha_tools_energy_today','energy_today',kwh,{unit_of_measurement:'kWh'}],
  ['sensor.ha_tools_energy_today_cost','energy_today_cost',cost,{unit_of_measurement:'PLN'}],
  ['sensor.ha_tools_energy_zone','energy_zone',expensive?'expensive':'cheap',{label,classification:expensive?'expensive':'cheap'}],
  ['sensor.ha_tools_energy_next_cheap','energy_next_cheap',future,{}],
  ['binary_sensor.ha_tools_reports_problem','reports_problem','off',{}],
  ['sensor.ha_tools_report_next','email_next_report',future,{},'dev-report'],
  ['sensor.ha_tools_report_result','email_result','accepted_by_smtp',{},'dev-report'],
  ['sensor.ha_tools_report_last','email_last_attempt',new Date(Date.now()-3600000).toISOString(),{},'dev-report'],
  ['sensor.ha_tools_digest_next','email_next_report',new Date(Date.now()+60000).toISOString(),{},'dev-digest'],
  ['sensor.ha_tools_digest_errors','email_errors_24h','0',{},'dev-digest']
 ];
 const entities={},states={};
 for(const [id,key,state,attributes,device] of rows){entities[id]={entity_id:id,platform:'ha_tools_email',translation_key:key,device_id:device||'dev-energy'};states[id]={entity_id:id,state,attributes};}
 return {entities,states};
}
function hassFor({admin=false,language='pl',entities=true,extraStates={},opts={}}={}){
 const calls=[],tools=entities?toolEntities(opts):{entities:{},states:{}};
 const caps={status:'ready',revision:1,energy_model_schema:'ha_tools.energy_report/1',capabilities:{energy_analysis:{visible:true,read:true},energy_tariff:{visible:true,read:true,execute:false},energy_reports:{visible:true,read:true,execute:false}}};
 const connection={connected:true,subscribeMessage:async()=>()=>{},subscribeEvents:async()=>()=>{},addEventListener(){},removeEventListener(){}};
 const hass={language,locale:{language,time_format:'24',number_format:'language'},themes:{themes:{},darkMode:false},config:{time_zone:'Europe/Warsaw',currency:'PLN'},
  user:{id:admin?'owner':'household',is_admin:admin,is_active:true},entities:tools.entities,states:{...tools.states,...extraStates},connected:true,connection,
  callService(){throw Error('write forbidden');},callApi:async()=>[],
  callWS:async q=>{calls.push(q);if(q.type.endsWith('feature_capabilities'))return structuredClone(caps);throw {code:'unknown_command'};}};
 return {hass,calls};
}
function mount(w,name,config,hass){
 const card=w.document.createElement(name);card.setConfig(config);w.document.body.append(card);card.hass=hass;return card;
}

test('sizes come from the shared module; configs without variant keep the 4.0 grid and card size',()=>{
 const {dom,w}=env();try{
  const fullSize={'ha-energy-optimizer':10,'ha-energy-insights':8,'ha-energy-email':4};
  for(const name of CARDS){
   const size=config=>{const card=w.document.createElement(name);card.setConfig(config);return JSON.parse(JSON.stringify([card.getGridOptions(),card.getCardSize()]));};
   assert.deepEqual(size({}),[{columns:12,min_columns:3,min_rows:3},fullSize[name]]);
   assert.deepEqual(size({variant:'full'}),size({}));
   assert.deepEqual(size({compact:true}),[{columns:6,min_columns:3,min_rows:2},3]);
   assert.deepEqual(size({variant:'button'}),[{columns:6,rows:1,min_columns:3,min_rows:1,max_rows:1},1]);
   assert.deepEqual(size({variant:'tile'}),[{columns:6,rows:1,min_columns:3,min_rows:1,max_rows:2},1]);
   assert.deepEqual(size({variant:'compact'}),[{columns:12,rows:'auto',min_rows:2,min_columns:6},4]);
   // A chosen size wins over legacy compact; clearing it restores the legacy layout.
   assert.deepEqual(size({variant:'button',compact:true}),size({variant:'button'}));
  }
 }finally{dom.window.close();}
});

test('invalid layout options are rejected with a message, valid ones are accepted',()=>{
 const {dom,w}=env();try{
  for(const name of CARDS){
   const card=w.document.createElement(name);
   assert.throws(()=>card.setConfig({variant:'button',appearance:'neon'}),/appearance/);
   assert.throws(()=>card.setConfig({variant:'giant'}),/variant/);
   assert.doesNotThrow(()=>card.setConfig({variant:'button',appearance:'pill',accent:'theme',name:'Prąd',icon:'mdi:flash',show_state:false}));
   assert.doesNotThrow(()=>card.setConfig({variant:'button',tap_target:'navigate',navigation_path:'/energy-pge'}));
  }
 }finally{dom.window.close();}
});

test('energy button summary: today kWh and cost, tariff zone, next cheap window; expensive is warn',async()=>{
 const {dom,w}=env();try{
  for(const name of ['ha-energy-optimizer','ha-energy-insights']){
   const {hass}=hassFor({opts:{expensive:true,label:'Szczyt'},extraStates:{'sensor.grid_power':{entity_id:'sensor.grid_power',state:'1.2',attributes:{unit_of_measurement:'kW'}}}});
   const card=mount(w,name,{variant:'button',power_entity:'sensor.grid_power'},hass);await tick();
   const root=card.shadowRoot,surface=root.querySelector('.hat-l');
   assert.ok(surface,'shared button surface rendered');
   assert.equal(surface.dataset.variant,'button');
   assert.equal(surface.dataset.state,'warn');
   assert.equal(root.querySelector('.hat-l-name').textContent,'Energia');
   const text=root.querySelector('.hat-l-line').textContent;
   assert.match(text,/12,4 kWh · 48,00 zł/);
   assert.match(text,/Taryfa Szczyt/);
   assert.match(text,/tania od \d{2}:\d{2}/);
   if(name==='ha-energy-optimizer')assert.match(text,/Teraz 1,2 kW/);else assert.doesNotMatch(text,/Teraz/);
   assert.equal(root.querySelector('ha-card,[data-energy-simple]'),null,'no 4.0 surface behind the button');
   card.remove();
  }
  const {hass}=hassFor({language:'en'});
  const card=mount(w,'ha-energy-insights',{variant:'button',title:'Power'},hass);await tick();
  assert.equal(card.shadowRoot.querySelector('.hat-l').dataset.state,'ok');
  assert.equal(card.shadowRoot.querySelector('.hat-l-name').textContent,'Power');
  assert.doesNotMatch(card.shadowRoot.querySelector('.hat-l-line').textContent,/cheap from/,'no next cheap while already cheap');
 }finally{dom.window.close();}
});

test('email button summary uses energy report schedules only, not log digests',async()=>{
 const {dom,w}=env();try{
  const {hass}=hassFor({language:'en'});
  const card=mount(w,'ha-energy-email',{variant:'button'},hass);await tick();
  const root=card.shadowRoot;
  assert.equal(root.querySelector('.hat-l-name').textContent,'Energy report');
  const text=root.querySelector('.hat-l-line').textContent;
  assert.match(text,/Next /);
  assert.match(text,/Last: Mail server accepted/);
  assert.equal(root.querySelector('.hat-l').dataset.state,'ok');
  const failing=hassFor({language:'en'}).hass;failing.states['binary_sensor.ha_tools_reports_problem']={state:'on',attributes:{}};
  card.hass=failing;await tick();
  assert.equal(root.querySelector('.hat-l').dataset.state,'error');
 }finally{dom.window.close();}
});

test('household members read the summary from entities without any websocket read',async()=>{
 const {dom,w}=env();try{
  for(const name of CARDS){
   const {hass,calls}=hassFor({admin:false});
   const card=mount(w,name,{variant:'button'},hass);await tick();
   assert.ok(card.shadowRoot.querySelector('.hat-l'));
   assert.equal(card.shadowRoot.querySelector('.build1'),null,'ready capabilities do not paint the full view over the button');
   assert.notEqual(card.shadowRoot.querySelector('.hat-l-value').textContent,'Brak danych');
   assert.deepEqual(calls.filter(call=>!call.type.endsWith('feature_capabilities')),[],`${name}: only the capability probe may run`);
   card.remove();
  }
  const {hass}=hassFor({admin:false,entities:false});
  const card=mount(w,'ha-energy-insights',{variant:'button'},hass);await tick();
  assert.equal(card.shadowRoot.querySelector('.hat-l-value').textContent,'Brak danych');
  assert.equal(card.shadowRoot.querySelector('.hat-l').dataset.state,'idle');
 }finally{dom.window.close();}
});

test('name, entity label and value are escaped on the button',async()=>{
 const {dom,w}=env();try{
  const payload='<img src=x onerror=alert(1)>';
  const {hass}=hassFor({opts:{label:payload}});
  hass.states['sensor.ha_tools_energy_today'].state='<b>12</b>';
  const card=mount(w,'ha-energy-insights',{variant:'button',name:payload},hass);await tick();
  const root=card.shadowRoot;
  assert.equal(root.querySelector('img'),null);
  assert.equal(root.querySelector('b'),null);
  assert.equal(root.querySelector('.hat-l-name').textContent,payload);
  assert.match(root.querySelector('.hat-l-line').textContent,/Taryfa <img src=x onerror=alert\(1\)>/);
 }finally{dom.window.close();}
});

test('tap on the button opens the full card in the shared dialog and forwards hass',async()=>{
 const {dom,w}=env();try{
  const {hass}=hassFor({admin:false});
  const card=mount(w,'ha-energy-insights',{variant:'button',title:'Energia PGE',appearance:'pill',grid_options:{columns:6,rows:1},tap_target:'full',custom_key:{keep:true}},hass);await tick();
  const target=card.shadowRoot.querySelector('[data-hat-open]');
  assert.ok(target);assert.notEqual(target.getAttribute('aria-disabled'),'true');
  target.click();await tick();
  const dialog=w.document.querySelector('ha-tools-full-card-dialog-v1');
  assert.ok(dialog,'dialog opened');
  const inner=dialog.card;
  assert.equal(inner.localName,'ha-energy-insights');
  assert.equal(inner._config.variant,'full');
  for(const key of ['appearance','tap_target'])assert.equal(Object.hasOwn(inner._config,key),false,key);
  assert.equal(inner._config.custom_key.keep,true);
  assert.equal(dialog.shadowRoot.querySelector('h2').textContent,'Energia PGE');
  const next=hassFor({admin:false}).hass;card.hass=next;
  assert.equal(inner._hass,next,'hass reaches the card in the dialog');
  target.click();await tick();
  assert.equal(w.document.querySelectorAll('ha-tools-full-card-dialog-v1').length,1,'a second tap reuses the open dialog');
 }finally{dom.window.close();}
});

test('tap_target energy and navigate keep their routes on the button',async()=>{
 const {dom,w}=env();try{
  const {hass}=hassFor();
  const events=[];w.addEventListener('location-changed',()=>events.push(w.location.pathname));
  const card=mount(w,'ha-energy-insights',{variant:'button',tap_target:'energy'},hass);await tick();
  card.shadowRoot.querySelector('[data-hat-open]').click();await tick();
  assert.equal(w.location.pathname,'/energy');
  assert.equal(w.document.querySelector('ha-tools-full-card-dialog-v1'),null);
  const nav=mount(w,'ha-energy-insights',{variant:'button',tap_target:'navigate',navigation_path:'/lovelace/koszty'},hass);await tick();
  nav.shadowRoot.querySelector('[data-hat-open]').click();await tick();
  assert.equal(w.location.pathname,'/lovelace/koszty');
  assert.ok(events.length>=2);
 }finally{dom.window.close();}
});

test('the tile is drawn by the shared module like the button; appearance options go through the module (4.1.1)',async()=>{
 const {dom,w}=env();try{
  const {hass}=hassFor();
  const plain=mount(w,'ha-energy-insights',{variant:'tile'},hass);await tick();
  const surface=plain.shadowRoot.querySelector('.hat-l');
  assert.equal(surface?.dataset.variant,'tile');
  assert.equal(surface.dataset.appearance,'card');
  assert.equal(plain.shadowRoot.querySelector('[data-energy-simple]'),null,'no 4.0 tile markup');
  assert.ok(surface.querySelector('.hat-l-icon ha-icon'));
  const pill=mount(w,'ha-energy-insights',{variant:'tile',appearance:'pill',show_icon:false},hass);await tick();
  const round=pill.shadowRoot.querySelector('.hat-l');
  assert.equal(round.dataset.appearance,'pill');
  assert.equal(round.querySelector('.hat-l-icon'),null);
  // Compact keeps the 4.0 surface and its appearance attributes.
  const compact=mount(w,'ha-energy-insights',{variant:'compact',appearance:'pill'},hass);await tick();
  assert.equal(compact.shadowRoot.querySelector('[data-energy-simple="compact"]').dataset.energyAppearance,'pill');
 }finally{dom.window.close();}
});

test('show_header false hides the full card header only',async()=>{
 const {dom,w}=env();try{
  const {hass}=hassFor({admin:true});
  const card=mount(w,'ha-energy-insights',{show_header:false,show_help:false,show_support:false},hass);await tick();
  const header=card.shadowRoot.querySelector('.panel-header, .header, .card-title');
  if(header)assert.equal(header.hidden||header.style.display==='none',true);
  const shown=mount(w,'ha-energy-insights',{show_help:false,show_support:false},hass);await tick();
  const visible=shown.shadowRoot.querySelector('.panel-header, .header, .card-title');
  if(visible)assert.equal(visible.hidden||visible.style.display==='none',false);
 }finally{dom.window.close();}
});

for(const name of CARDS)test(`${name}: editor writes minimal YAML; clearing the size restores the legacy layout`,()=>{
 const {dom,w}=env();try{
  const editor=w.customElements.get(name).getConfigElement();
  editor.setConfig({type:`custom:${name}`,compact:true,custom:{keep:1}});w.document.body.append(editor);
  editor.hass={language:'en',locale:{language:'en'},states:{}};
  const events=[];editor.addEventListener('config-changed',event=>{events.push(JSON.parse(JSON.stringify(event.detail.config)));editor.setConfig(event.detail.config);});
  const root=editor.shadowRoot,select=root.querySelector('[data-config="variant"]');
  assert.deepEqual([...select.options].map(option=>option.value),['','button','tile','compact','full']);
  select.value='button';select.dispatchEvent(new w.Event('change',{bubbles:true}));
  assert.deepEqual(events.at(-1),{type:`custom:${name}`,compact:true,custom:{keep:1},variant:'button'},'size chosen, legacy compact kept');
  const form=root.querySelector('ha-form[data-energy-layout-form]');
  assert.ok(form,'shared ha-form present');
  const names=JSON.stringify(form.schema);
  for(const field of ['appearance','show_header','hold_action','double_tap_action'])assert.match(names,new RegExp(`"${field}"`),field);
  assert.doesNotMatch(names,/"navigation_path"/,'the path appears only for a navigate action');
  assert.doesNotMatch(names,/"variant"/,'the size stays on the native select');
  form.dispatchEvent(new w.CustomEvent('value-changed',{detail:{value:{...form.data,appearance:'pill'}}}));
  assert.deepEqual(events.at(-1),{type:`custom:${name}`,compact:true,custom:{keep:1},variant:'button',appearance:'pill'},'defaults are not written');
  form.dispatchEvent(new w.CustomEvent('value-changed',{detail:{value:{...form.data,appearance:'card'}}}));
  assert.equal(Object.hasOwn(events.at(-1),'appearance'),false,'back to the default removes the key');
  const tap=root.querySelector('[data-config="tap_target"]');tap.value='navigate';tap.dispatchEvent(new w.Event('change',{bubbles:true}));
  assert.equal(events.at(-1).tap_target,'navigate');
  assert.match(JSON.stringify(root.querySelector('ha-form[data-energy-layout-form]').schema),/"navigation_path"/);
  tap.value='full';tap.dispatchEvent(new w.Event('change',{bubbles:true}));
  select.value='';select.dispatchEvent(new w.Event('change',{bubbles:true}));
  // The 4.0 native tap select writes its choice explicitly; that was the only other edit here.
  assert.deepEqual(events.at(-1),{type:`custom:${name}`,compact:true,custom:{keep:1},tap_target:'full'},'clearing the size restores the earlier YAML');
  const card=w.document.createElement(name);card.setConfig(events.at(-1));
  assert.deepEqual(JSON.parse(JSON.stringify(card.getGridOptions())),{columns:6,min_columns:3,min_rows:2});
  const nextForm=root.querySelector('ha-form[data-energy-layout-form]');
  assert.doesNotMatch(JSON.stringify(nextForm.schema),/"appearance"/,'appearance belongs to the small sizes');
  assert.doesNotMatch(JSON.stringify(nextForm.schema),/hold_action/,'hold and double tap belong to the button');
 }finally{dom.window.close();}
});

test('each card tag registers once, with picker entries for the three cards',()=>{
 const {dom,w}=env();try{
  w.eval(bundle);
  const entries=(w.customCards||[]).map(card=>card.type);
  for(const name of CARDS){assert.ok(w.customElements.get(name));assert.equal(entries.filter(type=>type===name).length,1,name);}
  assert.ok(w.customElements.get('ha-energy-optimizer-email'));
 }finally{dom.window.close();}
});

test('half-width button keeps only the main value (ha-tools-shared b75c925)',async()=>{
 const {dom,w}=env();try{
  const {hass}=hassFor();
  const card=mount(w,'ha-energy-insights',{variant:'button'},hass);await tick();
  const css=[...card.shadowRoot.querySelectorAll('style')].map(node=>node.textContent).join('\n');
  const rule=css.split('@container (max-width:239px){')[1]?.split('}')[0]||'';
  assert.match(rule,/\.hat-l\[data-variant=button\] \.hat-l-line \.hat-l-secondary/);
  assert.match(rule,/display:none/);
  assert.ok(card.shadowRoot.querySelector('.hat-l-line .hat-l-value'),'main value stays in the row');
 }finally{dom.window.close();}
});

test('button, tile and compact on one page show the same kWh and cost from the entities; no source keeps Brak danych',async()=>{
 const {dom,w}=env();try{
  for(const name of ['ha-energy-insights','ha-energy-optimizer']){
   const {hass}=hassFor({admin:false,opts:{kwh:'4.4',cost:'4.86'}});
   const button=mount(w,name,{variant:'button'},hass),tile=mount(w,name,{variant:'tile'},hass),compact=mount(w,name,{variant:'compact'},hass);
   await tick();
   const buttonText=button.shadowRoot.querySelector('.hat-l-value').textContent;
   assert.equal(buttonText,'4,4 kWh · 4,86 zł');
   // The tile without its own tariff reading shows the button's line; the cost is the part a narrow tile drops.
   assert.equal(tile.shadowRoot.querySelector('.hat-l[data-variant=tile] .hat-l-value').textContent,buttonText);
   assert.equal(tile.shadowRoot.querySelector('.hat-l-value [data-energy-rest]').textContent,' · 4,86 zł');
   assert.match(tile.shadowRoot.querySelector('.hat-l-secondary').textContent,/^Taryfa Dzienna/);
   const primary=compact.shadowRoot.querySelector('[data-energy-primary]'),cost=compact.shadowRoot.querySelector('[data-energy-cost]');
   assert.equal(primary.textContent.replace(/\s+/g,' ').trim(),'4,4 kWh');
   assert.equal(primary.querySelector('[data-energy-unit]').textContent,'kWh');
   assert.equal(cost.textContent.replace(/\s+/g,' ').trim(),'4,86 PLN');
   assert.equal(cost.querySelector('[data-energy-unit]').textContent,'PLN');
   for(const card of [button,tile,compact])card.remove();
   // A later entity update repaints all three together.
   const next=hassFor({admin:false,opts:{kwh:'5.1',cost:'5.62'}}).hass;
   const b2=mount(w,name,{variant:'button'},hass),t2=mount(w,name,{variant:'tile'},hass),c2=mount(w,name,{variant:'compact'},hass);await tick();
   for(const card of [b2,t2,c2])card.hass=next;await tick();
   assert.equal(b2.shadowRoot.querySelector('.hat-l-value').textContent,'5,1 kWh · 5,62 zł');
   assert.equal(t2.shadowRoot.querySelector('.hat-l-value').textContent,'5,1 kWh · 5,62 zł');
   assert.equal(c2.shadowRoot.querySelector('[data-energy-primary]').textContent.replace(/\s+/g,' ').trim(),'5,1 kWh');
   assert.equal(c2.shadowRoot.querySelector('[data-energy-cost]').textContent.replace(/\s+/g,' ').trim(),'5,62 PLN');
   for(const card of [b2,t2,c2])card.remove();
  }
  const {hass}=hassFor({admin:false,entities:false});
  const button=mount(w,'ha-energy-insights',{variant:'button'},hass),tile=mount(w,'ha-energy-insights',{variant:'tile'},hass),compact=mount(w,'ha-energy-insights',{variant:'compact'},hass);
  await tick();
  assert.equal(button.shadowRoot.querySelector('.hat-l-value').textContent,'Brak danych');
  // 4.1.2: nothing known is said once ("Brak danych · Brak danych" ran past the tile at 360 px).
  assert.equal(tile.shadowRoot.querySelector('.hat-l-value').textContent,'Brak danych');
  assert.equal(compact.shadowRoot.querySelector('[data-energy-primary]').textContent,'Brak danych');
  assert.equal(compact.shadowRoot.querySelector('[data-energy-cost]').textContent,'Brak danych');
 }finally{dom.window.close();}
});
