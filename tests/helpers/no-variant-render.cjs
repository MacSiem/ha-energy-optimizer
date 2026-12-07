'use strict';
// Render of cards configured without `variant` (the earlier layout), used to
// prove a release leaves them unchanged. `node tests/helpers/no-variant-render.cjs
// <bundle.js> <out.json>` writes the golden file from a given bundle.
// The golden file was written in Europe/Warsaw; local dates and times in the
// render follow the process time zone, so pin it before any date is formatted.
process.env.TZ='Europe/Warsaw';
const fs=require('node:fs'),path=require('node:path');
const {JSDOM,VirtualConsole}=require('jsdom');
const FIXTURES=path.join(__dirname,'../fixtures');
const FIXED_NOW=Date.parse('2026-10-18T09:30:00Z');
const model=JSON.parse(fs.readFileSync(path.join(FIXTURES,'build1/golden-energy-2026-10-17.json'),'utf8')).model;
const analysis=JSON.parse(fs.readFileSync(path.join(FIXTURES,'analysis-wholeperiod-v53.json'),'utf8'));
const CARDS=['ha-energy-optimizer','ha-energy-insights','ha-energy-email'];
const wire={schema:2,name:'Dom G12',currency:'PLN',timezone:'Europe/Warsaw',clock:{mode:'civil'},priceBasis:'gross',validFrom:'2026-01-01',validTo:null,rateSemantics:'components',validityClock:'civil',origin:{kind:'user'},defaultZone:'day',
 zones:[{id:'day',label:'Dzień',energyRate:.62,variableRate:.32,classification:'expensive'},{id:'night',label:'Noc',energyRate:.3,variableRate:.1,classification:'cheap'}],
 rules:[{zone:'night',priority:10,weekdays:[],intervals:[{from:'22:00',to:'06:00'}]}],exceptions:[],fixed:[{id:'network',label:'Sieć',monthly:12.4}]};

// A window whose clock stands still, so dates in the rendered card never move.
function frozenWindow(bundle){
 const dom=new JSDOM('<body></body>',{url:'http://localhost/lovelace/energia',pretendToBeVisual:true,runScripts:'outside-only',virtualConsole:new VirtualConsole()}),w=dom.window;
 const Real=w.Date;
 class FixedDate extends Real{constructor(...a){super(...(a.length?a:[FIXED_NOW]));} static now(){return FIXED_NOW;}}
 w.Date=FixedDate;
 w.structuredClone=structuredClone;w.ResizeObserver=class{observe(){} disconnect(){} unobserve(){}};
 w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
 w.HTMLCanvasElement.prototype.getContext=()=>null;w.fetch=()=>{throw Error('network forbidden');};
 w.HTMLDialogElement.prototype.showModal??=function(){this.setAttribute('open','');};
 w.HTMLDialogElement.prototype.close??=function(){this.removeAttribute('open');};
 w.eval(bundle);
 return {dom,w};
}
// legacy: an HA Tools Email without the energy model (every ha_tools_email command is unknown).
function readyHass({admin=true,language='en',legacy=false}={}){
 const calls=[];
 const caps={status:'ready',revision:1,energy_model_schema:'ha_tools.energy_report/1',capabilities:admin
  ?{energy_analysis:{visible:true,read:true,execute:true},energy_tariff:{visible:true,read:true,execute:true},energy_reports:{visible:true,read:true,execute:true}}
  :{energy_analysis:{visible:true,read:true,execute:false},energy_tariff:{visible:true,read:true,execute:false},energy_reports:{visible:false,read:false,execute:false}}};
 const at=ms=>new Date(FIXED_NOW+ms).toISOString();
 const rows=[['sensor.ha_tools_energy_today','energy_today','12.4',{unit_of_measurement:'kWh'}],['sensor.ha_tools_energy_today_cost','energy_today_cost','48.0',{unit_of_measurement:'PLN'}],
  ['sensor.ha_tools_energy_zone','energy_zone','cheap',{label:'Noc',classification:'cheap'}],['sensor.ha_tools_energy_next_cheap','energy_next_cheap',at(3*3600000),{}],
  ['sensor.ha_tools_report_next','email_next_report',at(3*3600000),{},'dev-report'],['sensor.ha_tools_report_result','email_result','accepted_by_smtp',{},'dev-report'],
  ['sensor.ha_tools_report_last','email_last_attempt',at(-3600000),{},'dev-report']];
 const entities={},states={};
 for(const [id,key,state,attributes,device] of rows){entities[id]={entity_id:id,platform:'ha_tools_email',translation_key:key,device_id:device||'dev-energy'};states[id]={entity_id:id,state,attributes,last_changed:at(-60000),last_updated:at(-60000)};}
 const reply=q=>{
  if(legacy&&q.type.startsWith('ha_tools_email/'))return undefined;
  if(q.type==='ha_tools_email/feature_capabilities')return caps;
  if(q.type==='ha_tools_email/energy_report'&&q.representation==='model')return model;
  if(q.type==='ha_tools_email/energy_analysis')return analysis;
  if(q.type==='ha_tools_email/get_tariff_profile')return {status:'ready',revision:3,updated_at:'2026-10-17T12:00:00Z',tariff_id:'house',version_id:'v1',profile:wire,tariff_profiles:[{version_id:'v1',profile:wire}],tariffs:[{id:'house',name:'Dom G12',origin:{kind:'user'}}]};
  if(q.type==='energy/get_prefs')return {energy_sources:[{type:'grid',flow_from:[{stat_energy_from:'sensor.grid'}],flow_to:[]}],device_consumption:[]};
  if(q.type==='energy/info')return {cost_sensors:{}};
  return undefined;
 };
 const hass={language,locale:{language,time_format:'24',number_format:'language'},themes:{themes:{},darkMode:false},config:{time_zone:'Europe/Warsaw',currency:'PLN'},
  user:{id:admin?'owner':'household',name:admin?'Admin':'Household',is_admin:admin,is_active:true},entities,states,connected:true,
  connection:{connected:true,subscribeMessage:async()=>()=>{},subscribeEvents:async()=>()=>{},addEventListener(){},removeEventListener(){}},
  callService(){throw Error('write forbidden');},callApi:async()=>[],
  callWS:async q=>{calls.push(q.type);const r=reply(q);if(r===undefined)throw {code:'unknown_command',message:q.type};return structuredClone(r);}};
 return {hass,calls};
}
const SCENARIOS=[
 ['admin, English',{},()=>readyHass()],
 ['household, Polish',{},()=>readyHass({admin:false,language:'pl'})],
 ['admin, own title, Polish',{title:'Prąd w domu'},()=>readyHass({language:'pl'})],
 ['admin, legacy compact: true',{compact:true},()=>readyHass()],
 ['household, legacy compact: true, Polish',{compact:true},()=>readyHass({admin:false,language:'pl'})],
];
const clean=html=>html.replace(/\s+/g,' ');
const tick=async(n=300)=>{for(let i=0;i<n;i++)await Promise.resolve();};
const settle=async()=>{for(let i=0;i<8;i++){await tick();await new Promise(r=>setTimeout(r,5));}};
async function renderNoVariant(bundlePath){
 const bundle=fs.readFileSync(bundlePath,'utf8'),out=[];
 const version=(bundle.match(/const VERSION = ['"]([0-9.]+)['"]/)||[])[1];
 for(const name of CARDS)for(const [label,config,makeH] of SCENARIOS){
  const {dom,w}=frozenWindow(bundle);
  try{
   const card=w.document.createElement(name);card.setConfig({type:`custom:${name}`,...config});w.document.body.append(card);card.hass=makeH().hass;
   await settle();
   let html=clean(card.shadowRoot.innerHTML);if(version)html=html.split(version).join('<version>');
   out.push({name:`${name}: ${label}`,grid:JSON.parse(JSON.stringify(card.getGridOptions())),size:card.getCardSize(),html});
   card.remove();await settle();
  }finally{w.close();}
 }
 return out;
}
module.exports={renderNoVariant,SCENARIOS,CARDS,frozenWindow,readyHass};
if(require.main===module){
 renderNoVariant(path.resolve(process.argv[2])).then(r=>{fs.writeFileSync(process.argv[3],JSON.stringify(r,null,1)+'\n');console.log(r.map(x=>[x.name,x.html.length]));process.exit(0);});
}
