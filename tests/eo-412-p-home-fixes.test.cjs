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
test('EO-P4 a server update during a yearly read shows that read, then refreshes once',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});const h=harness();
  try{
    h.client.update({period:'day',mode:'full'});await tick();h.next('day').resolve();await tick();
    h.client.update({period:'year',mode:'full'});await tick();
    t.mock.timers.tick(30000);h.signal();await tick();
    assert.deepEqual(h.reads(),['day','year']);
    t.mock.timers.tick(34000);h.next('year').resolve();await tick();
    assert.equal(h.client.state().model.tag,'year');assert.deepEqual(h.reads(),['day','year','year']);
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
function emailCard({admin=true,language='en'}={}){
  const vc=new (require('jsdom').VirtualConsole)();
  const dom=new JSDOM('<body></body>',{url:'http://localhost/',pretendToBeVisual:true,runScripts:'outside-only',virtualConsole:vc}),w=dom.window;
  w.structuredClone=structuredClone;w.ResizeObserver=class{observe(){} disconnect(){} unobserve(){}};w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});w.HTMLCanvasElement.prototype.getContext=()=>null;w.fetch=()=>{throw Error('network forbidden');};
  w.eval(read('ha-energy-optimizer.js'));
  const caps={status:'ready',revision:1,energy_model_schema:'ha_tools.energy_report/1',capabilities:{energy_analysis:{visible:true,read:true},energy_tariff:{visible:true,read:true,execute:admin},energy_reports:{visible:true,read:true,execute:admin}}};
  const holds=new Map(),calls=[];let previews=0;
  const hold=type=>{let release;const p=new Promise(r=>release=r);holds.set(type,p);return release;};
  const answer=q=>{
    if(q.type.endsWith('feature_capabilities'))return clone(caps);
    if(q.type.endsWith('/energy_report')&&q.representation==='model'){const m=golden();m.period.kind=q.period;return m;}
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
  const hass={language,locale:{language,time_format:'24',time_zone:'server'},themes:{themes:{},darkMode:false},config:{time_zone:'Europe/Warsaw',currency:'PLN'},user:{id:'fixture',is_admin:admin,is_active:true},states:{},connected:true,connection,callService(){throw Error('write forbidden');},callApi:async()=>[],
    callWS:async q=>{calls.push(q.type);const h=holds.get(q.type.split('/').pop());if(h){holds.delete(q.type.split('/').pop());await h;}return answer(q);}};
  const card=w.document.createElement('ha-energy-email');card.setConfig({show_support:false,show_help:false});w.document.body.append(card);card.hass=hass;
  const root=()=>card.shadowRoot;
  return {w,card,calls,hold,previews:()=>previews,root,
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
      if(mode==='fail')return Promise.reject({code:'energy_report_unavailable'});if(mode==='hang')return new Promise(()=>{});
      return Promise.resolve({html:'<p>ok</p>',context:{access_purpose:'report_read'},period:{kind:q.period},display:{timezone:q.timezone,language:q.language,date_language:q.date_language,hour_cycle:q.hour_cycle}});}};
  const card={isConnected:true,_hass:hass},guard=createTariffGuardV3({getHass:()=>card._hass,browser:null});
  const client=createEnergyModelV53({card,guard,format:{forHass:()=>({language:'en',dateLanguage:'en',timeZone:'Europe/Warsaw',hourCycle:'h23'})}});
  try{
    client.update({period:'day',mode:'full'});await tick();
    assert.equal(await client.preview(),false);assert.equal(client.state().previewStatus,'error');
    mode='ok';assert.equal(await client.preview(),true);assert.equal(client.state().previewStatus,null);assert.equal(client.state().preview.html,'<p>ok</p>');
    mode='hang';const pending=client.preview();await tick();assert.equal(client.state().previewStatus,'loading');
    t.mock.timers.tick(15000);await tick();assert.equal(client.state().previewStatus,'loading','a day preview is not cut off after 15 s');
    t.mock.timers.tick(105000);assert.equal(await pending,false);assert.equal(client.state().previewStatus,'timeout');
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
