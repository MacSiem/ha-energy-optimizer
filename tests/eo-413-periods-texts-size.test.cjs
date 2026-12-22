'use strict';
// 4.1.3: periods that have not started, arrows that say why they are unavailable, long
// yearly reads, plain wording per account, the size of the card file and clean tracked files.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {JSDOM,VirtualConsole}=require('jsdom');
const {createTariffGuardV3}=require('../shared/ha-tools-tariff-guard.js');
const {createEnergyModelV53}=require('../shared/ha-tools-energy-model.js');
const root=path.join(__dirname,'..'),read=f=>readFileSync(path.join(root,f),'utf8');
const bundle=read('ha-energy-optimizer.js'),golden=()=>structuredClone(JSON.parse(read('tests/fixtures/build1/golden-energy-2026-10-17.json')).model);
const tick=async()=>{for(let i=0;i<300;i++)await Promise.resolve();};
const NOW=Date.parse('2026-10-17T12:00:00Z');
const caps={status:'ready',revision:1,energy_model_schema:'ha_tools.energy_report/1',capabilities:{energy_analysis:{visible:true,read:true},energy_tariff:{visible:true,read:true,execute:false},energy_reports:{visible:true,read:true,execute:false}}};
// The shipped file on a page whose clock stands still; `answer` decides each model read.
async function mount({name='ha-energy-optimizer',language='en',admin=true,answer=()=>golden(),config={},grants=caps}={}){
  const dom=new JSDOM('<body></body>',{url:'http://localhost/',pretendToBeVisual:true,runScripts:'outside-only',virtualConsole:new VirtualConsole()}),w=dom.window;
  const Real=w.Date;w.Date=class extends Real{constructor(...a){super(...(a.length?a:[NOW]));}static now(){return NOW;}};
  w.structuredClone=structuredClone;w.ResizeObserver=class{observe(){}disconnect(){}unobserve(){}};w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});w.HTMLCanvasElement.prototype.getContext=()=>null;w.eval(bundle);
  const reads=[],connection={connected:true,subscribeMessage:async()=>()=>{},subscribeEvents:async()=>()=>{},addEventListener(){},removeEventListener(){}};
  const hass={language,locale:{language,time_format:'24',number_format:'language',time_zone:'server'},themes:{themes:{},darkMode:false},config:{time_zone:'Europe/Warsaw',currency:'PLN'},user:{id:'u',is_admin:admin,is_active:true},states:{},connected:true,connection,callService(){throw Error('write');},callApi:async()=>[],
    callWS:async q=>{if(q.type.endsWith('feature_capabilities'))return structuredClone(grants);if(q.type.endsWith('/energy_report')&&q.representation==='model'){reads.push(q);return answer(q);}if(q.type.endsWith('/get_tariff'))return {profile:{schema:0},revision:0};throw {code:'unknown_command'};}};
  const card=w.document.createElement(name);card.setConfig({show_support:false,show_help:false,...config});w.document.body.append(card);card.hass=hass;await tick();
  return {w,card,hass,reads,root:card.shadowRoot,choose:async s=>{card._build1SelectionV53={mode:'full',...s};card._build1ClientV53.update(card._build1SelectionV53);await tick();},arrow:a=>card.shadowRoot.querySelector(`[data-energy-build1="${a}"]`),header:()=>card.shadowRoot.querySelector('[data-build1-content]').textContent.replace(/\s+/g,' '),close:()=>{card.remove();w.close();}};
}

for(const [language,sentence,labels,next] of [
  ['en','this period has not started yet',{day:/20 Oct|Oct 20/,week:/19.*25/,month:/November 2026/,year:/2027/},'Next period. The next period has not started yet'],
  ['pl','ten okres jeszcze się nie zaczął',{day:/20 paź/,week:/19.*25/,month:/listopad 2026/,year:/2027/},'Następny okres. Następny okres jeszcze się nie zaczął']])
test(`${language}: a period that has not started says so in the header; the greyed arrow says why`,async()=>{
  const f=await mount({language});try{
    for(const [period,date] of [['day','2026-10-20'],['week','2026-10-21'],['month','2026-11-03'],['year','2027-02-01']]){
      const before=f.reads.length;await f.choose({period,date});
      const text=f.header();assert.ok(text.includes(sentence),`${period}: ${text}`);assert.match(text,labels[period]);
      assert.doesNotMatch(text,/No data|Brak danych|no data|brak danych/);assert.equal(f.reads.length,before,'nothing is read');
      const b=f.arrow('next');assert.equal(b.disabled,true);assert.equal(b.getAttribute('aria-label'),next);assert.equal(b.title,next.split('. ')[1]);
      assert.equal(f.arrow('previous').disabled,false);assert.equal(f.arrow('previous').hasAttribute('title'),false);
    }
    await f.choose({period:'month',date:'2026-11-03'});f.arrow('previous').click();await tick();
    assert.equal(f.card._build1ClientV53.state().selection.date,'2026-10-01','back leads to the current month');
  }finally{f.close();}
});

test('arrows give the reason without access, without Energy and without a connection',async()=>{
  for(const [language,denied,setup,offline] of [['en','no access to energy data','Energy dashboard is not configured','No connection to Home Assistant'],['pl','nie ma dostępu do danych energii','Panel Energia nie jest skonfigurowany','Brak połączenia z Home Assistant']]){
    const f=await mount({language,answer:()=>{throw {code:'energy_not_configured'};}});try{
      const s=f.card._build1ClientV53;
      if(s.state().status==='not_configured')for(const a of ['previous','next']){assert.match(f.arrow(a).title,new RegExp(setup));assert.match(f.arrow(a).getAttribute('aria-label'),new RegExp(setup));}
      else assert.fail('status '+s.state().status);
      f.hass.connected=false;f.hass.connection.connected=false;f.card.hass={...f.hass};await tick();
      for(const a of ['previous','next'])if(f.arrow(a)){assert.equal(f.arrow(a).disabled,true);assert.match(f.arrow(a).title,new RegExp(offline));}
    }finally{f.close();}
    const none=structuredClone(caps);for(const g of Object.values(none.capabilities))g.visible=g.read=false;
    const d=await mount({language,admin:false,grants:none});try{assert.equal(d.card._build1ClientV53.state().status,'denied');if(d.arrow('next'))assert.match(d.arrow('next').title,new RegExp(denied));}finally{d.close();}
  }
});

test('a year that takes minutes: steady progress, another period can be chosen, the old answer never replaces it',async()=>{
  const waiting=[];
  const f=await mount({language:'pl',answer:q=>q.period==='year'?new Promise(r=>waiting.push(r)):Object.assign(golden(),{period:{...golden().period,kind:q.period}})});try{
    await f.choose({period:'year',date:'2026-01-01'});assert.equal(waiting.length,1);
    const wait=f.root.querySelector('.wait');assert.ok(wait);assert.match(wait.textContent,/minutę lub dwie.*wybrać inny okres/);assert.match(f.header(),/2026/);
    for(let i=0;i<5;i++){f.hass.states={['sensor.x'+i]:{state:'1',attributes:{}}};f.card.hass={...f.hass};await tick();}
    assert.equal(f.root.querySelector('.wait'),wait,'the progress is not drawn again on every update');
    assert.equal(f.arrow('previous').disabled,false,'the period can be changed while one loads');
    const tabs=()=>[...f.root.querySelectorAll('[data-energy-build1="section"]')].filter(b=>!b.hidden).map(b=>b.dataset.value).join();const before=tabs();assert.match(before,/overview,breakdown,costs/);
    await f.choose({period:'month',date:'2026-09-01'});assert.equal(f.card._build1ClientV53.state().model,null);assert.equal(tabs(),before,'the tabs stay while the new period waits');
    waiting[0](Object.assign(golden(),{period:{...golden().period,kind:'year'}}));await tick();
    const s=f.card._build1ClientV53.state();assert.equal(s.selection.period,'month');assert.notEqual(s.model?.period.kind,'year');
  }finally{f.close();}
});

test('after a failed read the tabs stay, with the reason and a retry',async()=>{
  let fail=false;const f=await mount({answer:()=>{if(fail)throw {code:'timeout'};return golden();}});try{
    fail=true;await f.choose({period:'month',date:'2026-09-01'});assert.equal(f.card._build1ClientV53.state().status,'error');
    assert.deepEqual([...f.root.querySelectorAll('[data-energy-build1="section"]')].filter(b=>!b.hidden).map(b=>b.dataset.value).slice(0,3),['overview','breakdown','costs']);
    assert.match(f.root.querySelector('[data-build1-extra]').textContent,/Loading took too long.*Retry/);assert.match(f.header(),/September 2026/);assert.equal(f.arrow('next').disabled,false);
  }finally{f.close();}
});

function client(){
  const waiting=[],connection={connected:true,subscribeMessage:async()=>()=>{}};
  const hass={user:{id:'A',is_active:true,is_admin:true},connected:true,connection,config:{time_zone:'Europe/Warsaw'},locale:{language:'pl'},callWS:q=>{
    if(q.type.endsWith('feature_capabilities'))return Promise.resolve(structuredClone(caps));
    const m=golden();m.period.kind=q.period;m.period.timezone='Europe/Warsaw';if(q.mode==='so_far')return Promise.resolve(m);
    return new Promise(r=>waiting.push({q,answer:()=>r(m)}));}};
  const card={isConnected:true,_hass:hass},guard=createTariffGuardV3({getHass:()=>card._hass,browser:null});
  const c=createEnergyModelV53({card,guard,format:{forHass:()=>({language:'pl',dateLanguage:'pl',timeZone:'Europe/Warsaw',hourCycle:'h23'})}});
  return {c,waiting,stop:()=>{c.stop();guard.dispose();}};
}
test('a period stuck behind a read that never ends times out with a retry and still loads when the answer comes',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});const h=client();
  try{
    h.c.update({period:'year',mode:'full'});await tick();h.c.update({period:'month',mode:'full'});await tick();
    assert.equal(h.c.state().status,'loading');
    t.mock.timers.tick(299000);await tick();assert.equal(h.c.state().status,'loading');
    t.mock.timers.tick(2000);await tick();
    assert.deepEqual([h.c.state().status,h.c.state().error],['error','timeout']);
    h.waiting[0].answer();await tick();assert.deepEqual(h.waiting.map(x=>x.q.period),['year','month']);h.waiting[1].answer();await tick();
    assert.equal(h.c.state().status,'ready');assert.equal(h.c.state().model.period.kind,'month');
  }finally{h.stop();t.mock.timers.reset();}
});

// The full cards without the shared report, as shown with an older or missing HA Tools Email.
async function plain(admin,language){
  const f=await mount({language,admin});try{f.card._currentPowerW=null;return f.card._powerMarkupV4();}finally{f.close();}
}
test('report lists say "none" only after they were read',()=>{
  const {createEnergyBuild1ViewV53}=require('../shared/ha-tools-energy-build1-view.js');
  for(const [language,loading,error,admins,none] of [['en',/Loading…/,/could not be loaded/,/Only administrators/,/No schedules yet/],['pl',/Wczytywanie…/,/Nie udało się wczytać/,/tylko administratorzy/,/Brak harmonogramów/]]){
    const text=status=>new JSDOM(createEnergyBuild1ViewV53({language}).markup(null,{section:'reports',reportAccess:true,schedules:[],deliveries:[],schedulesStatus:status,deliveriesStatus:status})).window.document.querySelector('.list').textContent;
    assert.match(text('loading'),loading);assert.match(text('error'),error);assert.match(text('administrators'),admins);assert.match(text('ready'),none);
    for(const status of ['loading','error','administrators'])assert.doesNotMatch(text(status),none);
  }
});
test('only administrators see the guide for the live power sensor',async()=>{
  for(const language of ['en','pl']){assert.match(await plain(true,language),/data-power-setup/);assert.equal(await plain(false,language),'');}
});

test('visible texts use plain words, not internal names',()=>{
  const words=/\bRecorder\b|\bbackend|\breadback\b|\bIANA\b|\brewizj|\bjawnie\b|\bświadomie\b|\bexplicitly\b|podzbiór|\bprovenance\b|\blegacy\b|input_text|\bSMTP\b|semantyk/i;
  const offenders=[];
  for(const file of ['shared/ha-tools-energy-build1-view.js','shared/ha-tools-energy-build1-host.js','shared/ha-tools-energy-patterns-view.js','shared/ha-tools-energy-analysis-view.js','shared/ha-tools-energy-analysis-host.js','shared/ha-tools-energy-reports-actions.js','shared/ha-tools-energy-card-options.js','shared/ha-tools-tariff-settings.js','shared/ha-tools-tariff-host.js','shared/ha-tools-feature-access.js'])
    // Text pairs: t('English','Polski'), text(card,'English','Polski'), tr('Polski','English').
    for(const m of read(file).matchAll(/\b(?:t|tr|text|_text)\((?:\w+,\s*)?'((?:[^'\\]|\\.)*)',\s*'((?:[^'\\]|\\.)*)'/g))
      for(const s of [m[1],m[2]])if(words.test(s))offenders.push(`${file}: ${s}`);
  assert.deepEqual(offenders,[]);
});

test('the card file carries only the chart parts it draws and stays below 1.03 MB',()=>{
  const vendor=read('src/chart-vendor.js');
  assert.ok(Buffer.byteLength(vendor)<170000);
  const {w,close}=(()=>{const dom=new JSDOM('',{runScripts:'outside-only'});dom.window.eval(vendor+';window.Chart=HA_ENERGY_CHART;');return {w:dom.window,close:()=>dom.window.close()};})();
  try{assert.equal(w.Chart.version,'4.5.1');for(const id of ['bar'])assert.ok(w.Chart.registry.getController(id));for(const id of ['pie','line','radar'])assert.throws(()=>w.Chart.registry.getController(id));}finally{close();}
  assert.ok(Buffer.byteLength(bundle)<1030000,'raw '+Buffer.byteLength(bundle));
});

test('no tracked file names a folder of the computer it was made on',()=>{
  const local=new RegExp(['Users','Volumes','private/tmp'].map(d=>'/'+d+(d==='private/tmp'?'':'/')).join('|'));
  let files;try{files=execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']}).split('\0').filter(Boolean);}catch(_){files=['docs/screenshots/marketing/shots.json'];}
  const hits=files.filter(f=>/\.(json|js|cjs|mjs|md|html|yml|yaml|py|txt)$/.test(f)).filter(f=>{try{return local.test(read(f));}catch(_){return false;}});
  assert.deepEqual(hits,[]);
  const shots=JSON.parse(read('docs/screenshots/marketing/shots.json'));assert.equal(shots.root,'<root>');assert.equal(shots.out,'docs/screenshots/marketing');
});
