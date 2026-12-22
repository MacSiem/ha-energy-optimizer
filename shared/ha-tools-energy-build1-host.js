'use strict';
if(typeof module!=='undefined'&&module.exports)var {createEnergyModelV53,energyNotLoadedTextV53}=require('./ha-tools-energy-model.js'),{createEnergyBuild1ViewV53}=require('./ha-tools-energy-build1-view.js');
// Presentation-only copy: never alter the backend report or execute iframe script.
function energyBuild1PreviewDocumentV53(html,theme,document){
  const mode=theme==='dark'?'dark':'light';
  const parsed=new document.defaultView.DOMParser().parseFromString(String(html),'text/html');
  parsed.documentElement.setAttribute('data-mail-preview-theme',mode);
  parsed.documentElement.style.colorScheme=mode;
  for(const style of parsed.querySelectorAll('style')){
    // Force only color-scheme media features. Keep width/print/other constraints.
    // Negative viewport widths are always false per Media Queries; zero min is true.
    style.textContent=style.textContent.replace(/@media\b([^{}]*)\{/gi,(all,query)=>'@media'+query.replace(/\(\s*prefers-color-scheme\s*:\s*(dark|light)\s*\)/gi,(_,wanted)=>wanted.toLowerCase()===mode?'(min-width: 0px)':'(max-width: -1px)')+'{');
  }
  for(const meta of parsed.querySelectorAll('meta[name="color-scheme"],meta[name="supported-color-schemes"]'))meta.setAttribute('content',mode);
  const policy=parsed.createElement('meta');policy.setAttribute('http-equiv','Content-Security-Policy');policy.content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'";parsed.head.prepend(policy);
  return '<!doctype html>'+parsed.documentElement.outerHTML;
}
// Installed outside generated constructor bodies, before customElements.define.
function installEnergyBuild1HostV53({Card,name,format,createClient=createEnergyModelV53,createView=createEnergyBuild1ViewV53,createReports=typeof createEnergyReportsActionsV53==='function'?createEnergyReportsActionsV53:null}) {
  const key=name==='ha-energy-optimizer'?'_currentTab':'_activeTab';
  const defaults=name==='ha-energy-insights'?'breakdown':name==='ha-energy-email'?'reports':'overview';
  const aliases={dashboard:'overview',daily:'breakdown',weekly:'breakdown',monthly:'breakdown',compare:'costs',recommendations:'costs',schedule:'reports',preview:'reports',send:'reports',history:'reports'};
  const canonical=v=>['overview','breakdown','costs','reports'].includes(v)?v:aliases[v];
  const baseTab={overview:name==='ha-energy-optimizer'?'dashboard':'overview',breakdown:name==='ha-energy-insights'?'daily':name==='ha-energy-optimizer'?'dashboard':'overview',costs:name==='ha-energy-optimizer'?'recommendations':'overview',reports:name==='ha-energy-email'?'overview':name==='ha-energy-optimizer'?'dashboard':'overview'};
  const nativeReportRoute=card=>name==='ha-energy-email'&&(card._build1ConfigV53?.default_tab==='preview'||card._emailCompactSendFlowV106||card._optionsExpandedV5&&card[key]==='send');
  const eligible=card=>!nativeReportRoute(card)&&!card._build1CompatLegacyV53&&!card._build1LegacyV53&&(!(card._config?.compact&&!card._config?.variant))&&(!['button','tile','compact'].includes(card._config?.variant)||card._optionsExpandedV5);
  const full=card=>eligible(card)&&card._build1ClientV53?.state().supported===true;
  const active=card=>eligible(card)&&card.isConnected&&card.preview!==true;
  const pl=card=>String(card._hass?.locale?.language||card._hass?.language||'en').startsWith('pl');
  const text=(card,en,polish)=>pl(card)?polish:en;
  // The card's clock follows the HA profile (12/24 h, zone): "3:18 AM" or "03:18".
  const refreshFailedText=(card,at)=>{let time='';try{time=Number.isFinite(at)?format.forHass(card._hass).clock(at)||'':'';}catch(_){time='';}
    return time?text(card,`Couldn't refresh – showing data from ${time}.`,`Nie udało się odświeżyć – pokazuję dane z ${time}.`):text(card,"Couldn't refresh – showing earlier data.",'Nie udało się odświeżyć – pokazuję wcześniejsze dane.');};
  // ---- 4.1.3: the chosen period without a report, and the arrows ----
  const pad=(n,size=2)=>String(n).padStart(size,'0');
  const isoDate=d=>`${pad(d.getUTCFullYear(),4)}-${pad(d.getUTCMonth()+1)}-${pad(d.getUTCDate())}`;
  // Calendar date in the Home Assistant time zone, which owns the periods.
  const zoneDate=(card,at)=>{try{const f=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:card._hass?.config?.time_zone||'UTC',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(at).map(p=>[p.type,p.value]));return `${f.year}-${f.month}-${f.day}`;}catch(_){return isoDate(new Date(at));}};
  const periodStart=(date,period,step=0)=>{
    const d=new Date(`${date}T00:00:00Z`);
    if(period==='year'){d.setUTCMonth(0,1);d.setUTCFullYear(d.getUTCFullYear()+step);}
    else if(period==='month'){d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+step);}
    else if(period==='week')d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7+7*step);
    else d.setUTCDate(d.getUTCDate()+step);
    return isoDate(d);
  };
  const chosenDate=(card,s)=>s.selection?.date||zoneDate(card,Date.now());
  function periodLabel(card,s,ui){
    const period=s.selection?.period||'day',start=periodStart(chosenDate(card,s),period);
    if(period==='day')return ui.calendarDate?.(start)||'';
    if(period==='week')return [start,isoDate(new Date(Date.parse(start)+6*86400000))].map(d=>ui.calendarDate?.(d)||d).join(' – ');
    if(period==='year')return start.slice(0,4);
    try{return new Intl.DateTimeFormat(ui.dateLanguage,{timeZone:'UTC',month:'long',year:'numeric'}).format(new Date(start));}catch(_){return start.slice(0,7);}
  }
  // Where an arrow leads: {date}, or {reason} when it is unavailable. A period can also be
  // changed while one loads, after an error and from a period that has not started yet.
  function arrow(card,s,step){
    const h=card._hass,period=s.selection?.period||'day';
    if(h?.connected===false||h?.connection?.connected===false||s.status==='idle')return {reason:text(card,'No connection to Home Assistant','Brak połączenia z Home Assistant')};
    if(s.status==='denied')return {reason:text(card,'This account has no access to energy data','To konto nie ma dostępu do danych energii')};
    if(s.status==='not_configured')return {reason:text(card,'The Energy dashboard is not configured','Panel Energia nie jest skonfigurowany')};
    const from=Date.parse(s.model?.period?.start),date=periodStart(Number.isFinite(from)?zoneDate(card,from):chosenDate(card,s),period,step);
    const notStarted=step>0&&(s.model?!(Date.parse(s.model.period?.end)<=Date.now()):date>zoneDate(card,Date.now()));
    return notStarted?{reason:text(card,'The next period has not started yet','Następny okres jeszcze się nie zaczął')}:{date};
  }
  let painting=new WeakSet();
  const presentations=new WeakMap();
  const startupReads=new WeakMap();
  function settleStartup(card){
    const support=card._build1ClientV53?.state().supported;
    if(support==null)return;
    const waiting=startupReads.get(card);if(!waiting)return;startupReads.delete(card);
    queueMicrotask(()=>{for(const task of waiting.values()){
      if(support===false&&card.isConnected&&card._hass===task.hass){
        try{Promise.resolve(task.run()).then(task.resolve,task.reject);}catch(error){task.reject(error);}
      }else task.resolve(null);
    }});
  }
  function client(card){return card._build1ClientV53 ||= createClient({card,guard:card._getTariffHostV3().guard,format,isActive:()=>active(card),onChange:()=>changed(card),onScheduleChange:()=>card._build1ReportsV53?.scheduleChanged()});}
  function changed(card){
    settleStartup(card);
    if(full(card)){paint(card);return;}
    // Pending/old capability replies must leave existing forms, focus and startup alone.
    if(!card._build1MountedV53)return;
    card._build1ReportsV53?.stop();card._build1MountedV53=false;card._domBuilt=false;presentations.delete(card);
    card.shadowRoot?.replaceChildren();
    queueMicrotask(()=>{if(card.isConnected&&!full(card))hass?.set?.call(card,card._hass);});
  }
  function probe(card){
    if(!active(card)||!card._hass?.user?.id||card._hass.user.is_active===false||card._hass.connected===false||typeof card._hass?.callWS!=='function'||typeof card._hass?.connection?.subscribeMessage!=='function')return;
    // Reuse the existing host's confirmed legacy classification. Do not disturb
    // its Recorder lane or restart already completed compatibility discovery.
    if(card._analysisHostV53?.legacyAllowed?.()===true&&!card._build1ClientV53)return;
    client(card).update(card._build1SelectionV53||{period:options(card).period_default||'day',mode:'full'});
  }
  function reports(card){
    if(!createReports||typeof card._getTariffHostV3().guard.call!=='function')return null;
    return card._build1ReportsV53 ||= createReports({card,format,isModelBusy:()=>client(card).state().busy,guard:card._getTariffHostV3().guard,getCapabilities:()=>client(card).state().capabilities,isActive:()=>active(card)&&card._build1SectionV53==='reports',onChange:()=>{if(!painting.has(card))paint(card);}});
  }
  function options(card){return card._build1ConfigV53||card._config||{};}
  // Disabled state a report action had in its markup, before a busy wire disabled it in place.
  const markupDisabled=new WeakMap();
  function paint(card){
    if(!full(card)||!card.shadowRoot||painting.has(card))return;
    painting.add(card);
    try {
      const c=options(card),ctl=client(card),s=ctl.state(),ui=format.forHass(card._hass),v=createView({format:ui,language:ui.language});
      if(!card._build1MountedV53){card._analysisHostV53?.stop();card._reportHostV53?.stop();}
      card._build1MountedV53=true;
      // While a background update re-reads grants, the model already shown keeps
      // its display grant; actions below still use the current (cleared) grant.
      const grants=s.capabilities||(s.model||['loading','future','error'].includes(s.status)?s.displayCapabilities:null)||null;
      const analysisAllowed=grants?.energy_analysis?.visible===true&&grants?.energy_analysis?.read===true;
      const reportAllowed=grants?.energy_reports?.visible===true&&grants?.energy_reports?.read===true;
      const section=!analysisAllowed&&reportAllowed?'reports':card._build1SectionV53||defaults;card._build1SectionV53=section;
      const reportActions=section==='reports'?reports(card):null;
      if(section!=='reports')card._build1ReportsV53?.stop();
      reportActions?.update();const reportState=reportActions?.state();
      const sectionFeature=section==='reports'?'energy_reports':section==='costs'?'energy_tariff':'energy_analysis';
      const sectionGrant=grants?.[sectionFeature];
      const sectionAllowed=sectionGrant?.visible===true&&sectionGrant?.read===true;
      const root=card.shadowRoot,doc=root.ownerDocument;
      let memory=presentations.get(card);
      if(!memory){memory={details:new Map(),markup:null,section:null,selection:null,focus:null,scrolls:[]};presentations.set(card,memory);}
      const scope=JSON.stringify(s.selection||card._build1SelectionV53||{});
      const scopeChanged=memory.section!==section||memory.selection!==scope;
      if(scopeChanged){memory.details.clear();memory.focus=null;memory.scrolls=[];memory.section=section;memory.selection=scope;}
      const focused=root.activeElement;
      const focus=focused?.dataset?.energyBuild1,focusValue=focused?.dataset?.value;
      const content=root.querySelector('[data-build1-content]');
      const previousPreview=content?.querySelector('[data-energy-build1-preview]');
      const previousFrame=previousPreview?.querySelector('iframe');
      if(previousFrame)memory.previewTop=previousFrame.getBoundingClientRect().top-content.getBoundingClientRect().top-1;
      if(content?.contains(focused)){
        if(focus)memory.focus={action:focus,value:focusValue};
        else if(!scopeChanged&&focused?.tagName==='SUMMARY')memory.focus={disclosure:focused.parentElement.dataset.energyBuild1Disclosure};
      }else if(focused||doc.activeElement!==card&&doc.activeElement!==doc.body)memory.focus=null;
      if(!scopeChanged)for(const details of content?.querySelectorAll('[data-energy-build1-disclosure]')||[])memory.details.set(details.dataset.energyBuild1Disclosure,details.open);
      const scrollers=[...content?.querySelectorAll('.table-wrap')||[]];
      if(!scopeChanged&&scrollers.length)memory.scrolls=scrollers.map(node=>[node.scrollLeft,node.scrollTop]);
      card._applyThemeV150?.();
      // A stable connected shell keeps the existing tariff editor and its inputs alive.
      if(!root.querySelector('[data-build1-content]')){root.innerHTML='<style data-build1-style></style><ha-card><div data-build1-content></div><div data-build1-extra></div><div data-build1-tariff-host></div><div data-build1-reports-host></div></ha-card>';memory.markup=null;}
      const style=root.querySelector('[data-build1-style]');if(style.textContent!==v.styles())style.textContent=v.styles();
      const panel=root.querySelector('[data-build1-content]');
      const refreshingReport=section==='reports'&&s.previewRefreshing===true;
      const markup=v.markup(sectionAllowed?s.model:null,{section,group:card._build1GroupV53,current:s.current||{},title:c.title,showTitle:c.show_title!==false,showAlternatives:c.show_alternatives!==false,loading:s.status==='loading'&&!s.model&&!refreshingReport,status:s.model?undefined:s.status,periodLabel:s.model?undefined:periodLabel(card,s,ui),admin:card._hass?.user?.is_admin===true,notConfigured:s.status==='not_configured',reportAccess:section==='reports'&&(reportAllowed||refreshingReport),period:s.selection?.period,canManageReports:!refreshingReport&&reportState?.canExecute===true,canManageSchedules:!refreshingReport&&reportState?.canManageSchedules===true,schedules:refreshingReport?[]:reportState?.schedules,schedulesShown:reportState?.schedulesShown,schedulePinned:reportState?.schedulePinned,deliveries:refreshingReport?[]:reportState?.deliveries,schedulesStatus:refreshingReport?'loading':reportState?.schedulesStatus,deliveriesStatus:refreshingReport?'loading':reportState?.schedulesStatus==='administrators'?'administrators':reportState?.status,previewStatus:refreshingReport||s.preview?.html?null:s.previewStatus});
      const replaced=memory.markup!==markup;
      if(replaced){panel.innerHTML=markup;memory.markup=markup;}
      for(const details of panel.querySelectorAll('[data-energy-build1-disclosure]'))if(memory.details.has(details.dataset.energyBuild1Disclosure))details.open=memory.details.get(details.dataset.energyBuild1Disclosure);
      if(replaced)[...panel.querySelectorAll('.table-wrap')].forEach((node,i)=>{if(memory.scrolls[i]){node.scrollLeft=memory.scrolls[i][0];node.scrollTop=memory.scrolls[i][1];}});
      const visible=c.tabs?.map(canonical).filter(Boolean);
      for(const button of panel.querySelectorAll('[data-energy-build1="section"]')){
        const tab=button.dataset.value,feature=tab==='reports'?'energy_reports':tab==='costs'?'energy_tariff':null;
        button.hidden=!!(['overview','breakdown','costs'].includes(tab)&&!analysisAllowed||visible?.length&&!visible.includes(tab)||feature&&grants?.[feature]?.visible===false);
      }
      const staleText=s.refreshFailed&&s.model&&s.status!=='loading'?refreshFailedText(card,s.refreshFailed.at):'';
      const extra=root.querySelector('[data-build1-extra]'),extraKey=JSON.stringify([['error','denied','future'].includes(s.status)?s.status:'',s.status==='error'&&['timeout','not_loaded'].includes(s.error)&&s.error,staleText,section,card._build1OverflowV53,card._hass?.user?.is_admin,ui.language]);
      const extraChanged=memory.extraKey!==extraKey;
      if(extraChanged){extra.replaceChildren();memory.extraKey=extraKey;}
      // 4.1.1: tile and compact open the full card in a dialog; they no longer grow in place.
      root.querySelector('[data-energy-back]')?.remove();

      if(extraChanged&&(s.status==='error'||s.status==='denied')){const p=document.createElement('p');p.setAttribute('role','status');p.textContent=s.status==='denied'?text(card,'Access unavailable for this account.','Dostęp dla tego konta jest niedostępny.'):s.error==='not_loaded'?energyNotLoadedTextV53(pl(card),card._hass?.user?.is_admin===true):s.error==='timeout'?text(card,'Loading took too long. Home Assistant may still be reading the data. Try again or choose another period.','Wczytywanie trwało zbyt długo. Home Assistant może jeszcze odczytywać dane. Spróbuj ponownie albo wybierz inny okres.'):card._hass?.user?.is_admin===true?text(card,'Energy report unavailable. Check HA Tools Email and retry.','Raport energii niedostępny. Sprawdź HA Tools Email i ponów.'):text(card,'The energy report is unavailable right now. Try again, and if it keeps happening, tell your administrator.','Raport energii jest teraz niedostępny. Spróbuj ponownie, a jeśli to się powtarza, powiedz administratorowi.');extra.append(p);const retry=document.createElement('button');retry.textContent=text(card,'Retry','Ponów');retry.onclick=()=>ctl.refresh();extra.append(retry);}
      // 4.1.2: a period that has not started yet is a status, with a way back to the current one.
      if(extraChanged&&s.status==='future'){const p=document.createElement('p');p.setAttribute('role','status');p.setAttribute('data-period-future','');p.textContent=text(card,'This period has not started yet.','Ten okres jeszcze się nie zaczął.');extra.append(p);const back=document.createElement('button');back.textContent=text(card,'Back to the current period','Wróć do bieżącego okresu');back.onclick=()=>{const period=ctl.state().selection?.period||'day';card._build1SelectionV53={period,mode:'full'};ctl.update(card._build1SelectionV53);paint(card);};extra.append(back);}
      // 4.1.2: a failed model refresh keeps the shown data and says which time it shows.
      if(extraChanged&&staleText){const p=document.createElement('p');p.setAttribute('role','status');p.setAttribute('data-refresh-failed','');p.textContent=staleText;extra.append(p);const retry=document.createElement('button');retry.textContent=text(card,'Retry','Spróbuj ponownie');retry.onclick=()=>ctl.refresh();extra.append(retry);}
      // Existing editor owns tariffs, migrations, validation, and write authority.
      const tariffArea=root.querySelector('[data-build1-tariff-host]');
      const tariffGrant=grants?.energy_tariff;
      const revoked=tariffGrant&&(tariffGrant.visible!==true||tariffGrant.read!==true);
      if(revoked){tariffArea.replaceChildren();card._tariffSettingsOpen=false;}
      tariffArea.hidden=section!=='costs'||!!revoked;
      if(section==='costs'&&sectionAllowed){
        if(!tariffArea.firstChild){tariffArea.innerHTML=card._getTariffHostV3().markup();card._getTariffHostV3().bind();}
      }
      // 4.1.2: an open preview stays on screen while it is refreshed (the shown grant keeps it
      // during the grant re-check; a revoked grant or another account removes it).
      if(s.preview?.html&&grants?.energy_reports?.read===true&&grants?.energy_reports?.visible===true){
        const holder=panel.querySelector('[data-energy-build1-preview]');if(holder){
          holder.style.marginTop='';
          for(const node of [...holder.children])if(node.tagName!=='IFRAME'&&!node.hasAttribute('data-preview-updating')&&!node.hasAttribute('data-preview-refresh-failed'))node.remove();
          let frame=holder.querySelector('iframe');if(!frame){frame=doc.createElement('iframe');frame.setAttribute('sandbox','');frame.setAttribute('referrerpolicy','no-referrer');holder.append(frame);memory.previewKey=null;}
          frame.title=text(card,'Energy report preview','Podgląd raportu energii');frame.style.cssText=`display:block;width:100%;max-width:${card._build1DeviceV53==='phone'?'390px':'100%'};height:560px;border:0;`;
          // The document is built and assigned once per preview and theme, not on every paint.
          const previewKey=`${s.preview.id}|${card._build1ThemeV53||'light'}`;
          if(memory.previewKey!==previewKey){frame.srcdoc=energyBuild1PreviewDocumentV53(s.preview.html,card._build1ThemeV53||'light',doc);memory.previewKey=previewKey;}
          const updating=refreshingReport||['loading','waiting'].includes(s.previewStatus);
          let marker=holder.querySelector('[data-preview-updating]');
          if(updating&&!marker){marker=doc.createElement('p');marker.setAttribute('data-preview-updating','');marker.setAttribute('role','status');marker.style.cssText='margin:0 0 8px;font-size:12px;opacity:.75';holder.prepend(marker);}
          if(marker){if(updating)marker.textContent=text(card,'Refreshing preview…','Odświeżanie podglądu…');else marker.remove();}
          // 4.1.2: a failed refresh keeps this preview and says which time it shows.
          const failed=!updating&&s.previewStatus==='refresh_failed',failedText=failed?refreshFailedText(card,s.preview.at):'';
          let note=holder.querySelector('[data-preview-refresh-failed]');
          if(failed&&note?.dataset.text!==failedText){note?.remove();note=doc.createElement('div');note.setAttribute('data-preview-refresh-failed','');note.dataset.text=failedText;note.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 8px;font-size:12px';
            const p=doc.createElement('p');p.setAttribute('role','status');p.style.margin='0';p.textContent=failedText;const retry=doc.createElement('button');retry.type='button';retry.dataset.energyBuild1='preview-load';retry.dataset.value='retry';retry.textContent=text(card,'Retry','Spróbuj ponownie');note.append(p,retry);holder.prepend(note);}
          else if(!failed)note?.remove();
        }
      }else {
        memory.previewKey=null;
        const holder=panel.querySelector('[data-energy-build1-preview]');
        if(holder&&refreshingReport){
          let placeholder=holder.querySelector('[data-preview-refreshing]');
          if(!placeholder){holder.replaceChildren();placeholder=doc.createElement('div');placeholder.setAttribute('data-preview-refreshing','');placeholder.setAttribute('role','status');holder.append(placeholder);}
          placeholder.style.cssText=`display:flex;align-items:center;justify-content:center;width:100%;max-width:${card._build1DeviceV53==='phone'?'390px':'100%'};height:560px;`;
          placeholder.textContent=text(card,'Refreshing preview…','Odświeżanie podglądu…');
          // Private fields are cleared while grants are checked; reserve any lost
          // space above the preview as well as the preview's own dimensions.
          holder.style.marginTop='0px';
          if(Number.isFinite(memory.previewTop)){const top=holder.getBoundingClientRect().top-panel.getBoundingClientRect().top;holder.style.marginTop=`${Math.max(0,memory.previewTop-top)}px`;}
        }else{holder?.querySelector('iframe')?.remove();holder?.querySelector('[data-preview-updating]')?.remove();holder?.querySelector('[data-preview-refresh-failed]')?.remove();}
      }
      let reportsArea=root.querySelector('[data-build1-reports-host]');if(!reportsArea){reportsArea=doc.createElement('div');reportsArea.setAttribute('data-build1-reports-host','');root.querySelector('ha-card').append(reportsArea);}reportsArea.hidden=section!=='reports';if(reportActions)reportActions.mount(reportsArea);
      // 4.1.2: a window opened by the compact Send now opens the send form once Reports
      // has loaded and the account may send; a denied or failed load just shows Reports.
      if(card._build1SendOnOpenV412){
        const r=reportActions&&section==='reports'?reportActions.state():null;
        if(!r||r.status==='error'||(r.status==='ready'&&!r.canExecute))card._build1SendOnOpenV412=false;
        else if(r.status==='ready'&&!r.busy&&!r.formOpen){card._build1SendOnOpenV412=false;queueMicrotask(()=>{if(active(card)&&card._build1SectionV53==='reports')reportActions.openSend();});}
      }
      const implemented=new Set(['section','group','period','previous','next','more','preview-load','preview-device','preview-theme','tariff-edit','tariff-history','tariff-template','configure-energy',...(reportActions?['send-now','email-add','schedule-toggle','schedule-add','schedule-edit','schedule-more','delivery-retry']:[])]);
      for(const b of root.querySelectorAll('[data-energy-build1]')){
        const action=b.dataset.energyBuild1;
        if(!implemented.has(action)){b.disabled=true;b.title=text(card,'This action is not connected in this version.','Ta akcja nie jest podłączona w tej wersji.');}
        // 4.1.1: actions an account cannot use are left out (not shown disabled); the shown grant keeps them steady during a re-read.
        if(['tariff-edit','tariff-template'].includes(action)){b.hidden=grants?.energy_tariff?.execute!==true;b.disabled=s.capabilities?.energy_tariff?.execute!==true;}
        if(action==='tariff-history'){b.hidden=grants?.energy_tariff?.visible!==true||grants?.energy_tariff?.read!==true;b.disabled=s.capabilities?.energy_tariff?.visible!==true||s.capabilities?.energy_tariff?.read!==true;}
        // Configuring Energy is an administrator page.
        if(action==='configure-energy')b.hidden=card._hass?.user?.is_admin!==true;
        // 4.1.2 (EO-P7): a busy wire disables report actions in place; rebuilding the markup
        // for it would also rebuild the open preview frame (211 KB for a year) on every read.
        if(['send-now','email-add','schedule-toggle','schedule-add','schedule-edit','delivery-retry'].includes(action)){if(!markupDisabled.has(b))markupDisabled.set(b,b.disabled);b.disabled=markupDisabled.get(b)||reportState?.busy===true;}
        if(action==='preview-load'){const blocked=s.busy||['loading','waiting'].includes(s.previewStatus)||s.capabilities?.energy_reports?.read!==true||s.capabilities?.energy_reports?.visible!==true;b.disabled=blocked&&!refreshingReport;b.setAttribute('aria-disabled',String(blocked));}
        // The next period is unavailable until it starts; every unavailable arrow says why.
        if(['previous','next'].includes(action)){
          const {reason}=arrow(card,s,action==='next'?1:-1);b.disabled=!!reason;
          if(reason){b.setAttribute('aria-disabled','true');b.title=reason;}else{b.removeAttribute('aria-disabled');b.removeAttribute('title');}
          if(!b.dataset.value){const label=action==='next'?text(card,'Next period','Następny okres'):text(card,'Previous period','Poprzedni okres');b.setAttribute('aria-label',reason?`${label}. ${reason}`:label);}
        }
        if(['preview-device','preview-theme'].includes(action))b.setAttribute('aria-pressed',String(b.dataset.value===(action==='preview-device'?card._build1DeviceV53||'desktop':card._build1ThemeV53||'light')));
        b.onclick=()=>{if(!b.disabled&&!b.hidden&&b.getAttribute('aria-disabled')!=='true')void actionFor(card,action,b.dataset.value);};
      }
      for(const group of root.querySelectorAll('.hat-acts'))group.hidden=[...group.children].every(child=>child.hidden);
      if(replaced&&memory.focus&&(!root.activeElement||root.activeElement===focused)){
        const hint=memory.focus;let target;
        if(hint.action)target=[...panel.querySelectorAll('[data-energy-build1]')].find(b=>b.dataset.energyBuild1===hint.action&&b.dataset.value===hint.value);
        else if(hint.disclosure)target=[...panel.querySelectorAll('[data-energy-build1-disclosure]')].find(d=>d.dataset.energyBuild1Disclosure===hint.disclosure)?.querySelector('summary');
        if(target&&!target.disabled)target.focus({preventScroll:true});
      }
      if(extraChanged&&card._build1OverflowV53){
        const choices=name==='ha-energy-optimizer'?[['patterns','Patterns','Wzorce'],['recommendations','Recommendations','Rekomendacje']]:name==='ha-energy-insights'?[['tips','Recommendations','Rekomendacje']]:[['config','Email settings','Ustawienia e-mail'],['schedule','Schedules','Harmonogramy'],['send','Send form','Formularz wysyłki'],['history','History','Historia']];
        for(const [tab,en,polish] of choices){if(name==='ha-energy-email'&&card._hass?.user?.is_admin!==true)continue;const b=document.createElement('button');b.textContent=text(card,en,polish);b.onclick=()=>legacy(card,tab);extra.append(b);}
      }
      card._syncDashboardPlacementV53?.();
    }finally{painting.delete(card);}
  }
  function render(card){if(!full(card)||!card._hass?.user?.id||!card.shadowRoot)return false;client(card).update(card._build1SelectionV53||{period:options(card).period_default||'day',mode:'full'});paint(card);return true;}
  function legacy(card,tab){card._build1LegacyV53=true;card._build1OverflowV53=false;card._build1MountedV53=false;card._build1ClientV53?.stop();card._domBuilt=false;card[key]=tab;card._render();const b=document.createElement('button');b.textContent=text(card,'Back to Energy','Wróć do Energii');b.onclick=()=>{card._build1LegacyV53=false;card._domBuilt=false;card._render();probe(card);};card.shadowRoot.prepend(b);}
  async function actionFor(card,action,value){
    if(!active(card))return;
    const ctl=client(card),s=ctl.state();
    if(action==='section'){card._build1SectionV53=value;paint(card);}
    else if(action==='group'){card._build1GroupV53=value;paint(card);}
    else if(action==='period'){card._build1SelectionV53={period:value,mode:'full'};ctl.update(card._build1SelectionV53);paint(card);}
    else if(action==='previous'||action==='next'){
      const {date}=arrow(card,s,action==='next'?1:-1),period=s.selection?.period||'day';if(!date)return;
      card._build1SelectionV53={period,mode:'full',date};ctl.update(card._build1SelectionV53);paint(card);
      // 4.1.2: "Yesterday"/"Previous period" under an empty preview loads that preview by itself.
      if(value==='preview')await ctl.preview();
    } else if(action==='send-now'){reports(card)?.openSend();}
    else if(action==='email-add'){reports(card)?.openSend({email:true});}
    else if(action==='delivery-retry'){reports(card)?.openSend({retryId:value});}
    else if(action==='schedule-add'){reports(card)?.scheduleAction('add');}
    else if(action==='schedule-toggle'){reports(card)?.scheduleAction('toggle',value);}
    else if(action==='schedule-more'){
      // The page stays where it is; focus goes to the first new schedule.
      const first=reports(card)?.moreSchedules();paint(card);
      [...card.shadowRoot.querySelectorAll('[data-energy-build1="schedule-edit"]')].find(b=>b.dataset.value===first&&!b.disabled)?.focus({preventScroll:true});
    }
    else if(action==='schedule-edit'){reports(card)?.scheduleAction('edit',value);}
    else if(action==='preview-load')await ctl.preview();
    else if(action==='preview-device'){card._build1DeviceV53=value;paint(card);}
    else if(action==='preview-theme'){card._build1ThemeV53=value;paint(card);}
    else if(action==='more'){card._build1OverflowV53=!card._build1OverflowV53;paint(card);}
    else if(['tariff-edit','tariff-history','tariff-template'].includes(action)){const grant=s.capabilities?.energy_tariff;if(grant?.visible!==true||grant?.read!==true||action!=='tariff-history'&&grant.execute!==true)return;card._tariffSettingsOpen=true;paint(card);await card._getTariffHostV3().openProfile(action==='tariff-history'?'history':action==='tariff-template'?'templates':'edit');}
    else if(action==='configure-energy'){if(card._hass?.user?.is_admin!==true)return;history.pushState(null,'','/energy');window.dispatchEvent(new CustomEvent('location-changed'));}
  }
  // Keep native rendering and forms during negotiation, but start only the
  // selected protocol's automatic Recorder reads. Three eager legacy mail
  // previews plus old analyses otherwise fill the backend's four-slot queue.
  for(const method of ['_syncAnalysisV53','_loadEmailBackendConfig']){
    const old=Card.prototype[method];if(!old)continue;
    Card.prototype[method]=function(...args){
      if(!active(this)||!this._hass?.user?.id||typeof this._hass?.connection?.subscribeMessage!=='function'||this._analysisHostV53?.legacyAllowed?.()===true)return old.apply(this,args);
      probe(this);
      const ctl=client(this),support=ctl.state().supported;
      if(support===false)return old.apply(this,args);
      if(support===true)return method==='_loadEmailBackendConfig'?Promise.resolve(null):undefined;
      let waiting=startupReads.get(this);if(!waiting){waiting=new Map();startupReads.set(this,waiting);}
      if(!waiting.has(method)){
        let resolve,reject;const promise=new Promise((ok,no)=>{resolve=ok;reject=no;});
        waiting.set(method,{hass:this._hass,run:()=>old.apply(this,args),resolve,reject,promise});
      }
      waiting.get(method).hass=this._hass;
      return method==='_loadEmailBackendConfig'?waiting.get(method).promise:undefined;
    };
  }
  const set=Card.prototype.setConfig;
  Card.prototype.setConfig=function(config={}){
    if(config.period_default!==undefined&&!['day','week','month','year'].includes(config.period_default))throw Error('period_default: day / week / month / year');
    if(config.show_alternatives!==undefined&&typeof config.show_alternatives!=='boolean')throw Error('show_alternatives: boolean');
    this._build1ReportsV53?.stop();presentations.delete(this);this._build1MountedV53=false;this._build1ClientV53?.stop();this._build1CompatLegacyV53=false;this._build1ConfigV53={...config};this._build1LegacyV53=['patterns','tips','config'].includes(config.default_tab);this._build1SectionV53=canonical(config.default_tab)||(config.tabs?.map(canonical).filter(Boolean).includes(defaults)?defaults:config.tabs?.map(canonical).find(Boolean))||defaults;this._build1SelectionV53={period:config.period_default||'day',mode:'full'};
    const nativeTabs=name==='ha-energy-optimizer'?['dashboard','patterns','recommendations','compare']:name==='ha-energy-insights'?['overview','daily','weekly','monthly','tips']:['overview','schedule','preview','send','config','history'];
    const translate=v=>nativeTabs.includes(v)?v:baseTab[canonical(v)]||v;
    const legacyConfig={...config};if(config.default_tab)legacyConfig.default_tab=translate(config.default_tab);if(config.tabs)legacyConfig.tabs=[...new Set(config.tabs.map(translate))];
    const result=set.call(this,legacyConfig);probe(this);render(this);return result;
  };
  const hass=Object.getOwnPropertyDescriptor(Card.prototype,'hass');
  if(hass?.set)Object.defineProperty(Card.prototype,'hass',{...hass,set(value){
    // The original setter owns first discovery, context purges, quiet recovery,
    // and existing form/transport lifetimes until this identity confirms schema.
    if(full(this)){
      // 4.1.2 (EO-P7): HA sends a new hass object for every entity change. This card shows
      // none of those entities, so the full paint (about 2-7 ms) runs only when a part it
      // reads changes; model updates repaint through the client as before.
      const key=[value?.connection,value?.callWS,value?.user,value?.connected,value?.locale,value?.language,value?.themes,value?.selectedTheme,value?.config],last=this._build1HassKeyV412;
      const unchanged=!!last&&key.every((v,i)=>v===last[i]);this._build1HassKeyV412=key;
      this._hass=value;this._lang=String(value?.locale?.language||value?.language||'en').startsWith('pl')?'pl':'en';this._build1ClientV53.update(this._build1SelectionV53);
      if(unchanged&&this.isConnected&&this.shadowRoot?.querySelector('[data-build1-content]'))return;
      if(render(this))return;
    }
    const result=hass.set.call(this,value);probe(this);return result;
  }});
  for(const method of ['_render','_renderTab','_renderCurrentTab','_updateContent']){const old=Card.prototype[method];if(old)Card.prototype[method]=function(...args){if(render(this))return;if(!eligible(this))this._build1ClientV53?.stop();const result=old.apply(this,args);if(this._optionsExpandedV5)probe(this);return result;};}
  const connected=Card.prototype.connectedCallback;
  Card.prototype.connectedCallback=function(){
    if(full(this)){this._tariffHostController?.guard.resume();probe(this);render(this);}
    else{connected?.call(this);probe(this);}
  };
  const disconnected=Card.prototype.disconnectedCallback;
  Card.prototype.disconnectedCallback=function(){const waiting=startupReads.get(this);startupReads.delete(this);for(const task of waiting?.values()||[])task.resolve(null);this._build1ReportsV53?.stop();presentations.delete(this);this._build1ClientV53?.stop();return disconnected?.call(this);};
}
if(typeof module!=='undefined'&&module.exports)module.exports={installEnergyBuild1HostV53,energyBuild1PreviewDocumentV53};
