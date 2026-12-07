'use strict';
// 4.1.1: the tile is drawn by the shared layout module exactly like the button
// (Bubble Card button metrics). jsdom does not cascade shadow styles, so the
// test resolves each element's declarations from the card's own style sheets
// (top-level rules, specificity, then source order).
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {frozenWindow,readyHass,CARDS}=require('./helpers/no-variant-render.cjs');
const bundle=fs.readFileSync(path.join(__dirname,'../ha-energy-optimizer.js'),'utf8');
const tick=async(n=300)=>{for(let i=0;i<n;i++)await Promise.resolve();};
const settle=async()=>{for(let i=0;i<6;i++){await tick();await new Promise(r=>setTimeout(r,5));}};

function rulesOf(root){
 const out=[];let order=0;
 for(const style of root.querySelectorAll('style')){
  const css=style.textContent.replace(/\/\*[\s\S]*?\*\//g,'');let depth=0,start=0,head='';
  for(let i=0;i<css.length;i++){
   const ch=css[i];
   if(ch==='{'){if(depth===0){head=css.slice(start,i).trim();start=i+1;}depth++;}
   else if(ch==='}'){depth--;if(depth===0){const body=css.slice(start,i);start=i+1;if(!head.startsWith('@'))out.push({head,body,order:order++});}}
  }
 }
 return out;
}
const specificity=sel=>{const s=sel.replace(/::?[a-z-]+\([^)]*\)/g,m=>m.startsWith('::')?'':':x');const ids=(s.match(/#/g)||[]).length,cls=(s.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+/g)||[]).length,types=(s.replace(/\.[\w-]+|\[[^\]]+\]|:[\w-]+|#[\w-]+/g,' ').match(/(^|[\s>+~])[a-z][\w-]*/gi)||[]).length;return ids*10000+cls*100+types;};
function resolved(el,rules){
 const hits=[];
 for(const r of rules)for(const sel of r.head.split(',').map(s=>s.trim()).filter(Boolean)){
  if(sel.startsWith(':host'))continue;let ok=false;try{ok=el.matches(sel);}catch(_){ok=false;}
  if(ok)hits.push({spec:specificity(sel),order:r.order,body:r.body});
 }
 hits.sort((a,b)=>a.spec-b.spec||a.order-b.order);const out={};
 for(const h of hits)for(const decl of h.body.split(';')){const k=decl.indexOf(':');if(k<0)continue;const prop=decl.slice(0,k).trim(),value=decl.slice(k+1).trim();if(prop)out[prop]=value;}
 return out;
}
const PARTS=['.hat-l','.hat-l-main','.hat-l-icon','.hat-l-text','.hat-l-name','.hat-l-line','.hat-l-value'];
async function pair(name,config={},options={}){
 const {dom,w}=frozenWindow(bundle),{hass}=readyHass({language:'pl',admin:false,...options});
 const mount=variant=>{const card=w.document.createElement(name);card.setConfig({type:`custom:${name}`,variant,...config});w.document.body.append(card);card.hass=hass;return card;};
 const button=mount('button'),tile=mount('tile');await settle();
 return {dom,w,b:button.shadowRoot,t:tile.shadowRoot,button,tile};
}

for(const name of CARDS)test(`${name}: the tile resolves to the button's declarations: icon circle, name and state font, shadow`,async()=>{
 const f=await pair(name);try{
  const {b,t}=f;
  assert.equal(t.querySelector('[data-energy-simple]'),null,'no 4.0 tile markup');
  assert.ok(t.querySelector('.hat-l[data-variant="tile"]'),'the module draws the tile');
  const br=rulesOf(b),tr=rulesOf(t);
  for(const part of PARTS){
   const be=b.querySelector(part),te=t.querySelector(part);assert.ok(be&&te,part);
   const bv=resolved(be,br),tv=resolved(te,tr);
   // The module sizes the button to its pill height; the tile fills its Sections row (also 56 px).
   if(part==='.hat-l'){delete bv['block-size'];delete tv['block-size'];delete tv['min-block-size'];}
   assert.deepEqual(tv,bv,`${part} resolves to the button's declarations`);
  }
  const icon=resolved(t.querySelector('.hat-l-icon'),tr),label=resolved(t.querySelector('.hat-l-name'),tr),line=resolved(t.querySelector('.hat-l-line'),tr),box=resolved(t.querySelector('.hat-l'),tr);
  assert.equal(icon['inline-size'],'42px');assert.equal(icon['block-size'],'42px');assert.equal(icon['border-radius'],'50%');assert.equal(icon['--mdc-icon-size'],'24px');
  assert.equal(icon.color,'var(--hat-l-glyph)');assert.equal(icon.background,'var(--hat-l-icon-bg)');
  assert.deepEqual([label['font-size'],label['line-height'],label['font-weight']],['13px','18px','600']);
  assert.deepEqual([line['font-size'],line['line-height'],line.opacity],['12px','18px','0.7']);
  assert.equal(box['box-shadow'],'var(--hat-l-shadow)');assert.match(box['--hat-l-shadow'],/--bubble-button-box-shadow/);
  assert.equal(box['min-block-size'],'var(--hat-l-pill-h)','56 px also outside a Sections grid');
  // The surface uses the dashboard font, like the button.
  const css=[...t.querySelectorAll('style')].map(s=>s.textContent).join('\n');
  assert.match(css,/:host\{[^}]*font-family:/);
  assert.equal(t.querySelector('.hat-l-name').textContent,b.querySelector('.hat-l-name').textContent);
 }finally{f.dom.window.close();}
});

test('an expensive zone colours the tile glyph like the button (warn state)',async()=>{
 const f=await pair('ha-energy-optimizer');try{
  // readyHass reports a cheap zone; the summary state follows the zone classification.
  assert.equal(f.t.querySelector('.hat-l').dataset.state,'ok');
  const rules=rulesOf(f.t),warn=f.w.document.createElement('div');warn.className='hat-l';warn.dataset.state='warn';f.t.append(warn);
  assert.equal(resolved(warn,rules)['--hat-l-glyph'],'var(--hat-l-accent)');
 }finally{f.dom.window.close();}
});

test('a narrow tile and button keep only the main value, never a cut line',async()=>{
 const f=await pair('ha-energy-insights');try{
  const css=[...f.t.querySelectorAll('style')].map(s=>s.textContent).join('\n');
  assert.match(css,/@container \(max-width:140px\)\{\.hat-l \[data-energy-rest\]\{display:none\}\}/);
  assert.match(css,/@container \(max-width:279px\)\{\.hat-l:is\(\[data-variant=tile\],\[data-variant=button\]\) \[data-energy-long\]\{display:none\}\}/);
  const kept=value=>{const copy=value.cloneNode(true);copy.querySelectorAll('[data-energy-rest]').forEach(node=>node.remove());return copy.textContent;};
  // The button: today's energy from the entities; the cost is the part a 3-column card drops.
  assert.equal(f.b.querySelector('.hat-l-value').textContent,'12,4 kWh · 48,00 zł');assert.equal(kept(f.b.querySelector('.hat-l-value')),'12,4 kWh');
  // The tile without its own tariff reading shows the button's line (zone and cheap window: v53-shared-snapshot125).
  const value=f.t.querySelector('.hat-l-value');
  assert.equal(value.textContent,'12,4 kWh · 48,00 zł');assert.equal(kept(value),'12,4 kWh');
 }finally{f.dom.window.close();}
 const e=await pair('ha-energy-email',{},{admin:true});try{
  const value=e.t.querySelector('.hat-l-value'),kept=value.cloneNode(true);kept.querySelectorAll('[data-energy-rest]').forEach(node=>node.remove());
  assert.match(value.textContent,/^Następny /);
  // Under 280 px the tile also drops the word before the date, so a half-width phone tile is never cut.
  assert.equal(value.querySelector('[data-energy-long]').textContent,'Następny ');assert.ok(value.querySelector('[data-energy-long]').hasAttribute('data-energy-rest'));assert.match(kept.textContent,/^\d{1,2} [a-zżźćńółęąś]+\.? \d{2}:\d{2}$|^\d{1,2}\.\d{2}\.? \d{2}:\d{2}$/i,'the date and clock stay whole');
 }finally{e.dom.window.close();}
});
