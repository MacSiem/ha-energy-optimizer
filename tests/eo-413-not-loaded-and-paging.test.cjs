'use strict';
// 4.1.3: HA Tools Email installed but not running is its own state, a refused save or send is
// "not saved / not sent", and long schedule lists show 25 at a time.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {JSDOM,VirtualConsole}=require('jsdom');
const read=f=>readFileSync(path.join(__dirname,'..',f),'utf8');
const bundle=read('ha-energy-optimizer.js'),golden=()=>structuredClone(JSON.parse(read('tests/fixtures/build1/golden-energy-2026-10-17.json')).model);
const settle=async()=>{for(let i=0;i<8;i++){await new Promise(r=>setTimeout(r,0));for(let j=0;j<100;j++)await Promise.resolve();}};
const NOW=Date.parse('2026-10-17T12:00:00Z');
const ADMIN={en:/integration is installed but not running\. Open Settings → Devices & services → HA Tools Email and reload it, turn it on or add it again/,pl:/jest zainstalowana, ale nie działa\. Otwórz Ustawienia → Urządzenia oraz usługi → HA Tools Email i przeładuj ją, włącz lub dodaj ponownie/};
const HOUSE={en:/Ask an administrator to check the HA Tools Email integration/,pl:/Poproś administratora, aby sprawdził integrację HA Tools Email/};
const UNSURE=/not known whether|nie wiadomo, czy|unconfirmed|Niepotwierdzone/i;
// The integration answers some commands with their older code; the translation key is always there.
const OLD={feature_capabilities:'feature_access_read_failed',energy_report:'energy_report_unavailable',energy_analysis:'energy_analysis_unavailable'};
const refusal=type=>({code:OLD[type]||'not_loaded',translation_domain:'ha_tools_email',translation_key:'not_loaded',message:'not loaded'});
const rows=n=>Array.from({length:n},(_,i)=>({id:'energy-'+i,kind:'energy_report',cadence:'weekly',weekday:i%7,enabled:true,time:'08:30',channels:['email'],recipients:['a@example.invalid'],effective_timezone:'Europe/Warsaw',next_fire:null}));
const grants=execute=>({status:'ready',revision:1,energy_model_schema:'ha_tools.energy_report/1',capabilities:{energy_analysis:{visible:true,read:true},energy_tariff:{visible:true,read:true,execute},energy_reports:{visible:true,read:true,execute}}});
// `down` lists the refused commands (true: all of them). native: opens the card's own tabs, as its menu does.
async function mount(t,{name='ha-energy-email',language='en',admin=true,down=[],list=rows(1),native=false,services=true}={}){
  const dom=new JSDOM('<body></body>',{url:'http://localhost/',pretendToBeVisual:true,runScripts:'outside-only',virtualConsole:new VirtualConsole()}),w=dom.window;t.after(()=>w.close());
  const Real=w.Date;w.Date=class extends Real{constructor(...a){super(...(a.length?a:[NOW]));}static now(){return NOW;}};
  w.structuredClone=structuredClone;w.crypto.randomUUID??=()=>crypto.randomUUID();w.ResizeObserver=class{observe(){}disconnect(){}unobserve(){}};w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});w.HTMLCanvasElement.prototype.getContext=()=>null;w.eval(bundle);
  const state={down,list},calls=[],sent=[];
  const connection={connected:true,subscribeMessage:async()=>()=>{},subscribeEvents:async()=>()=>{},addEventListener(){},removeEventListener(){}};
  const refuse=type=>{if(state.down===true||state.down.includes(type))throw refusal(type);};
  const hass={language,locale:{language,time_format:'24',number_format:'language',time_zone:'server'},themes:{themes:{},darkMode:false},config:{time_zone:'Europe/Warsaw',currency:'PLN'},user:{id:'u',is_admin:admin,is_active:true},states:{},connected:true,connection,
    services:services?{ha_tools_email:{send:{},test:{}}}:{},
    callService:async(domain,service)=>{sent.push(service);refuse(service);},
    callWS:async q=>{const type=q.type.replace('ha_tools_email/','');calls.push(q);
      if(q.type==='manifest/get')return {domain:'ha_tools_email',version:'2.5.1'};
      if(q.type.startsWith('ha_tools_email/'))refuse(type);
      if(type==='feature_capabilities'){return grants(admin);}
      if(type==='energy_report'){if(q.representation==='model')return golden();throw {code:'energy_report_unavailable'};}
      if(type==='get_tariff')return {profile:{schema:0},revision:0};
      if(type==='get_config')return {smtp_configured:true,schedules:[]};
      if(type==='list_schedules')return {schedules:structuredClone(state.list)};
      if(type==='preview_energy_report')return null;
      if(type==='set_schedule'){const s={...q.schedule};delete s.use_ha_timezone;state.list=state.list.filter(r=>r.id!==s.id).concat({effective_timezone:'Europe/Warsaw',next_fire:null,...s});return {schedules:structuredClone(state.list)};}
      if(type==='list_delivery_targets')return [{id:'persistent_notification',name:'HA',default:true}];
      if(type==='get_attempt_history')return {schema:1,attempts:[]};
      if(type==='get_report_status')return {schema:1,purpose:'energy_report',schedule_state:'enabled'};
      throw {code:'unknown_command'};}};
  const card=w.document.createElement(name);card.setConfig({show_support:false,show_help:false});w.document.body.append(card);card.hass=hass;await settle();
  const root=card.shadowRoot;
  if(native){[...root.querySelectorAll('[data-energy-build1="more"]')][0].click();await settle();[...root.querySelectorAll('button')].find(b=>/^(Email settings|Ustawienia e-mail)$/.test(b.textContent)).click();await settle();}
  return {w,card,hass,root,state,calls,sent,text:s=>(s?root.querySelector(s):root)?.textContent.replace(/\s+/g,' ')??'',click:async id=>{const b=root.getElementById(id);assert.ok(b,id);assert.equal(b.disabled,false,id+' enabled');b.click();await settle();},
    act:async(a,v)=>{const b=[...root.querySelectorAll(`[data-energy-build1="${a}"]`)].find(x=>v===undefined||x.dataset.value===v);assert.ok(b,a);b.click();await settle();}};
}

test('the mail modules are the ones of HA Tools Email Reports 4.10.4',()=>{
  const sha=f=>crypto.createHash('sha256').update(read(f)).digest('hex');
  assert.equal(sha('shared/ha-tools-email-history.js'),'3ec101011b16cbca98ab24d87c317bd63a7ed0d73de17b6d4cec707b3fe0e9df');
  assert.equal(sha('shared/ha-tools-email-schedules.js'),'8232c3f9aadcfb0a8b5a5851081c55ece8fc39b41012e35a664038d71dc0c8df');
});

for(const language of ['en','pl']){
  test(`${language}: schedules, mail server, history and preview say the integration is not running`,async t=>{
    const f=await mount(t,{language,native:true});f.state.down=true;
    f.card.setActiveTab('schedule');await settle();
    assert.match(f.text('.server-schedules'),ADMIN[language]);assert.equal(f.root.querySelector('.server-schedules [role=status]').dataset.state,'error');
    assert.doesNotMatch(f.text('.smtp-section'),/ready to send|gotowe do wysyłki/,'before the mail server is read');
    await f.card._loadEmailBackendConfig({showErrors:true});await settle();
    assert.match(f.text('.smtp-section'),language==='pl'?/HA Tools Email nie działa/:/HA Tools Email is not running/);
    assert.doesNotMatch(f.text('.smtp-section'),/ready to send|gotowe do wysyłki/);
    assert.equal(f.root.querySelector('.smtp-section a').getAttribute('href'),'/config/integrations/integration/ha_tools_email');
    f.card.setActiveTab('history');await settle();await f.card._refreshAttemptHistory();await settle();
    assert.match(f.text('.attempt-history'),ADMIN[language]);
    f.card.setActiveTab('preview');await settle();
    assert.match(f.text('#tab-content'),ADMIN[language]);
  });
  test(`${language}: a refused save, send and test are errors, never "not known"`,async t=>{
    const f=await mount(t,{language,native:true});f.card.setActiveTab('schedule');await settle();
    f.state.down=true;await f.click('schedule-edit-0');await f.click('schedule-save');
    const area=f.text('.server-schedules');assert.match(area,ADMIN[language]);assert.match(area,language==='pl'?/Nie zapisano zmian\./:/No changes were saved\./);assert.doesNotMatch(area,UNSURE);
    assert.equal(f.card._serverSchedules.model().status.state,'error');assert.equal(f.root.getElementById('schedule-save').disabled,false,'the edit is kept and can be saved again');
    const notSent=language==='pl'?/Nie wysłano emaila\./:/No email was sent\./;
    f.state.down=['send_now'];await f.card._sendReportViaBackend('daily');await settle();
    assert.equal(f.card._sendResult.state,'error');assert.match(f.text('[data-email-result=send]'),ADMIN[language]);assert.match(f.text('[data-email-result=send]'),notSent);
    f.card.setActiveTab('schedule');await settle();assert.match(f.text('.smtp-section'),language==='pl'?/nie działa/:/is not running/);
    f.state.down=['test'];await f.card._testSmtp();await settle();
    assert.equal(f.card._smtpStatus.state,'error');assert.match(f.text('[data-email-result=smtp]'),notSent);assert.doesNotMatch(f.text('[data-email-result=smtp]'),UNSURE);
  });
  test(`${language}: the energy views tell an administrator what to do and a household member whom to ask`,async t=>{
    for(const name of ['ha-energy-optimizer','ha-energy-insights','ha-energy-email'])for(const admin of [true,false]){
      const f=await mount(t,{name,language,admin,down:true});const text=f.text();
      assert.match(text,(admin?ADMIN:HOUSE)[language],`${name} ${admin}`);if(!admin)assert.doesNotMatch(text,/Settings →|Ustawienia →/);
      f.state.down=[];const retry=[...f.root.querySelectorAll('button')].find(b=>/^(Retry|Ponów|Spróbuj ponownie)$/.test(b.textContent.trim()));assert.ok(retry,'retry');
      retry.click();await settle();assert.equal(f.card._build1ClientV53.state().status,'ready');assert.doesNotMatch(f.text(),(admin?ADMIN:HOUSE)[language]);
    }
  });
  test(`${language}: Reports says a refused send was not sent`,async t=>{
    const f=await mount(t,{name:'ha-energy-optimizer',language});await f.act('section','reports');
    f.state.down=['send_now'];await f.act('send-now');
    for(const a of ['review','confirm']){const b=f.root.querySelector(`[data-report-action="${a}"]`);assert.ok(b,a);b.click();await settle();}
    const area=f.text('[data-build1-reports-host]').replace(/^.*?\}(?=[^{}]*$)/,'');assert.match(area,ADMIN[language]);assert.match(area,language==='pl'?/Nie wysłano\./:/Not sent\./);assert.doesNotMatch(area,UNSURE);
  });
}

for(const language of ['en','pl'])test(`${language}: access settings and the tariff editor were "not saved", not "unconfirmed"`,async()=>{
  const {createFeatureAccessV53}=require('../shared/ha-tools-feature-access.js'),{createTariffSettingsV3}=require('../shared/ha-tools-tariff-settings.js'),{createTariffGuardV3}=require('../shared/ha-tools-tariff-guard.js');
  const dom=new JSDOM('<details></details><div></div>',{url:'http://localhost/'}),d=dom.window.document,notSaved=language==='pl'?/Nie zapisano zmian\./:/No changes were saved\./;
  let refuse=false;const none={visible:{mode:'inherit'},read:{mode:'inherit'}},all={...none,execute:{mode:'inherit'}};
  const profile={schema:1,currency:'EUR',timezone:'UTC',clock:{mode:'civil'},priceBasis:'gross',defaultZone:'day',zones:[{id:'day',energyRate:1,variableRate:0}]};
  const hass={user:{id:'u',is_admin:true,is_active:true},language,locale:{language},states:{},config:{time_zone:'UTC',currency:'EUR'},connected:true,connection:{connected:true},callWS:async q=>{
    if(q.type==='config/auth/list')return [];if(refuse)throw refusal(q.type.split('/')[1]);
    if(q.type.endsWith('feature_access'))return {status:'ready',revision:1,policy:{schema:1,features:{energy_analysis:none,energy_tariff:all,energy_reports:all,log_reports:all}}};
    return {profile,revision:3,updated_at:'2026-10-01T00:00:00Z'};}};
  const guard=createTariffGuardV3({getHass:()=>hass,browser:null}),card=Object.assign(d.body.appendChild(d.createElement('section')),{_hass:hass,_activeTab:'config'});
  const access=createFeatureAccessV53({card,guard}),host=d.querySelector('details');host.innerHTML='<summary>x</summary><div data-feature-access-body></div>';
  access.mount(host);host.open=true;host.dispatchEvent(new dom.window.Event('toggle'));await settle();
  const select=host.querySelector('select');assert.ok(select,host.textContent);select.value='admin';select.dispatchEvent(new dom.window.Event('change',{bubbles:true}));
  refuse=true;host.querySelector('#feature-access-save').click();await settle();
  const said=host.querySelector('[data-feature-access=status]').textContent;assert.match(said,ADMIN[language]);assert.match(said,notSaved);
  assert.equal(host.querySelector('#feature-access-save').disabled,false,'the draft can be saved again');access.stop();
  refuse=true;const state={profile,revision:3,status:'not_checked',busy:false},box=d.body.appendChild(d.createElement('div'));
  const editor=createTariffSettingsV3({root:box,getHass:()=>hass,language,state,guard,validate:()=>({valid:true})});editor.render();box.querySelector('[data-action="save"]').click();await settle();
  assert.equal(state.status,'error',state.message);assert.match(state.message,ADMIN[language]);assert.match(state.message,language==='pl'?/Taryfa nie została zapisana/:/The tariff was not saved/);assert.notEqual(state.writeUnconfirmed,true);
  editor.dispose();guard.dispose();dom.window.close();
});

test('a send after the integration was started again goes out without a refresh first',async t=>{
  const f=await mount(t,{native:true,down:true});await f.card._loadEmailBackendConfig();assert.equal(f.card._emailBackendNotLoaded,true);
  await f.card._sendReportViaBackend('daily');await settle();assert.equal(f.card._sendResult.reason,'not_loaded');assert.equal(f.calls.filter(q=>q.type.endsWith('send_now')).length,0);
  f.state.down=[];await f.card._sendReportViaBackend('daily');await settle();assert.equal(f.calls.filter(q=>q.type.endsWith('send_now')).length,1);
});

test('Schedule tab: 620 schedules load, 25 at a time, focus and a saved row stay in view',async t=>{
  const f=await mount(t,{native:true,list:rows(620)});f.card.setActiveTab('schedule');await settle();
  const shown=()=>f.root.querySelectorAll('.server-schedule-list article').length;
  assert.equal(shown(),25);assert.equal(f.text('[data-schedule-count]'),'Shown 25 of 620');
  await f.click('schedule-more');assert.equal(shown(),50);assert.equal(f.root.activeElement.id,'schedule-edit-25');
  await f.click('schedule-edit-30');assert.equal(f.root.activeElement.id,'schedule-cadence');await f.click('schedule-cancel');assert.equal(f.root.activeElement.id,'schedule-edit-30');
  await f.click('schedule-new');f.root.getElementById('schedule-save').focus();await f.click('schedule-save');
  assert.equal(f.card._serverSchedules.model().status.reason,'saved');assert.equal(shown(),51);assert.equal(f.root.activeElement.id,'schedule-edit-620');
  assert.equal(f.text('[data-schedule-count]'),'Shown 51 of 621');
});
test('no counter up to 25 schedules',async t=>{
  const f=await mount(t,{native:true,list:rows(25)});f.card.setActiveTab('schedule');await settle();
  assert.equal(f.root.querySelectorAll('.server-schedule-list article').length,25);assert.equal(f.root.querySelector('[data-schedule-count]'),null);assert.equal(f.root.getElementById('schedule-more'),null);
});
test('Reports lists schedules 25 at a time too',async t=>{
  const f=await mount(t,{name:'ha-energy-optimizer',language:'pl',list:rows(60)});await f.act('section','reports');
  const edits=()=>[...f.root.querySelectorAll('[data-energy-build1="schedule-edit"]')];
  assert.equal(edits().length,25);assert.equal(f.text('[data-schedule-count]'),'Pokazano 25 z 60');
  await f.act('schedule-more');assert.equal(edits().length,50);assert.equal(f.root.activeElement.dataset.value,'energy-25');
  await f.act('schedule-more');assert.equal(edits().length,60);assert.equal(f.root.querySelector('[data-energy-build1="schedule-more"]'),null);
});
test('older automations: every state is a word in the language of the card',async t=>{
  for(const [language,missing,on,other] of [['pl','Nie utworzono','Aktywny','Nieznany stan'],['en','Not created','Active','Unknown state']]){
    const f=await mount(t,{language,native:true}),read=()=>{const d=new JSDOM(f.card._renderLegacyScheduleTab(true)).window.document;return {ids:d.querySelector('.legacy-schedule-ids').textContent,badges:[...d.querySelectorAll('.schedule-name+.badge')].slice(-3).map(b=>b.textContent.trim())};};
    let r=read();assert.equal(r.ids.split(missing).length-1,3);assert.doesNotMatch(r.ids,/missing/);assert.deepEqual(r.badges,[missing,missing,missing]);
    f.card._hass={...f.card._hass,states:{'automation.send_daily_energy_report':{state:'on',attributes:{}},'automation.send_weekly_energy_report':{state:'unavailable',attributes:{}}}};
    r=read();assert.match(r.ids,new RegExp(on));assert.match(r.ids,new RegExp(other));assert.ok(r.badges[0].includes(on)&&r.badges[1].includes(other));
  }
});
