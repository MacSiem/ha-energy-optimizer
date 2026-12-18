'use strict';
// 4.1.2 regressions found on the home HA test of candidate 93a2e2e (EO-P1 to EO-P4).
const {test}=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {JSDOM}=require('jsdom');
const {createEnergyAnalysisV53}=require('../shared/ha-tools-energy-analysis.js');
const {createEnergyPatternsViewV53}=require('../shared/ha-tools-energy-patterns-view.js');
const {createEnergyBuild1ViewV53}=require('../shared/ha-tools-energy-build1-view.js');
const {createTariffGuardV3}=require('../shared/ha-tools-tariff-guard.js');
const {createEnergyModelV53}=require('../shared/ha-tools-energy-model.js');
const root=path.join(__dirname,'..'),read=f=>readFileSync(path.join(root,f),'utf8');
const clone=v=>JSON.parse(JSON.stringify(v));
const tick=async()=>{for(let i=0;i<200;i++)await Promise.resolve();};

// EO-P1. Fixture produced by HA Tools Email 2.5.0's own patterns producer (see provenance).
const patternsText=read('tests/fixtures/patterns-email-2.5.0.json');
const patterns=JSON.parse(patternsText);
async function readPatterns(dto){
  const card={isConnected:true,_hass:{user:{id:'u',is_active:true,is_admin:true},connected:true,connection:{connected:true},config:{time_zone:'Europe/Warsaw'},callWS:async()=>clone(dto)}};
  const client=createEnergyAnalysisV53({card});client.connect();
  return client.read({kind:'patterns',days:dto.window.days});
}
test('EO-P1 fixture is the recorded HA Tools Email 2.5.0 patterns output',()=>{
  const provenance=JSON.parse(read('tests/fixtures/patterns-email-2.5.0-provenance.json'));
  assert.equal(crypto.createHash('sha256').update(patternsText).digest('hex'),provenance.sha256);
  assert.equal(patterns.snapshot_id,provenance.snapshot_id);assert.equal(provenance.backend_tag,'v2.5.0');
  // The real DTO carries the boolean proof flag on every day and hour breakdown.
  for(const row of [...patterns.patterns.days,...patterns.patterns.hours])assert.equal(typeof row.zone_breakdown.reconciles_recorded_kwh,'boolean');
});
test('EO-P1 Patterns accept the boolean zone_breakdown.reconciles_recorded_kwh from HA Tools Email 2.5.0',async()=>{
  const state=await readPatterns(patterns);
  assert.equal(state.error,null);assert.equal(state.status,'ready');assert.equal(state.snapshot.snapshot_id,patterns.snapshot_id);
});
test('EO-P1 exception is limited to the zone_breakdown proof flag',async()=>{
  const cases=[
    dto=>{dto.patterns.days[0].zone_breakdown.reconciles_recorded_kwh='true';},
    dto=>{dto.patterns.hours[3].zone_breakdown.reconciles_recorded_kwh=1;},
    dto=>{dto.patterns.days[0].reconciles_recorded_kwh=true;},
    dto=>{dto.patterns.days[0].recorded_kwh=true;},
    dto=>{dto.patterns.hours[0].zone_breakdown.zones[0].recorded_kwh=false;},
    dto=>{dto.patterns.days[0].zone_breakdown.unattributed.recorded_kwh=true;},
    dto=>{dto.totals.kwh=true;},
  ];
  for(const mutate of cases){const dto=clone(patterns);mutate(dto);const state=await readPatterns(dto);assert.equal(state.status,'error');assert.equal(state.error,'invalid_patterns_response');}
});
test('EO-P1 the accepted 2.5.0 DTO renders Patterns rows, not the unavailable state',()=>{
  const view=createEnergyPatternsViewV53({card:{_hass:{config:{time_zone:'Europe/Warsaw'},locale:{language:'pl',time_zone:'server',time_format:'24'}}}});
  const dom=new JSDOM(view.markup(patterns,{view:'data'})),doc=dom.window.document;
  try{assert.equal(doc.querySelectorAll('[data-pattern-row]').length,patterns.patterns.days.length);assert.doesNotMatch(doc.body.textContent,/niedostępne|unavailable/i);}finally{dom.window.close();}
});
test('EO-P1 every card bundle carries the fixed patterns validator',()=>{
  for(const file of ['src/optimizer.js','src/energy-insights.js','src/energy-email.js'])assert.match(read(file),/key==='reconciles_recorded_kwh'&&parent==='zone_breakdown'/);
});

// EO-P2.
test('EO-P2 schedule list names the cadence like the delivery history, in Polish and English',()=>{
  const schedules=[{id:'a',cadence:'daily',time:'07:30',channel:'email',enabled:true},{id:'b',cadence:'weekly',time:'08:00',channel:'email',enabled:true},{id:'c',cadence:'monthly',time:'08:00',channel:'email',enabled:true},{id:'d',name:'Raport rodzinny',cadence:'weekly',time:'09:00',channel:'email',enabled:false}];
  for(const [language,names] of [['pl',['Dzienny','Tygodniowy','Miesięczny']],['en',['Daily','Weekly','Monthly']]]){
    const view=createEnergyBuild1ViewV53({language});
    const dom=new JSDOM(view.markup(null,{section:'reports',reportAccess:true,schedules,deliveries:[]}));
    try{
      const items=[...dom.window.document.querySelectorAll('.list .it .txt')].slice(0,4).map(n=>[n.firstChild.textContent,n.querySelector('small').textContent]);
      assert.deepEqual(items.slice(0,3).map(i=>i[0]),names);
      for(const [title,line] of items){assert.doesNotMatch(title+' '+line,/\b(daily|weekly|monthly)\b/);}
      assert.equal(items[3][0],'Raport rodzinny');assert.match(items[3][1],new RegExp('^'+names[1]+' · 09:00'));
      assert.match(items[0][1],/^07:30 · /);
    }finally{dom.window.close();}
  }
});

// EO-P3.
test('EO-P3 preview CSP has no navigate-to and keeps the sandbox and every other directive',()=>{
  for(const file of ['shared/ha-tools-energy-build1-host.js','shared/ha-tools-energy-report.js','src/optimizer.js','src/energy-insights.js','src/energy-email.js','ha-energy-optimizer.js'])assert.doesNotMatch(read(file),/navigate-to/);
  const w=new JSDOM('',{runScripts:'outside-only'}).window;
  const host=read('shared/ha-tools-energy-build1-host.js').replace(/^if\(typeof module[^\n]*\n/m,'');
  w.eval(host.split('// Installed outside generated constructor bodies')[0]+';window.previewDocument=energyBuild1PreviewDocumentV53;');
  const html=w.previewDocument('<html><head></head><body><script>window.PWNED=1</script><a href="https://example.invalid/">x</a></body></html>','dark',w.document);
  const policy=new JSDOM(html).window.document.querySelector('meta[http-equiv="Content-Security-Policy"]').content;
  assert.equal(policy,"default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'");
  assert.equal(w.PWNED,undefined);w.close();
  // The iframe itself stays fully sandboxed: no scripts, top navigation, popups or forms.
  const source=read('shared/ha-tools-energy-build1-host.js');
  assert.match(source,/frame\.setAttribute\('sandbox',''\);frame\.setAttribute\('referrerpolicy','no-referrer'\)/);
  assert.match(read('shared/ha-tools-energy-report.js'),/frame\.setAttribute\('sandbox',''\);frame\.setAttribute\('referrerpolicy','no-referrer'\)/);
  assert.match(read('shared/ha-tools-energy-report.js'),/content="default-src \\'none\\'; style-src \\'unsafe-inline\\'; base-uri \\'none\\'; form-action \\'none\\'">/);
});

// EO-P4. Real guard and model client; backend latency is controlled per request.
const golden=()=>clone(JSON.parse(read('tests/fixtures/build1/golden-energy-2026-10-17.json')).model);
const caps={status:'ready',revision:1,energy_model_schema:'ha_tools.energy_report/1',capabilities:{energy_analysis:{visible:true,read:true},energy_reports:{visible:true,read:true,execute:false}}};
function harness(){
  const calls=[],waiting=[];let subscriber=null;
  const model=q=>{const m=golden();m.period.kind=q.period;m.period.timezone='Europe/Warsaw';m.tag=q.period+(q.mode==='so_far'?':live':'');return m;};
  const connection={connected:true,subscribeMessage:async fn=>{subscriber=fn;return()=>{subscriber=null;};}};
  const hass={user:{id:'A',is_active:true,is_admin:false},connected:true,connection,config:{time_zone:'Europe/Warsaw'},locale:{language:'pl'},
    callWS:q=>{calls.push(q);if(q.type.endsWith('feature_capabilities'))return Promise.resolve(clone(caps));
      if(q.mode==='so_far')return Promise.resolve(model(q));
      return new Promise((resolve,reject)=>waiting.push({q,resolve:()=>resolve(model(q)),reject}));}};
  const card={isConnected:true,_hass:hass};
  const guard=createTariffGuardV3({getHass:()=>card._hass,browser:null});
  const client=createEnergyModelV53({card,guard,format:{forHass:()=>({language:'pl',dateLanguage:'pl',timeZone:'Europe/Warsaw',hourCycle:'h23'})}});
  const reads=()=>calls.filter(q=>q.type.endsWith('/energy_report')&&q.mode==='full').map(q=>q.period);
  const next=period=>{const i=waiting.findIndex(w=>w.q.period===period);assert.ok(i>=0,'pending '+period);return waiting.splice(i,1)[0];};
  return {client,guard,calls,reads,next,signal:()=>subscriber?.({}),stop:()=>{client.stop();guard.dispose();}};
}
test('EO-P4 newest period wins and shows loading while an older read holds the wire',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});const h=harness();
  try{
    h.client.update({period:'year',mode:'full'});await tick();assert.deepEqual(h.reads(),['year']);
    h.client.update({period:'day',mode:'full'});await tick();
    // 93a2e2e showed status idle here, which the card renders as "Energy report unavailable".
    assert.equal(h.client.state().status,'loading');assert.equal(h.client.state().model,null);
    h.client.update({period:'week',mode:'full'});h.client.update({period:'month',mode:'full'});await tick();
    assert.equal(h.client.state().status,'loading');assert.deepEqual(h.reads(),['year']);
    t.mock.timers.tick(64000);h.next('year').resolve();await tick();
    assert.notEqual(h.client.state().model?.tag,'year');assert.deepEqual(h.reads(),['year','month']);assert.equal(h.client.state().status,'loading');
    h.next('month').resolve();await tick();
    assert.equal(h.client.state().status,'ready');assert.equal(h.client.state().model.tag,'month');assert.equal(h.client.state().selection.period,'month');
  }finally{h.stop();t.mock.timers.reset();}
});
test('EO-P4 an older read failing or timing out never overwrites the newer period',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});const h=harness();
  try{
    h.client.update({period:'year',mode:'full'});await tick();
    h.client.update({period:'day',mode:'full'});await tick();
    t.mock.timers.tick(240000);await tick();// public deadline of the older yearly read
    assert.equal(h.client.state().status,'loading');assert.equal(h.client.state().error,null);
    h.next('year').reject({code:'energy_analysis_unavailable'});await tick();
    assert.equal(h.client.state().status,'loading');assert.deepEqual(h.reads(),['year','day']);
    h.next('day').resolve();await tick();
    assert.equal(h.client.state().status,'ready');assert.equal(h.client.state().model.tag,'day');
  }finally{h.stop();t.mock.timers.reset();}
});
test('EO-P4 a yearly read of about 64 s stays loading and loads on its own',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});const h=harness();
  try{
    h.client.update({period:'year',mode:'full'});await tick();
    for(let s=0;s<64;s+=8){t.mock.timers.tick(8000);await tick();assert.equal(h.client.state().status,'loading');}
    h.next('year').resolve();await tick();
    assert.equal(h.client.state().status,'ready');assert.equal(h.client.state().model.tag,'year');assert.deepEqual(h.reads(),['year']);
  }finally{h.stop();t.mock.timers.reset();}
});
test('EO-P4 a month read queued behind a yearly scan is not cut off after 15 s',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});const h=harness();
  try{
    h.client.update({period:'month',mode:'full'});await tick();
    t.mock.timers.tick(70000);await tick();
    // 93a2e2e rejected this read after 15 s and stayed on "Energy report unavailable".
    assert.equal(h.client.state().status,'loading');
    h.next('month').resolve();await tick();
    assert.equal(h.client.state().status,'ready');assert.equal(h.client.state().model.tag,'month');
  }finally{h.stop();t.mock.timers.reset();}
});
test('EO-P4 a timed-out newest read keeps loading and reads the newest period again once the wire settles',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});const h=harness();
  try{
    h.client.update({period:'week',mode:'full'});await tick();
    t.mock.timers.tick(120000);await tick();
    assert.equal(h.client.state().status,'loading');assert.equal(h.guard.occupied(),true);
    h.next('week').resolve();await tick();// the late answer settles the wire; the public promise had timed out
    assert.deepEqual(h.reads(),['week','week']);
    h.next('week').resolve();await tick();
    assert.equal(h.client.state().status,'ready');assert.equal(h.client.state().model.tag,'week');
    // A second timeout for the same selection reports the error instead of retrying forever.
    h.client.update({period:'month',mode:'full'});await tick();
    t.mock.timers.tick(120000);await tick();h.next('month').reject({code:'late'});await tick();
    t.mock.timers.tick(120000);await tick();
    assert.equal(h.client.state().status,'error');
  }finally{h.stop();t.mock.timers.reset();}
});
test('EO-P4 a server update during a yearly read shows that read, re-checks grants and reads the year again only when it is 30 min old',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});const h=harness();
  try{
    h.client.update({period:'day',mode:'full'});await tick();h.next('day').resolve();await tick();
    h.client.update({period:'year',mode:'full'});await tick();
    t.mock.timers.tick(30000);h.signal();await tick();
    assert.deepEqual(h.reads(),['day','year']);
    const caps=()=>h.calls.filter(q=>q.type.endsWith('feature_capabilities')).length,before=caps();
    t.mock.timers.tick(34000);h.next('year').resolve();await tick();
    // 4.1.2 round 4 (EO-P6): the fresh year is not read again; only the grants are confirmed.
    assert.equal(h.client.state().model.tag,'year');assert.deepEqual(h.reads(),['day','year']);assert.equal(caps(),before+1);
    assert.equal(h.client.state().status,'ready');
    t.mock.timers.tick(30*60000);await tick();
    assert.deepEqual(h.reads(),['day','year','year']);assert.equal(h.client.state().model.tag,'year','the old year stays on screen');
    h.next('year').resolve();await tick();
    assert.equal(h.client.state().status,'ready');assert.deepEqual(h.reads(),['day','year','year']);
  }finally{h.stop();t.mock.timers.reset();}
});

// Send history module: byte-identical with HA Tools Email Reports dcdcfa4 (no raw "Unknown").
test('send history module matches HA Tools Email Reports dcdcfa4 and labels unknown origin as No data',()=>{
  const text=read('shared/ha-tools-email-history.js');
  assert.equal(crypto.createHash('sha256').update(text).digest('hex'),'abb7f81ff39ce6d8dff01a7190cbe5a99cf2aea904238ed966d001338e3ccb0f');
  assert.equal(JSON.parse(read('generated-sources.json')).sharedEmailHistory.inlineSha256,'31127e4f1a55de3da78bc5b18d75a7b398b6e428238a05c60dadb1f5d95a307c');
  assert.doesNotMatch(text,/'Unknown'|'Nieznane'/);
  assert.match(read('src/energy-email.js'),/unknown: 'Brak danych' \} :\n\s+\{ manual: 'Manual', schedule: 'Scheduled', unknown: 'No data' \}/);
});

// D4 and EN 360 section tabs (kit state matrix on 93a2e2e).
test('Reports actions host has the card side padding, so Refresh starts where the content starts',()=>{
  const source=read('shared/ha-tools-energy-reports-actions.js');
  assert.match(source,/let html='<style>\[data-build1-reports-host\]\{padding:0 16px\}/);
  assert.match(read('shared/ha-tools-energy-build1-view.js'),/\.build1\{[^}]*padding:16px/);
  for(const file of ['src/optimizer.js','src/energy-insights.js','src/energy-email.js'])assert.match(read(file),/\[data-build1-reports-host\]\{padding:0 16px\}/);
});
test('section tabs keep their natural width and use an 8 px gap at 400 px or less',()=>{
  const styles=createEnergyBuild1ViewV53({language:'en'}).styles();
  assert.match(styles,/\.build1 \.tabs2 button\{[^}]*flex:0 0 auto;max-width:none\}/);
  const narrow=styles.indexOf('@container(max-width:400px){.build1 .tabs2{gap:8px}}'),wide=styles.indexOf('@container(max-width:520px){');
  // The narrower rule must come after the 520 px block, which sets the 16 px gap again.
  assert.ok(wide>=0&&narrow>wide);assert.ok(styles.slice(wide,narrow).includes('.build1 .tabs2{gap:16px}'));
});

// Round 3, point 1: a Load preview click is never silent (kit fb29888, Email 2.5.0).
function emailCard({admin=true,language='en',model=m=>m,timeFormat='24',name='ha-energy-email'}={}){
  const vc=new (require('jsdom').VirtualConsole)();
  const dom=new JSDOM('<body></body>',{url:'http://localhost/',pretendToBeVisual:true,runScripts:'outside-only',virtualConsole:vc}),w=dom.window;
  w.structuredClone=structuredClone;w.ResizeObserver=class{observe(){} disconnect(){} unobserve(){}};w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});w.HTMLCanvasElement.prototype.getContext=()=>null;w.fetch=()=>{throw Error('network forbidden');};
  w.eval(read('ha-energy-optimizer.js'));
  const caps={status:'ready',revision:1,energy_model_schema:'ha_tools.energy_report/1',capabilities:{energy_analysis:{visible:true,read:true},energy_tariff:{visible:true,read:true,execute:admin},energy_reports:{visible:true,read:true,execute:admin}}};
  const holds=new Map(),calls=[];let previews=0,failWith=null;
  const hold=type=>{let release;const p=new Promise(r=>release=r);holds.set(type,p);return release;};
  const answer=q=>{
    if(q.type.endsWith('feature_capabilities'))return clone(caps);
    if(q.type.endsWith('/energy_report')&&q.representation==='model'){const m=golden();m.period.kind=q.period;return model(m,q);}
    if(q.type.endsWith('/energy_report')){previews++;return {html:`<p>report ${previews}</p>`,context:{access_purpose:'report_read'},period:{kind:q.period},display:{timezone:q.timezone,language:q.language,date_language:q.date_language,hour_cycle:q.hour_cycle}};}
    if(q.type.endsWith('get_report_status'))return {schema:1,purpose:'energy_report',schedule_state:'disabled'};
    if(q.type.endsWith('list_delivery_targets'))return [{id:'persistent_notification',name:'HA',default:true}];
    if(q.type.endsWith('get_attempt_history'))return {schema:1,attempts:[]};
    if(q.type==='manifest/get')return {domain:'ha_tools_email',version:'2.5.0'};
    if(q.type.endsWith('list_schedules'))return {schedules:[]};
    if(q.type.endsWith('/get_tariff'))return {profile:{schema:0},revision:0};
    if(q.type==='energy/get_prefs')return null;if(q.type==='energy/info')return {cost_sensors:{}};
    throw {code:'unknown_command'};
  };
  const connection={connected:true,subscribeMessage:async()=>()=>{},subscribeEvents:async()=>()=>{},addEventListener(){},removeEventListener(){}};
  const hass={language,locale:{language,time_format:timeFormat,time_zone:'server'},themes:{themes:{},darkMode:false},config:{time_zone:'Europe/Warsaw',currency:'PLN'},user:{id:'fixture',is_admin:admin,is_active:true},states:{},connected:true,connection,callService(){throw Error('write forbidden');},callApi:async()=>[],
    callWS:async q=>{calls.push(q.type);const h=holds.get(q.type.split('/').pop());if(h){holds.delete(q.type.split('/').pop());await h;}const error=failWith?.(q);if(error)throw error;return answer(q);}};
  const card=w.document.createElement(name);card.setConfig({show_support:false,show_help:false});w.document.body.append(card);card.hass=hass;
  const root=()=>card.shadowRoot;
  // Fails chosen reads without replacing callWS (a new callWS is a new connection identity).
  return {w,card,calls,hold,previews:()=>previews,root,fail:fn=>{failWith=fn;},
    load:()=>root().querySelector('[data-energy-build1="preview-load"]'),
    note:()=>root().querySelector('[data-energy-build1-preview]')?.textContent.trim(),
    frame:()=>root().querySelector('[data-energy-build1-preview] iframe'),
    close:()=>{card.remove();w.close();}};
}
test('Load preview while report status is still loading says so, disables itself and opens the preview afterwards',async()=>{
  for(const [language,waiting] of [['en',/The report is still loading/],['pl',/Trwa wczytywanie raportu/]]){
    const f=emailCard({language});
    try{
      const release=f.hold('get_attempt_history');// Reports keeps the shared wire busy
      await tick();await tick();
      f.root().querySelector('[data-energy-build1="section"][data-value="reports"]').click();await tick();
      f.load().click();await tick();
      assert.match(f.note(),waiting);assert.equal(f.previews(),0);
      assert.equal(f.load().disabled,true);assert.equal(f.load().getAttribute('aria-disabled'),'true');
      release();await tick();await tick();await tick();
      assert.equal(f.previews(),1);assert.ok(f.frame()?.srcdoc.includes('report 1'));assert.equal(f.load().disabled,false);
    }finally{f.close();}
  }
});
test('Load preview shows Loading preview from the click until the report arrives',async()=>{
  const f=emailCard({language:'pl'});
  try{
    await tick();await tick();f.root().querySelector('[data-energy-build1="section"][data-value="reports"]').click();await tick();await tick();await tick();
    const release=f.hold('energy_report');
    f.load().click();await tick();
    assert.match(f.note(),/Wczytywanie podglądu…/);assert.equal(f.load().disabled,true);
    release();await tick();
    assert.ok(f.frame()?.srcdoc.includes('report 1'));
  }finally{f.close();}
});
test('a failed or timed-out preview explains itself in Polish and English and offers Retry',async t=>{
  for(const [language,code,pattern] of [['en','energy_report_unavailable',/Preview unavailable\. Check HA Tools Email and retry\./],['pl','energy_report_unavailable',/Podgląd niedostępny/],['en','timeout',/The preview took too long/],['pl','timeout',/Podgląd wczytywał się zbyt długo/]]){
    const view=createEnergyBuild1ViewV53({language});
    const dom=new JSDOM(view.markup(null,{section:'reports',reportAccess:true,schedules:[],deliveries:[],previewStatus:code==='timeout'?'timeout':'error'}));
    try{const holder=dom.window.document.querySelector('[data-energy-build1-preview]');assert.match(holder.textContent,pattern);
      const retry=holder.querySelector('[data-energy-build1="preview-load"]');assert.ok(retry);assert.equal(retry.textContent,language==='pl'?'Ponów':'Retry');
      assert.equal(holder.querySelector('[data-preview-status]').getAttribute('role'),'alert');}finally{dom.window.close();}
  }
  // Model: error and timeout become previewStatus; Retry reads again and succeeds.
  t.mock.timers.enable({apis:['setTimeout']});
  const calls=[];let mode='fail';
  const hass={user:{id:'A',is_active:true,is_admin:false},connected:true,connection:{connected:true,subscribeMessage:async()=>()=>{}},config:{time_zone:'Europe/Warsaw'},locale:{language:'en'},
    callWS:q=>{calls.push(q);if(q.type.endsWith('feature_capabilities'))return Promise.resolve(clone(caps));
      if(q.representation==='model'){const m=golden();m.period.kind=q.period;m.period.timezone='Europe/Warsaw';return Promise.resolve(m);}
      if(mode==='fail')return Promise.reject({code:'energy_analysis_changed'});if(mode==='hang')return new Promise(()=>{});
      return Promise.resolve({html:'<p>ok</p>',context:{access_purpose:'report_read'},period:{kind:q.period},display:{timezone:q.timezone,language:q.language,date_language:q.date_language,hour_cycle:q.hour_cycle}});}};
  const card={isConnected:true,_hass:hass},guard=createTariffGuardV3({getHass:()=>card._hass,browser:null});
  const client=createEnergyModelV53({card,guard,format:{forHass:()=>({language:'en',dateLanguage:'en',timeZone:'Europe/Warsaw',hourCycle:'h23'})}});
  try{
    client.update({period:'day',mode:'full'});await tick();
    assert.equal(await client.preview(),false);assert.equal(client.state().previewStatus,'error');
    mode='ok';assert.equal(await client.preview(),true);assert.equal(client.state().previewStatus,null);assert.equal(client.state().preview.html,'<p>ok</p>');
    mode='hang';const pending=client.preview();await tick();assert.equal(client.state().previewStatus,'loading');
    t.mock.timers.tick(15000);await tick();assert.equal(client.state().previewStatus,'loading','a day preview is not cut off after 15 s');
    t.mock.timers.tick(105000);assert.equal(await pending,false);
    // 4.1.2: the preview on screen stays; only a first preview reports the timeout itself.
    assert.equal(client.state().previewStatus,'refresh_failed');assert.equal(client.state().preview.html,'<p>ok</p>');
  }finally{client.stop();guard.dispose();t.mock.timers.reset();}
});

// Round 3, point 2: a household member without HA Tools Email and without Energy is pointed at the administrator.
function legacyCard(name,{admin=false,language='pl',components=['energy']}={}){
  const dom=new JSDOM('<body></body>',{url:'http://localhost/',pretendToBeVisual:true,runScripts:'outside-only',virtualConsole:new (require('jsdom').VirtualConsole)()}),w=dom.window;
  w.structuredClone=structuredClone;w.ResizeObserver=class{observe(){} disconnect(){} unobserve(){}};w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});w.HTMLCanvasElement.prototype.getContext=()=>null;w.fetch=()=>{throw Error('network forbidden');};
  w.eval(read('ha-energy-optimizer.js'));
  const connection={connected:true,subscribeMessage:async()=>{throw {code:'unknown_command'};},subscribeEvents:async()=>()=>{},addEventListener(){},removeEventListener(){}};
  const hass={language,locale:{language,time_format:'24'},themes:{themes:{},darkMode:false},config:{time_zone:'Europe/Warsaw',currency:'PLN',components},user:{id:'house',is_admin:admin,is_active:true},states:{},connected:true,connection,services:{},callService(){throw Error('write forbidden');},callApi:async()=>[],
    callWS:async q=>{if(q.type==='energy/get_prefs')throw {code:'not_found'};if(q.type==='energy/info')return {cost_sensors:{}};if(q.type==='recorder/statistics_during_period')return {};throw {code:'unknown_command'};}};
  const card=w.document.createElement(name);card.setConfig({show_support:false,show_help:false});w.document.body.append(card);card.hass=hass;
  return {card,text:()=>card.shadowRoot?.textContent.replace(/\s+/g,' ')||'',close:()=>{card.remove();w.close();}};
}
test('household first run without backend and Energy asks the administrator and offers no tariff settings',async()=>{
  for(const name of ['ha-energy-optimizer','ha-energy-insights','ha-energy-email'])for(const [language,ask,energy] of [['pl',/Poproś administratora o konfigurację HA Tools Email/,/Poproś administratora o konfigurację Energii/],['en',/Ask your administrator to configure HA Tools Email/,/Ask your administrator to set up Energy/]]){
    const f=legacyCard(name,{language});
    try{
      for(let i=0;i<6;i++){await tick();await new Promise(r=>setTimeout(r,5));}
      const text=f.text();
      assert.match(text,ask,`${name} ${language}: HA Tools Email`);assert.match(text,energy,`${name} ${language}: Energy`);
      assert.doesNotMatch(text,/Ustawienia →|Settings →/,`${name} ${language}: no settings path`);
      assert.equal(f.card.shadowRoot.querySelector('[data-tariff-details]'),null,`${name} ${language}: no tariff settings`);
    }finally{f.close();}
  }
});
test('administrator first run keeps the settings paths and the tariff settings',async()=>{
  for(const name of ['ha-energy-optimizer','ha-energy-email']){
    const f=legacyCard(name,{admin:true,language:'en'});
    try{for(let i=0;i<6;i++){await tick();await new Promise(r=>setTimeout(r,5));}
      assert.match(f.text(),/Settings → Devices & services → Add integration/);assert.match(f.text(),/Settings → Dashboards → Energy/);
      assert.ok(f.card.shadowRoot.querySelector('[data-tariff-details]'));
    }finally{f.close();}
  }
});
test('a household member with HA Tools Email keeps the read-only tariff view',()=>{
  const src=read('shared/ha-tools-tariff-host.js');
  assert.match(src,/householdWithoutTariff = \(\) => card\._hass\?\.user\?\.is_admin !== true && !Object\.hasOwn\(card\._config \|\| \{\}, 'tariff_profile'\)\s*&& Array\.isArray\(card\._hass\?\.config\?\.components\) && !card\._hass\.config\.components\.includes\('ha_tools_email'\)/);
  assert.match(read('shared/ha-tools-tariff-settings.js'),/Household access: read only\./);
});
// Round 3, point 3: the e-mail card tabs without the backend wrap instead of scrolling sideways.
test('e-mail card legacy tabs wrap and never scroll sideways',()=>{
  const src=read('src/energy-email.js');
  assert.match(src,/\.card \.tabs\{display:flex;flex-wrap:wrap;overflow:visible;max-width:100%;padding-inline:0;row-gap:4px;mask-image:none;-webkit-mask-image:none\}/);
  assert.match(src,/\.card \.tab-btn\{white-space:nowrap;overflow-wrap:normal;flex:0 1 auto;max-width:100%/);
  assert.doesNotMatch(src,/\.card \.tabs\{[^}]*overflow-x:auto/);
});

// Round 4 (P-HOME on fb29888). Backend latencies are those recorded in
// p-home/candidate-fb29888/preview-check/wst-admin-final.json: year model 94-100 s,
// today snapshot 9 s, year preview 69-75 s, grants about 1 s, analysis updates every ~5 min.
const WST={grants:1000,yearModel:94000,live:9000,yearPreview:75000,dayModel:9000,dayPreview:6000};
// A model read for a period without any data so far.
const emptied=m=>{m.totals.import_kwh=null;for(const r of m.hourly)r.kwh=null;m.period.complete=false;return m;};
function timedHarness(options={}){
  const opts={failPreview:null,failModel:null,empty:false,current:false,...options};
  const calls=[];let subscriber=null;
  const model=q=>{const m=golden();m.period.kind=q.period;m.period.timezone='Europe/Warsaw';m.tag=q.period+(q.mode==='so_far'?':live':'');if(opts.current&&!q.date)m.period.complete=false;return opts.empty&&!q.date&&q.mode!=='so_far'?emptied(m):m;};
  const connection={connected:true,subscribeMessage:async fn=>{subscriber=fn;return()=>{subscriber=null;};}};
  const later=(ms,value)=>new Promise((resolve,reject)=>setTimeout(()=>value instanceof Error||value?.code?reject(value):resolve(value),ms));
  const hass={user:{id:'A',is_active:true,is_admin:true},connected:true,connection,config:{time_zone:'Europe/Warsaw'},locale:{language:'pl'},
    callWS:q=>{calls.push({...q,at:Date.now()});
      if(q.type.endsWith('feature_capabilities'))return later(WST.grants,clone(caps));
      if(q.representation==='model')return later(q.mode==='so_far'?WST.live:q.period==='year'?WST.yearModel:WST.dayModel,opts.failModel&&q.mode!=='so_far'?{code:opts.failModel}:model(q));
      if(opts.failPreview)return later(q.period==='year'?WST.yearPreview:WST.dayPreview,{code:opts.failPreview});
      return later(q.period==='year'?WST.yearPreview:WST.dayPreview,{html:`<p>${q.period} ${calls.length}</p>`,context:{access_purpose:'report_read'},period:{kind:q.period},display:{timezone:q.timezone,language:q.language,date_language:q.date_language,hour_cycle:q.hour_cycle}});}};
  const card={isConnected:true,_hass:hass};
  const guard=createTariffGuardV3({getHass:()=>card._hass,browser:null});
  const client=createEnergyModelV53({card,guard,format:{forHass:()=>({language:'pl',dateLanguage:'pl',timeZone:'Europe/Warsaw',hourCycle:'h23'})}});
  const yearModels=()=>calls.filter(q=>q.representation==='model'&&q.period==='year').length;
  const previews=()=>calls.filter(q=>q.type.endsWith('/energy_report')&&!q.representation);
  return {client,guard,calls,opts,yearModels,previews,signal:()=>subscriber?.({}),stop:()=>{client.stop();guard.dispose();}};
}
// Advances mock time second by second and checks the state after each second.
async function run(t,seconds,each=()=>{}){for(let i=0;i<seconds;i++){t.mock.timers.tick(1000);await tick();each();}}
test('EO-P6 an analysis update during a year preview keeps that preview: it shows after 75 s, not after 4 min 22 s',async t=>{
  t.mock.timers.enable({apis:['setTimeout','Date'],now:0});const h=timedHarness();
  try{
    h.client.update({period:'year',mode:'full'});await tick();
    await run(t,110);assert.equal(h.client.state().status,'ready');assert.equal(h.yearModels(),1);
    await run(t,140);// 00:54:14 in the recording: Load preview on an idle card
    assert.equal(await Promise.race([h.client.preview(),Promise.resolve('started')]),'started');await tick();
    assert.equal(h.client.state().previewStatus,'loading');
    await run(t,49);h.signal();await tick();// 00:55:03: subscribe_analysis_updates
    let shownAt=null;await run(t,40,()=>{if(shownAt===null&&h.client.state().preview)shownAt=Date.now();});
    assert.equal(shownAt,(250+75)*1000,'the preview answered at 75 s is shown, not discarded');
    assert.equal(h.yearModels(),1,'a 4-minute-old year is not read again for an update');
    assert.equal(h.previews().length,1);
  }finally{h.stop();t.mock.timers.reset();}
});
test('EO-P6 an open year preview never disappears: updates every 5 min only re-check grants, the year is re-read once it is 30 min old',async t=>{
  t.mock.timers.enable({apis:['setTimeout','Date'],now:0});const h=timedHarness();
  try{
    h.client.update({period:'year',mode:'full'});await tick();await run(t,110);
    void h.client.preview();await run(t,80);
    assert.match(h.client.state().preview.html,/year/);const first=h.client.state().preview.id;
    let gone=0,refreshing=0;
    for(let minute=5;minute<=40;minute+=5){h.signal();await run(t,300,()=>{const s=h.client.state();if(!s.preview)gone++;if(s.previewRefreshing)refreshing++;});}
    assert.equal(gone,0,'the preview stays on screen through every update');
    // Loaded at about 95 s, so the year is due at about 31.5 min: exactly one re-read, then one preview refresh.
    assert.equal(h.yearModels(),2);assert.equal(h.previews().length,2);
    assert.ok(refreshing>0,'the refresh is marked while the old preview stays');
    assert.notEqual(h.client.state().preview.id,first);assert.equal(h.client.state().previewRefreshing,false);
    const grantChecks=h.calls.filter(q=>q.type.endsWith('feature_capabilities')).length;assert.ok(grantChecks>=8,'each update re-checks grants');
  }finally{h.stop();t.mock.timers.reset();}
});
test('EO-P5/P6 Load preview during a year model read waits only for that read, then goes before the today snapshot',async t=>{
  t.mock.timers.enable({apis:['setTimeout','Date'],now:0});const h=timedHarness();
  try{
    h.client.update({period:'year',mode:'full'});await tick();await run(t,30);
    assert.equal(await h.client.preview(),false);assert.equal(h.client.state().previewStatus,'waiting');
    await run(t,70);// the year model answers at 95 s
    const preview=h.previews()[0],yearRead=h.calls.find(q=>q.representation==='model'&&q.period==='year');assert.ok(preview,'preview sent right after the model read');assert.equal(preview.at,yearRead.at+WST.yearModel);
    assert.equal(h.calls.filter(q=>q.mode==='so_far').length,0,'the today snapshot waits for the preview');
    await run(t,80);assert.match(h.client.state().preview?.html||'',/year/);
    await run(t,15);assert.equal(h.calls.filter(q=>q.mode==='so_far').length,1);
  }finally{h.stop();t.mock.timers.reset();}
});
test('EO-P6 a day period still re-reads its model on every update',async t=>{
  t.mock.timers.enable({apis:['setTimeout','Date'],now:0});const h=timedHarness();
  try{
    h.client.update({period:'day',mode:'full'});await tick();await run(t,30);
    const days=()=>h.calls.filter(q=>q.representation==='model'&&q.period==='day'&&q.mode==='full').length;
    assert.equal(days(),1);h.signal();await run(t,30);assert.equal(days(),2);
  }finally{h.stop();t.mock.timers.reset();}
});
// EO-E1: just after midnight HA Tools Email has no report for today.
test('EO-E1 a preview for today without data says so and offers yesterday; another period offers the previous one',async t=>{
  t.mock.timers.enable({apis:['setTimeout','Date'],now:0});const h=timedHarness({failPreview:'energy_report_unavailable',empty:true});
  try{
    h.client.update({period:'day',mode:'full'});await tick();await run(t,30);
    void h.client.preview();await run(t,10);assert.equal(h.client.state().previewStatus,'no_data_today');
    h.client.update({period:'month',mode:'full'});await tick();await run(t,30);
    void h.client.preview();await run(t,10);assert.equal(h.client.state().previewStatus,'no_data_period');
  }finally{h.stop();t.mock.timers.reset();}
  for(const [language,status,text,button] of [['pl','no_data_today',/Brak jeszcze danych za dziś\. Wybierz wczoraj\./,'Wczoraj'],['en','no_data_today',/No data for today yet\. Choose yesterday\./,'Yesterday'],['pl','no_data_period',/Brak jeszcze danych za ten okres/,'Poprzedni okres'],['en','no_data_period',/No report data for this period yet/,'Previous period']]){
    const dom=new JSDOM(createEnergyBuild1ViewV53({language}).markup(null,{section:'reports',reportAccess:true,schedules:[],deliveries:[],previewStatus:status}));
    try{const holder=dom.window.document.querySelector('[data-energy-build1-preview]');assert.match(holder.textContent,text);
      const go=holder.querySelector('[data-energy-build1="previous"]');assert.equal(go?.textContent,button);assert.equal(go.dataset.value,'preview');assert.equal(holder.querySelector('[data-energy-build1="preview-load"]'),null);
      assert.equal(holder.querySelector('[data-preview-status]').getAttribute('role'),'status');}finally{dom.window.close();}
  }
});
test('EO-E1 in the card: Yesterday opens the previous day and loads its preview by itself',async()=>{
  // Today has no data at all (empty model); yesterday has its report.
  const f=emailCard({language:'pl',model:(m,q)=>q.date||q.mode==='so_far'?m:emptied(m)});
  try{
    await tick();await tick();f.root().querySelector('[data-energy-build1="section"][data-value="reports"]').click();await tick();await tick();await tick();
    const original=f.card._hass.callWS;f.card._hass.callWS=async q=>{if(q.type.endsWith('/energy_report')&&!q.representation&&!q.anchor)throw {code:'energy_report_unavailable'};return original(q);};
    f.load().click();await tick();await tick();
    assert.match(f.note(),/Brak jeszcze danych za dziś\. Wybierz wczoraj\./);
    f.root().querySelector('[data-energy-build1-preview] [data-energy-build1="previous"]').click();
    for(let i=0;i<12;i++)await tick();
    assert.equal(f.card._build1ClientV53.state().selection.period,'day');assert.match(f.card._build1ClientV53.state().selection.date||'',/^\d{4}-\d{2}-\d{2}$/);
    assert.ok(f.frame()?.srcdoc.includes('report'),'the preview for yesterday loads without another click');
  }finally{f.close();}
});
// Round 6 (P-HOME on 553f445): at the 30-min year re-read HA Tools Email answered the preview
// with energy_report_unavailable after 47 s and the card replaced the open preview with
// "Brak jeszcze danych za ten okres. Wybierz poprzedni okres."
test('EO-P6 a failed year preview refresh keeps the open preview with its time; the next cycle refreshes it',async t=>{
  t.mock.timers.enable({apis:['setTimeout','Date'],now:0});const h=timedHarness();
  try{
    h.client.update({period:'year',mode:'full'});await tick();await run(t,110);
    void h.client.preview();await run(t,80);
    const first=h.client.state().preview;assert.match(first.html,/year/);
    h.opts.failPreview='energy_report_unavailable';
    let gone=0,empty=0;const watch=()=>{const s=h.client.state();if(!s.preview)gone++;if(/^no_data/.test(s.previewStatus||''))empty++;};
    for(let minute=5;minute<=40;minute+=5){h.signal();await run(t,300,watch);}
    assert.equal(h.previews().length,2,'the refresh was tried');
    assert.equal(gone,0,'the preview stays on screen');assert.equal(empty,0,'a failed refresh is not "no data"');
    let s=h.client.state();assert.equal(s.previewStatus,'refresh_failed');assert.equal(s.preview.id,first.id);assert.ok(Number.isFinite(first.at));assert.equal(s.preview.at,first.at);assert.equal(s.previewRefreshing,false);
    h.opts.failPreview=null;
    for(let minute=45;minute<=75;minute+=5){h.signal();await run(t,300,watch);}
    s=h.client.state();assert.equal(gone,0);assert.equal(h.previews().length,3,'the next throttle cycle refreshes on its own');
    assert.notEqual(s.preview.id,first.id);assert.equal(s.previewStatus,null);assert.ok(s.preview.at>first.at);
  }finally{h.stop();t.mock.timers.reset();}
});
test('EO-P6 a failed model refresh keeps the shown model and preview and records the time they show',async t=>{
  t.mock.timers.enable({apis:['setTimeout','Date'],now:0});const h=timedHarness();
  try{
    h.client.update({period:'year',mode:'full'});await tick();await run(t,110);
    void h.client.preview();await run(t,80);
    const shownAt=h.client.state().modelAt,preview=h.client.state().preview.id;
    h.opts.failModel='energy_report_unavailable';
    let lost=0;const watch=()=>{const s=h.client.state();if(!s.model||!s.preview)lost++;};
    for(let minute=5;minute<=40;minute+=5){h.signal();await run(t,300,watch);}
    let s=h.client.state();assert.equal(h.yearModels(),2);assert.equal(lost,0,'model and preview stay on screen');
    assert.equal(s.status,'ready');assert.ok(Number.isFinite(shownAt));assert.deepEqual(s.refreshFailed,{error:'energy_report_unavailable',at:shownAt});assert.equal(s.preview.id,preview);
    // The failed read waits a full throttle cycle; updates in between only re-check grants.
    h.signal();await run(t,300,watch);assert.equal(h.yearModels(),2);
    h.opts.failModel=null;
    for(let minute=50;minute<=75;minute+=5){h.signal();await run(t,300,watch);}
    s=h.client.state();assert.equal(lost,0);assert.equal(h.yearModels(),3);assert.equal(s.refreshFailed,null);assert.ok(s.modelAt>shownAt);
  }finally{h.stop();t.mock.timers.reset();}
});
test('EO-E1 energy_report_unavailable is "no data" only for an empty period; a current period with data is partial, a past one an error',async t=>{
  // Today is 2026-11-01, so the dates below are in the past.
  t.mock.timers.enable({apis:['setTimeout','Date'],now:Date.UTC(2026,10,1,12)});const h=timedHarness({failPreview:'energy_report_unavailable',current:true});
  try{
    for(const [selection,status] of [[{period:'day'},'partial_today'],[{period:'week'},'partial'],[{period:'month'},'partial'],[{period:'year'},'partial'],[{period:'day',date:'2026-10-16'},'error'],[{period:'year',date:'2025-06-01'},'error']]){
      h.client.update({...selection,mode:'full'});await tick();await run(t,selection.period==='year'?110:30);
      void h.client.preview();await run(t,selection.period==='year'?80:10);
      assert.equal(h.client.state().previewStatus,status,JSON.stringify(selection));
    }
  }finally{h.stop();t.mock.timers.reset();}
  for(const [language,status,text,earlier] of [['pl','partial',/Raport za ten okres nie jest jeszcze gotowy – okres ma na razie częściowe dane\./,null],['en','partial',/The report for this period is not ready yet/,null],['pl','partial_today',/Raport za dziś nie jest jeszcze gotowy/,'Wczoraj'],['en','partial_today',/The report for today is not ready yet/,'Yesterday']]){
    const dom=new JSDOM(createEnergyBuild1ViewV53({language}).markup(null,{section:'reports',reportAccess:true,schedules:[],deliveries:[],previewStatus:status}));
    try{const holder=dom.window.document.querySelector('[data-energy-build1-preview]');assert.match(holder.textContent,text);assert.doesNotMatch(holder.textContent,/Wybierz poprzedni okres|Choose the previous period/);
      assert.equal(holder.querySelector('[data-preview-status]').getAttribute('role'),'status');assert.ok(holder.querySelector('[data-energy-build1="preview-load"]'));
      assert.equal(holder.querySelector('[data-energy-build1="previous"]')?.textContent??null,earlier);}finally{dom.window.close();}
  }
});
test('EO-P6 in the card: a failed refresh keeps the preview with "showing data from HH:MM" and Retry (role=status)',async()=>{
  for(const [language,note,retry] of [['pl',/^Nie udało się odświeżyć – pokazuję dane z \d{2}:\d{2}\.$/,'Spróbuj ponownie'],['en',/^Couldn't refresh – showing data from \d{2}:\d{2}\.$/,'Retry']]){
    const f=emailCard({language});
    try{
      await tick();await tick();f.root().querySelector('[data-energy-build1="section"][data-value="reports"]').click();await tick();await tick();await tick();
      f.load().click();await tick();await tick();assert.ok(f.frame()?.srcdoc.includes('report 1'));
      f.fail(q=>q.type.endsWith('/energy_report')&&!q.representation?{code:'energy_report_unavailable'}:null);
      await f.card._build1ClientV53.preview();await tick();
      const holder=f.root().querySelector('[data-energy-build1-preview]'),failed=holder.querySelector('[data-preview-refresh-failed]');
      assert.ok(f.frame()?.srcdoc.includes('report 1'),'the old preview stays');assert.ok(failed);
      assert.match(failed.querySelector('p').textContent,note);assert.equal(failed.querySelector('p').getAttribute('role'),'status');assert.equal(holder.querySelector('[role="alert"]'),null);
      const again=failed.querySelector('button');assert.equal(again.textContent,retry);
      f.fail(null);again.click();for(let i=0;i<6;i++)await tick();
      assert.ok(f.frame()?.srcdoc.includes('report 2'));assert.equal(f.root().querySelector('[data-preview-refresh-failed]'),null);
      // A failed model refresh keeps the shown data and says so under the card.
      f.fail(q=>q.representation==='model'&&q.mode!=='so_far'?{code:'energy_report_unavailable'}:null);
      f.card._build1ClientV53.refresh();for(let i=0;i<8;i++)await tick();
      const stale=f.root().querySelector('[data-build1-extra] [data-refresh-failed]');assert.ok(stale);assert.match(stale.textContent,note);assert.equal(stale.getAttribute('role'),'status');
      assert.ok(f.card._build1ClientV53.state().model);assert.ok(f.frame(),'the preview stays too');
    }finally{f.close();}
  }
});
// EO-P7: the 211 KB yearly document is built and assigned once, not on every paint.
test('EO-P7 the preview document is assigned once per preview and theme, not on every paint',async()=>{
  const f=emailCard({language:'en'});
  try{
    let sets=0;const proto=f.w.HTMLIFrameElement.prototype,desc=Object.getOwnPropertyDescriptor(proto,'srcdoc');
    Object.defineProperty(proto,'srcdoc',{configurable:true,get(){return desc.get.call(this);},set(v){sets++;desc.set.call(this,v);}});
    await tick();await tick();f.root().querySelector('[data-energy-build1="section"][data-value="reports"]').click();await tick();await tick();await tick();
    f.load().click();await tick();assert.ok(f.frame());assert.equal(sets,1);
    for(const value of ['phone','desktop','phone'])f.root().querySelector(`[data-energy-build1="preview-device"][data-value="${value}"]`).click();
    for(let i=0;i<5;i++)f.card.hass={...f.card._hass};await tick();
    assert.equal(sets,1,'device switches and hass updates do not reassign the document');
    f.root().querySelector('[data-energy-build1="preview-theme"][data-value="dark"]').click();await tick();assert.equal(sets,2);
    assert.match(read('shared/ha-tools-energy-model.js'),/out\.preview=view\.preview\?\{html:view\.preview\.html,id:view\.preview\.id,at:view\.preview\.at\}:null/);
  }finally{f.close();}
});
test('EO-P7 an entity-only hass update does not repaint the card; a locale or user change does',async()=>{
  const f=emailCard({language:'en'});
  try{
    await tick();await tick();f.root().querySelector('[data-energy-build1="section"][data-value="reports"]').click();await tick();await tick();await tick();
    f.load().click();await tick();await tick();assert.ok(f.frame());
    // paint() applies the theme first; count paints through it.
    f.card.hass={...f.card._hass};await tick();
    const theme=f.card._applyThemeV150;let paints=0;f.card._applyThemeV150=function(...a){paints++;return theme?.apply(this,a);};
    for(let i=0;i<20;i++)f.card.hass={...f.card._hass,states:{[`sensor.s${i}`]:{state:String(i)}}};await tick();
    assert.equal(paints,0,'entity changes alone do not repaint');assert.ok(f.frame());
    f.card.hass={...f.card._hass,locale:{...f.card._hass.locale,language:'pl'},language:'pl'};await tick();
    assert.ok(paints>0,'a locale change repaints');assert.match(f.root().textContent,/Raporty|Podgląd|Energia/);
  }finally{f.close();}
});
// Round 7 (kit on dd8d011): "showing data from 03:18 am" on a 12-hour profile.
test('EO-P6 the refresh note uses the card clock: "3:18 AM" on a 12-hour profile, "03:18" on 24 hours',async()=>{
  for(const [language,timeFormat,pattern] of [['en','12',/^Couldn't refresh – showing data from (1[0-2]|[1-9]):\d{2} (AM|PM)\.$/],['en','24',/^Couldn't refresh – showing data from \d{2}:\d{2}\.$/],['pl','24',/^Nie udało się odświeżyć – pokazuję dane z \d{2}:\d{2}\.$/]]){
    const f=emailCard({language,timeFormat});
    try{
      await tick();await tick();f.root().querySelector('[data-energy-build1="section"][data-value="reports"]').click();await tick();await tick();await tick();
      f.load().click();await tick();await tick();
      f.fail(q=>q.type.endsWith('/energy_report')&&!q.representation?{code:'energy_report_unavailable'}:null);
      await f.card._build1ClientV53.preview();await tick();
      const text=f.root().querySelector('[data-preview-refresh-failed] p').textContent;assert.match(text,pattern,`${language} ${timeFormat}`);
      assert.doesNotMatch(text,/\b0\d:\d{2} (am|pm|AM|PM)|\b(am|pm)\b/);
    }finally{f.close();}
  }
  const host=read('shared/ha-tools-energy-build1-host.js');assert.doesNotMatch(host,/'en-GB',\{hour:'2-digit'/);
  // The legacy "last sent" time follows the profile too instead of a forced 24-hour clock.
  const f=emailCard({language:'en',timeFormat:'12'});
  try{assert.match(f.card._lastSentTimeV412(),/\d:\d{2}\s?(AM|PM)/);assert.doesNotMatch(read('src/energy-email.js'),/hour12: false/);}finally{f.close();}
});
function firstRunEmail({language,admin=false,config={}}){
  const dom=new JSDOM('<body></body>',{url:'http://localhost/',pretendToBeVisual:true,runScripts:'outside-only',virtualConsole:new (require('jsdom').VirtualConsole)()}),w=dom.window;
  w.structuredClone=structuredClone;w.ResizeObserver=class{observe(){} disconnect(){} unobserve(){}};w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});w.HTMLCanvasElement.prototype.getContext=()=>null;w.fetch=()=>{throw Error('network forbidden');};
  w.eval(read('ha-energy-optimizer.js'));
  const connection={connected:true,subscribeMessage:async()=>()=>{},subscribeEvents:async()=>()=>{},addEventListener(){},removeEventListener(){}};
  const hass={language,locale:{language,time_format:'24'},themes:{themes:{},darkMode:false},config:{time_zone:'Europe/Warsaw',currency:'PLN',components:[]},user:{id:'u',is_admin:admin,is_active:true},states:{},connected:true,connection,callService(){throw Error('no');},callApi:async()=>[],
    callWS:async q=>{if(q.type==='energy/get_prefs')return null;if(q.type==='energy/info')return {cost_sensors:{}};throw {code:'unknown_command'};}};
  const card=w.document.createElement('ha-energy-email');card.setConfig(config);w.document.body.append(card);card.hass=hass;
  return {card,root:()=>card.shadowRoot,close:()=>{card.remove();w.close();}};
}
test('Round 7: the Energy Email first run of a Polish household member has a Polish title and a tariff status without the currency',async()=>{
  for(const [language,title,tariff] of [['pl','Raporty e-mail o energii','Taryfa nieskonfigurowana'],['en','Energy Email Reports','Tariff not configured']]){
    const f=firstRunEmail({language});
    try{for(let i=0;i<8;i++)await tick();
      assert.equal(f.root().querySelector('.header-title').textContent,title);
      assert.equal(f.root().getElementById('price-display').textContent.trim(),tariff,'no "PLN " glued to a tariff status');
    }finally{f.close();}
  }
  // A title the user chose stays as written.
  const own=firstRunEmail({language:'pl',config:{title:'Mój raport'}});
  try{for(let i=0;i<8;i++)await tick();assert.equal(own.root().querySelector('.header-title').textContent,'Mój raport');}finally{own.close();}
});
test('Round 7: the Energy card header separates the tariff label from its value',()=>{
  for(const [language,name,expected] of [['pl',null,/Taryfa: brak danych · /],['en',null,/Tariff: no data · /],['pl','G12',/Taryfa: G12 · /],['en','G12',/Tariff: G12 · /]]){
    const m=golden();if(name)m.tariff.name=name;else delete m.tariff.name;
    const dom=new JSDOM(createEnergyBuild1ViewV53({language}).markup(m,{section:'overview',schedules:[],deliveries:[]}));
    try{assert.match(dom.window.document.querySelector('.ehd .s').textContent,expected);}finally{dom.window.close();}
  }
});
// Round 8 (P-HOME on dd8d011): "›" moved past today and the card said "Raport energii niedostępny… Ponów".
test('Round 8: a period that starts after today (HA zone) is "not started", not read and not an error, for D/W/M/Y',async t=>{
  // Friday 2026-12-18, 12:00 UTC (13:00 in Warsaw).
  t.mock.timers.enable({apis:['setTimeout','Date'],now:Date.UTC(2026,11,18,12)});const h=timedHarness();
  try{
    for(const [period,date,future] of [['day','2026-12-18',false],['day','2026-12-19',true],['week','2026-12-20',false],['week','2026-12-21',true],['month','2026-12-31',false],['month','2027-01-01',true],['year','2026-12-31',false],['year','2027-01-01',true]]){
      const before=h.calls.filter(q=>q.representation==='model'&&q.date===date).length;
      h.client.update({period,mode:'full',date});await tick();await run(t,period==='year'?110:30);
      const s=h.client.state(),read=h.calls.filter(q=>q.representation==='model'&&q.date===date).length-before;
      assert.equal(s.status==='future',future,`${period} ${date}`);assert.equal(read,future?0:1,`${period} ${date} model reads`);
      if(future){assert.equal(s.error,null);assert.equal(await h.client.preview(),false);assert.equal(h.client.state().previewStatus,'future');}
    }
  }finally{h.stop();t.mock.timers.reset();}
  for(const [language,text] of [['pl','Ten okres jeszcze się nie zaczął.'],['en','This period has not started yet.']]){
    const dom=new JSDOM(createEnergyBuild1ViewV53({language}).markup(null,{section:'reports',reportAccess:true,schedules:[],deliveries:[],previewStatus:'future'}));
    try{const note=dom.window.document.querySelector('[data-preview-status="future"]');assert.equal(note.textContent,text);assert.equal(note.getAttribute('role'),'status');}finally{dom.window.close();}
  }
});
test('Round 8: "›" is inactive while the next period has not started, in every Energy card',async()=>{
  for(const name of ['ha-energy-email','ha-energy-optimizer','ha-energy-insights'])for(const [language,title] of [['pl','Następny okres jeszcze się nie zaczął'],['en','The next period has not started yet']]){
    // Today's model: the next period starts at its end, an hour from now.
    const f=emailCard({name,language,model:(m,q)=>{if(!q.date&&q.mode!=='so_far'){m.period.end=new Date(Date.now()+3600000).toISOString();}return m;}});
    try{for(let i=0;i<4;i++)await tick();
      const next=f.root().querySelector('[data-energy-build1="next"]'),previous=f.root().querySelector('[data-energy-build1="previous"]');
      assert.equal(next.disabled,true,name);assert.equal(next.getAttribute('aria-disabled'),'true');assert.equal(next.title,title);
      assert.equal(previous.disabled,false);assert.equal(previous.hasAttribute('aria-disabled'),false);
      next.click();await tick();assert.equal(f.card._build1ClientV53.state().selection.date,undefined,'a click does not move past today');
      // Yesterday: "›" leads back to today and is active.
      previous.click();for(let i=0;i<4;i++)await tick();
      const again=f.root().querySelector('[data-energy-build1="next"]');assert.equal(again.disabled,false,`${name} on a past day`);assert.equal(again.hasAttribute('aria-disabled'),false);assert.equal(again.title,'');
    }finally{f.close();}
  }
});
test('Round 8: a card left on a future period says so calmly and returns to the current period',async()=>{
  for(const name of ['ha-energy-email','ha-energy-optimizer','ha-energy-insights'])for(const [language,text,back] of [['pl','Ten okres jeszcze się nie zaczął.','Wróć do bieżącego okresu'],['en','This period has not started yet.','Back to the current period']]){
    const f=emailCard({name,language});
    try{for(let i=0;i<4;i++)await tick();
      const reads=()=>f.calls.length;
      f.card._build1SelectionV53={period:'month',mode:'full',date:'2099-01-01'};f.card._build1ClientV53.update(f.card._build1SelectionV53);f.card.hass={...f.card._hass,locale:{...f.card._hass.locale}};for(let i=0;i<4;i++)await tick();
      const note=f.root().querySelector('[data-build1-extra] [data-period-future]');assert.ok(note,name);assert.equal(note.textContent,text);assert.equal(note.getAttribute('role'),'status');
      assert.equal(f.root().querySelector('[role="alert"]'),null);assert.doesNotMatch(f.root().querySelector('[data-build1-extra]').textContent,/unavailable|niedostępny/i);
      const button=[...f.root().querySelectorAll('[data-build1-extra] button')].find(b=>b.textContent===back);assert.ok(button);
      button.click();for(let i=0;i<4;i++)await tick();
      const s=f.card._build1ClientV53.state();assert.equal(JSON.stringify(s.selection),JSON.stringify({period:'month',mode:'full'}));assert.notEqual(s.status,'future');assert.ok(s.model);
      assert.equal(f.root().querySelector('[data-period-future]'),null);assert.ok(reads()>0);
    }finally{f.close();}
  }
});
// EO-E2: items of the ⋯ menu (and the Retry under an error) use the card's button style.
test('EO-E2 the ⋯ menu items are styled buttons in every card',async()=>{
  const styles=createEnergyBuild1ViewV53({language:'en'}).styles();
  assert.match(styles,/\[data-build1-extra\]\{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:0 16px\}/);
  assert.match(styles,/\[data-build1-extra\] button\{font:inherit;color:var\(--primary-text-color,#111827\);border:1px solid var\(--divider-color,#e5e7eb\);background:var\(--secondary-background-color,#f3f4f6\);border-radius:999px;padding:6px 16px;min-height:44px/);
  for(const [name,labels] of [['ha-energy-insights',['Recommendations']],['ha-energy-optimizer',['Patterns','Recommendations']],['ha-energy-email',['Email settings','Schedules','Send form','History']]]){
    const dom=new JSDOM('<body></body>',{url:'http://localhost/',pretendToBeVisual:true,runScripts:'outside-only',virtualConsole:new (require('jsdom').VirtualConsole)()}),w=dom.window;
    w.structuredClone=structuredClone;w.ResizeObserver=class{observe(){} disconnect(){} unobserve(){}};w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});w.HTMLCanvasElement.prototype.getContext=()=>null;w.fetch=()=>{throw Error('network forbidden');};w.eval(read('ha-energy-optimizer.js'));
    const connection={connected:true,subscribeMessage:async()=>()=>{},subscribeEvents:async()=>()=>{},addEventListener(){},removeEventListener(){}};
    const hass={language:'en',locale:{language:'en',time_format:'24'},themes:{themes:{},darkMode:false},config:{time_zone:'Europe/Warsaw',currency:'PLN'},user:{id:'a',is_admin:true,is_active:true},states:{},connected:true,connection,callService(){throw Error('no');},callApi:async()=>[],
      callWS:async q=>{if(q.type.endsWith('feature_capabilities'))return clone({...caps,capabilities:{...caps.capabilities,energy_tariff:{visible:true,read:true,execute:true}}});if(q.representation==='model'){const m=golden();m.period.kind=q.period;return m;}if(q.type.endsWith('/get_tariff'))return {profile:{schema:0},revision:0};if(q.type==='energy/get_prefs')return null;if(q.type==='energy/info')return {cost_sensors:{}};if(q.type.endsWith('get_report_status'))return {schema:1,purpose:'energy_report',schedule_state:'disabled'};if(q.type.endsWith('list_delivery_targets'))return [];if(q.type.endsWith('get_attempt_history'))return {schema:1,attempts:[]};if(q.type==='manifest/get')return {domain:'ha_tools_email',version:'2.5.0'};if(q.type.endsWith('list_schedules'))return {schedules:[]};throw {code:'unknown_command'};}};
    const card=w.document.createElement(name);card.setConfig({show_support:false,show_help:false});w.document.body.append(card);card.hass=hass;
    try{await tick();await tick();
      const root=card.shadowRoot;root.querySelector('[data-energy-build1="more"]').click();await tick();
      const extra=root.querySelector('[data-build1-extra]');const items=[...extra.querySelectorAll('button')].map(b=>b.textContent);
      for(const label of labels)assert.ok(items.includes(label),`${name}: ${label} in the menu`);
      // The rule lives in the same shadow root as the menu.
      assert.ok(root.querySelector('[data-build1-style]').textContent.includes('[data-build1-extra] button{'),name);
    }finally{card.remove();w.close();}
  }
});
// EO-B1: HA Tools Email 2.5.0 marks every day partial when 1 of 44 sources has no readings.
function partialPatterns({recorded}){
  const dto=clone(patterns);
  Object.assign(dto.coverage,{complete:false,measured_sources:43,expected_sources:44,ratio:0.966});
  dto.status='partial';dto.reason='incomplete_local_days';dto.patterns.complete_days=0;dto.patterns.measured_days=recorded?dto.patterns.days.length:0;
  for(const row of dto.patterns.days){row.complete=false;row.status='partial';row.reason='missing_measurement';row.kwh=null;if(!recorded)row.recorded_kwh=null;for(const k of ['energy_cost','variable_cost','legacy_combined_cost','usage_cost'])row[k]=null;}
  for(const row of dto.patterns.weekdays){row.count=0;row.kwh=null;}
  return dto;
}
test('EO-B1 partial days are drawn from recorded energy with a "43 of 44 sources" note',()=>{
  for(const [language,note] of [['pl',/Dane częściowe: 43 z 44 źródeł\./],['en',/Partial data: 43 of 44 sources\./]]){
    const view=createEnergyPatternsViewV53({card:{_hass:{language,locale:{language},config:{time_zone:'Europe/Warsaw'}}}});
    const dom=new JSDOM(view.markup(partialPatterns({recorded:true}),{days:7,initialized:true}));
    try{const d=dom.window.document;assert.match(d.querySelector('[data-pattern-coverage]').textContent,note);
      const points=[...d.querySelectorAll('[data-pattern-chart] circle[data-pattern-partial]')];assert.equal(points.length,7);
      assert.ok(points.every(p=>Number(p.getAttribute('data-pattern-value'))>0));
      assert.doesNotMatch(d.querySelector('[data-pattern-coverage]').textContent,/Brak danych|No data/);}finally{dom.window.close();}
  }
});
test('EO-B1 "No data" only when the intervals really have no value, still with the source note',()=>{
  for(const [language,text] of [['pl',/Dane częściowe: 43 z 44 źródeł\. Brak danych: HA Tools Email nie podał wartości/],['en',/Partial data: 43 of 44 sources\. No data: HA Tools Email gave no values/]]){
    const view=createEnergyPatternsViewV53({card:{_hass:{language,locale:{language},config:{time_zone:'Europe/Warsaw'}}}});
    const dom=new JSDOM(view.markup(partialPatterns({recorded:false}),{days:7,initialized:true}));
    try{const d=dom.window.document;assert.match(d.querySelector('[data-pattern-coverage]').textContent,text);assert.equal(d.querySelectorAll('[data-pattern-chart] circle').length,0);}finally{dom.window.close();}
  }
  // A complete window has no note.
  const view=createEnergyPatternsViewV53({card:{_hass:{language:'en',locale:{language:'en'},config:{time_zone:'Europe/Warsaw'}}}});
  const dom=new JSDOM(view.markup(clone(patterns),{days:7,initialized:true}));try{assert.equal(dom.window.document.querySelector('[data-pattern-coverage]'),null);}finally{dom.window.close();}
});
test('EO-B1 the partial 2.5.0 shape still passes the Patterns validator',async()=>{
  for(const recorded of [true,false]){const state=await readPatterns(partialPatterns({recorded}));assert.equal(state.status,'ready',`recorded=${recorded}`);assert.equal(state.error,null);}
});

// Round 5: small cards at 360 px (kit: "Reports are for the administrator" at x 245..419 of 360).
function smallCard(name,variant,{admin=false,language='en'}={}){
  const dom=new JSDOM('<body></body>',{url:'http://localhost/',pretendToBeVisual:true,runScripts:'outside-only',virtualConsole:new (require('jsdom').VirtualConsole)()}),w=dom.window;
  w.structuredClone=structuredClone;w.ResizeObserver=class{observe(){} disconnect(){} unobserve(){}};w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});w.HTMLCanvasElement.prototype.getContext=()=>null;w.fetch=()=>{throw Error('network forbidden');};w.eval(read('ha-energy-optimizer.js'));
  const grants={...caps,capabilities:{energy_analysis:{visible:true,read:true},energy_tariff:{visible:true,read:true,execute:admin},energy_reports:{visible:admin,read:admin,execute:admin}}};
  const connection={connected:true,subscribeMessage:async()=>()=>{},subscribeEvents:async()=>()=>{},addEventListener(){},removeEventListener(){}};
  const hass={language,locale:{language,time_format:'24'},themes:{themes:{},darkMode:false},config:{time_zone:'Europe/Warsaw',currency:'PLN',components:['energy','ha_tools_email']},user:{id:'u',is_admin:admin,is_active:true},states:{},connected:true,connection,services:{},callService(){throw Error('no');},callApi:async()=>[],
    callWS:async q=>{if(q.type.endsWith('feature_capabilities'))return clone(grants);if(q.representation==='model'){const m=golden();m.period.kind=q.period;return m;}
      if(q.type.endsWith('energy_snapshot'))return {schema:1,profile_source:'shared',tariff_revision:1,status:'unavailable',generated_at:'2026-10-20T10:00:00Z',currency:null,current:{available:false},today:{},next_cheap:{status:'unknown'}};
      if(q.type.endsWith('/get_tariff'))return {profile:{schema:0},revision:0};if(q.type==='energy/get_prefs')return null;if(q.type==='energy/info')return {cost_sensors:{}};throw {code:'unknown_command'};}};
  const card=w.document.createElement(name);card.setConfig({variant,show_support:false,show_help:false});w.document.body.append(card);card.hass=hass;
  return {card,value:()=>card.shadowRoot.querySelector('.hat-l-value')?.textContent.trim(),open:()=>card.shadowRoot.querySelector('[data-hat-open]'),close:()=>{card.remove();w.close();}};
}
const settleSmall=async()=>{for(let i=0;i<8;i++){await tick();await new Promise(r=>setTimeout(r,5));}};
test('household Energy report tile says "Admin only" so it fits a 360 px tile; the full sentence is in the title',async()=>{
  for(const [language,short,full] of [['en','Admin only','Reports are for the administrator'],['pl','Tylko admin','Raporty dostępne dla administratora']]){
    const f=smallCard('ha-energy-email','tile',{language});
    try{await settleSmall();
      assert.equal(f.value(),short);
      // About 90 px of line at 360 px and 12 px text: at most 12 characters fit.
      assert.ok(f.value().length<=12,`${language}: ${f.value()}`);
      assert.match(f.open().getAttribute('title'),new RegExp(full));assert.match(f.open().getAttribute('aria-label'),new RegExp(full));
    }finally{f.close();}
  }
});
test('an Energy tile without any known value says "No data" once',async()=>{
  for(const [name,language,text] of [['ha-energy-optimizer','pl','Brak danych'],['ha-energy-insights','en','No data']]){
    const f=smallCard(name,'tile',{language});
    try{await settleSmall();assert.equal(f.value(),text);}finally{f.close();}
  }
});
