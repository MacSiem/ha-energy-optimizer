'use strict';
// 4.1.1: button, tile and compact open the full card in the shared full-card
// dialog (card layout 1.0.3, revision 2) instead of expanding in place; inside
// the dialog the card hides only its own title text (show_title: false).
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {frozenWindow,readyHass,CARDS}=require('./helpers/no-variant-render.cjs');
const bundle=fs.readFileSync(path.join(__dirname,'../ha-energy-optimizer.js'),'utf8');
const DIALOG='ha-tools-full-card-dialog-v1';
const tick=async(n=300)=>{for(let i=0;i<n;i++)await Promise.resolve();};
const settle=async()=>{for(let i=0;i<6;i++){await tick();await new Promise(r=>setTimeout(r,5));}};

async function setup(name,config={},options={}){
 const {dom,w}=frozenWindow(bundle),{hass,calls}=readyHass({language:'pl',...options});
 const card=w.document.createElement(name);card.setConfig({type:`custom:${name}`,...config});w.document.body.append(card);card.hass=hass;await settle();
 const root=card.shadowRoot,dialog=()=>w.document.querySelector(DIALOG);
 const opener=()=>root.querySelector('[data-hat-open]')||root.querySelector('[data-energy-open]');
 return {dom,w,card,root,hass,calls,dialog,opener,close(){dialog()?.close();card.remove();w.close();}};
}

for(const name of CARDS)for(const variant of ['button','tile','compact'])test(`${name} ${variant}: opens the full card in the shared dialog, never in place`,async()=>{
 const f=await setup(name,{variant,title:'Prąd w domu'});try{
  const size=f.card.getCardSize(),grid=JSON.stringify(f.card.getGridOptions()),open=f.opener();
  open.focus();open.click();await settle();
  const dialog=f.dialog();assert.ok(dialog,'the full-card dialog opened');
  // The small card stays small: same surface, same size, no Back action.
  assert.ok(f.root.querySelector(variant==='compact'?'[data-energy-simple="compact"]':`.hat-l[data-variant="${variant}"]`),'the small surface is still shown');
  assert.equal(f.root.querySelector('[data-energy-back]'),null);assert.ok(!f.card._optionsExpandedV5);
  assert.equal(f.card.getCardSize(),size);assert.equal(JSON.stringify(f.card.getGridOptions()),grid);
  // The dialog holds a full card titled once, after the small card.
  const inner=dialog.card;assert.equal(inner.localName,name);
  assert.equal(inner._optionsConfigV5.variant,'full');assert.equal(inner._optionsConfigV5.show_title,false);
  for(const key of ['tap_target','appearance','name','compact'])assert.equal(Object.hasOwn(inner._optionsConfigV5,key),false,key);
  assert.equal(dialog.shadowRoot.querySelector('h2#t').textContent,'Prąd w domu');
  assert.ok(inner.shadowRoot.querySelector('.ehd'),'the full energy view rendered');
  assert.equal(inner.shadowRoot.querySelector('.ehd .t'),null,'the inner title text is hidden');
  assert.ok(inner.shadowRoot.querySelector('.ehd .s'),'the tariff line and actions stay');
  // Esc closes and focus returns to the opener.
  dialog.shadowRoot.querySelector('dialog').dispatchEvent(new f.w.Event('cancel'));await settle();
  assert.equal(f.dialog(),null);assert.equal(f.root.activeElement,f.opener());
 }finally{f.close();}
});

test('dialog title: the small card name, then its title, then the size default',async()=>{
 for(const name of CARDS)for(const variant of ['tile','compact'])for(const [config,expected] of [[{name:'Licznik',title:'Prąd w domu'},'Licznik'],[{title:'Prąd w domu'},'Prąd w domu'],[{},name==='ha-energy-email'?'Raport energii':variant==='compact'?'Energia dziś':'Energia']]){
  const f=await setup(name,{variant,...config});try{
   f.opener().click();await settle();
   assert.equal(f.dialog().shadowRoot.querySelector('#t').textContent,expected,`${name} ${variant} ${JSON.stringify(config)}`);
  }finally{f.close();}
 }
});

test('a rebuilt small card still gets focus back when the dialog closes',async()=>{
 for(const variant of ['compact','tile']){
  const f=await setup('ha-energy-optimizer',{variant});try{
   const first=f.opener();first.focus();first.click();await settle();
   f.card.shadowRoot.replaceChildren();f.card._buttonHtmlV41=null;f.card._render();await settle();
   const second=f.opener();assert.notEqual(second,first,'the summary was rebuilt');
   f.dialog().close();await settle();
   assert.equal(f.root.activeElement,second,variant);
  }finally{f.close();}
 }
});

test('the dialog follows hass and a second tap does not open a second dialog',async()=>{
 const f=await setup('ha-energy-insights',{variant:'compact'});try{
  f.opener().click();f.opener().click();await settle();
  assert.equal(f.w.document.querySelectorAll(DIALOG).length,1);
  const next=readyHass({language:'pl'}).hass;f.card.hass=next;
  assert.equal(f.dialog().card._hass,next);
 }finally{f.close();}
});

test('tap_target keeps its meaning on tile and compact: energy, navigate and more-info',async()=>{
 for(const variant of ['tile','compact']){
  const e=await setup('ha-energy-optimizer',{variant,tap_target:'energy'});try{
   e.opener().click();assert.equal(e.w.location.pathname,'/energy');assert.equal(e.dialog(),null);
  }finally{e.close();}
  const n=await setup('ha-energy-optimizer',{variant,tap_target:'navigate',navigation_path:'/lovelace/koszty'});try{
   let moved=false;n.w.addEventListener('location-changed',()=>moved=true);
   n.opener().click();await settle();assert.equal(moved,true);assert.equal(n.w.location.pathname,'/lovelace/koszty');assert.equal(n.dialog(),null);
  }finally{n.close();}
  const m=await setup('ha-energy-optimizer',{variant,tap_target:'more-info',entity:'sensor.ha_tools_energy_today'});try{
   let info=null;m.card.addEventListener('hass-more-info',event=>info=event.detail.entityId);
   m.opener().click();assert.equal(info,'sensor.ha_tools_energy_today');assert.equal(m.dialog(),null);
  }finally{m.close();}
 }
});

test('the section and period chosen in the dialog carry back to the small card and seed the next dialog',async()=>{
 const f=await setup('ha-energy-optimizer',{variant:'tile'});try{
  f.card._build1SectionV53='costs';f.card._build1SelectionV53={period:'day',mode:'full'};
  f.opener().click();await settle();
  const inner=f.dialog().card;
  assert.equal(inner._build1SectionV53,'costs');assert.deepEqual(JSON.parse(JSON.stringify(inner._build1SelectionV53)),{period:'day',mode:'full'});
  assert.ok(f.calls.includes('ha_tools_email/energy_report'));
  const breakdown=inner.shadowRoot.querySelector('nav [data-energy-build1="section"][data-value="breakdown"]');assert.equal(breakdown.hidden,false,'the section tab is offered');
  breakdown.click();
  inner.shadowRoot.querySelector('[data-energy-build1="period"][data-value="week"]').click();await settle();
  f.dialog().close();await settle();
  assert.equal(f.card._build1SectionV53,'breakdown');assert.equal(f.card._build1SelectionV53.period,'week');
  f.opener().click();await settle();
  assert.equal(f.dialog().card._build1SectionV53,'breakdown');assert.equal(f.dialog().card._build1SelectionV53.period,'week');
 }finally{f.close();}
});

test('show_title: false in YAML hides only the title text; invalid values are rejected',async()=>{
 for(const name of CARDS){
  const hidden=await setup(name,{show_title:false,title:'Prąd'});try{
   assert.equal(hidden.root.querySelector('.ehd .t'),null);assert.ok(hidden.root.querySelector('.ehd ha-icon'));
  }finally{hidden.close();}
  const shown=await setup(name,{title:'Prąd'});try{assert.equal(shown.root.querySelector('.ehd .t').textContent,'Prąd');}finally{shown.close();}
  // The earlier full views (without the energy backend) hide their own title element.
  const legacy=await setup(name,{show_title:false},{legacy:true});try{
   const title=legacy.root.querySelector('h2.card-title, h1.panel-title, .header-title');
   assert.ok(title,`${name}: legacy title element`);assert.equal(title.style.display,'none');
  }finally{legacy.close();}
  const {w,dom}=frozenWindow(bundle);try{
   assert.throws(()=>w.document.createElement(name).setConfig({show_title:'no'}),/show_title/);
  }finally{dom.window.close();}
 }
});

for(const name of CARDS)test(`${name}: editor offers the window over the dashboard and a show_title switch`,()=>{
 const {w,dom}=frozenWindow(bundle);try{
  const editor=w.customElements.get(name).getConfigElement();
  editor.setConfig({type:`custom:${name}`,variant:'tile'});w.document.body.append(editor);
  editor.hass={language:'pl',locale:{language:'pl'},states:{}};
  const events=[];editor.addEventListener('config-changed',event=>{events.push(JSON.parse(JSON.stringify(event.detail.config)));editor.setConfig(event.detail.config);});
  const root=editor.shadowRoot;
  assert.equal(root.querySelector('[data-config="tap_target"] option[value="full"]').textContent,'Okno nad dashboardem');
  const form=root.querySelector('ha-form[data-energy-layout-form]');
  assert.match(JSON.stringify(form.schema),/"show_title"/);assert.equal(form.computeLabel({name:'show_title'}),'Pokaż tytuł');
  form.dispatchEvent(new w.CustomEvent('value-changed',{detail:{value:{...form.data,show_title:false}}}));
  assert.equal(events.at(-1).show_title,false);
  form.dispatchEvent(new w.CustomEvent('value-changed',{detail:{value:{...root.querySelector('ha-form[data-energy-layout-form]').data,show_title:true}}}));
  assert.equal(Object.hasOwn(events.at(-1),'show_title'),false,'the default is not written');
 }finally{dom.window.close();}
});
