'use strict';
// 4.1.2 kit defects D1–D7 (QA of 6792b49): each test fails on 6792b49.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {frozenWindow,readyHass}=require('./helpers/no-variant-render.cjs');
const {createCardLayoutV1}=require('../shared/ha-tools-card-layout.js');
const root=path.join(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const bundle=read('ha-energy-optimizer.js');
const readable=require('./helpers/readable-bundle.cjs')();
const settle=async()=>{for(let i=0;i<8;i++){for(let j=0;j<300;j++)await Promise.resolve();await new Promise(r=>setTimeout(r,5));}};

// legacy: HA Tools Email without the energy model; prefs: how Home Assistant answers energy/get_prefs.
async function mount(name,{admin=true,language='en',components,prefs}={}){
 const {w}=frozenWindow(bundle),{hass}=readyHass({legacy:true,admin,language});
 if(components)hass.config={...hass.config,components};
 const call=hass.callWS;
 hass.callWS=q=>q.type==='energy/get_prefs'&&prefs?Promise.reject(prefs):call(q);
 const card=w.document.createElement(name);card.setConfig({type:`custom:${name}`});w.document.body.append(card);card.hass=hass;await settle();
 // Visible text only: style sheets carry comments.
 const copy=w.document.createElement('div');copy.innerHTML=card.shadowRoot.innerHTML;copy.querySelectorAll('style').forEach(node=>node.remove());
 return {card,text:copy.textContent.replace(/\s+/g,' '),close(){card.remove();w.close();}};
}

test('D1: the small, compact and e-mail views say "No data", never a raw "Unknown"',()=>{
 const options=read('shared/ha-tools-energy-card-options.js');
 assert.doesNotMatch(options,/t\(host,'Unknown'/);
 assert.doesNotMatch(options,/Remaining time: Unknown/);
 assert.equal((options.match(/t\(host,'No data','Brak danych'\)/g)||[]).length,7);
});

for(const name of ['ha-energy-optimizer','ha-energy-insights','ha-energy-email'])
 test(`D3: ${name} says that Energy is not configured and where to set it up`,async()=>{
  const f=await mount(name,{prefs:{code:'not_found',message:'No prefs'}});
  try{
   assert.match(f.text,/Energy is not configured\. Set it up in Settings → Dashboards → Energy/);
   assert.doesNotMatch(f.text,/Energy statistics could not be loaded/);
  }finally{f.close();}
 });

test('D3: Polish text and the set-up link only for an administrator',async()=>{
 const pl=await mount('ha-energy-optimizer',{language:'pl',prefs:{code:'not_found'}});
 try{
  assert.match(pl.text,/Energia nie jest skonfigurowana\. Skonfiguruj ją w Ustawienia → Panele → Energia/);
  assert.doesNotMatch(pl.text,/Nie udało się wczytać statystyk energii/);
  assert.ok(pl.card.shadowRoot.querySelector('a[href="/config/energy"]'));
 }finally{pl.close();}
 for(const name of ['ha-energy-optimizer','ha-energy-email']){
  const household=await mount(name,{admin:false,prefs:{code:'not_found'}});
  try{assert.equal(household.card.shadowRoot.querySelector('a[href="/config/energy"]'),null,name);assert.match(household.text,/Energy is not configured/);}
  finally{household.close();}
 }
});

test('D3: without the integration the card says it is not installed and how to install it; no "schema2"',async()=>{
 for(const [language,expected] of [['en',/The HA Tools Email integration is not installed\. .*download HA Tools Email in HACS, restart Home Assistant and add it under Settings → Devices & services → Add integration\./],
  ['pl',/Integracja HA Tools Email nie jest zainstalowana\. .*pobierz HA Tools Email w HACS, uruchom ponownie Home Assistant i dodaj ją w Ustawienia → Urządzenia oraz usługi → Dodaj integrację\./]]){
  const f=await mount('ha-energy-optimizer',{language});
  try{
   const hint=f.card.shadowRoot.querySelector('[data-analysis-upgrade-v53]');
   assert.ok(hint);assert.equal(hint.dataset.analysisBackend,'missing');assert.match(hint.textContent,expected);
   assert.doesNotMatch(f.text,/schema2/);
  }finally{f.close();}
 }
});

test('D3: an installed older integration is asked to update',async()=>{
 const f=await mount('ha-energy-optimizer',{components:['energy','ha_tools_email']});
 try{
  const hint=f.card.shadowRoot.querySelector('[data-analysis-upgrade-v53]');
  assert.equal(hint.dataset.analysisBackend,'outdated');
  assert.match(hint.textContent,/^Update the HA Tools Email integration in HACS to see the full energy analysis\./);
  assert.doesNotMatch(f.text,/not installed|schema2/);
 }finally{f.close();}
});

test('D4: report actions use the tool button style; the dashboard footer has the card padding',()=>{
 assert.match(readable,/\[data-build1-reports-host\] button\{[^}]*border-radius:999px[^}]*\}/);
 assert.match(readable,/\[data-build1-reports-host\] button:disabled\{opacity:\.5;cursor:not-allowed\}/);
 assert.match(readable,/\[data-energy-dashboard-footer\]\{margin-block-start:12px;padding:8px 16px 16px;/);
});

test('D5: at 520 px or less the date arrows and the date stay in one row',()=>{
 const narrow=read('shared/ha-tools-energy-build1-view.js').match(/@container\(max-width:520px\)\{([^\n]*)\}\n/)[1];
 assert.match(narrow,/\.build1 \.nav\{flex-wrap:nowrap;/);
 assert.doesNotMatch(narrow,/\.build1 \.nav\{flex-wrap:wrap\}/);
 assert.match(narrow,/\.build1 \.nav>button\{flex:0 0 auto\}/);
});

test('D6: a button or tile name that is cut off has the full name in its title',()=>{
 const layout=createCardLayoutV1();
 const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 for(const variant of ['button','tile']){
  const html=layout.renderSummary({variant},{icon:'mdi:lightning-bolt',name:'Energia w domu "Główna"',value:'1 kWh',state:'idle',actions:[]},esc);
  assert.match(html,/<span class="hat-l-name" title="Energia w domu &quot;Główna&quot;">/,variant);
 }
});

test('D7: a greyed Send now looks unavailable and keeps its reason in the title',()=>{
 const options=read('shared/ha-tools-energy-card-options.js');
 assert.match(options,/\[data-energy-simple\] \[data-energy-actions\] button:disabled\{opacity:\.5;cursor:not-allowed\}/);
 assert.match(options,/send\.title = canSend \? [^:]+: reason;/);
});
