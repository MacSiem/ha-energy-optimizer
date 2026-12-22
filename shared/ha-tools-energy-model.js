'use strict';
// HA Tools Email 2.5.1+ is installed but not running. Some commands keep their older code, so the
// translation key decides. Household members cannot reload an integration: they are told whom to ask.
function energyNotLoadedV53(error){return error?.code==='not_loaded'||error?.translation_domain==='ha_tools_email'&&error?.translation_key==='not_loaded';}
function energyNotLoadedTextV53(pl,admin){return admin
  ?pl?'Integracja HA Tools Email jest zainstalowana, ale nie działa. Otwórz Ustawienia → Urządzenia oraz usługi → HA Tools Email i przeładuj ją, włącz lub dodaj ponownie. Potem spróbuj jeszcze raz.':'The HA Tools Email integration is installed but not running. Open Settings → Devices & services → HA Tools Email and reload it, turn it on or add it again. Then try again.'
  :pl?'Dane energii są teraz niedostępne. Poproś administratora, aby sprawdził integrację HA Tools Email.':'The energy data is unavailable right now. Ask an administrator to check the HA Tools Email integration.';}
// Per-card transport; raw calls stay occupied across every identity/selection edge.
function createEnergyModelV53({card,guard,format,onChange=()=>{},onScheduleChange=()=>{},isActive=()=>true}) {
  const clone=v=>v==null?v:JSON.parse(JSON.stringify(v));
  let enabled=false,identity=null,epoch=0,raw=null,pending=false,ack=false,selection={period:'day',mode:'full'};
  let unsub=[],wire=null,authority=null,subscribing=null,refreshPreview=false,refreshing=false,timeouts=0,previewQueued=false;
  // Server updates carry no detail. A long period is read again only once its model is this old;
  // until then an update only re-checks grants (HA Tools Email builds a year in 75-103 s).
  const refreshAfterMs={day:0,week:0,month:15*60000,year:30*60000};
  let loadedAt=0,loadedKey=null,deferTimer=null,grantsOnly=false,waitTimer=null,updateAfterRead=false,previewSeq=0,liveLater=false,unavailableBeforeModel=false;
  let view={status:'idle',model:null,current:null,preview:null,previewStatus:null,capabilities:null,supported:null,error:null,modelAt:null,refreshFailed:null};
  const context=()=>{const h=card._hass,t=guard.observe();return [h?.connection,h?.callWS,h?.user?.id,h?.user?.is_active,h?.user?.is_admin,h?.connected,h?.connection?.connected,card.isConnected,JSON.stringify(h?.locale||{}),h?.config?.time_zone,t.epoch,isActive()];};
  const same=(a,b)=>a&&a.length===b.length&&a.every((v,i)=>v===b[i]);
  const available=()=>enabled&&isActive()&&card.isConnected&&card.preview!==true&&!!card._hass?.user?.id&&card._hass.user.is_active!==false&&card._hass.connected!==false&&guard.available(guard.snapshot());
  const emit=()=>onChange();
  // 4.1.3: a chosen period that cannot start because an earlier read never answers does not
  // stay on "Loading…" for ever. It becomes a time-out with Retry; it stays queued, so an
  // answer that arrives later still loads it.
  const waitMs={behindOlderRead:300000,afterTimeout:60000};
  function stopWaiting(){if(waitTimer){clearTimeout(waitTimer);waitTimer=null;}}
  function watchWait(){
    if(waitTimer||view.status!=='loading'||view.model||raw&&!raw.preview&&raw.epoch===epoch)return;
    waitTimer=setTimeout(()=>{waitTimer=null;if(!pending||view.status!=='loading'||view.model||!available())return;view.status='error';view.error='timeout';emit();},timeouts?waitMs.afterTimeout:waitMs.behindOlderRead);
  }
  function clear(status='idle',resetSupport=false){epoch++;stopWaiting();pending=false;unavailableBeforeModel=false;previewQueued=false;grantsOnly=false;updateAfterRead=false;liveLater=false;loadedAt=0;loadedKey=null;if(deferTimer){clearTimeout(deferTimer);deferTimer=null;}const supported=resetSupport?null:view.supported;view={status,model:null,current:null,preview:null,previewStatus:null,capabilities:null,supported,error:null,modelAt:null,refreshFailed:null};emit();}
  function dispose(){for(const fn of unsub){try{fn();}catch(_){}}unsub=[];ack=false;subscribing=null;}
  function stop(){if(deferTimer){clearTimeout(deferTimer);deferTimer=null;}refreshPreview=false;refreshing=false;enabled=false;dispose();identity=null;authority?.();wire?.();authority=wire=null;clear('idle',true);}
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
    if(view.model&&available()&&same(identity,context())){epoch++;grantsOnly=false;view={...view,status:'loading',displayCapabilities:view.capabilities||view.displayCapabilities||null,capabilities:null,error:null};pending=true;emit();}
    else{clear(available()?'loading':'idle');pending=available();}
    queueMicrotask(()=>{if(observe())pump();});}
  // A subscription event. Reads already on the wire finish and are shown first (a clicked
  // preview is never thrown away); a recent long-period model only has its grants re-checked.
  function serverUpdate(){
    if(!enabled)return;
    if(raw&&available()&&same(identity,context())&&(raw.preview||raw.epoch===epoch&&raw.key===JSON.stringify(selection))){updateAfterRead=true;return;}
    const wait=view.model&&loadedKey===JSON.stringify(selection)?loadedAt+(refreshAfterMs[selection.period]||0)-Date.now():0;
    if(wait<=0||!view.capabilities)return invalidate();
    grantsOnly=true;
    if(!deferTimer)deferTimer=setTimeout(()=>{deferTimer=null;loadedAt=0;serverUpdate();},wait);
    queueMicrotask(()=>{if(observe())pump();});
  }
  function afterRead(){if(updateAfterRead){updateAfterRead=false;serverUpdate();}}
  async function subscribe(){
    if(ack)return true;
    if(subscribing)return subscribing;
    if(!available())return false;
    const e=epoch,c=card._hass.connection,association=identity;
    const task=(async()=>{
      if(typeof c?.subscribeMessage!=='function')throw Error('subscription_unavailable');
      const off=await c.subscribeMessage(event=>{if(enabled&&same(association,context())){serverUpdate();if(event?.schedules_changed===true)onScheduleChange();}},{type:'ha_tools_email/subscribe_analysis_updates'});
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
    if(view.capabilities.energy_reports?.visible!==true||view.capabilities.energy_reports?.read!==true){refreshPreview=false;refreshing=false;previewQueued=false;view.preview=null;view.previewStatus=null;}
    const allowed=feature=>view.capabilities[feature]?.visible===true&&view.capabilities[feature]?.read===true;
    if(!allowed('energy_analysis')&&!allowed('energy_reports')){view.status='denied';view.model=null;view.current=null;view.preview=null;emit();return false;}
    return true;
  }
  const validModel=(m,s)=>m?.schema==='ha_tools.energy_report/1'&&m.period?.kind===s.period&&m.period?.timezone===card._hass?.config?.time_zone&&Number.isFinite(Date.parse(m.period.start))&&Number.isFinite(Date.parse(m.period.end))&&m.totals&&typeof m.totals==='object'&&m.coverage&&Array.isArray(m.hourly);
  // 4.1.2: a period that starts after today (in the HA zone) has nothing to read yet; it is
  // shown as "not started", not as an error. Weeks start on Monday, like HA Tools Email.
  function futureSelection(s){
    if(!s?.date)return false;let today;
    try{today=new Intl.DateTimeFormat('en-CA',{timeZone:card._hass?.config?.time_zone||'UTC',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}catch(_){return false;}
    if(!/^\d{4}-\d{2}-\d{2}$/.test(today)||s.date<=today)return false;
    if(s.period==='month')return s.date.slice(0,7)>today.slice(0,7);
    if(s.period==='year')return s.date.slice(0,4)>today.slice(0,4);
    if(s.period==='week'){const monday=d=>{const x=new Date(`${d}T00:00:00Z`);x.setUTCDate(x.getUTCDate()-(x.getUTCDay()+6)%7);return x.toISOString().slice(0,10);};return monday(s.date)>monday(today);}
    return true;
  }
  // Independent today snapshot. Do not infer current zone/price from a full period.
  async function live(e,call){
    let result=null;try{result=await call({type:'ha_tools_email/energy_report',period:'day',mode:'so_far',representation:'model'});}catch(error){if(['unauthorized','not_allowed'].includes(error?.code))throw error;}
    if(!current(e))return;
    if(validModel(result,{period:'day'}))view.current=clone(result.current||null);
    emit();
  }
  async function pump(){
    if(!observe()||!pending&&!grantsOnly&&!liveLater)return;
    if(raw||guard.occupied()){if(pending)watchWait();return;}
    stopWaiting();
    const liveOnly=!pending&&!grantsOnly,checkOnly=!pending&&grantsOnly;if(pending){grantsOnly=false;liveLater=false;}else if(checkOnly)grantsOnly=false;else liveLater=false;pending=false;const e=epoch,s={...selection},token=guard.snapshot(),key=JSON.stringify(s);
    // Reserve the complete read sequence; snapshot/report listeners share this guard.
    const reservation=guard.reserve?.(token);
    const call=request=>guard.call(token,request,false,reservation);
    const lane={epoch:e,key,checkOnly:checkOnly||liveOnly};raw=lane;if(!lane.checkOnly){view.status='loading';emit();}
    try {
      if(liveOnly){await live(e,call);return;}
      const caps=await call({type:'ha_tools_email/feature_capabilities'});
      if(!current(e)||!capabilities(caps))return;
      if(checkOnly&&ack){emit();return;}
      // Subscribe only after schema negotiation; confirm grants again after ACK
      // to close the policy-change gap before the first authoritative model read.
      if(!ack){
        if(!await subscribe()||!current(e))return;
        const confirmed=await call({type:'ha_tools_email/feature_capabilities'});
        if(!current(e)||!capabilities(confirmed))return;
      }
      // A clicked preview goes before the model read that follows the grant check.
      if(previewQueued){pending=true;return;}
      if(futureSelection(s)){view.model=null;view.preview=null;view.previewStatus=null;view.status='future';view.error=null;emit();return;}
      if(view.capabilities.energy_analysis?.visible!==true||view.capabilities.energy_analysis?.read!==true){view.model=null;view.current=null;view.status='ready';emit();return;}
      emit();
      const model=await call({type:'ha_tools_email/energy_report',...s,representation:'model'});
      if(!current(e))return;
      if(!validModel(model,s))throw Error('invalid_energy_model');
      timeouts=0;loadedAt=Date.now();loadedKey=key;view.model=clone(model);view.modelAt=loadedAt;view.refreshFailed=null;view.status='ready';view.error=null;
      // A preview that failed before this model arrived is judged by it (empty, partial or failed).
      if(unavailableBeforeModel&&!view.preview&&view.previewStatus==='error')view.previewStatus=missingStatus(s);unavailableBeforeModel=false;emit();
      // A preview clicked during the model read goes before the today snapshot.
      if(previewQueued){liveLater=true;return;}
      await live(e,call);
    } catch(failure){
      // Only versions with this energy model answer "not loaded", so the card shows it as its own state.
      const stopped=energyNotLoadedV53(failure),error=stopped?{code:'not_loaded'}:failure;
      if(stopped&&current(e))view.supported=true;
      // The newest read timed out while HA Tools Email still works on it: stay loading and
      // read the newest selection again once the wire settles (once per selection).
      if(current(e)&&error?.code==='timeout'&&timeouts<1){timeouts++;pending=true;view.status='loading';view.error=null;emit();}
      // 4.1.2: a failed refresh never removes the model on screen. It stays with the time it
      // shows; the next throttle cycle (or Retry) reads again. Access and setup edges still clear it.
      else if(current(e)&&view.model&&loadedKey===key&&!['unauthorized','not_allowed','energy_not_configured','unknown_command'].includes(error?.code)){
        refreshPreview=false;refreshing=false;view.status='ready';view.error=error?.code||error?.message||'unavailable';view.refreshFailed={error:view.error,at:view.modelAt};
        if(refreshAfterMs[s.period])loadedAt=Date.now();emit();}
      else if(current(e)){refreshPreview=false;refreshing=false;view.model=null;view.current=null;view.preview=null;view.displayCapabilities=['unauthorized','not_allowed','energy_not_configured','unknown_command'].includes(error?.code)?null:view.capabilities||view.displayCapabilities||null;if(error?.code==='energy_not_configured'){view.status='not_configured';}else{view.capabilities=null;if(error?.code==='unknown_command'&&view.supported!==true){view.supported=false;view.status='legacy';}else view.status=['unauthorized','not_allowed'].includes(error?.code)?'denied':'error';}view.error=error?.code||error?.message||'unavailable';emit();}}
    finally{if(raw===lane)raw=null;reservation?.release();emit();afterRead();if(previewQueued&&view.capabilities&&ack&&!raw)void preview();else if(pending||grantsOnly||liveLater)void pump();else if(previewQueued)void preview();else if(current(e)&&refreshPreview){refreshPreview=false;void preview({queue:false}).then(started=>{if(!started&&current(e)&&refreshing){refreshing=false;emit();}});}}
  }
  // A clicked preview waits for the shared wire instead of being dropped.
  function drain(){if(raw||guard.occupied())return;if(previewQueued&&view.capabilities&&ack)void preview();else void pump();}
  function update(next=selection){
    if(!['day','week','month','year'].includes(next.period)||!['full','so_far'].includes(next.mode||'full'))throw Error('invalid_energy_selection');
    if(next.date!==undefined&&(!/^\d{4}-\d{2}-\d{2}$/.test(next.date)||!Number.isFinite(Date.parse(next.date))||new Date(next.date).toISOString().slice(0,10)!==next.date))throw Error('invalid_energy_date');
    const s={period:next.period,mode:next.mode||'full',...(next.date?{date:next.date}:{})};
    const starting=!enabled;
    if(starting){enabled=true;authority=guard.subscribe(()=>invalidate());wire=guard.subscribeWire(()=>queueMicrotask(drain));}
    const changed=JSON.stringify(s)!==JSON.stringify(selection);selection=s;
    // The newest selection shows loading while an older read still holds the wire.
    const was=identity;observe();if(changed){
      refreshPreview=false;refreshing=false;timeouts=0;
      // 4.1.3: the same account keeps its tabs while another period waits; reads still need the re-read grant.
      const shown=was&&same(was,identity)?view.capabilities||view.displayCapabilities:null;
      clear(available()?'loading':'idle');if(shown&&available()){view.displayCapabilities=shown;emit();}pending=true;}else if(starting||!was)pending=available();
    if(pending)void pump();
  }
  const hasData=m=>Number(m?.totals?.import_kwh)>0||(Array.isArray(m?.hourly)?m.hourly:[]).some(r=>r?.kwh!=null&&Number.isFinite(Number(r.kwh))&&Number(r.kwh)!==0);
  function missingStatus(s){
    const m=loadedKey===JSON.stringify(s)?view.model:null;
    if(!m)return 'error';
    if(!hasData(m))return s.period==='day'&&!s.date?'no_data_today':'no_data_period';
    // A current period with data so far: its report is not ready yet; this is not "no data".
    return m.period?.complete===false?(s.period==='day'&&!s.date?'partial_today':'partial'):'error';
  }
  // queue:false is the automatic refresh after a server update; it never waits or reports.
  async function preview({queue=true}={}){
    observe();if(!available())return false;
    // Grants are being re-read: wait for them instead of failing.
    if(!view.capabilities){if(queue&&view.preview&&!pending&&!grantsOnly&&!raw&&view.status!=='loading'){invalidate();return false;}if(queue&&(pending||grantsOnly||raw||view.status==='loading')){previewQueued=true;view.previewStatus='waiting';emit();}else if(queue){previewQueued=false;view.previewStatus='error';emit();}return false;}
    const grant=view.capabilities.energy_reports;
    if(grant?.visible!==true||grant?.read!==true){if(queue){previewQueued=false;view.previewStatus='denied';emit();}return false;}
    if(futureSelection(selection)){if(queue){previewQueued=false;view.previewStatus='future';emit();}return false;}
    // A preview already in flight keeps its own loading state; a second click adds nothing.
    if(raw?.preview)return false;
    if(!ack||raw||guard.occupied()){if(queue){previewQueued=true;view.previewStatus='waiting';emit();}return false;}
    previewQueued=false;unavailableBeforeModel=false;
    // The preview on screen stays until its replacement arrives.
    const e=epoch,token=guard.snapshot(),lane={preview:true},s={...selection};raw=lane;view.previewStatus='loading';emit();
    const ui=format.forHass(card._hass),request={type:'ha_tools_email/energy_report',period:s.period,...(s.date?{anchor:s.date}:{}),language:String(ui.language).startsWith('pl')?'pl':'en',date_language:String(ui.dateLanguage).startsWith('pl')?'pl':'en',timezone:ui.timeZone,hour_cycle:['h11','h12'].includes(ui.hourCycle)?'12':'24'};
    let reservation=null;
    // Reserved so the guard gives the document the report deadline (it can queue behind a yearly scan).
    try{reservation=guard.reserve?.(token) || null;
      const result=await guard.call(token,request,false,reservation);if(!current(e))return false;
      if(typeof result?.html!=='string'||result.context?.access_purpose!=='report_read'||result.period?.kind!==s.period||result.display?.timezone!==request.timezone||result.display?.language!==request.language||result.display?.hour_cycle!==request.hour_cycle||result.display?.date_language!==request.date_language)throw Error('invalid_report_preview');
      view.preview={html:result.html,id:++previewSeq,at:Date.now()};view.previewStatus=null;emit();return true;
    }catch(error){if(current(e)){
      const code=energyNotLoadedV53(error)?'not_loaded':error?.code;view.error=code||'preview_unavailable';
      if(['unauthorized','not_allowed'].includes(code)){clear('denied');pending=false;}
      // 4.1.2: a failed refresh keeps the preview on screen with the time it shows.
      else if(view.preview)view.previewStatus='refresh_failed';
      // energy_report_unavailable is HA Tools Email's answer to any failure, so it means
      // "no data" only when the model read for this period has no data either.
      else{view.previewStatus=['timeout','not_loaded'].includes(code)?code:code==='energy_report_unavailable'?missingStatus(s):'error';unavailableBeforeModel=code==='energy_report_unavailable'&&loadedKey!==JSON.stringify(s);}
      emit();}return false;}
    finally{if(raw===lane)raw=null;reservation?.release();if(current(e))refreshing=false;emit();afterRead();if(pending||grantsOnly||liveLater)void pump();}
  }
  // The preview HTML (a yearly report is about 211 KB) is an immutable string: it is
  // passed through, not copied on every paint.
  function state(){observe();const out=clone({...view,preview:null,busy:!!raw&&!raw.checkOnly,previewRefreshing:refreshing,selection});out.preview=view.preview?{html:view.preview.html,id:view.preview.id,at:view.preview.at}:null;return out;}
  return {update,state,preview,stop,refresh:invalidate};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createEnergyModelV53,energyNotLoadedV53,energyNotLoadedTextV53};
