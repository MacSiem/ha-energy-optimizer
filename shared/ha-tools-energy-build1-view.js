'use strict';
/** Pure Build1 presentation. No clock, persistence, network or HA calls.
 * markup accepts an energy_report/1 and options:
 * section: overview|breakdown|costs|reports; group: devices|rooms|floors;
 * current: {label,rate,next_change,next_label,cheap_share,cheap_kwh,as_of};
 * schedules: [{id,name,cadence,time,channel,enabled}],
 * deliveries: [{id,at,name,channel,status}], previewText: string.
 * current is a separately supplied live snapshot; never inferred from a full-day report.
 * Without a model: status loading|future|error|denied, periodLabel names the chosen period.
 * Controls only emit data-energy-build1/action/value/id attributes; host owns authority.
 */
if(typeof module!=='undefined'&&module.exports)var {energyNotLoadedTextV53}=require('./ha-tools-energy-model.js');
function createEnergyBuild1ViewV53({format, language = format?.language || 'en'} = {}) {
  const pl=String(language).startsWith('pl'), t=(en,polish)=>pl?polish:en;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const list=v=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[];
  const valid=v=>(typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isFinite(Number(v));
  const unknown=()=>t('No data','Brak danych');
  // Same cadence names as the delivery history (reports actions); raw ids are never shown.
  // A clicked preview always says what happens; errors offer a retry.
  // Household members (admin:false) read what they can do, never where an administrator looks.
  const previewNote=(status,admin=true)=>{
    const notes={loading:t('Loading preview…','Wczytywanie podglądu…'),waiting:t('The report is still loading. The preview starts right after it.','Trwa wczytywanie raportu. Podgląd zacznie się zaraz potem.'),
      timeout:admin?t('The preview took too long. HA Tools Email may still be preparing it.','Podgląd wczytywał się zbyt długo. HA Tools Email może go jeszcze przygotowywać.'):t('The preview took too long. Home Assistant may still be preparing it.','Podgląd wczytywał się zbyt długo. Home Assistant może go jeszcze przygotowywać.'),
      not_loaded:energyNotLoadedTextV53(pl,admin),
      error:admin?t('Preview unavailable. Check HA Tools Email and retry.','Podgląd niedostępny. Sprawdź HA Tools Email i ponów.'):t('Preview unavailable. Try again later.','Podgląd niedostępny. Spróbuj ponownie później.'),
      no_data_today:t('No data for today yet. Choose yesterday.','Brak jeszcze danych za dziś. Wybierz wczoraj.'),
      no_data_period:t('No report data for this period yet. Choose the previous period.','Brak jeszcze danych za ten okres. Wybierz poprzedni okres.'),
      partial:t('The report for this period is not ready yet; the period has partial data so far. Retry later.','Raport za ten okres nie jest jeszcze gotowy – okres ma na razie częściowe dane. Spróbuj później.'),
      partial_today:t('The report for today is not ready yet; today has partial data so far. Retry later or choose yesterday.','Raport za dziś nie jest jeszcze gotowy – dziś są na razie częściowe dane. Spróbuj później albo wybierz wczoraj.'),denied:t('Ask your administrator for access to energy reports.','Poproś administratora o dostęp do raportów energii.'),
      future:t('This period has not started yet.','Ten okres jeszcze się nie zaczął.')};
    if(!notes[status])return `<p>${t('Load the report preview.','Wczytaj podgląd raportu.')}</p>`;
    const busy=['loading','waiting'].includes(status);
    // The earlier period chosen here loads its preview by itself (value "preview").
    const earlier=['no_data_today','partial_today'].includes(status)?action('previous',t('Yesterday','Wczoraj'),'preview'):status==='no_data_period'?action('previous',t('Previous period','Poprzedni okres'),'preview'):'';
    // Only a failure is an alert; an empty or not-yet-ready period is a status.
    const alert=['timeout','error','denied'].includes(status);
    return `<p role="${alert?'alert':'status'}" data-preview-status="${status}"${busy?' aria-busy="true"':''}>${notes[status]}</p>${earlier}${['timeout','error','partial','partial_today'].includes(status)?action('preview-load',t('Retry','Ponów'),'retry'):''}`;
  };
  const cadenceText=c=>({daily:t('Daily','Dzienny'),weekly:t('Weekly','Tygodniowy'),monthly:t('Monthly','Miesięczny')}[c]||String(c||''));
  const formatted=(name,...args)=>{const value=format?.[name]?.(...args);return esc(value??unknown());};
  const energy=(v,period='day',role='table')=>formatted('reportEnergy',v,{role,period});
  const money=(v,c)=>formatted('reportMoney',v,c);
  const rate=(v,c)=>formatted('reportRate',v,c);
  const percent=(v,role='share')=>formatted('reportPercent',v,{role});
  const ratio=v=>valid(v)?percent(Number(v)*100):esc(unknown());
  const exact=v=>valid(v)?formatted('number',typeof v==='number'?String(v):v):esc(unknown());
  const when=v=>formatted('dateTime',v);
  const date=v=>formatted('calendarDate',v);
  const action=(name,label,value='',extra='')=>`<button type="button" data-energy-build1="${esc(name)}" data-value="${esc(value)}" ${extra}>${label}</button>`;
  const heading=(name,note='')=>`<div class="sec2"><b>${name}</b><span>${note}</span></div>`;
  const empty=()=>`<p class="info">${unknown()}</p>`;
  const kpi=(label,value,note='')=>`<div class="k"><div class="l">${label}</div><div class="v">${value}</div><div class="n">${note}</div></div>`;
  const row=(label,value,note='')=>`<div class="row3"><span>${label}${note?`<small>${note}</small>`:''}</span><span class="r">${value}</span></div>`;
  const table=(caption,columns,rows)=>`<div class="table-wrap"><table class="ct"><caption>${caption}</caption><thead><tr>${columns.map(v=>`<th scope="col">${v}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.map(c=>`<tr>${c.map((v,i)=>`<${i?'td':'th scope="row"'}>${v}</${i?'td':'th'}>`).join('')}</tr>`).join(''):`<tr><td colspan="${columns.length}">${unknown()}</td></tr>`}</tbody></table></div>`;
  const sections={overview:t('Overview','Przegląd'),breakdown:t('Breakdown','Rozbicie'),costs:t('Costs','Koszty'),reports:t('Reports','Raporty')};
  const periods={day:t('Day','Dzień'),week:t('Week','Tydzień'),month:t('Month','Miesiąc'),year:t('Year','Rok')};
  const groups={devices:t('Devices','Urządzenia'),rooms:t('Rooms','Pokoje'),floors:t('Floors','Piętra')};
  const colors={d1:'var(--hat-d1)',d2:'var(--hat-d2)',d3:'var(--hat-d3)',d4:'var(--hat-d4)',other:'var(--hat-text-3)',unmeasured:'var(--hat-unmeasured)'};
  const color=(r,i)=>colors[r.color]||'var(--hat-text-3)';
  // Number conversions below only size bars or convert ratios to display percentages.
  const width=(value,max)=>valid(value)&&max>0?Math.max(0,Math.min(100,Number(value)/max*100)):0;
  const isUnmeasured=r=>r.id==='_unmeasured'||r.area_id==='_unmeasured'||r.color==='unmeasured';
  const itemName=(r,group)=>{
    if(isUnmeasured(r))return t('Unmeasured','Niezmierzone');
    // grouped() uses an explicit null identity for the unassigned bucket. A
    // matching name alone is never enough to translate a real HA area/device.
    if(group==='rooms'&&r.area_id===null&&r.name==='Bez pokoju')return t('No room','Bez pokoju');
    if(group==='floors'&&r.floor_id===null&&r.name==='Bez piętra')return t('No floor','Bez piętra');
    return r.name||unknown();
  };
  const channelLabels={email:t('Email','E-mail'),persistent_notification:t('HA notification','Powiadomienie HA'),'notify.persistent_notification':t('HA notification','Powiadomienie HA'),'notify.send_message':t('HA message','Wiadomość HA')};
  const channelText=value=>{
    const text=String(value||unknown()),ids=text.split(',').map(id=>id.trim());
    return ids.some(id=>Object.hasOwn(channelLabels,id))?ids.map(id=>Object.hasOwn(channelLabels,id)?channelLabels[id]:id).join(', '):text;
  };
  // Backend model/1 may use its semantic key as the label. Translate only this
  // allowlist; already descriptive/custom labels remain producer-owned text.
  const comparisonLabels={
    previous_day:t('Previous day','Poprzedni dzień'),
    same_weekday_last_week:t('Same weekday last week','Ten sam dzień tydzień temu'),
    avg_7d:t('7-day average','Średnia 7 dni'),
    previous_week:t('Previous week','Poprzedni tydzień'),
    previous_month:t('Previous month','Poprzedni miesiąc'),
    previous_year:t('Previous year','Poprzedni rok'),
    same_week_last_year:t('Same week last year','Ten sam tydzień rok temu'),
    same_month_last_year:t('Same month last year','Ten sam miesiąc rok temu'),
    previous:t('Previous period','Poprzedni okres'),
  };
  const comparisonLabel=r=>{
    const label=String(r.label??''),semantic=label.trim();
    if(semantic&&!Object.hasOwn(comparisonLabels,semantic))return label;
    const key=Object.hasOwn(comparisonLabels,r.key)?r.key:semantic;
    return Object.hasOwn(comparisonLabels,key)?comparisonLabels[key]:t('Previous period','Poprzedni okres');
  };
  const doubleMessage=()=>t('Device total exceeds import — check the Energy dashboard','Suma urządzeń przekracza import — sprawdź panel Energia');
  // Classification must be producer-supplied; list order and labels are not prices.
  const zoneClass=z=>z?.classification||z?.zone_class||(z?.cheap===true?'cheap':z?.cheap===false?'expensive':null);
  const zoneTitle=(z,tariff={})=>{
    const label=z?.label || z?.id || unknown();
    if(String(label).toLowerCase()!=='flat')return label;
    const zones=list(tariff.zones);
    const allDay=zones.length===1 && tariff.defaultZone===z?.id && !list(tariff.rules).length && !list(tariff.exceptions).length && list(tariff.applied_history).length<=1;
    return allDay?t('All-day','Całodobowa'):t('Standard zone','Strefa standardowa');
  };
  const zoneHours=z=>{
    let hours=String(z?.hours_label||'');
    if(!hours)return unknown();
    if(/^\d{1,2}–\d{1,2}(?:, \d{1,2}–\d{1,2})*$/.test(hours))
      hours=hours.replace(/(\d{1,2})–(\d{1,2})/g,(_,a,b)=>`${a.padStart(2,'0')}:00–${b.padStart(2,'0')}:00`);
    return t('Reading hours: ','Godziny pomiarów: ')+hours;
  };
  const fixedTitle=(fixed,tariff={})=>{
    const label=fixed?.label||unknown(),key=fixed?.id;
    const canonical={subscription:t('Subscription','Abonament'),capacity:t('Capacity charge','Opłata mocowa'),distribution:t('Fixed distribution','Dystrybucja stała'),other:t('Other','Pozostałe')};
    if(Object.hasOwn(canonical,key)&&label===key)return canonical[key];
    if(key==='fixed'&&label==='opłaty stałe'&&tariff.fixedFeeSemantics==='legacy_combined')return t('Fixed charges','Opłaty stałe');
    return label;
  };
  const currentZoneTitle=(label,m)=>zoneTitle({id:list(m.tariff?.zones).find(z=>z.label===label||z.id===label)?.id,label},m.tariff);
  const zoneFill=z=>zoneClass(z)==='cheap'?'var(--hat-zone-cheap)':['expensive','exp'].includes(zoneClass(z))?'var(--hat-zone-exp)':'var(--hat-primary)';
  const knownProjection=m=>list(m.hourly).some(r=>Object.hasOwn(r,'full_kwh'));
  function chart(m,current={}){
    const hourly=m.period?.kind==='day',rows=list(hourly?m.hourly:m.daily),resolution=hourly?'hour':'day';
    const recorded=r=>valid(r.recorded_kwh)?r.recorded_kwh:r.kwh;
    const partialReading=r=>valid(r.recorded_kwh)&&(Object.hasOwn(r,'full_kwh')?(!r.future&&!valid(r.full_kwh)):r.complete===false||(r.complete!==true&&(!valid(r.kwh)||Number(r.recorded_kwh)!==Number(r.kwh))));
    const values=rows.flatMap(r=>[recorded(r),r.prev_kwh]).filter(valid).map(Number),max=Math.max(0,...values);
    const labels=format?.chartLabels?.(rows.map(r=>r.start),resolution)||rows.map(r=>format?.dateTime?.(r.start)||unknown());
    const zone=id=>list(m.zones).find(z=>z.id===id);
    const paired=list(m.comparisons).find(r=>['previous_day','previous_week','previous_month','previous_year','previous'].includes(r.key))?.comparison_scope==='common_measurements';
    const hasPrevious=rows.some(r=>valid(r.prev_kwh));
    const bars=rows.map((r,i)=>{
      const future=r.future===true||(hourly&&Number.isFinite(Date.parse(current.as_of))&&Date.parse(r.start)>=Date.parse(current.as_of));
      // Daily zone segments are already aggregated by the producer. Only scale geometry.
      const partial=partialReading(r);
      const zones=list(r.zones),total=recorded(r);
      const zoneSum=zones.every(z=>valid(z.kwh))?zones.reduce((sum,z)=>sum+Number(z.kwh),0):NaN;
      const zonesCoverTotal=valid(total)&&Number.isFinite(zoneSum)&&Math.abs(zoneSum-Number(total))<=1e-9*Math.max(1,Math.abs(Number(total)));
      const segments=!hourly&&zones.length&&zonesCoverTotal?zones:[{id:r.zone,kwh:total}];
      const fill=future?(valid(r.prev_kwh)?`<i style="height:${width(r.prev_kwh,max)}%;background:var(--hat-ghost)"></i>`:''):segments.filter(z=>valid(z.kwh)).map(z=>`<i style="height:${width(z.kwh,max)}%;background-color:${zoneFill(zone(z.id))}"></i>`).join('');
      return `<div class="c" title="${esc(labels[i])}: ${partial?t('Known readings','Znane odczyty')+' '+energy(recorded(r),m.period?.kind)+' · '+t('incomplete','niepełne'):energy(recorded(r),m.period?.kind)}"><span class="chart-stack">${fill}</span>${valid(r.prev_kwh)?`<em style="bottom:${width(r.prev_kwh,max)}%"></em>`:''}</div>`;
    }).join('');
    const now=Date.parse(current.as_of),begin=Date.parse(m.period?.start),end=Date.parse(m.period?.end);
    const marker=hourly&&Number.isFinite(now)&&now>=begin&&now<end?`<span class="now" style="left:${width(now-begin,end-begin)}%" title="${when(current.as_of)}"></span>`:'';
    const zoneLabel=r=>hourly?esc(zoneTitle(zone(r.zone),m.tariff)):list(r.zones).length?list(r.zones).map(z=>`${esc(zoneTitle(zone(z.id),m.tariff))}: ${energy(z.kwh,m.period?.kind)}`).join(' · '):esc(unknown());
    const data=table(hourly?t('Hourly data','Dane godzinowe'):t('Daily data','Dane dzienne'),[hourly?t('Time','Czas'):t('Date','Data'),t('Energy','Energia'),t('Previous','Poprzednio'),hourly?t('Zone','Strefa'):t('Zones','Strefy'),t('Cost','Koszt')],rows.map((r,i)=>[esc(labels[i]),energy(recorded(r),m.period?.kind),energy(r.prev_kwh,m.period?.kind),zoneLabel(r),money(r.cost,m.currency)]));
    return `${heading(t('Energy during the period','Zużycie w okresie'),hasPrevious?t('Color = zone · line = previous','Kolor = strefa · kreska = poprzednio'):t('Color = zone','Kolor = strefa'))}${rows.length?`<div class="cols24" data-energy-build1-series="${hourly?'hourly':'daily'}" role="img" aria-label="${t('Energy chart; full values in Data','Wykres energii; pełne wartości w Danych')}">${bars}${marker}</div><div class="axis"><span>${esc(labels[0])}</span><span>${esc(labels.at(-1))}</span></div><div class="legend">${list(m.zones).map(z=>`<span><i style="background:${zoneFill(z)}"></i>${esc(zoneTitle(z,m.tariff))}</span>`).join('')}${hasPrevious?`<span>${paired?t('Line: previous period · common source readings','Kreska: poprzedni okres · wspólne odczyty źródeł'):t('Line: previous period','Kreska: poprzedni okres')}</span>`:''}</div>${paired&&hasPrevious?`<p class="info">${t('Bars show known readings; the line uses only matching sources and times, so its current comparison amount can differ.','Słupki pokazują znane odczyty; kreska obejmuje tylko wspólne źródła i czas, więc bieżąca wartość porównania może być inna.')}</p>`:''}`:empty()}<details data-energy-build1-disclosure="chart-data"><summary>${t('Data','Dane')}</summary>${data}${table(t('Exact values','Pełne wartości'),[t('Time','Czas'),'kWh',m.currency?esc(m.currency):unknown()],rows.map((r,i)=>[esc(labels[i]),exact(recorded(r)),exact(r.cost)]))}</details>`;
  }
  function overview(m,o,partial){
    const total=m.totals||{},current=o.current||{},period=m.period?.kind;
    const cheapZones=list(m.zones).filter(z=>zoneClass(z)==='cheap'),cheap=cheapZones.length===1?cheapZones[0]:null;
    const comparisons=list(m.comparisons),previous=comparisons.find(r=>['previous_day','previous_week','previous_month','previous_year','previous'].includes(r.key));
    const comparison=r=>r.coverage_ok!==true?esc(t('Insufficient coverage for comparison','Za mało danych do porównania')):`${energy(r.delta_kwh,period)}${valid(r.delta_pct)?` (${percent(r.delta_pct,'change')})`:''}`;
    const top=list(m.devices).filter(r=>valid(r.kwh)).sort((a,b)=>Number(b.kwh)-Number(a.kwh)||String(a.id).localeCompare(String(b.id))).slice(0,3);
    const gridKnown=valid(total.recorded_import_kwh)?total.recorded_import_kwh:total.import_kwh;
    const deviceOnly=partial&&!valid(gridKnown)?top[0]:null;
    const single=list(m.tariff?.zones).length===1&&!zoneClass(m.tariff.zones[0])&&list(m.zones).every(z=>z.id===m.tariff.zones[0].id&&!zoneClass(z));
    const zoneKpi=single?kpi(t('Single price zone','Jedna strefa cenowa'),esc(zoneTitle(m.tariff.zones[0],m.tariff)),t('No cheap / expensive split','Bez podziału na tanią i drogą strefę')):kpi(t('In the cheap zone','W taniej strefie'),ratio(cheap?.share),cheap?energy(cheap.kwh,period):t('No information which zone is cheap','Brak informacji, która strefa jest tania'));
    return `<div class="kpi4">${kpi(deviceOnly?`${t('Device','Urządzenie')}: ${esc(deviceOnly.name||deviceOnly.id)}${deviceOnly.measurement_complete===false?` (${t('known readings','znane odczyty')})`:''}`:partial?t('Known source readings','Znane odczyty źródeł'):t('Consumption','Zużycie'),energy(deviceOnly?deviceOnly.kwh:partial?gridKnown:total.import_kwh,period,'tile'),deviceOnly?t('Grid import unavailable','Brak danych importu'):previous?`${previous.comparison_scope==='common_measurements'?t('Common readings: ','Wspólne odczyty: '):''}${comparison(previous)}`:partial?(valid(total.recorded_import_kwh)?t('Partial source sum','Częściowa suma źródeł'):t('Complete-source intervals only','Tylko przedziały z kompletem źródeł')):'')}${kpi(partial?t('Known readings cost','Koszt znanych odczytów'):t('Usage cost','Koszt zużycia'),money(partial&&!knownProjection(m)?total.recorded_usage_cost:total.usage_cost,m.currency),valid(total.effective_rate)?rate(total.effective_rate,m.currency):'')}${zoneKpi}${kpi(t('Now','Teraz'),esc(currentZoneTitle(current.label,m)),`${rate(current.rate,current.currency)}${current.next_change?` · ${esc(current.next_label?currentZoneTitle(current.next_label,m):'')} ${when(current.next_change)}`:''}`)}</div>${current.as_of?`<p class="info">${t('Live snapshot','Stan bieżący')}: ${when(current.as_of)}</p>`:''}${chart(m,current)}<div class="two"><div>${heading(t('Comparison','Porównanie'),t('Full periods or matched hours','Pełne okresy lub wspólne godziny'))}${comparisons.length?comparisons.map(r=>row(esc(comparisonLabel(r)),comparison(r),`${r.comparison_scope==='calendar_totals'?t('Full periods · ','Pełne okresy · '):''}${r.comparison_scope==='common_measurements'?`${t('Common readings: current / previous','Wspólne odczyty: bieżący / poprzedni')}: ${energy(r.compared_current_kwh,period)} / ${energy(r.compared_baseline_kwh,period)}`:energy(r.kwh,period)}`)).join(''):empty()}</div><div>${heading(t('Largest consumers','Największe zużycie'),action('section',sections.breakdown,'breakdown'))}${top.length?top.map(r=>row(esc(itemName(r))+(r.measurement_complete===false?` <small>(${t('known readings','znane odczyty')})</small>`:''),energy(r.kwh,period))).join(''):empty()}</div></div>`;
  }
  function breakdown(m,o,partial,double){
    const group=Object.hasOwn(groups,o.group)?o.group:'devices',period=m.period?.kind;
    const rows=(group==='devices'?list(m.ranking).length?list(m.ranking):list(m.devices):list(m[group])).filter(r=>!(group==='rooms'&&r.area_id===null&&valid(r.kwh)&&Number(r.kwh)===0)&&(!isUnmeasured(r)||valid(r.kwh)));
    const groupPartial=r=>(partial||r.measurement_complete===false)&&!isUnmeasured(r)&&!valid(r.kwh)&&valid(r.recorded_kwh);
    const displayKwh=r=>groupPartial(r)?r.recorded_kwh:r.kwh;
    const incompleteComposition=partial||list(m.coverage?.missing_devices).length>0||rows.some(r=>r.measurement_complete===false||list(r.children).some(c=>c.measurement_complete===false));
    const showShares=!partial&&!double&&rows.some(r=>valid(r.share));
    const safe=rows.filter(r=>!(double&&isUnmeasured(r))),max=Math.max(0,...safe.filter(r=>valid(displayKwh(r))).map(r=>Number(displayKwh(r))));
    const value=(r,f)=>double&&isUnmeasured(r)?esc(doubleMessage()):f();
    const one=(r,i,child=false)=>`<div class="rk2${showShares?'':' no-shares'}${child?' child':''}"><div class="nm"><i class="sw${isUnmeasured(r)?' hatch':''}" style="background:${color(r,i)}"></i><span>${child?'↳ ':''}${esc(itemName(r,child?undefined:group))}${groupPartial(r)||r.measurement_complete===false&&valid(r.kwh)?` <small>(${t('known readings','znane odczyty')})</small>`:''}${child?` <small>(${t('included','w tym')})</small>`:''}${r.count!==undefined?`<small>${exact(r.count)} ${formatted('reportPlural',r.count,pl?{one:'urządzenie',few:'urządzenia',many:'urządzeń'}:{one:'device',other:'devices'})}</small>`:''}</span></div><div class="bar"><i class="${isUnmeasured(r)?'hatch':''}" style="width:${double&&isUnmeasured(r)?0:width(displayKwh(r),max)}%;background:${color(r,i)}"></i></div><div class="v">${value(r,()=>energy(displayKwh(r),period))}</div>${showShares?`<div class="p">${valid(r.share)?ratio(r.share):''}</div>`:''}<div class="c"${child?` title="${t('Included device cost; not added again','Koszt urządzenia w tym; nie jest dodawany ponownie')}"`:''}>${value(r,()=>money(r.cost,m.currency))}</div></div>`;
    return `${m.device_cost_basis==='purchase_price_excluding_pv'?`<p class="notice" data-device-cost-basis>${t('Device costs are estimates at the grid purchase price, excluding solar and battery use.','Koszty urządzeń są szacunkowe według ceny zakupu energii, bez uwzględnienia PV i baterii.')}</p>`:''}<div class="seg2">${Object.entries(groups).map(([key,label])=>action('group',label,key,`aria-pressed="${group===key}"`)).join('')}</div>${heading(partial?(valid(m.totals?.recorded_import_kwh)?`${t('Known source readings','Znane odczyty źródeł')}: ${energy(m.totals.recorded_import_kwh,period)}`:valid(m.totals?.import_kwh)?`${t('Complete-source intervals','Przedziały z kompletem źródeł')}: ${energy(m.totals.import_kwh,period)}`:t('Device readings','Odczyty urządzeń')):`${energy(m.totals?.import_kwh,period)} ${t('imported','importu')}`,t('Energy dashboard devices · hourly zone costs','Urządzenia z panelu Energia · koszt wg stref każdej godziny'))}${incompleteComposition?'':`<div class="compbar" aria-hidden="true">${safe.map((r,i)=>`<i class="${isUnmeasured(r)?'hatch':''}" style="width:${width(r.kwh,Number(m.totals?.import_kwh))}%;background:${color(r,i)}"></i>`).join('')}</div>`}${rows.length?rows.map((r,i)=>`${r.id==='_other_measured'?`<details data-energy-build1-disclosure="other-measured"><summary>${t('Other measured devices','Pozostałe zmierzone')}</summary>${one(r,i)}${list(r.children).map(c=>one(c,i,true)).join('')}${list(r.children).length?'':`<p class="info">${t('Individual readings are unavailable in this snapshot.','Odczyty poszczególnych urządzeń nie są dostępne w tym stanie.')}</p>`}</details>`:one(r,i)+list(r.children).map(c=>one(c,i,true)).join('')}`).join(''):empty()}<p class="info">${t('Unmeasured = import minus top-level devices. Included children and their individual costs are shown for context and are not added twice. Rooms follow HA areas; no proportional allocation.','Niezmierzone = import − suma urządzeń najwyższego poziomu. Urządzenia „w tym” i ich koszty są informacyjne i nie są dodawane drugi raz. Pokoje według obszarów HA; bez podziału proporcjonalnego.')}</p>`;
  }
  function costs(m,o){
    const v=m.totals||{},tf=m.tariff||{},c=m.currency;
    const charges=[[t('Active energy','Energia czynna'),money(v.energy_cost,c)],[t('Variable distribution','Dystrybucja zmienna'),money(v.variable_cost,c)],[`${m.coverage?.complete!==true&&knownProjection(m)?t('Known readings cost','Koszt znanych odczytów'):t('Usage cost','Koszt zużycia')}<small>${t('Effective rate','Cena efektywna')}: ${rate(v.effective_rate,c)}</small>`,money(v.usage_cost,c)],[t('Fixed charges allocated to this period','Opłaty stałe przypadające na okres'),money(v.fixed_share,c)],[m.coverage?.complete!==true&&knownProjection(m)?t('Known readings plus fixed charges','Znane odczyty z opłatami stałymi'):t('Total including fixed charges','Razem z opłatami stałymi'),money(v.total_with_fixed,c)]];
    if(m.coverage?.complete!==true&&!knownProjection(m)&&valid(v.recorded_import_kwh))charges.unshift([t('Known readings cost','Koszt znanych odczytów'),money(v.recorded_usage_cost,c)]);
    const alternatives=o.showAlternatives===false?'':list(m.alternatives).map(a=>`<p class="info">${esc(a.tariff)} · ${rate(a.rate,c)} · ${money(a.cost,c)} · ${t('difference','różnica')}: ${money(a.delta,c)}<br>${t('Informational comparison for unchanged consumption.','Porównanie informacyjne przy niezmienionym zużyciu.')}</p>`).join('');
    return `<div class="two"><div>${heading(t('Cost for the period','Koszt okresu'),m.price_basis==='gross'?t('gross','brutto'):m.price_basis==='net'?t('net','netto'):unknown())}${m.coverage?.complete!==true?`<p class="info">${knownProjection(m)?t('Costs cover known source readings; fixed charges are shown separately.','Koszty dotyczą znanych odczytów źródeł; opłaty stałe są pokazane osobno.'):t('Energy and usage costs cover complete-source intervals; fixed charges are shown separately.','Koszty energii i zużycia dotyczą przedziałów z kompletem źródeł; opłaty stałe są pokazane osobno.')}</p>`:''}${table(t('Cost components','Składniki kosztu'),[t('Component','Składnik'),t('Cost','Koszt')],charges)}${list(m.zones).length?table(t('Energy and cost by zone','Energia i koszt według stref'),[t('Zone','Strefa'),t('Energy','Energia'),t('Usage cost','Koszt zużycia')],list(m.zones).map(z=>[esc(zoneTitle(z,tf)),energy(z.kwh,m.period?.kind),money(z.cost,c)])):''}${alternatives}</div><div>${heading(`${t('Tariff','Taryfa')} ${esc(tf.name||unknown())}`,`${tf.valid_from?date(tf.valid_from):unknown()} · ${action('tariff-history',t('History','Historia'))}`)}${table(t('Zone rates','Stawki stref'),[t('Zone / hours','Strefa / godziny'),t('Energy + distribution = rate','Energia + dystrybucja = stawka')],list(tf.zones).map(z=>[`${esc(zoneTitle(z,tf))}<small>${esc(zoneHours(z))}</small>`,tf.rateSemantics==='legacy_combined'?`${t('Cost parts unknown','Składniki nieznane')} · <b>${rate(z.rate,c)}</b>`:`${rate(z.energy_rate,c)} + ${rate(z.variable_rate,c)} = <b>${rate(z.rate,c)}</b>`]))}${list(tf.zones).some(z=>z.hours_label)?`<p class="info">${t('Hours do not distinguish dates or repeated hours when clocks change.','Godziny nie rozróżniają dat ani powtórzeń przy zmianie czasu.')}</p>`:''}${heading(t('Fixed charges','Opłaty stałe'),`${money(tf.fixed_monthly,c)} / ${t('month','mies.')}`)}${table(t('Monthly fixed charges','Miesięczne opłaty stałe'),[t('Component','Składnik'),t('Monthly','Miesięcznie')],list(tf.fixed).map(f=>[esc(fixedTitle(f,tf)),money(f.monthly,c)]))}<div class="hat-acts">${action('tariff-edit',t('Edit tariff','Edytuj taryfę'))}${action('tariff-template',t('Tariff templates','Szablony taryf'))}</div></div></div>`;
  }
  function reports(m,o){
    const allSchedules=list(o.schedules),shown=o.schedulesShown??allSchedules.length;
    const schedules=allSchedules.filter((s,i)=>i<shown||s.id===o.schedulePinned),deliveries=list(o.deliveries).slice(0,5),editable=o.canManageReports===true;
    // An empty list means "none" only after it was read.
    const empty=(status,none)=>`<p>${status===undefined||status==='ready'?none:status==='administrators'?t('Only administrators see this list.','Tę listę widzą tylko administratorzy.'):status==='error'?t('This list could not be loaded.','Nie udało się wczytać tej listy.'):t('Loading…','Wczytywanie…')}</p>`;
    const disabled=editable?'':'disabled',scheduleDisabled=(o.canManageSchedules??editable)?'':'disabled';
    const status={delivered:t('Delivered','Dostarczone'),failed:t('Failed','Błąd'),pending:t('Pending','Oczekuje'),accepted_by_notify:t('Accepted by HA','Przyjęte przez HA'),accepted_by_smtp:t('Accepted by the mail server','Przyjęte przez serwer poczty'),outcome_unknown:t('Outcome unknown','Wynik nieznany'),transport_outcome_unknown:t('Outcome unknown','Wynik nieznany'),partial_acceptance:t('Partly accepted','Częściowo przyjęte'),sent:t('Sent','Wysłano')};
    return `${heading(t('Schedule','Harmonogram'),t('HA notification or email','Powiadomienie HA lub e-mail'))}<div class="list">${schedules.length?schedules.map(s=>`<div class="it"><div class="txt">${esc(s.name||cadenceText(s.cadence)||unknown())}<small>${s.name&&s.cadence?`${esc(cadenceText(s.cadence))} · `:''}${esc(s.time||unknown())} · ${esc(channelText(s.channel))}</small></div>${action('schedule-toggle',s.enabled===true?t('Enabled','Włączony'):s.enabled===false?t('Disabled','Wyłączony'):unknown(),s.id,`${s.editable===false?'disabled':scheduleDisabled} aria-pressed="${s.enabled===true}"`)}${action('schedule-edit',t('Edit','Edytuj'),s.id,s.editable===false?'disabled':scheduleDisabled)}</div>`).join(''):empty(o.schedulesStatus,t('No schedules yet.','Brak harmonogramów.'))}</div>${allSchedules.length>25?`<p class="info" role="status" data-schedule-count>${t('Shown','Pokazano')} ${schedules.length} ${t('of','z')} ${allSchedules.length}</p>`:''}<div class="hat-acts">${schedules.length<allSchedules.length?action('schedule-more',t('Show more','Pokaż więcej')):''}${action('send-now',t('Send daily now','Wyślij dzienny teraz'),'day',disabled)}${action('schedule-add',t('+ Report','+ Raport'),'',scheduleDisabled)}${action('email-add',t('Add email','Dodaj e-mail'),'',disabled)}</div>${heading(t('Preview','Podgląd'),t('The same report as in the email','Ten sam raport co w e-mailu'))}<div class="preview-controls">${action('preview-device',t('Phone','Telefon'),'phone')}${action('preview-device',t('Desktop','Komputer'),'desktop')}${action('preview-theme',t('Light','Jasny'),'light')}${action('preview-theme',t('Dark','Ciemny'),'dark')}${action('preview-load',t('Load preview','Wczytaj podgląd'))}</div><div class="prev" data-energy-build1-preview>${typeof o.previewText==='string'?`<pre>${esc(o.previewText)}</pre>`:previewNote(o.previewStatus,o.admin!==false)}</div>${heading(t('Recent deliveries','Ostatnie wysyłki'))}<div class="list">${deliveries.length?deliveries.map(d=>`<div class="it"><div class="txt">${when(d.at)} · ${esc(d.name||'')}<small>${esc(channelText(d.channel))}</small></div><span class="status">${esc(status[d.status]||d.status||unknown())}</span>${d.status==='failed'&&d.retryable!==false?action('delivery-retry',t('New report','Nowy raport'),d.id,disabled):''}</div>`).join(''):empty(o.deliveriesStatus,t('No recent deliveries.','Brak ostatnich wysyłek.'))}</div>`;
  }
  function markup(model,options={}){
    const m=model&&typeof model==='object'?model:{},o=options,section=Object.hasOwn(sections,o.section)?o.section:'overview';
    const issues=list(m.issues),double=m.unmeasured?.status==='double_counting'||issues.some(i=>i.code==='double_counting');
    const partial=m.coverage?.complete!==true,missing=issues.some(i=>i.code==='no_grid_meter');
    const currentPeriod=Object.hasOwn(periods,m.period?.kind)?m.period.kind:Object.hasOwn(periods,o.period)?o.period:'day';
    // 4.1.3: without a report the header still names the chosen period and what it waits for.
    const waiting=m.schema!=='ha_tools.energy_report/1'&&(o.loading||['loading','future','error','denied'].includes(o.status));
    const tariffText=waiting&&!m.tariff?.name?'':`${t('Tariff','Taryfa')}: ${m.tariff?.name?esc(m.tariff.name):t('no data','brak danych')} · `;
    const periodText=m.schema!=='ha_tools.energy_report/1'&&o.periodLabel?esc(o.periodLabel)+(o.status==='future'?`: ${t('this period has not started yet','ten okres jeszcze się nie zaczął')}`:''):formatted('range',m.period?.start,m.period?.end);
    const header=`<div class="ehd"><ha-icon icon="mdi:lightning-bolt" class="hat-ic"></ha-icon><div class="txt">${o.showTitle===false?'':`<div class="t">${esc(o.title||t('Energy','Energia'))}</div>`}<div class="s">${tariffText}${t('HA Energy dashboard data','Dane z panelu Energia HA')}</div></div><div class="seg2">${Object.entries(periods).map(([key,label])=>action('period',label,key,`aria-pressed="${key===currentPeriod}"`)).join('')}</div><div class="nav">${action('previous','‹','',`aria-label="${t('Previous period','Poprzedni okres')}"`)}<b>${periodText}</b>${action('next','›','',`aria-label="${t('Next period','Następny okres')}"`)}</div></div>`;
    const tabs=`<nav class="tabs2" aria-label="${t('Energy sections','Sekcje energii')}">${Object.entries(sections).map(([key,label])=>action('section',label,key,`aria-current="${key===section?'page':'false'}"`)).join('')}${action('more','⋯','',`aria-label="${t('More sections','Więcej sekcji')}"`)}</nav>`;
    const missingRange=r=>{
      const a=Date.parse(r.start),b=Date.parse(r.end),start=Date.parse(m.period?.start),end=Date.parse(m.period?.end);
      if(!Number.isFinite(a)||!Number.isFinite(b))return esc(unknown());
      if(a===start&&b===end)return t('entire period','cały okres');
      const offset=value=>{try{return new Intl.DateTimeFormat('en',{timeZone:format?.timeZone||'UTC',timeZoneName:'shortOffset'}).formatToParts(new Date(value)).find(x=>x.type==='timeZoneName')?.value||'';}catch(_){return '';}};
      const sameDay=format?.date?.(r.start)===format?.date?.(r.end)&&format?.date?.(r.start)===format?.date?.(m.period?.start);
      const changed=offset(r.start)!==offset(r.end);
      const part=value=>sameDay?(format?.clock?.(value,changed)||unknown()):(format?.dateTime?.(value)||unknown())+(changed?' '+offset(value):'');
      return `${esc(part(r.start))}–${esc(part(r.end))}`;
    };
    const missingSources=list(m.coverage?.missing_sources);
    const sourceIds=new Set(missingSources.map(s=>s.id||s.statistic_id).filter(Boolean));
    const missingDevices=list(m.coverage?.missing_devices).filter(s=>!sourceIds.has(s.id||s.statistic_id));
    const rangesText=s=>{const ranges=list(s.ranges).map(missingRange);return `${esc(s.name||s.id||unknown())}${ranges.length?`: ${ranges.join(', ')}`:''}`;};
    const countKnown=Number.isSafeInteger(m.coverage?.measured_sources)&&Number.isSafeInteger(m.coverage?.expected_sources)&&m.coverage.measured_sources<m.coverage.expected_sources;
    const missingHours=valid(m.coverage?.full_hours??m.coverage?.measured_hours)&&valid(m.coverage?.expected_full_hours??m.coverage?.expected_hours)&&Number(m.coverage?.full_hours??m.coverage?.measured_hours)<Number(m.coverage?.expected_full_hours??m.coverage?.expected_hours);
    const details=[double?doubleMessage():'',m.configuration_facts?.grid_is_devices===true?t('The same sources are configured for grid import and devices.','Te same źródła skonfigurowano dla importu z sieci i urządzeń.'):'',missing?t('Grid meter unavailable','Brak licznika sieci'):'',missingHours?`${exact(m.coverage?.full_hours??m.coverage?.measured_hours)}/${exact(m.coverage?.expected_full_hours??m.coverage?.expected_hours)} ${t('complete hours','pełnych godzin')}`:'',countKnown?`${exact(m.coverage.measured_sources)}/${exact(m.coverage.expected_sources)} ${t('sources have readings','źródeł ma odczyty')}`:'',missingSources.length?`${t('Missing sources','Brakujące źródła')}: ${missingSources.map(rangesText).join('; ')}`:'',missingDevices.length?`${t('Missing device readings','Brakujące odczyty urządzeń')}: ${missingDevices.map(rangesText).join('; ')}`:''].filter(Boolean);
    const coverageNotice=details.length?`<details class="info" data-energy-missing><summary>${t('Data details','Szczegóły danych')}</summary><p>${details.join(' · ')}</p></details>`:'';
    let content;
    // The hint and the moving bar appear by CSS after a few seconds: a quick read shows neither,
    // and a long one (a year) never repaints while it waits.
    if(o.loading)content=`<div class="skeleton" role="status" aria-busy="true">${t('Loading…','Wczytywanie…')}<div class="wait"><p>${currentPeriod==='year'?t('A whole year can take a minute or two. You can choose another period at any time.','Odczyt całego roku może potrwać minutę lub dwie. W każdej chwili możesz wybrać inny okres.'):t('This is taking longer than usual. You can choose another period at any time.','To trwa dłużej niż zwykle. W każdej chwili możesz wybrać inny okres.')}</p><i aria-hidden="true"></i></div></div>`;
    else if(section==='reports'&&o.reportAccess===true)content=reports(m,o)+(m.schema==='ha_tools.energy_report/1'?coverageNotice:'');
    else if(o.notConfigured&&m.schema!=='ha_tools.energy_report/1')content=`<p>${t('The Energy dashboard is not configured.','Panel Energia nie jest skonfigurowany.')}${o.admin===false?' '+t('Ask your administrator to set it up.','Poproś administratora o jego skonfigurowanie.'):''}</p>${action('configure-energy',t('Configure Energy','Skonfiguruj Energię'))}`;
    // The host names these states below the card, with the way out (Retry, back to the current period).
    else if(m.schema!=='ha_tools.energy_report/1'&&['future','error','denied'].includes(o.status))content='';
    else if(m.schema!=='ha_tools.energy_report/1')content=`<p role="status">${t('Energy report unavailable.','Raport energii niedostępny.')}</p>`;
    else content=(section==='overview'?overview(m,o,partial):section==='breakdown'?breakdown(m,o,partial,double):section==='costs'?costs(m,o):reports(m,o))+coverageNotice;
    return `<section class="hat build1 cq" data-energy-build1-section="${section}">${header}${tabs}<div class="build1-panel">${content}</div></section>`;
  }
  function styles(){return BUILD1_STYLES_V53;}
  return {markup,styles};
}
const BUILD1_STYLES_V53=`
.build1{--hat-card:var(--ha-card-background,var(--card-background-color,#fff));--hat-text:var(--primary-text-color,#111827);--hat-text-2:var(--secondary-text-color,#4b5563);--hat-text-3:var(--secondary-text-color,#6b7280);--hat-chip:var(--secondary-background-color,#f3f4f6);--hat-border:var(--divider-color,#e5e7eb);--hat-primary:var(--primary-color,#2563eb);--hat-grid:color-mix(in srgb,var(--hat-text) 6%,var(--hat-card));--hat-ghost:color-mix(in srgb,var(--hat-text) 16%,var(--hat-card));--hat-zone-cheap:#1baf7a;--hat-zone-exp:#2a78d6;--hat-d1:#eb6834;--hat-d2:#6250d6;--hat-d3:#e87ba4;--hat-d4:#eda100;--hat-unmeasured:#9ca3af;color:var(--hat-text);font:14px var(--ha-font-family-body,Roboto,system-ui,sans-serif);padding:16px;box-sizing:border-box;container-type:inline-size;min-width:0;overflow-wrap:break-word}
:host(.hat-dark) .build1,.build1.hat-dark{--hat-zone-cheap:#199e70;--hat-zone-exp:#3987e5;--hat-d1:#d95926;--hat-d2:#9085e9;--hat-d3:#d55181;--hat-d4:#c98500;--hat-unmeasured:#6b7280}
.build1 *{box-sizing:border-box}.build1 button{font:inherit;color:inherit;border:1px solid var(--hat-border);background:var(--hat-chip);border-radius:999px;padding:6px 12px;min-height:44px;cursor:pointer;max-width:100%;white-space:normal;overflow-wrap:break-word;hyphens:manual}.build1 button:disabled{opacity:.6;cursor:default}.build1 button:focus-visible,.build1 summary:focus-visible{outline:2px solid var(--hat-primary);outline-offset:2px}.build1 button[aria-pressed=true]{background:var(--hat-card);font-weight:600}.build1 .ehd{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.build1 .txt{flex:1 1 160px;min-width:0}.build1 .t{font-size:16px;font-weight:600;line-height:22px}.build1 .s,.build1 small,.build1 .info{font-size:12px;color:var(--hat-text-2)}.build1 small{display:block}.build1 .hat-ic{--mdc-icon-size:20px;color:var(--hat-zone-exp);background:color-mix(in srgb,var(--hat-zone-exp) 18%,transparent);border-radius:50%;padding:8px;width:36px;height:36px}.build1 .seg2{display:inline-flex;flex-wrap:wrap;background:var(--hat-chip);border-radius:24px;padding:2px}.build1 .seg2 button{font-size:12px;border:0;white-space:nowrap;flex:0 0 auto}.build1 .nav{display:flex;align-items:center;gap:6px;min-width:0;max-width:100%}.build1 .nav b{min-width:0}.build1 .nav b{font-size:14px;font-weight:500}.build1 .tabs2{display:flex;gap:16px;border-bottom:1px solid var(--hat-border);margin:12px 0 16px;overflow-x:auto}.build1 .tabs2 button{background:none;border:0;border-radius:0;padding:10px 0;white-space:nowrap;color:var(--hat-text-2);flex:0 0 auto;max-width:none}.build1 .tabs2 button[aria-current=page]{color:var(--hat-text);font-weight:600;box-shadow:inset 0 -2px 0 var(--hat-primary)}.build1 .kpi4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.build1 .k{border:1px solid var(--hat-border);border-radius:12px;padding:10px 12px;min-width:0}.build1 .k .l,.build1 .k .n{font-size:12px;color:var(--hat-text-2)}.build1 .k .v{font-size:24px;font-weight:600;line-height:30px;font-variant-numeric:tabular-nums}.build1 .sec2{display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;align-items:baseline;margin:20px 0 8px}.build1 .sec2 b{font-size:16px;font-weight:600}.build1 .sec2>span{font-size:12px;color:var(--hat-text-2)}.build1 .cols24{display:flex;gap:2px;align-items:flex-end;height:120px;position:relative}.build1 .cols24 .c{flex:1;position:relative;height:100%;display:flex;align-items:flex-end}.build1 .cols24 .partial-reading{background-image:repeating-linear-gradient(135deg,transparent 0 4px,var(--hat-card) 4px 6px)}.build1 .cols24 .chart-stack{display:flex;flex-direction:column-reverse;justify-content:flex-start;width:100%;height:100%}.build1 .cols24 .c i{display:block;width:100%;border-radius:2px 2px 0 0}.build1 .cols24 .c em{position:absolute;left:0;right:0;height:2px;background:var(--hat-text);opacity:.7}.build1 .cols24 .now{position:absolute;top:0;bottom:0;border-left:2px dashed var(--hat-text-2)}.build1 .axis{display:flex;justify-content:space-between;font-size:12px;color:var(--hat-text-2)}.build1 .legend{display:flex;flex-wrap:wrap;gap:12px;margin:8px 0;font-size:12px}.build1 .legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:4px}.build1 summary{min-height:44px;padding:12px 0;cursor:pointer}.build1 .row3{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;padding:8px 0;border-top:1px solid var(--hat-border)}.build1 .row3 .r{text-align:right;font-weight:600}.build1 .rk2{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) 88px 40px 80px;gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--hat-border)}.build1 .rk2.no-shares{grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) 88px 80px}.build1 .rk2 .bar{height:10px;border-radius:999px;background:var(--hat-grid);overflow:hidden}.build1 .rk2 .bar i{display:block;height:100%;border-radius:999px}.build1 .rk2 .v,.build1 .rk2 .p,.build1 .rk2 .c{text-align:right;font-variant-numeric:tabular-nums}.build1 .rk2 .v{font-weight:600}.build1 .rk2 .p{font-size:12px;color:var(--hat-text-2)}.build1 .rk2 .nm{display:flex;align-items:center;gap:8px;min-width:0}.build1 .child{padding-left:28px;color:var(--hat-text-2)}.build1 .sw{width:10px;height:10px;border-radius:3px;flex:none}.build1 .hatch{background-image:repeating-linear-gradient(135deg,var(--hat-unmeasured) 0 2px,transparent 2px 6px)!important;background-color:transparent!important;box-shadow:inset 0 0 0 1px var(--hat-unmeasured)}.build1 .compbar{display:flex;gap:2px;height:14px;margin:4px 0 8px;overflow:hidden;border-radius:999px}.build1 .compbar i{display:block;height:100%;flex:none}.build1 .table-wrap{overflow-x:auto}.build1 .ct{width:100%;border-collapse:collapse;font-size:14px}.build1 .ct td,.build1 .ct th{padding:8px 4px;border-top:1px solid var(--hat-border);text-align:left;font-variant-numeric:tabular-nums}.build1 .ct td:last-child{text-align:right}.build1 caption{text-align:left;font-size:12px;color:var(--hat-text-2);padding:8px 0}.build1 .info{line-height:18px}.build1 .two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:24px}.build1 .two>div{min-width:0}.build1 .list .it{display:flex;flex-wrap:wrap;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--hat-border)}.build1 .list .it>*{min-width:0}.build1 .list .it>.status{white-space:nowrap;flex:0 0 auto}.build1 .hat-acts,.build1 .preview-controls{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.build1 .prev{border:1px solid var(--hat-border);border-radius:12px;padding:12px}.build1 pre{white-space:pre-wrap;font:inherit;overflow-wrap:break-word}.build1 .notice{padding:12px;background:var(--hat-chip);border-left:3px solid var(--hat-primary)}.build1 .skeleton{min-height:420px;background:var(--hat-chip);padding:16px;border-radius:12px}.build1 .skeleton .wait{visibility:hidden;animation:build1-wait 0s linear 6s forwards}.build1 .skeleton .wait p{margin:8px 0 12px}.build1 .skeleton .wait i{display:block;height:4px;border-radius:999px;background:linear-gradient(90deg,transparent,var(--hat-primary),transparent) 0 0/40% 100% no-repeat var(--hat-border);animation:build1-progress 1.8s ease-in-out infinite}@keyframes build1-wait{to{visibility:visible}}@keyframes build1-progress{from{background-position:-70% 0}to{background-position:170% 0}}@media (prefers-reduced-motion:reduce){.build1 .skeleton .wait i{animation:none;background-position:50% 0}}
@container(max-width:520px){.build1 .kpi4{grid-template-columns:repeat(2,minmax(0,1fr))}.build1 .two{grid-template-columns:1fr}.build1 .rk2{grid-template-columns:minmax(0,1.4fr) minmax(0,.8fr) 72px 70px;gap:6px}.build1 .rk2.no-shares{grid-template-columns:minmax(0,1.4fr) minmax(0,.8fr) 72px 70px}.build1 .rk2 .p{display:none}.build1 .ehd>.seg2{order:3}.build1 .k .v{font-size:20px}.build1 .nav{flex-wrap:nowrap;flex:1 1 100%}.build1 .nav>button{flex:0 0 auto}.build1 .nav b{flex:1 1 auto;text-align:center;overflow-wrap:break-word}.build1 .tabs2{gap:16px}.build1 .hat-acts>button,.build1 .preview-controls>button{flex:1 1 140px}}
@container(max-width:400px){.build1 .tabs2{gap:8px}} [data-build1-extra]{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:0 16px}[data-build1-extra]:empty{display:none}[data-build1-extra]>p{flex:1 1 100%;margin:8px 0 0}[data-build1-extra] button{font:inherit;color:var(--primary-text-color,#111827);border:1px solid var(--divider-color,#e5e7eb);background:var(--secondary-background-color,#f3f4f6);border-radius:999px;padding:6px 16px;min-height:44px;font-size:14px;max-width:100%;margin:4px 0;cursor:pointer;white-space:normal;overflow-wrap:break-word}[data-build1-extra] button:focus-visible{outline:2px solid var(--primary-color,#03a9f4);outline-offset:2px}
`;
if(typeof module!=='undefined'&&module.exports)module.exports={createEnergyBuild1ViewV53};
