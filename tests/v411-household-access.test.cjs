'use strict';
// 4.1.1: a household member (is_admin: false) gets the cards without any
// administrator request, without administrator links, and reads the tariff as
// text instead of a form with disabled fields.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {frozenWindow,readyHass,CARDS}=require('./helpers/no-variant-render.cjs');
const bundle=fs.readFileSync(path.join(__dirname,'../ha-energy-optimizer.js'),'utf8');
const tick=async(n=300)=>{for(let i=0;i<n;i++)await Promise.resolve();};
const settle=async()=>{for(let i=0;i<6;i++){await tick();await new Promise(r=>setTimeout(r,5));}};
// Requests that need an administrator. energy_report is allowed only as the read-only model.
const ADMIN=/^(config\/|lovelace\/config\/save$|lovelace\/dashboards\/|energy\/save_prefs$|recorder\/(clear|update|change|adjust|import)_|ha_tools_email\/(get_feature_access|set_feature_access|get_attempt_history|get_config|list_schedules|set_schedule|send_now|preview_energy_report|preview_log_digest|energy_statistics_[a-z_]+|set_tariff|set_tariff_profile|preview_tariff_book|set_tariff_book|list_delivery_targets|energy_report)$)/;
const adminCall=q=>q.type==='ha_tools_email/energy_report'?q.representation!=='model':ADMIN.test(q.type);

async function mount(name,config,{legacy=false}={}){
 const {dom,w}=frozenWindow(bundle),{hass}=readyHass({admin:false,language:'pl',legacy});
 const requests=[],callWS=hass.callWS;hass.callWS=q=>{requests.push(structuredClone(q));return callWS(q);};
 hass.callService=()=>{requests.push({type:'call_service'});throw Error('write forbidden');};
 const card=w.document.createElement(name);card.setConfig({type:`custom:${name}`,...config});w.document.body.append(card);card.hass=hass;await settle();
 return {dom,w,card,requests,close(){w.document.querySelector('ha-tools-full-card-dialog-v1')?.close();card.remove();w.close();}};
}
const shown=el=>{for(let n=el;n&&n.nodeType===1;n=n.parentNode||n.host)if(n.hidden||n.style?.display==='none')return false;return true;};
function audit(root,label){
 for(const details of root.querySelectorAll('details'))details.open=true;
 const tariff=root.querySelector('.ht-tariff-v3');
 if(tariff){
  assert.equal(tariff.querySelector('[data-path],[data-weekday],[data-feed]'),null,`${label}: no tariff form fields`);
  assert.equal(tariff.querySelector('[data-action="save"]'),null,`${label}: no save action`);
  assert.equal([...tariff.querySelectorAll('input,textarea')].filter(shown).length,0,`${label}: no inputs`);
 }
 for(const link of root.querySelectorAll('a[href^="/config/"]'))assert.equal(shown(link),false,`${label}: administrator link ${link.getAttribute('href')}`);
 for(const action of ['configure-energy','tariff-edit','tariff-template'])
  for(const b of root.querySelectorAll(`[data-energy-build1="${action}"]`))assert.equal(shown(b),false,`${label}: ${action} is left out`);
}
async function walkFull(card,label){
 const root=card.shadowRoot;audit(root,label);
 const sections=[...root.querySelectorAll('nav [data-energy-build1="section"]')].filter(shown).map(b=>b.dataset.value);
 assert.ok(sections.length>=3,`${label}: sections offered (${sections})`);
 for(const id of sections){
  root.querySelector(`nav [data-energy-build1="section"][data-value="${id}"]`).click();await settle();audit(root,`${label} ${id}`);
  for(const action of ['tariff','tariff-history','more']){const b=[...root.querySelectorAll(`[data-energy-build1="${action}"]`)].find(shown);if(b){b.click();await settle();audit(root,`${label} ${id} ${action}`);}}
 }
}

for(const name of CARDS)test(`${name}: a household member gets the full card with no administrator request`,async()=>{
 const f=await mount(name,{});try{
  await walkFull(f.card,`${name} full`);
  const read=f.card.shadowRoot.querySelector('[data-tariff-read]');
  if(read)assert.match(read.textContent,/PLN/);
  assert.deepEqual(f.requests.filter(adminCall).map(q=>q.type),[]);
  assert.ok(f.requests.some(q=>q.type==='ha_tools_email/feature_capabilities'),'grants are read');
 }finally{f.close();}
});

for(const name of CARDS)for(const variant of ['button','tile','compact'])test(`${name} ${variant}: a household member opens the window with no administrator request`,async()=>{
 const f=await mount(name,{variant});try{
  audit(f.card.shadowRoot,`${name} ${variant}`);
  (f.card.shadowRoot.querySelector('[data-hat-open]')||f.card.shadowRoot.querySelector('[data-energy-open]')).click();await settle();
  const dialog=f.w.document.querySelector('ha-tools-full-card-dialog-v1');assert.ok(dialog,'the window opened');
  await walkFull(dialog.card,`${name} ${variant} window`);
  dialog.close();await settle();
  assert.deepEqual(f.requests.filter(adminCall).map(q=>q.type),[]);
 }finally{f.close();}
});

for(const name of CARDS)test(`${name}: a household member on an older HA Tools Email gets the read view and no administrator request`,async()=>{
 const f=await mount(name,{},{legacy:true});try{
  const root=f.card.shadowRoot;audit(root,`${name} legacy`);
  const details=root.querySelector('[data-tariff-details]');
  if(details){details.open=true;details.dispatchEvent(new f.w.Event('toggle'));await settle();audit(root,`${name} legacy tariff`);assert.ok(root.querySelector('[data-tariff-read]'),'tariff shown as text');}
  assert.deepEqual(f.requests.filter(adminCall).map(q=>q.type),[]);
 }finally{f.close();}
});

async function notConfigured(admin){
 const {dom,w}=frozenWindow(bundle),{hass}=readyHass({admin,language:'pl'}),callWS=hass.callWS;
 hass.callWS=q=>q.type==='ha_tools_email/energy_report'?Promise.reject({code:'energy_not_configured',message:'not configured'}):callWS(q);
 const card=w.document.createElement('ha-energy-optimizer');card.setConfig({type:'custom:ha-energy-optimizer'});w.document.body.append(card);card.hass=hass;await settle();
 const button=card.shadowRoot.querySelector('[data-energy-build1="configure-energy"]');
 return {button,close(){card.remove();dom.window.close();}};
}
test('configuring the Energy dashboard is offered to the administrator only',async()=>{
 const admin=await notConfigured(true);try{assert.ok(admin.button,'the not-configured view has the action');assert.equal(shown(admin.button),true);}finally{admin.close();}
 const household=await notConfigured(false);try{assert.ok(household.button);assert.equal(shown(household.button),false);}finally{household.close();}
});

test('the administrator still edits the tariff in the costs section',async()=>{
 const {dom,w}=frozenWindow(bundle),{hass}=readyHass({admin:true,language:'pl'});
 const card=w.document.createElement('ha-energy-optimizer');card.setConfig({type:'custom:ha-energy-optimizer'});w.document.body.append(card);card.hass=hass;await settle();
 try{
  const root=card.shadowRoot;
  root.querySelector('nav [data-energy-build1="section"][data-value="costs"]').click();await settle();
  const edit=root.querySelector('[data-energy-build1="tariff-edit"]');assert.ok(edit);assert.equal(shown(edit),true);
  edit.click();await settle();
  assert.ok(root.querySelector('.ht-tariff-v3 [data-path="currency"]'),'the administrator edits the tariff');assert.equal(root.querySelector('[data-tariff-read]'),null);
 }finally{card.remove();dom.window.close();}
});
