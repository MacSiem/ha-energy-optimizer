'use strict';
// 4.1.2 (V4): an entity named in the card's YAML (entity, tap_entity, power_entity or the
// entity of a more-info tap, hold or double tap) that no longer exists is named on the card,
// in English and Polish, with how to fix it: administrators are pointed to the visual
// editor, household members to an administrator. Cards without such references are unchanged.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {frozenWindow,readyHass}=require('./helpers/no-variant-render.cjs');
const bundle=fs.readFileSync(path.join(__dirname,'../ha-energy-optimizer.js'),'utf8');
const tick=async(n=300)=>{for(let i=0;i<n;i++)await Promise.resolve();};
const settle=async()=>{for(let i=0;i<8;i++){await tick();await new Promise(r=>setTimeout(r,5));}};

async function mount(name,config,{admin=true,language='en'}={}){
 const {w}=frozenWindow(bundle),{hass}=readyHass({admin,language});
 const card=w.document.createElement(name);card.setConfig({type:`custom:${name}`,...config});w.document.body.append(card);card.hass=hass;await settle();
 return {w,card,hass,root:card.shadowRoot,close(){card.remove();w.close();}};
}
const notice=root=>[...root.children].find(node=>node.hasAttribute('data-energy-missing-entity'));

test('full card: a removed power_entity is named with the fix for an administrator (EN)',async()=>{
 const f=await mount('ha-energy-optimizer',{variant:'full',power_entity:'sensor.old_power'});try{
  const note=notice(f.root);assert.ok(note,'notice shown');assert.equal(f.root.firstChild,note,'above the card');
  assert.equal(note.getAttribute('role'),'status');
  assert.equal(note.textContent,'Entity not found: sensor.old_power (live power sensor). It may have been renamed or removed. Edit this card and choose an existing entity in the visual editor, or correct the entity in the card YAML.');
  assert.ok(f.root.querySelector('ha-card'),'the card itself still renders');
  // The entity comes back (or a new one is picked): the notice goes.
  f.card.hass={...f.hass,states:{...f.hass.states,'sensor.old_power':{entity_id:'sensor.old_power',state:'420',attributes:{unit_of_measurement:'W'}}}};await settle();
  assert.equal(notice(f.root),undefined);
 }finally{f.close();}
});

test('full card without variant (4.0 layout): household members are told to ask an administrator (PL)',async()=>{
 const f=await mount('ha-energy-optimizer',{power_entity:'sensor.old_power'},{admin:false,language:'pl'});try{
  assert.equal(notice(f.root).textContent,'Nie znaleziono encji: sensor.old_power (czujnik mocy chwilowej). Mogła zostać przemianowana lub usunięta. Poproś administratora o aktualizację tej karty.');
 }finally{f.close();}
});

test('compact: a missing more-info entity is shown in the card, and the tap stays inert',async()=>{
 for(const name of ['ha-energy-optimizer','ha-energy-insights','ha-energy-email']){
  const f=await mount(name,{variant:'compact',tap_target:'more-info',entity:'sensor.renamed_meter'},{language:'pl'});try{
   const note=f.root.querySelector('[data-energy-simple] [data-energy-missing-entity]');assert.ok(note,name);
   assert.match(note.textContent,/^Nie znaleziono encji: sensor\.renamed_meter \(encja do szczegółów\)\. .*edytorze wizualnym/);
   assert.equal(f.root.querySelector('[data-energy-simple]').getAttribute('aria-disabled'),'true');
   const css=[...f.root.querySelectorAll('style')].map(s=>s.textContent).join('');assert.match(css,/\[data-energy-missing-entity\]\{grid-column:1\/-1;/);
  }finally{f.close();}
 }
});

test('button and tile: the line warns, the value stays and the full text is spoken',async()=>{
 for(const variant of ['button','tile']){
  const f=await mount('ha-energy-optimizer',{variant,tap_entity:'sensor.gone',hold_action:{action:'more-info',entity:'light.old'}});try{
   const surface=f.root.querySelector('.hat-l');assert.equal(surface.dataset.state,'warn',variant);
   assert.equal(f.root.querySelector('.hat-l-secondary').textContent,'Entities not found');
   assert.ok(f.root.querySelector('.hat-l-value').textContent.length>0,'the energy value stays');
   const main=f.root.querySelector('[data-hat-open]');
   assert.match(main.getAttribute('aria-label'),/Entities not found: sensor\.gone \(entity for details\), light\.old \(hold action\)\. They may have been renamed or removed\./);
   assert.equal(main.getAttribute('title'),main.getAttribute('aria-label'));
  }finally{f.close();}
 }
});

test('existing entities and cards without entity references show no notice',async()=>{
 for(const [name,config] of [['ha-energy-optimizer',{variant:'full',power_entity:'sensor.ha_tools_energy_today'}],['ha-energy-email',{variant:'compact',tap_target:'more-info',entity:'sensor.ha_tools_report_next'}],['ha-energy-insights',{variant:'tile'}],['ha-energy-optimizer',{}]]){
  const f=await mount(name,config);try{
   assert.equal(f.root.querySelector('[data-energy-missing-entity]'),null,`${name} ${JSON.stringify(config)}`);
   assert.equal(notice(f.root),undefined);
   const surface=f.root.querySelector('.hat-l');if(surface)assert.notEqual(surface.dataset.state,'warn');
  }finally{f.close();}
 }
});

test('before Home Assistant has sent any state, nothing is reported missing',async()=>{
 const {w}=frozenWindow(bundle),{hass}=readyHass();try{
  const card=w.document.createElement('ha-energy-optimizer');card.setConfig({type:'custom:ha-energy-optimizer',variant:'compact',power_entity:'sensor.x'});w.document.body.append(card);card.hass={...hass,states:{}};await settle();
  assert.equal(card.shadowRoot.querySelector('[data-energy-missing-entity]'),null);
  card.remove();
 }finally{w.close();}
});

test('editor: the entity field says the configured entity no longer exists',async()=>{
 const {w}=frozenWindow(bundle),{hass}=readyHass({language:'pl'});try{
  const editor=w.customElements.get('ha-energy-email').getConfigElement();
  editor.setConfig({type:'custom:ha-energy-email',variant:'compact',tap_target:'more-info',entity:'sensor.renamed_meter'});w.document.body.append(editor);editor.hass=hass;await settle();
  const hint=editor.shadowRoot.querySelector('[data-entity-hint]');assert.ok(hint);
  assert.match(hint.textContent,/^Skonfigurowana encja sensor\.renamed_meter już nie istnieje \(przemianowana lub usunięta\)\. Wybierz istniejącą encję/);
  editor.setConfig({type:'custom:ha-energy-email',variant:'compact',tap_target:'more-info',entity:'sensor.ha_tools_report_next'});editor.hass={...hass};await settle();
  assert.match(editor.shadowRoot.querySelector('[data-entity-hint]').textContent,/^Wybierz istniejącą encję/);
  editor.remove();
 }finally{w.close();}
});
