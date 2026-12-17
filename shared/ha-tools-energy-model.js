'use strict';
// Per-card transport; raw calls stay occupied across every identity/selection edge.
function createEnergyModelV53({card,guard,format,onChange=()=>{},onScheduleChange=()=>{},isActive=()=>true}) {
  const clone=v=>v==null?v:JSON.parse(JSON.stringify(v));
  let enabled=false,identity=null,epoch=0,raw=null,pending=false,ack=false,selection={period:'day',mode:'full'};
  let unsub=[],wire=null,authority=null,subscribing=null,refreshPreview=false,refreshing=false,timeouts=0,previewQueued=false;
  let view={status:'idle',model:null,current:null,preview:null,previewStatus:null,capabilities:null,supported:null,error:null};
  const context=()=>{const h=card._hass,t=guard.observe();return [h?.connection,h?.callWS,h?.user?.id,h?.user?.is_active,h?.user?.is_admin,h?.connected,h?.connection?.connected,card.isConnected,JSON.stringify(h?.locale||{}),h?.config?.time_zone,t.epoch,isActive()];};
  const same=(a,b)=>a&&a.length===b.length&&a.every((v,i)=>v===b[i]);
  const available=()=>enabled&&isActive()&&card.isConnected&&card.preview!==true&&!!card._hass?.user?.id&&card._hass.user.is_active!==false&&card._hass.connected!==false&&guard.available(guard.snapshot());
  const emit=()=>onChange();
  function clear(status='idle',resetSupport=false){epoch++;pending=false;previewQueued=false;const supported=resetSupport?null:view.supported;view={status,model:null,current:null,preview:null,previewStatus:null,capabilities:null,supported,error:null};emit();}
  function dispose(){for(const fn of unsub){try{fn();}catch(_){}}unsub=[];ack=false;subscribing=null;}
  function stop(){refreshPreview=false;refreshing=false;enabled=false;dispose();identity=null;authority?.();wire?.();authority=wire=null;clear('idle',true);}
  function observe(){const next=context();if(!same(identity,next)){const keepLegacy=view.supported===false&&identity&&identity[0]===next[0]&&identity[1]===next[1];dispose();identity=next;refreshPreview=false;refreshing=false;clear(keepLegacy?'legacy':'idle',!keepLegacy);pending=available()&&!keepLegacy;}return available();}
  const current=e=>e===epoch&&available()&&same(identity,context());
  function invalidate(){if(!enabled)return;refreshPreview=refreshPreview||refreshing||!!view.preview||raw?.preview===true;refreshing=refreshPreview;
    // A server update during a read of the same selection lets that read finish and
    // show (a yearly read takes about a minute), then reads once more. Dropping it
    // would restart the long read and keep the card empty twice as long.
    if(raw&&!raw.preview&&raw.epoch===epoch&&raw.key===JSON.stringify(selection)&&available()&&same(identity,context())){pending=true;return;}
    // Stale-while-revalidate: a same-context server update keeps the current
    // model visible until its replacement arrives. Grants are re-read before any
    // action: capabilities clear now, and the earlier grant only keeps the
    // already-read model on screen. Identity, selection and grant edges still
    // clear the model (observe/update/capabilities).
    if(view.model&&available()&&same(identity,context())){epoch++;view={...view,status:'loading',displayCapabilities:view.capabilities||view.displayCapabilities||null,capabilities:null,preview:null,error:null};pending=true;emit();}
    else{clear(available()?'loading':'idle');pending=available();}
    queueMicrotask(()=>{if(observe())pump();});}
  async function subscribe(){
    if(ack)return true;
    if(subscribing)return subscribing;
    if(!available())return false;
    const e=epoch,c=card._hass.connection,association=identity;
    const task=(async()=>{
      if(typeof c?.subscribeMessage!=='function')throw Error('subscription_unavailable');
      const off=await c.subscribeMessage(event=>{if(enabled&&same(association,context())){invalidate();if(event?.schedules_changed===true)onScheduleChange();}},{type:'ha_tools_email/subscribe_analysis_updates'});
      if(!current(e)){off?.();return false;}
      if(typeof off!=='function')throw Error('subscription_unavailable');
      unsub.push(off);ack=true;
      // The secured subscription already includes server energy ticks.
      return true;
    })();subscribing=task;
    try{return await task;}finally{if(subscribing===task)subscribing=null;}
  }
  function capabilities(caps){
    // An old capability envelope is a compatibility result, not malformed new data.
    if(caps?.energy_model_schema!=='ha_tools.energy_report/1'){
      view.supported=false;view.status='legacy';view.capabilities=null;view.displayCapabilities=null;view.model=null;view.current=null;emit();return false;
    }
    view.supported=true;view.displayCapabilities=null;
    if(caps.status!=='ready'||!Number.isSafeInteger(caps.revision)||!caps.capabilities||typeof caps.capabilities!=='object')throw Error('invalid_capabilities');
    view.capabilities=clone(caps.capabilities);
    if(view.capabilities.energy_reports?.visible!==true||view.capabilities.energy_reports?.read!==true){refreshPreview=false;refreshing=false;}
    const allowed=feature=>view.capabilities[feature]?.visible===true&&view.capabilities[feature]?.read===true;
    if(!allowed('energy_analysis')&&!allowed('energy_reports')){view.status='denied';view.model=null;view.current=null;view.preview=null;emit();return false;}
    return true;
  }
  const validModel=(m,s)=>m?.schema==='ha_tools.energy_report/1'&&m.period?.kind===s.period&&m.period?.timezone===card._hass?.config?.time_zone&&Number.isFinite(Date.parse(m.period.start))&&Number.isFinite(Date.parse(m.period.end))&&m.totals&&typeof m.totals==='object'&&m.coverage&&Array.isArray(m.hourly);
  async function pump(){
    if(!observe()||!pending||raw||guard.occupied())return;
    pending=false;const e=epoch,s={...selection},token=guard.snapshot(),key=JSON.stringify(s);
    // Reserve the complete read sequence; snapshot/report listeners share this guard.
    const reservation=guard.reserve?.(token);
    const call=request=>guard.call(token,request,false,reservation);
    const lane={epoch:e,key};raw=lane;view.status='loading';emit();
    try {
      const caps=await call({type:'ha_tools_email/feature_capabilities'});
      if(!current(e)||!capabilities(caps))return;
      // Subscribe only after schema negotiation; confirm grants again after ACK
      // to close the policy-change gap before the first authoritative model read.
      if(!ack){
        if(!await subscribe()||!current(e))return;
        const confirmed=await call({type:'ha_tools_email/feature_capabilities'});
        if(!current(e)||!capabilities(confirmed))return;
      }
      if(view.capabilities.energy_analysis?.visible!==true||view.capabilities.energy_analysis?.read!==true){view.model=null;view.current=null;view.status='ready';emit();return;}
      emit();
      const model=await call({type:'ha_tools_email/energy_report',...s,representation:'model'});
      if(!current(e))return;
      if(!validModel(model,s))throw Error('invalid_energy_model');
      timeouts=0;view.model=clone(model);view.status='ready';view.error=null;emit();
      // Independent today snapshot. Do not infer current zone/price from a full period.
      let live=null;try{live=await call({type:'ha_tools_email/energy_report',period:'day',mode:'so_far',representation:'model'});}catch(error){if(['unauthorized','not_allowed'].includes(error?.code))throw error;}
      if(!current(e))return;
      if(validModel(live,{period:'day'}))view.current=clone(live.current||null);
      emit();
    } catch(error){
      // The newest read timed out while HA Tools Email still works on it: stay loading and
      // read the newest selection again once the wire settles (once per selection).
      if(current(e)&&error?.code==='timeout'&&timeouts<1){timeouts++;pending=true;view.status='loading';view.error=null;emit();}
      else if(current(e)){refreshPreview=false;refreshing=false;view.model=null;view.current=null;view.preview=null;view.displayCapabilities=null;if(error?.code==='energy_not_configured'){view.status='not_configured';}else{view.capabilities=null;if(error?.code==='unknown_command'&&view.supported!==true){view.supported=false;view.status='legacy';}else view.status=['unauthorized','not_allowed'].includes(error?.code)?'denied':'error';}view.error=error?.code||error?.message||'unavailable';emit();}}
    finally{if(raw===lane)raw=null;reservation?.release();emit();if(pending)void pump();else if(previewQueued)void preview();else if(current(e)&&refreshPreview){refreshPreview=false;void preview({queue:false}).then(started=>{if(!started&&current(e)&&refreshing){refreshing=false;emit();}});}}
  }
  // A clicked preview waits for the shared wire instead of being dropped.
  function drain(){void pump();if(previewQueued&&!pending&&!raw&&!guard.occupied())void preview();}
  function update(next=selection){
    if(!['day','week','month','year'].includes(next.period)||!['full','so_far'].includes(next.mode||'full'))throw Error('invalid_energy_selection');
    if(next.date!==undefined&&(!/^\d{4}-\d{2}-\d{2}$/.test(next.date)||!Number.isFinite(Date.parse(next.date))||new Date(next.date).toISOString().slice(0,10)!==next.date))throw Error('invalid_energy_date');
    const s={period:next.period,mode:next.mode||'full',...(next.date?{date:next.date}:{})};
    const starting=!enabled;
    if(starting){enabled=true;authority=guard.subscribe(()=>invalidate());wire=guard.subscribeWire(()=>queueMicrotask(drain));}
    const changed=JSON.stringify(s)!==JSON.stringify(selection);selection=s;
    // The newest selection shows loading while an older read still holds the wire.
    const was=identity;observe();if(changed){refreshPreview=false;refreshing=false;timeouts=0;clear(available()?'loading':'idle');pending=true;}else if(starting||!was)pending=available();
    if(pending)void pump();
  }
  // queue:false is the automatic refresh after a server update; it never waits or reports.
  async function preview({queue=true}={}){
    observe();const grant=view.capabilities?.energy_reports;
    if(!available()||grant?.visible!==true||grant?.read!==true){if(queue&&available()){previewQueued=false;view.previewStatus=view.capabilities?'denied':'error';emit();}return false;}
    // A preview already in flight keeps its own loading state; a second click adds nothing.
    if(raw?.preview)return false;
    if(!ack||raw||guard.occupied()||pending){if(queue){previewQueued=true;view.preview=null;view.previewStatus='waiting';emit();}return false;}
    previewQueued=false;
    const e=epoch,token=guard.snapshot(),lane={preview:true};raw=lane;view.preview=null;view.previewStatus='loading';emit();
    const ui=format.forHass(card._hass),request={type:'ha_tools_email/energy_report',period:selection.period,...(selection.date?{anchor:selection.date}:{}),language:String(ui.language).startsWith('pl')?'pl':'en',date_language:String(ui.dateLanguage).startsWith('pl')?'pl':'en',timezone:ui.timeZone,hour_cycle:['h11','h12'].includes(ui.hourCycle)?'12':'24'};
    let reservation=null;
    // Reserved so the guard gives the document the report deadline (it can queue behind a yearly scan).
    try{reservation=guard.reserve?.(token) || null;
      const result=await guard.call(token,request,false,reservation);if(!current(e))return false;
      if(typeof result?.html!=='string'||result.context?.access_purpose!=='report_read'||result.period?.kind!==selection.period||result.display?.timezone!==request.timezone||result.display?.language!==request.language||result.display?.hour_cycle!==request.hour_cycle||result.display?.date_language!==request.date_language)throw Error('invalid_report_preview');
      view.preview={html:result.html};view.previewStatus=null;emit();return true;
    }catch(error){if(current(e)){view.preview=null;view.error=error?.code||'preview_unavailable';view.previewStatus=error?.code==='timeout'?'timeout':'error';if(['unauthorized','not_allowed'].includes(error?.code)){clear('denied');pending=false;}emit();}return false;}
    finally{if(raw===lane)raw=null;reservation?.release();if(current(e))refreshing=false;emit();if(pending)void pump();}
  }
  function state(){observe();return clone({...view,busy:!!raw,previewRefreshing:refreshing,selection});}
  return {update,state,preview,stop,refresh:invalidate};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createEnergyModelV53};
