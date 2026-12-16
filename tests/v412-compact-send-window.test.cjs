'use strict';
// 4.1.2: Send now on the compact Energy Email card opens the full card in the shared
// window (card layout 1.0.3, revision 2) on Reports with its send form, like every
// other compact action. Nothing is sent until the form is confirmed in the window,
// and a double press of the confirmation sends one request.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {frozenWindow,readyHass}=require('./helpers/no-variant-render.cjs');
const bundle=fs.readFileSync(path.join(__dirname,'../ha-energy-optimizer.js'),'utf8');
const DIALOG='ha-tools-full-card-dialog-v1';
const tick=async(n=300)=>{for(let i=0;i<n;i++)await Promise.resolve();};
const settle=async()=>{for(let i=0;i<8;i++){await tick();await new Promise(r=>setTimeout(r,5));}};

async function setup({admin=true,language='en'}={}){
 const {dom,w}=frozenWindow(bundle),{hass,calls}=readyHass({admin,language});
 const sends=[],ws=hass.callWS;
 hass.callWS=async q=>{
  if(q.type==='ha_tools_email/get_report_status'){calls.push(q.type);return {schema:1,purpose:'energy_report',generated_at:'2026-10-18T09:00:00Z',schedule_state:'unconfigured',next_report_at:null,history_state:'ready',last_attempt:null};}
  if(q.type==='ha_tools_email/list_delivery_targets'){calls.push(q.type);return [{id:'persistent_notification',name:'Home Assistant',default:true}];}
  if(q.type==='ha_tools_email/get_attempt_history'){calls.push(q.type);return {schema:1,attempts:[]};}
  if(q.type==='ha_tools_email/send_now'){calls.push(q.type);sends.push(q);return {status:'accepted',channels:[{channel:q.channels[0],status:'accepted'}]};}
  return ws(q);
 };
 const card=w.document.createElement('ha-energy-email');card.setConfig({type:'custom:ha-energy-email',variant:'compact'});w.document.body.append(card);card.hass=hass;await settle();
 const q=s=>card.shadowRoot.querySelector(s),dialog=()=>w.document.querySelector(DIALOG);
 return {w,card,hass,calls,sends,q,dialog,close(){dialog()?.close();card.remove();w.close();}};
}

for(const language of ['en','pl'])for(const key of [null,'Enter',' '])test(`compact ${language} ${key||'click'}: Send now opens the window on Reports with the send form`,async()=>{
 const f=await setup({language});try{
  const size=f.card.getCardSize(),grid=JSON.stringify(f.card.getGridOptions());
  const send=f.q('[data-energy-send-now]');assert.equal(send.disabled,false);assert.equal(send.textContent,language==='pl'?'Wyślij teraz':'Send now');
  assert.match(send.title,language==='pl'?/w oknie/:/in a window/);
  const before=f.calls.filter(type=>type==='ha_tools_email/feature_capabilities').length;
  send.focus();if(key)send.dispatchEvent(new f.w.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));else send.click();await settle();
  assert.ok(f.calls.filter(type=>type==='ha_tools_email/feature_capabilities').length>before,'the press re-checks the send grant');
  const dialog=f.dialog();assert.ok(dialog,'the shared window opened');assert.equal(f.w.document.querySelectorAll(DIALOG).length,1);
  // The small card stays small, as for every other compact action.
  assert.ok(f.q('[data-energy-simple="compact"]'));assert.equal(f.q('[data-energy-back]'),null);assert.ok(!f.card._optionsExpandedV5);
  assert.equal(f.card.getCardSize(),size);assert.equal(JSON.stringify(f.card.getGridOptions()),grid);
  const inner=dialog.card;assert.equal(inner.localName,'ha-energy-email');assert.equal(inner._optionsConfigV5.variant,'full');
  assert.equal(inner._build1SectionV53,'reports');
  const channel=inner.shadowRoot.querySelector('[data-report-field="channel"]');assert.ok(channel,'the send form is open');
  assert.equal(channel.value,'persistent_notification');assert.equal(inner._build1SendOnOpenV412,false);
  assert.deepEqual(f.sends,[],'opening the form sends nothing');
  // Esc closes; focus returns to Send now.
  dialog.shadowRoot.querySelector('dialog').dispatchEvent(new f.w.Event('cancel'));await settle();
  assert.equal(f.dialog(),null);assert.equal(f.card.shadowRoot.activeElement,f.q('[data-energy-send-now]'));
 }finally{f.close();}
});

test('a double press of the confirmation in the window sends one request',async()=>{
 const f=await setup();try{
  f.q('[data-energy-send-now]').click();await settle();
  const inner=f.dialog().card,root=inner.shadowRoot;
  root.querySelector('[data-report-action="review"]').click();await settle();
  const confirm=root.querySelector('[data-report-action="confirm"]');assert.ok(confirm,'review shows the confirmation');
  confirm.click();confirm.click();await settle();
  assert.equal(f.sends.length,1,'one send request');
  assert.equal(JSON.stringify(f.sends[0].channels),'["persistent_notification"]');
 }finally{f.close();}
});

test('Open still opens the window on the view chosen before, without the send form',async()=>{
 const f=await setup();try{
  f.q('[data-energy-open]').click();await settle();
  const inner=f.dialog().card;
  assert.notEqual(inner._build1SendOnOpenV412,true);
  assert.equal(inner.shadowRoot.querySelector('[data-report-field="channel"]'),null);
 }finally{f.close();}
});

test('household members see Send now greyed with the reason and no window opens',async()=>{
 for(const language of ['en','pl']){
  const f=await setup({admin:false,language});try{
   const send=f.q('[data-energy-send-now]');assert.ok(send);assert.equal(send.disabled,true);
   assert.equal(send.title,language==='pl'?'Wysyłanie raportów jest dla administratora.':'Sending reports is for the administrator.');
   assert.equal(f.q('[data-energy-actions]').querySelectorAll('button').length,2,'the same two actions as an administrator');
   const asked=f.calls.length;send.click();await settle();
   assert.equal(f.dialog(),null);assert.equal(f.calls.length,asked);
  }finally{f.close();}
 }
});
