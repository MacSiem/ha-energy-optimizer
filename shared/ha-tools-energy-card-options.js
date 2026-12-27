// Presentation-only card options. Only UI preferences are stored locally; no pricing, backend writes or requests.
function createEnergyCardOptionsV5({ Card, Editor, name, title, tabs, labels }) {
  const originalTabs = tabs;
  const build1Tabs = ['overview','breakdown','costs','reports'];
  const build1Labels = [['Overview','Breakdown','Costs','Reports'],['Przegląd','Rozbicie','Koszty','Raporty']];
  tabs = [...new Set([...originalTabs,...build1Tabs])];
  labels = [0,1].map(lang => tabs.map(id => build1Tabs.includes(id) ? build1Labels[lang][build1Tabs.indexOf(id)] : labels[lang][originalTabs.indexOf(id)]));
  const key = name === 'ha-energy-optimizer' ? '_currentTab' : '_activeTab';
  const pl = host => String(host._hass?.locale?.language || host._hass?.language || navigator.language || '').startsWith('pl');
  const t = (host, en, polish) => pl(host) ? polish : en;
  const visible = config => config.tabs || tabs;
  const variant = config => config.variant || (config.compact ? 'legacy' : 'full');
  const simple = host => ['button','tile','compact'].includes(variant(host._config || {})) && !host._optionsExpandedV5;

  // DB1 sizes from the shared HA Tools layout module. Keys read before 4.1.0 are
  // lenient (this layer keeps its own checks); a card without `variant` keeps
  // its earlier layout. `entity` and tap_target `energy` are the 4.0 spellings.
  const LAYOUT = createCardLayoutV1();
  const email = name === 'ha-energy-email';
  const SPEC = {
    tabs, tabLabels:Object.fromEntries(tabs.map((id,index) => [id,{en:labels[0][index],pl:labels[1][index]}])),
    entityKey:'entity', tapAliases:{energy:{action:'navigate',navigation_path:'/energy'}},
    lenientKeys:['title','variant','compact','tabs','default_tab','show_help','show_support','tap_target','entity'],
    legacyCompact:{grid:{columns:6,min_columns:3,min_rows:2},cardSize:3},
    fullGrid:{columns:12,min_columns:3,min_rows:3}, compactCardSize:4,
  };
  // 4.1.1: the view chosen on a small card (section, period, group, tab) crosses into
  // the full card of its dialog as plain values, and back when the dialog closes.
  // The dialog creates and configures its card synchronously inside
  // openFullCardDialog, so the seed is handed over for that one setConfig.
  const PERIODS = ['day','week','month','year'];
  const viewSelection = (card, value = {}) => {
    const out = {};
    if (build1Tabs.includes(value.section)) out.section = value.section;
    const s = value.selection;
    if (s && PERIODS.includes(s.period)) out.selection = {period:s.period,mode:'full',...(typeof s.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.date) ? {date:s.date} : {})};
    if (typeof value.group === 'string' && value.group.length <= 64) out.group = value.group;
    if (typeof value.tab === 'string' && visible(card?._config || {}).includes(value.tab)) out.tab = value.tab;
    if (value.send === true && email) out.send = true;
    return out;
  };
  const viewOf = card => ({section:card._build1SectionV53,selection:card._build1SelectionV53,group:card._build1GroupV53,tab:card[key]});
  let dialogSeed = null;
  const layoutOf = host => {
    if (host._layoutV41) return host._layoutV41;
    try { return LAYOUT.normalizeCardLayoutConfig(host._config || {},SPEC); } catch (_) { return LAYOUT.normalizeCardLayoutConfig({},SPEC); }
  };
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  // Read-only energy and report entities of HA Tools Email (household-safe; no WebSocket).
  const entityIndexes = new WeakMap();
  const toolEntities = hass => {
    const registry = hass?.entities;
    if (!registry || typeof registry !== 'object') return null;
    let index = entityIndexes.get(registry);
    if (!index) {
      index = {schedules:[],logDevices:new Set()};
      for (const item of Object.values(registry)) {
        if (item?.platform !== 'ha_tools_email' || typeof item.entity_id !== 'string') continue;
        const key = item.translation_key, domain = item.entity_id.split('.')[0];
        if (domain === 'sensor' && ['energy_today','energy_today_cost','energy_zone','energy_next_cheap','energy_price'].includes(key)) index[key] ||= item.entity_id;
        else if (domain === 'binary_sensor' && key === 'reports_problem') index.reports_problem ||= item.entity_id;
        else if (domain === 'sensor' && ['email_next_report','email_result','email_last_attempt'].includes(key)) index.schedules.push({key,entity_id:item.entity_id,device_id:item.device_id||null});
        else if (key === 'email_errors_24h' && item.device_id) index.logDevices.add(item.device_id);
      }
      index.ids = [index.energy_today,index.energy_today_cost,index.energy_zone,index.energy_next_cheap,index.energy_price,index.reports_problem,...index.schedules.map(row => row.entity_id)].filter(Boolean);
      entityIndexes.set(registry,index);
    }
    return index;
  };
  const known = state => state && typeof state.state === 'string' && !['unknown','unavailable',''].includes(state.state) ? state : null;
  const numeric = value => (typeof value === 'number' || typeof value === 'string' && value.trim() !== '') && Number.isFinite(Number(value));
  const isoTime = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value)) ? value : null;
  const surfaceTitle = (host, fallback) => { const value = host._config?.title; return typeof value === 'string' && value.trim() && value !== title ? value : fallback; };
  // One summary for the button size: today's energy and cost, the tariff zone
  // and the next cheap window. An expensive zone is the warn state.
  // Today's facts from the HA Tools Email energy entities, with the tile's bounded
  // tariff read for administrators without them. Button, tile and compact all use
  // this one source, so cards on one page cannot disagree.
  const energyFacts = (host, tariffFallback = true) => {
    const hass = host._hass;
    const index = toolEntities(hass), states = hass?.states || {}, read = key => known(index?.[key] ? states[index[key]] : null);
    let kwh = read('energy_today')?.state, cost = read('energy_today_cost'), currency = cost?.attributes?.unit_of_measurement;
    let costValue = cost?.state, zone = read('energy_zone'), classification = zone?.attributes?.classification;
    let zoneLabel = zone ? (typeof zone.attributes?.label === 'string' && zone.attributes.label.trim() ? zone.attributes.label : zone.state) : null;
    let nextCheap = isoTime(read('energy_next_cheap')?.state);
    // Administrators without the entities fall back to the tile's existing bounded tariff read.
    if (tariffFallback && !index?.energy_zone && !index?.energy_today && hass?.user?.is_admin === true && host.preview !== true) {
      const snapshot = tileFor(host).state();
      if (snapshot && snapshot.status !== 'unavailable') {
        if (snapshot.current?.available === true) { classification = snapshot.current.zone_class; zoneLabel = {cheap:t(host,'Cheap','Tania'),expensive:t(host,'Expensive','Droga'),mixed:t(host,'Mixed','Mieszana')}[classification] || null; }
        if (snapshot.next_cheap?.status === 'known') nextCheap = isoTime(snapshot.next_cheap.start);
        if (numeric(snapshot.today?.usage_cost) && /^[A-Z]{3}$/.test(snapshot.currency || '')) { costValue = snapshot.today.usage_cost; currency = snapshot.currency; }
      }
    }
    return {kwh:numeric(kwh) ? kwh : null, cost:numeric(costValue) && typeof currency === 'string' && /^[A-Z]{3}$/.test(currency) ? costValue : null,
      currency:typeof currency === 'string' && /^[A-Z]{3}$/.test(currency) ? currency : null, zoneLabel:zoneLabel || null, classification:classification || null, nextCheap:nextCheap || null};
  };
  const energySummary = host => {
    const hass = host._hass, format = createFormatUi.forHass(hass), unknown = t(host,'No data','Brak danych');
    const states = hass?.states || {}, heading = surfaceTitle(host,t(host,'Energy','Energia'));
    const {kwh, cost:costValue, currency, zoneLabel, classification, nextCheap} = energyFacts(host);
    const parts = [];
    if (numeric(kwh)) parts.push(`${format.number(kwh,{minimumFractionDigits:1,maximumFractionDigits:1})} kWh`);
    if (numeric(costValue) && typeof currency === 'string' && /^[A-Z]{3}$/.test(currency)) parts.push(format.reportMoney(costValue,currency));
    const secondary = [];
    const power = name === 'ha-energy-optimizer' && typeof host._config?.power_entity === 'string' ? known(states[host._config.power_entity]) : null;
    if (power && numeric(power.state) && ['W','kW'].includes(power.attributes?.unit_of_measurement)) secondary.push(`${t(host,'Now','Teraz')} ${format.number(power.state,{maximumFractionDigits:power.attributes.unit_of_measurement === 'kW' ? 2 : 0})} ${power.attributes.unit_of_measurement}`);
    if (zoneLabel) secondary.push(`${t(host,'Tariff','Taryfa')} ${zoneLabel}`);
    if (classification !== 'cheap' && nextCheap && Date.parse(nextCheap) > Date.now()) secondary.push(`${t(host,'cheap from','tania od')} ${format.clock(nextCheap)}`);
    const any = parts.length || zoneLabel;
    return {icon:'mdi:lightning-bolt', name:heading, value:parts.length ? parts.join(' · ') : unknown, narrow:parts.length > 1 ? parts[0] : null, secondary:secondary.join(' · '),
      state:classification === 'expensive' ? 'warn' : any ? 'ok' : 'idle', actions:[]};
  };
  const outcomeLabels = host => ({
    accepted_by_smtp:t(host,'Mail server accepted','Serwer poczty przyjął'),preparation_failed:t(host,'Preparation failed','Przygotowanie nieudane'),
    authentication_failed:t(host,'Authentication failed','Uwierzytelnienie nieudane'),recipients_refused:t(host,'Recipients refused','Odbiorcy odrzuceni'),
    partial_acceptance:t(host,'Accepted for some recipients only','Przyjęte tylko dla części odbiorców'),tls_failed:t(host,'Secure connection failed','Błąd bezpiecznego połączenia'),
    transport_outcome_unknown:t(host,'Transport outcome unknown','Wynik transportu nieznany'),send_failed:t(host,'Attempt failed','Próba nieudana'),
    cancelled_outcome_unknown:t(host,'Cancelled; outcome unknown','Anulowano; wynik nieznany'),outcome_unknown:t(host,'Outcome unknown','Wynik nieznany')
  });
  // Energy report schedules: next report, last result and the reports problem sensor.
  const emailSummary = host => {
    const hass = host._hass, format = createFormatUi.forHass(hass), unknown = t(host,'No data','Brak danych');
    const index = toolEntities(hass), states = hass?.states || {}, heading = surfaceTitle(host,t(host,'Energy report','Raport energii'));
    const rows = (index?.schedules || []).filter(row => !row.device_id || !index.logDevices.has(row.device_id));
    const times = rows.filter(row => row.key === 'email_next_report').map(row => isoTime(known(states[row.entity_id])?.state)).filter(Boolean).sort((a,b) => Date.parse(a)-Date.parse(b));
    let next = times[0] || null, outcome = null, latest = -Infinity;
    for (const row of rows.filter(item => item.key === 'email_last_attempt')) {
      const at = Date.parse(isoTime(known(states[row.entity_id])?.state) || '');
      const result = rows.find(item => item.key === 'email_result' && item.device_id && item.device_id === row.device_id);
      if (Number.isFinite(at) && at > latest && result) { latest = at; outcome = known(states[result.entity_id])?.state || null; }
    }
    const problem = known(states[index?.reports_problem]);
    // The tile keeps its 4.0 source: the bounded report status read (energy_reports read), for every user.
    if (!rows.length && (hass?.user?.is_admin === true || variant(host._config || {}) === 'tile') && host.preview !== true) {
      const report = emailStatusFor(host).state();
      const snapshot = report?.status === 'ready' ? report.snapshot : null;
      if (snapshot?.schedule_state === 'enabled') next = isoTime(snapshot.next_report_at);
      if (snapshot?.history_state === 'ready' && snapshot.last_attempt) outcome = snapshot.last_attempt.outcome || null;
      // 4.1.1: no grant for the report status (household): no read was made; a calm read-only line.
      // 4.1.2: the tile line has about 90 px at 360 px; the short value fits and the full sentence is spoken and in the title.
      if (report?.status === 'not_permitted') {
        const shown = layoutOf(host).name || heading;
        return {icon:'mdi:email-fast-outline', name:heading, value:t(host,'Admin only','Tylko admin'), secondary:'', state:'idle', actions:[],
          spoken:`${shown}, ${t(host,'Reports are for the administrator','Raporty dostępne dla administratora')}`};
      }
    }
    const when = next ? `${format.date(next,true)} ${format.clock(next)}` : null;
    const value = next ? `${t(host,'Next','Następny')} ${when}` : rows.length ? t(host,'No scheduled report','Brak zaplanowanego raportu') : unknown;
    const label = outcome ? outcomeLabels(host)[outcome] || unknown : '';
    const failed = ['preparation_failed','authentication_failed','recipients_refused','tls_failed','send_failed'].includes(outcome);
    return {icon:'mdi:email-fast-outline', name:heading, value, narrow:when, secondary:label ? `${t(host,'Last','Ostatni')}: ${label}` : '',
      state:problem?.state === 'on' || failed ? 'error' : ['transport_outcome_unknown','cancelled_outcome_unknown','outcome_unknown','partial_acceptance'].includes(outcome) ? 'warn' : next || outcome ? 'ok' : 'idle', actions:[]};
  };
  // The energy tile keeps its 4.0 content (tariff zone and the next cheap window from
  // the bounded shared-tariff read, else the button's line from the entities); since
  // 4.1.1 the shared module draws it like the button. Under 280 px "Cheap from" is
  // dropped, at 140 px or less only the zone stays, so nothing is cut.
  const tileSummary = host => {
    const format = createFormatUi.forHass(host._hass), unknown = t(host,'No data','Brak danych');
    const snapshot = tileFor(host).state(), ready = snapshot && snapshot.status !== 'unavailable';
    const zones = {cheap:t(host,'Cheap','Tania'),expensive:t(host,'Expensive','Droga'),mixed:t(host,'Mixed','Mieszana')};
    const tone = ready && snapshot.current?.available === true ? snapshot.current.zone_class : null;
    const zone = zones[tone] || unknown, next = ready ? snapshot.next_cheap : null;
    const nextKnown = next?.status === 'known' && typeof next.start === 'string' && Number.isFinite(Date.parse(next.start));
    if (zone === unknown && !nextKnown) {
      const line = energySummary(host);
      if (line.state !== 'idle') return line;
    }
    const clock = nextKnown ? format.clock(next.start) || unknown : null;
    const tail = nextKnown ? null : next?.status === 'not_found_in_horizon' ? t(host,'None in next 8 days','Brak w kolejnych 8 dniach') : unknown;
    const cheapFrom = t(host,'Cheap from','Tania od');
    // 4.1.2: nothing known says "No data" once, not "No data · No data".
    const nothing = zone === unknown && !nextKnown && tail === unknown;
    const value = nothing ? unknown : `${zone} · ${nextKnown ? `${cheapFrom} ${clock}` : tail}`;
    const valueHtml = nothing ? escapeHtml(unknown) : `${escapeHtml(zone)}<span data-energy-rest> · ${nextKnown ? `<span data-energy-long>${escapeHtml(cheapFrom)} </span>${escapeHtml(clock)}` : escapeHtml(tail)}</span>`;
    // The full calendar date of the next cheap window stays in the tooltip and the spoken label.
    const name = layoutOf(host).name || surfaceTitle(host,t(host,'Energy','Energia'));
    const spoken = nothing ? `${name}, ${unknown}` : `${name}, ${zone} · ${nextKnown ? `${cheapFrom} ${format.pointLabel(next.start) || clock}` : tail}`;
    return {icon:'mdi:lightning-bolt',name:surfaceTitle(host,t(host,'Energy','Energia')),value,valueHtml,spoken,secondary:'',
      state:tone === 'expensive' ? 'warn' : tone || nextKnown ? 'ok' : 'idle',actions:[]};
  };
  SPEC.summary = (hass, normalized, host) => email ? emailSummary(host) : variant(host._config || {}) === 'tile' ? tileSummary(host) : energySummary(host);

  // Placement retains its raw lane. A native dialog can take ownership of an
  // already-sent transaction across the expected Lovelace source remount.
  const placementFull = host => !simple(host) && !(variant(host._config || {}) === 'legacy' && !host._optionsExpandedV5);
  const placementGuard = host => host._getTariffHostV3().guard;
  const placementAllowed = host => {
    if (!host.isConnected || host.preview === true || !placementFull(host) || host._hass?.user?.is_admin !== true) return false;
    const guard = placementGuard(host), token = guard.snapshot();
    return guard.available(token) && guard.current(token,true);
  };
  const stopPlacement = host => {
    if (!host._dashboardPlacementV53?.sourceDisconnected?.()) host._dashboardPlacementV53?.close();
    host._energyStatisticsV110?.close();
    host._dashboardPlacementUnsubscribeV53?.(); delete host._dashboardPlacementUnsubscribeV53;
    delete host._dashboardPlacementGuardV53;
    host._dashboardPlacementMountV53?.remove();
    host._energyStatisticsMountV110?.remove();
    // Retain this factory and its mount for remount. destroy()+new would lose
    // occupancy of an unresolved native call; close() already purges snapshots.
  };
  const syncPlacement = host => {
    const root = host.shadowRoot;
    // Disconnect already closed or transferred placement. A queued render of
    // the old card must not cancel the session now owned by native HA.
    if (!root || !host.isConnected) return;
    if (!placementAllowed(host)) {
      host._dashboardPlacementV53?.close();
      host._energyStatisticsV110?.close(); host._energyStatisticsMountV110?.remove();
      host._dashboardPlacementMountV53?.remove();
      root.querySelector('[data-energy-dashboard-footer]')?.remove();
      return;
    }
    const guard = placementGuard(host);
    if (host._dashboardPlacementGuardV53 !== guard || !host._dashboardPlacementUnsubscribeV53) {
      host._dashboardPlacementUnsubscribeV53?.();
      host._dashboardPlacementGuardV53 = guard;
      host._dashboardPlacementUnsubscribeV53 = guard.subscribe(() => {
        // Includes authoritative browser/connection/source edges between hass setters.
        host._dashboardPlacementV53?.close(); host._energyStatisticsV110?.close(); syncPlacement(host);
      });
    }
    const parent = root.querySelector('.card-container,.panel-root,.card') || root.querySelector('ha-card') || root;
    let footer = root.querySelector('[data-energy-dashboard-footer]');
    if (!footer) {
      footer = document.createElement('footer'); footer.dataset.energyDashboardFooter = '';
      const css = document.createElement('style');
      css.textContent = '[data-energy-dashboard-footer]{margin-block-start:12px;padding:8px 16px 16px;display:flex;flex-wrap:wrap;gap:8px}[data-energy-dashboard-footer] button{min-height:44px;min-width:44px;padding:10px 14px;border:1px solid var(--divider-color);border-radius:var(--ha-card-border-radius,12px);background:var(--secondary-background-color);color:var(--primary-text-color);font:inherit;font-size:14px;cursor:pointer}[data-energy-dashboard-footer] button:focus-visible{outline:3px solid var(--primary-color);outline-offset:2px}';
      const button = document.createElement('button'); button.type = 'button'; button.dataset.energyDashboardAdd = '';
      button.addEventListener('click', () => {
        if (!placementAllowed(host)) { syncPlacement(host); return; }
        if (!host._dashboardPlacementMountV53) {
          host._dashboardPlacementMountV53 = document.createElement('div');
          host._dashboardPlacementMountV53.dataset.energyDashboardMount = '';
        }
        root.append(host._dashboardPlacementMountV53);
        host._dashboardPlacementV53 ||= createDashboardPlacementV53({
          host:host._dashboardPlacementMountV53,
          getHass:() => placementAllowed(host) ? host._hass : null,
          getCardConfig:() => ({...(host._optionsConfigV5 || {}),type:`custom:${name}`}),
          cardTypes:[`custom:${name}`],
          createGuard:host._getTariffHostV3().createGuard,
          getSourceKey:() => placementGuard(host).snapshot().epoch
        });
        host._dashboardPlacementV53.open();
      });
      footer.append(css,button); parent.append(footer);
    }
    let statistics = footer.querySelector('[data-energy-statistics-open]');
    if (!statistics) {
      statistics = document.createElement('button'); statistics.type = 'button'; statistics.dataset.energyStatisticsOpen = '';
      statistics.addEventListener('click', () => {
        if (!placementAllowed(host)) { syncPlacement(host); return; }
        host._energyStatisticsMountV110 ||= document.createElement('div');
        root.append(host._energyStatisticsMountV110);
        host._energyStatisticsV110 ||= host._getTariffHostV3().statistics({host:host._energyStatisticsMountV110,isActive:() => placementAllowed(host)});
        host._energyStatisticsV110.open(statistics);
      });
      footer.append(statistics);
    }
    statistics.textContent = t(host,'Cost statistics','Statystyki kosztów');
    if (host._energyStatisticsMountV110 && host._energyStatisticsMountV110.parentNode !== root) root.append(host._energyStatisticsMountV110);
    host._energyStatisticsV110?.update();
    const button = footer.querySelector('[data-energy-dashboard-add]');
    button.textContent = t(host,'Add to dashboard','Dodaj do dashboardu');
    // Retain the mount node across ordinary full-DOM redraws. Reattach before
    // update() so a synchronous redraw does not masquerade as a source teardown.
    if (host._dashboardPlacementMountV53 && host._dashboardPlacementMountV53.parentNode !== root) root.append(host._dashboardPlacementMountV53);
    host._dashboardPlacementV53?.update();
  };
  Card.prototype._syncDashboardPlacementV53 = function() { syncPlacement(this); syncMissingEntity(this); };

  // Only the picker stub opts new cards in. Existing YAML is never migrated.
  Card.getStubConfig = () => ({type: `custom:${name}`, title, variant: 'compact'});

  const validate = config => {
    if (config.variant !== undefined && !['button','tile','compact','full'].includes(config.variant)) throw new Error('variant: button / tile / compact / full');
    const target = config.tap_target;
    if (target !== undefined && !(typeof target === 'string' ? ['full','energy','more-info','navigate'].includes(target)
      : target && typeof target === 'object' && !Array.isArray(target) && ['full','more-info','navigate'].includes(target.action)
        && (target.entity === undefined || typeof target.entity === 'string' && /^[a-z0-9_]+\.[a-z0-9_]+$/.test(target.entity))
        && (target.navigation_path === undefined || typeof target.navigation_path === 'string' && /^\/(?!\/)[^\s\\]*$/.test(target.navigation_path)))) throw new Error('tap_target: full / energy / more-info / navigate');
    if (config.entity !== undefined && config.tap_target === 'more-info' && (typeof config.entity !== 'string' || !/^[a-z_]+\.[a-z0-9_]+$/.test(config.entity))) throw new Error('more-info: choose an entity / wybierz encję');

    if (config.tabs !== undefined && (!Array.isArray(config.tabs) || !config.tabs.length || config.tabs.some(id => !tabs.includes(id)) || new Set(config.tabs).size !== config.tabs.length)) throw new Error('tabs: choose at least one known visible tab / wybierz widoczną zakładkę');
    if (config.default_tab !== undefined && !visible(config).includes(config.default_tab)) throw new Error('default_tab must be a visible tab / domyślna zakładka musi być widoczna');
    if(config.period_default!==undefined&&!['day','week','month','year'].includes(config.period_default))throw new Error('period_default: day / week / month / year');
    if(config.show_alternatives!==undefined&&typeof config.show_alternatives!=='boolean')throw new Error('show_alternatives: boolean');
    for (const option of ['compact', 'show_help', 'show_support', 'show_title']) if (config[option] !== undefined && typeof config[option] !== 'boolean') throw new Error(`${option}: expected true or false`);
    if (config.chart_hours !== undefined && (!Number.isInteger(config.chart_hours) || config.chart_hours < 1 || config.chart_hours > 744)) throw new Error('chart_hours: 1–744 whole hours / pełnych godzin');
    // New 4.1.0 keys (appearance, icon, name, hold/double tap, navigation path…) throw from the shared module.
    return LAYOUT.normalizeCardLayoutConfig(config,SPEC);
  };
  const LAYOUT_KEYS = ['appearance','accent','icon','name','show_icon','show_name','show_state','show_header','show_title','tap_entity','navigation_path','hold_action','double_tap_action'];
  const navigationButtons = host => [...host.shadowRoot.querySelectorAll('.tabs [data-tab]')]
    .filter(button => !button.hidden && !button.disabled && visible(host._config || {}).includes(button.dataset.tab));
  const syncNavigation = host => {
    const buttons = navigationButtons(host);
    for (const button of host.shadowRoot.querySelectorAll('.tabs [data-tab]')) {
      const active = buttons.includes(button) && button.dataset.tab === host[key];
      button.tabIndex = active ? 0 : -1;
      button.setAttribute('aria-selected', String(active));
    }
    const active = buttons.find(button => button.dataset.tab === host[key]);
    const track = active?.closest('.tabs');
    if (!track?.clientWidth) return;
    // Reveal horizontally without moving the page during ordinary hass updates.
    const point = active.getBoundingClientRect(), bounds = track.getBoundingClientRect();
    if (point.left < bounds.left) track.scrollLeft -= bounds.left - point.left;
    else if (point.right > bounds.right) track.scrollLeft += point.right - bounds.right;
  };
  const originalSet = Card.prototype.setConfig;
  Card.prototype.setConfig = function(config = {}) {
    const layout = validate(config);
    const previous = this._optionsConfigV5;
    const changed = previous ? previous.default_tab !== config.default_tab : config.default_tab !== undefined;
    this._optionsConfigV5 = { ...config }; this._layoutV41 = layout;
    if (previous && (variant(previous) !== variant(config) || JSON.stringify(previous.tap_target) !== JSON.stringify(config.tap_target) || previous.entity !== config.entity)) {
      this._optionsExpandedV5 = false; this._domBuilt = false;
      this._analysisHostV53?.stop();
    }
    if (this._config) {
      this._config = {...this._config};
      for (const option of ['default_tab','tabs','compact','variant','tap_target','entity','show_help','show_support','chart_hours',...LAYOUT_KEYS]) if (!(option in config)) delete this._config[option];
    }
    if (changed || !visible(config).includes(this[key])) this[key] = config.default_tab || visible(config)[0];
    // The full card of a dialog starts on the small card's view (see openDialog).
    if (dialogSeed && config.variant === 'full') {
      const seed = viewSelection(this,dialogSeed); dialogSeed = null;
      if (seed.section) this._build1SectionV53 = seed.section;
      if (seed.selection) this._build1SelectionV53 = seed.selection;
      if (seed.group) this._build1GroupV53 = seed.group;
      if (seed.tab) this[key] = seed.tab;
      // 4.1.2: opened by the compact Send now; Build1 opens the send form once Reports can send.
      if (seed.send) this._build1SendOnOpenV412 = true;
    }
    // Existing integrations own their complete configuration and backend context.
    try {
      const result = originalSet.call(this, config);
      if (this._hass && (name === 'ha-energy-insights' || simple(this))) this._render();
      return result;
    } finally { this._syncDashboardPlacementV53(); }
  };
  // Sections grid from the shared module: button and tile 6×1 (min 3 columns), compact 12×auto;
  // legacy compact:true 6 columns, full 12 columns, exactly as in 4.0.
  Card.prototype.getGridOptions = function() { return LAYOUT.cardGridOptions(layoutOf(this),SPEC,{expanded:this._optionsExpandedV5 === true}); };
  const originalSize = Card.prototype.getCardSize;
  Card.prototype.getCardSize = function() { return simple(this) ? LAYOUT.cardSize(layoutOf(this),SPEC) : variant(this._config || {}) === 'legacy' && !this._optionsExpandedV5 ? 3 : originalSize?.call(this) || 10; };
  const style = `:host{display:block;min-width:0;color-scheme:light;--bento-primary:var(--hat-primary-fill,var(--_hat-primary-fill,#2563eb));--bento-primary-hover:var(--hat-primary-fill,var(--_hat-primary-fill,#2563eb));--bento-on-primary:var(--hat-on-primary,var(--_hat-on-primary,#fff));--bento-text-muted:var(--hat-text-2,var(--secondary-text-color,#4b5563));--energy-value-blue:var(--hat-text,var(--primary-text-color,#111827));--energy-value-amber:var(--hat-warn-text,var(--_hat-warn-readout,#9a5b05));--energy-value-green:var(--hat-good-text,var(--_hat-good-text,#15803d));--energy-value-red:var(--hat-crit-text,var(--_hat-crit-text,#b91c1c));--energy-value-neutral:var(--hat-text-2,var(--secondary-text-color,#4b5563));--energy-value-purple:var(--hat-d2,var(--_hat-d2,#6250d6));--energy-success-button:var(--hat-primary-fill,var(--_hat-primary-fill,#2563eb));--energy-kpi-tone:var(--hat-chip,var(--secondary-background-color,#f3f4f6));--energy-kpi-tone-alt:var(--energy-kpi-tone)}
:host(.bento-dark){color-scheme:dark}
.stat,.stat-card{background:var(--energy-kpi-tone)}.stat:nth-child(even),.stat-card:nth-child(even){background:var(--energy-kpi-tone-alt)}
.btn-primary,button.btn-primary{color:var(--bento-on-primary)}
.ht-tariff-v3 [data-status=success]{color:var(--energy-value-green)}.ht-tariff-v3 [data-status=error]{color:var(--energy-value-red)}.ht-tariff-v3 [data-status=partial],.ht-tariff-v3 [data-status=unconfirmed]{color:var(--energy-value-amber)}
 [data-energy-options-help], [data-energy-compact]{box-sizing:border-box;padding:16px;color:var(--primary-text-color,#202124);background:var(--card-background-color,#fff);border-radius:12px;font-size:14px;overflow-wrap:break-word} [data-energy-options-help] summary, [data-energy-expand]{min-height:44px;box-sizing:border-box;padding:12px;cursor:pointer} [data-energy-compact] dl{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin:12px 0} [data-energy-compact] dt{font-size:13px;color:var(--secondary-text-color,#50545b)} [data-energy-compact] dd{margin:0 0 12px;font-weight:600;font-size:18px} [data-energy-expand]{color:var(--primary-text-color,#202124);background:var(--secondary-background-color,#eee);border:1px solid var(--divider-color,#888);border-radius:8px;font:inherit} [data-energy-options-help] summary:focus-visible,[data-energy-expand]:focus-visible{outline:3px solid var(--primary-color,#1565c0);outline-offset:2px}
.optimizer-heading>[data-energy-options-help].energy-options-help-optimizer{flex:0 0 auto;padding:0;background:transparent;border-radius:0}
.optimizer-heading>[data-energy-options-help].energy-options-help-optimizer[open]{flex:1 1 100%;width:100%}
.optimizer-heading>[data-energy-options-help].energy-options-help-optimizer>summary{min-height:44px;padding:12px 8px;font-size:14px}
.optimizer-heading>[data-energy-options-help].energy-options-help-optimizer[open]>p{margin:0 0 8px}`;
  const simpleStyle = `:host{display:block;min-width:0;container-type:inline-size;container-name:energy-simple-card;--energy-simple-cheap:var(--hat-zone-cheap,var(--_hat-zone-cheap,#1baf7a));--energy-simple-expensive:var(--hat-zone-exp,var(--_hat-zone-exp,#2a78d6))}
:host(.bento-dark){--energy-simple-cheap:var(--hat-zone-cheap,#199e70);--energy-simple-expensive:var(--hat-zone-exp,#3987e5)}
[data-energy-simple]{box-sizing:border-box;display:grid;gap:8px;min-width:0;color:var(--primary-text-color);font-size:14px;cursor:pointer}
[data-energy-simple] h2,[data-energy-simple] p{margin:0} [data-energy-simple] h2{font-size:16px;line-height:22px;font-weight:600;min-width:0} [data-energy-name]{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
[data-energy-simple] ha-icon{display:flex;align-items:center;justify-content:center;flex:none;width:36px;height:36px;border-radius:50%;--mdc-icon-size:20px;color:var(--primary-color);background:color-mix(in srgb,currentColor 14%,transparent)}
[data-energy-heading]{display:flex;align-items:center;gap:12px;min-width:0} [data-energy-heading-text]{flex:1;min-width:0}
[data-energy-primary-label]{font-size:12px;line-height:16px;color:var(--secondary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
[data-energy-primary]{font-size:28px;line-height:34px;font-weight:600;letter-spacing:-.01em;font-variant-numeric:tabular-nums} [data-energy-unit]{font-size:14px;line-height:20px;font-weight:400;letter-spacing:normal;color:var(--secondary-text-color)}
[data-energy-simple] button,[data-energy-back]{min-height:44px;min-width:44px;padding:8px 12px;border:1px solid var(--divider-color);border-radius:var(--ha-card-border-radius,12px);background:var(--secondary-background-color);color:var(--primary-text-color);font:inherit;font-size:14px;cursor:pointer;max-width:100%;overflow-wrap:break-word;hyphens:manual}
[data-energy-simple]:focus-visible,[data-energy-simple] button:focus-visible,[data-energy-back]:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
[data-energy-state-short]{display:none}
[data-energy-simple=compact]{padding:12px 16px 16px;max-height:248px;overflow:hidden} [data-energy-values]{display:flex;align-items:baseline;gap:8px;min-width:0} [data-energy-cost]{font-size:20px;line-height:26px;font-weight:600;font-variant-numeric:tabular-nums} [data-energy-comparison]{margin-inline-start:auto;max-width:46%;font-size:12px;line-height:16px;text-align:end;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;color:var(--secondary-text-color)}
[data-energy-report-status] [data-energy-cost]{font-size:12px;line-height:16px;font-weight:400} [data-energy-report-status] [data-energy-comparison]{margin:0;max-width:none;text-align:start} [data-energy-secondary]{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:12px;line-height:16px} [data-energy-zone-wrapper] p{font-size:12px;line-height:16px;margin:0 0 4px}
[data-energy-zonebar]{position:relative;height:28px;overflow:hidden;border:1px solid var(--divider-color);border-radius:4px;background:var(--disabled-color,var(--secondary-background-color))} [data-energy-zonebar] span{position:absolute;bottom:0;box-sizing:border-box;border-inline-end:1px solid var(--ha-card-background,var(--card-background-color))}[data-energy-measurement=unknown]{height:100%;background:transparent!important;border:1px dashed var(--secondary-text-color)}[data-energy-zone-axis]{display:flex;justify-content:space-between;font-size:12px;line-height:16px;color:var(--secondary-text-color)} [data-energy-zone=cheap]{background:var(--energy-simple-cheap)} [data-energy-zone=expensive]{background:var(--energy-simple-expensive)} [data-energy-zone=mixed]{background:var(--info-color,var(--primary-color))} [data-energy-zone=unknown]{background:var(--disabled-color,var(--secondary-background-color))}
[data-energy-zone-legend]{display:flex;gap:12px;flex-wrap:wrap;color:var(--secondary-text-color);font-size:12px;line-height:16px} [data-energy-zone-legend] span:before{content:'';display:inline-block;width:8px;height:8px;margin-inline-end:4px;background:var(--disabled-color)} [data-energy-zone-legend] [data-zone=cheap]:before{background:var(--energy-simple-cheap)} [data-energy-zone-legend] [data-zone=expensive]:before{background:var(--energy-simple-expensive)}
[data-energy-missing-entity]{grid-column:1/-1;margin:0;padding:4px 8px;border-inline-start:4px solid var(--warning-color,#b45309);font-size:12px;line-height:16px;overflow-wrap:break-word}`;
  // 4.1.2: a configured entity that no longer exists (renamed or removed) is named on
  // the card instead of leaving a card that does nothing. Administrators read how to
  // choose a new one, household members whom to ask. Only the card's own YAML is read.
  const ENTITY_REF = /^[a-z0-9_]+\.[a-z0-9_]+$/;
  const entityRefs = host => {
    const config = host._optionsConfigV5 || {}, out = [];
    const add = (key, id) => { if (typeof id === 'string' && ENTITY_REF.test(id) && !out.some(ref => ref.id === id)) out.push({key,id}); };
    add('entity',config.entity); add('tap_entity',config.tap_entity);
    if (name === 'ha-energy-optimizer') add('power_entity',config.power_entity);
    for (const action of ['tap_target','hold_action','double_tap_action'])
      if (config[action] && typeof config[action] === 'object' && !Array.isArray(config[action])) add(action,config[action].entity);
    return out;
  };
  const missingEntities = (host, hass = host._hass) => {
    const states = hass?.states;
    if (!states || typeof states !== 'object') return [];
    let loaded = false; for (const _ in states) { loaded = true; break; }
    return loaded ? entityRefs(host).filter(ref => !Object.hasOwn(states,ref.id)) : [];
  };
  // The field names the editor uses, so the notice points to a field and not to a YAML key.
  const refLabel = (host, key) => key === 'power_entity' ? t(host,'live power sensor','czujnik mocy chwilowej')
    : key === 'entity' ? t(host,'entity for details','encja do szczegółów')
      : (text => text.charAt(0).toLowerCase() + text.slice(1))(LAYOUT.editorLabels(pl(host) ? 'pl' : 'en')[key] || key);
  const missingText = (host, missing) => {
    const label = missing.length > 1 ? t(host,'Entities not found','Nie znaleziono encji') : t(host,'Entity not found','Nie znaleziono encji');
    const list = missing.map(ref => `${ref.id} (${refLabel(host,ref.key)})`).join(', ');
    const help = host._hass?.user?.is_admin === true
      ? t(host,'Edit this card and choose an existing entity in the visual editor, or correct the entity in the card YAML.','Edytuj tę kartę i wybierz istniejącą encję w edytorze wizualnym albo popraw encję w kodzie YAML karty.')
      : t(host,'Ask an administrator to update this card.','Poproś administratora o aktualizację tej karty.');
    return {short:label,long:`${label}: ${list}. ${missing.length > 1 ? t(host,'They may have been renamed or removed.','Mogły zostać przemianowane lub usunięte.') : t(host,'It may have been renamed or removed.','Mogła zostać przemianowana lub usunięta.')} ${help}`};
  };
  const missingStyle = 'margin:0 0 8px;padding:8px 12px;border-inline-start:4px solid var(--warning-color,#b45309);border-radius:8px;background:var(--secondary-background-color,#f3f4f6);color:var(--primary-text-color,#111827);font-size:14px;line-height:20px;overflow-wrap:break-word';
  // Full cards: one notice above the card, kept across the card's own redraws.
  const syncMissingEntity = host => {
    const root = host.shadowRoot;
    if (!root) return;
    const missing = simple(host) ? [] : missingEntities(host);
    let note = [...root.children].find(node => node.hasAttribute('data-energy-missing-entity'));
    if (!missing.length) { note?.remove(); return; }
    if (!note) { note = document.createElement('div'); note.dataset.energyMissingEntity = ''; note.setAttribute('role','status'); note.style.cssText = missingStyle; }
    if (root.firstChild !== note) root.prepend(note);
    const text = missingText(host,missing).long;
    if (note.textContent !== text) note.textContent = text;
  };
  const canOpen = (host, which = 'tap') => {
    if (!host.isConnected || host.preview === true || host._hass?.user?.is_active === false || !simple(host)) return false;
    const guard = host._getTariffHostV3().guard, token = guard.snapshot();
    const action = LAYOUT.tapAction(layoutOf(host),which);
    return guard.available(token) && guard.current(token) && action.kind !== 'none' && (action.kind !== 'more-info' || !!host._hass?.states?.[action.entityId]);
  };
  // Dialog title: the small card's name, then its title, then the size's own name.
  const dialogTitle = host => {
    const layout = layoutOf(host), config = host._optionsConfigV5 || {};
    if (typeof layout.name === 'string' && layout.name) return layout.name;
    if ((typeof config.title === 'string' && config.title) || typeof config.title === 'number') return String(config.title);
    return email ? t(host,'Energy report','Raport energii') : variant(host._config || {}) === 'compact' ? t(host,'Energy today','Energia dziś') : t(host,'Energy','Energia');
  };
  // 4.1.1: button, tile and compact open the full card in the shared dialog; the
  // small card never grows in place. What is chosen there carries back on close.
  // 4.1.2: an intent ({section:'reports',send:true}) opens the window on a given view.
  const openDialog = (host, opener, intent = null) => {
    if (host._fullDialogV41?.isConnected) return;
    dialogSeed = viewSelection(host,{...viewOf(host),...(intent || {})});
    let dialog;
    try {
      dialog = LAYOUT.openFullCardDialog(host,name,LAYOUT.fullConfigFor(host._optionsConfigV5 || {}),
        {hass:host._hass,title:dialogTitle(host),language:host._hass?.language,opener:opener || host.shadowRoot?.querySelector('[data-hat-open],[data-energy-open]') || undefined});
    } finally { dialogSeed = null; }
    host._fullDialogV41 = dialog;
    dialog.addEventListener('closed', () => {
      if (host._fullDialogV41 === dialog) host._fullDialogV41 = null;
      const child = dialog.card;
      if (!child) return;
      const view = viewSelection(host,viewOf(child));
      if (view.section) host._build1SectionV53 = view.section;
      if (view.selection) host._build1SelectionV53 = view.selection;
      if (view.group) host._build1GroupV53 = view.group;
      if (view.tab) host[key] = view.tab;
      // The small card may have been rebuilt while the dialog was open.
      if (host.isConnected && !host.shadowRoot?.activeElement) host.shadowRoot?.querySelector('[data-hat-open],[data-energy-open]')?.focus({preventScroll:true});
    }, {once:true});
  };
  const open = (host, which = 'tap', opener = null) => {
    if (!canOpen(host,which)) return;
    const config = host._config || {}, action = LAYOUT.tapAction(layoutOf(host),which);
    if (which === 'tap' && config.tap_target === 'energy') {
      // Fixed HA route only: configuration cannot supply a URL.
      history.pushState(null, '', '/energy'); window.dispatchEvent(new CustomEvent('location-changed')); return;
    }
    if (action.kind === 'more-info') {
      if (host._hass?.states?.[action.entityId]) host.dispatchEvent(new CustomEvent('hass-more-info', {detail:{entityId:action.entityId},bubbles:true,composed:true}));
      return;
    }
    if (action.kind === 'navigate') { LAYOUT.fireTapAction(host,action,null); return; }
    openDialog(host,opener);
  };
  // Reuse one real controller across context changes and remounts: disconnect()
  // clears authority/cache while its occupied raw request survives until settlement.
  const summaryFor = host => host._simpleSummaryV95 ||= (() => {
    let identity = null, needsRead = true, scheduled = false;
    const active = () => host.isConnected && simple(host) && variant(host._config || {}) === 'compact';
    const context = () => { const h = host._hass; return [h?.connection,h?.user?.id,h?.user?.is_active,h?.user?.is_admin,h?.user?.is_owner,JSON.stringify(h?.user?.groups || []),JSON.stringify(h?.user?.group_ids || []),h?.connected,h?.config?.time_zone,h?.connection?.connected,h?.callWS]; };
    const same = (a,b) => a && b && a.every((value,index) => value === b[index]);
    const paint = () => {
      if (scheduled) return;
      scheduled = true; queueMicrotask(() => { scheduled = false; if (active()) host._render(); });
    };
    const binding = host._getTariffHostV3().summary({onChange:paint,onInvalidate:() => { needsRead = true; paint(); }});
    const stop = () => { identity = null; needsRead = true; binding.stop(); };
    const state = () => {
      const next = context();
      if (!same(identity,next)) { binding.stop(); identity = next; needsRead = true; }
      // observe() masks unacknowledged data and immediately revokes stale snapshots.
      const current = binding.observe();
      if (active() && needsRead) {
        needsRead = false;
        void binding.read({period:'day',comparison:'previous'}).then(paint);
      }
      return current;
    };
    return {state,stop};
  })();
  const tileFor = host => host._simpleTileV95 ||= (() => {
    const tariff = host._getTariffHostV3();
    let attemptedEpoch = null, unsubscribe = null, timer = null;
    const active = () => host.isConnected && simple(host) && ['tile','button'].includes(variant(host._config || {}));
    const paint = () => {
      // Run after the raw guard and tariff load promise both settle.
      if (timer !== null) return;
      timer = setTimeout(() => { timer = null; if (active()) host._render(); },0);
    };
    const stop = () => { unsubscribe?.(); unsubscribe = null; clearTimeout(timer); timer = null; attemptedEpoch = null; };
    const state = () => {
      if (!unsubscribe) unsubscribe = tariff.guard.subscribeWire(paint);
      const token = tariff.guard.snapshot();
      if (active() && !Object.hasOwn(host._config || {},'tariff_profile') && tariff.guard.available(token) &&
          host._sharedTariffReadStatus !== 'success' && attemptedEpoch !== token.epoch && !tariff.guard.occupied()) {
        attemptedEpoch = token.epoch;
        // This is the existing bounded shared-tariff read, independent of the
        // analysis subscription/permission. Never load SMTP or schedule settings.
        void tariff.load().then(paint);
      }
      return tariff.backend.snapshot();
    };
    return {state,stop};
  })();
  // The backend aligns unfinished current calendar days to the previous local
  // cutoff. A ready full previous-day total is not proof of this comparison.
  const elapsedComparison = analysis => {
    const p = analysis?.period, c = analysis?.comparisons?.previous, b = c?.baseline_periods?.length === 1 ? c.baseline_periods[0] : null;
    const stamp = value => typeof value === 'string' ? Date.parse(value) : NaN;
    const day = value => typeof value === 'string' ? value.slice(0,10) : '';
    const clock = value => typeof value === 'string' ? value.slice(11,19) : '';
    const ready = row => row?.status === 'ready' && row.reason === null && row.partial === true && row.calendar_clamped === false &&
      Array.isArray(row.clamps) && row.clamps.length === 0 && row.recorder_hour_aligned === true &&
      stamp(row.start) === stamp(row.local_start) && stamp(row.end) === stamp(row.local_end) &&
      stamp(row.calendar_end) === stamp(row.calendar_local_end) && stamp(row.start) < stamp(row.end) && stamp(row.end) < stamp(row.calendar_end) &&
      clock(row.local_start) === '00:00:00' && day(row.local_start) === day(row.local_end);
    if (p?.kind !== 'day' || !ready(p) || !ready(b) || p.timezone !== b.timezone || p.timezone !== analysis.context?.measurement_timezone ||
        c?.status !== 'ready' || c.reason !== null || c.comparison_scope !== 'calendar_totals' ||
        c.chart?.status !== 'ready' || c.chart.reconciles_comparison_energy !== true ||
        clock(p.local_end) !== clock(b.local_end) || p.end_fold !== b.end_fold ||
        ![0,1].includes(p.end_fold) || ![0,1].includes(b.end_fold) ||
        !((typeof c.percent === 'number' || typeof c.percent === 'string' && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(c.percent)) && Number.isFinite(Number(c.percent)))) return null;
    const prior = new Date(stamp(day(p.local_start) + 'T00:00:00Z') - 86400000);
    if (!Number.isFinite(prior.getTime()) || prior.toISOString().slice(0,10) !== day(b.local_start)) return null;
    try {
      const parts = new Intl.DateTimeFormat('en',{timeZone:p.timezone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(analysis.generated_at));
      const fields = Object.fromEntries(parts.map(part => [part.type,part.value]));
      if (`${fields.year}-${fields.month}-${fields.day}` !== day(p.local_start)) return null;
    } catch (_) { return null; }
    return {percent:c.percent,cutoff:p.end,baseline:c.baseline_kwh};
  };
  const paintZoneBar = (bar, analysis, host, format) => {
    if (!bar) return;
    bar.replaceChildren();
    const unknown = t(host,'No data','Brak danych');
    const names = {cheap:t(host,'Cheap','Tania'),expensive:t(host,'Expensive','Droga'),mixed:t(host,'Mixed','Mieszana')};
    const p = analysis?.period, chart = analysis?.chart, window = analysis?.period_summary?.window;
    const start = Date.parse(p?.start), end = Date.parse(p?.calendar_end), observed = Date.parse(p?.end);
    const rows = chart?.bins;
    const note = t(host,'Measured day energy with tariff zones; missing measurements are not zero.','Zmierzona energia doby w strefach taryfy; brak pomiaru nie oznacza zera.');
    const descriptions = [];
    bar.setAttribute('aria-label',`${note} ${unknown}`);
    // Position/width are time geometry only. Never sum bins, quantities or costs.
    if (p?.kind !== 'day' || !Number.isFinite(start) || !Number.isFinite(end) || end <= start || end-start > 48*3600000 ||
        !Number.isFinite(observed) || observed > end || window?.start !== p.start || window?.end !== p.end || window?.timezone !== p.timezone ||
        chart?.timezone !== p.timezone || chart?.status !== 'ready' || chart.coverage_kind !== 'complete_household_hours' || chart.fixed_fee_scope !== 'household_period_only' ||
        !Array.isArray(rows) || rows.length > 48) return;
    const measured = row => row.complete === true && row.expected_seconds === (row.to-row.from)/1000 && row.measured_seconds === row.expected_seconds &&
      (typeof row.kwh === 'number' || typeof row.kwh === 'string' && row.kwh.trim() !== '') && Number.isFinite(Number(row.kwh)) && Number(row.kwh) >= 0 && String(row.recorded_kwh) === String(row.kwh);
    const comparison=analysis.comparisons?.previous,baseline=comparison?.baseline_analysis;
    const previousRows=comparison?.status==='ready' && comparison.reason===null && comparison.comparison_scope==='calendar_totals' &&
      baseline?.schema===2 && baseline.period?.kind==='day' && baseline.period.timezone===p.timezone &&
      baseline.chart?.status==='ready' && baseline.chart.timezone===p.timezone && baseline.chart.coverage_kind==='complete_household_hours' &&
      baseline.chart.fixed_fee_scope==='household_period_only' && Array.isArray(baseline.chart.bins) && baseline.chart.bins.length<=48 ? baseline.chart.bins : [];
    // Geometry shares the largest proven measured hour today/yesterday; no quantities or costs are recomputed.
    const maximum = Math.max(0,...[...rows,...previousRows].filter(measured).map(row=>Number(row.kwh)));
    let last = start;
    for (const row of rows) {
      if (!Number.isFinite(row.from) || !Number.isFinite(row.to) || row.to <= row.from || row.from < last || row.from < start || row.to > observed ||
          Date.parse(row.start) !== row.from || Date.parse(row.end) !== row.to) { bar.replaceChildren(); bar.setAttribute('aria-label',`${note} ${unknown}`); return; }
      last = row.to;
      const z = row.zone_breakdown, zone = z?.zones?.length === 1 ? z.zones[0] : null;
      const rates = (analysis.rates || []).filter(rate => rate.version_id === zone?.version_id);
      const definitions = rates.length === 1 ? (rates[0].profile?.zones || []).filter(item => item.id === zone?.zone_id) : [];
      const classification = definitions.length === 1 ? definitions[0].classification : null;
      const proven = row.complete === true && row.expected_seconds === (row.to-row.from)/1000 && row.measured_seconds === row.expected_seconds &&
        row.currency === analysis.totals?.currency && row.price_basis === analysis.totals?.price_basis && row.kwh !== null && row.kwh !== undefined &&
        z?.status === 'ready' && z.reason === null && z.scope === 'complete_household_hours' && z.fixed_fee_scope === 'household_period_only' &&
        z.reconciles_recorded_kwh === true && z.reconciles_known_costs === true && zone?.complete === true && zone.measured_seconds === row.measured_seconds &&
        z.currency === row.currency && z.price_basis === row.price_basis && String(zone.kwh) === String(row.kwh) && String(row.recorded_kwh) === String(row.kwh) &&
        String(zone.recorded_kwh) === String(row.kwh) && Object.hasOwn(names,classification);
      const known = measured(row);
      const label = proven ? names[classification] : unknown;
      const description = `${format.pointLabel(row.start)}–${format.pointLabel(row.end)}: ${known ? format.number(row.kwh,{minimumFractionDigits:1,maximumFractionDigits:1}) + ' kWh' : unknown} · ${label}`;
      const segment = document.createElement('span');
      segment.dataset.energyZone = proven ? classification : 'unknown';
      segment.dataset.energyMeasurement = known ? 'ready' : 'unknown';
      if (known) segment.style.height = `${maximum > 0 ? 100*Number(row.kwh)/maximum : 0}%`;
      segment.style.left = `${100*(row.from-start)/(end-start)}%`;
      segment.style.width = `${100*(row.to-row.from)/(end-start)}%`;
      segment.title = description; segment.setAttribute('aria-hidden','true');
      bar.append(segment); descriptions.push(description);
    }
    bar.setAttribute('aria-label',[note,...descriptions,observed < end ? t(host,'Remaining time: no data','Pozostały czas: brak danych') : ''].filter(Boolean).join(' '));
  };
  const compactActionsStyle = '[data-energy-simple=compact] [data-energy-actions]{grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap}[data-energy-simple=compact] [data-energy-actions] button{flex:1 1 120px;min-width:0}'
    // A greyed action looks unavailable; its reason is in the title.
    + '[data-energy-simple] [data-energy-actions] button:disabled{opacity:.5;cursor:not-allowed}';
  // 4.1.2: the compact Energy Email card keeps one height for every role and width:
  // each line is one line (the full text is in its title), the two actions never wrap.
  const reportStatusStyle = '[data-energy-report-status][data-energy-simple=compact] [data-energy-primary]{font-size:14px;line-height:20px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '[data-energy-report-status] [data-energy-secondary]{display:grid;grid-template-columns:minmax(0,1fr);gap:4px}'
    + '[data-energy-report-status] [data-energy-secondary]>span{display:block;min-height:16px;margin:0;max-width:none;text-align:start;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;-webkit-line-clamp:unset}'
    + '[data-energy-report-status][data-energy-simple=compact] [data-energy-actions]{flex-wrap:nowrap}'
    + '[data-energy-report-status][data-energy-simple=compact] [data-energy-actions] button{flex:1 1 0;min-width:44px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}';
  const narrowSimpleStyle = `@container energy-simple-card (max-width:279px){
    [data-energy-state-long]{display:none} [data-energy-state-short]{display:inline}
  }
  @container energy-simple-card (max-width:320px){
    [data-energy-values]{flex-wrap:wrap} [data-energy-comparison]{max-width:100%;flex-basis:100%;text-align:start;margin-inline-start:0}
    [data-energy-report-status][data-energy-simple=compact]{padding-inline:6px}
    [data-energy-report-status] [data-energy-actions] button{padding-inline:4px}
  }`;

  const narrowEnergyStyle = `
  [data-energy-simple=compact]:not([data-energy-report-status]){overflow:auto;scrollbar-width:thin}
  [data-energy-simple=compact]:not([data-energy-report-status]) [data-energy-values]{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:4px 8px;align-items:baseline}
  [data-energy-simple=compact]:not([data-energy-report-status]) [data-energy-comparison]{grid-column:1/-1;display:block;max-width:none;margin:0;text-align:start;-webkit-line-clamp:unset;overflow:visible;overflow-wrap:break-word}
  [data-energy-simple=compact]:not([data-energy-report-status]) [data-energy-zone-axis]{position:relative;min-height:16px}
  [data-energy-simple=compact]:not([data-energy-report-status]) [data-energy-zone-axis] span{position:absolute;white-space:nowrap;line-height:16px}
  @container energy-simple-card (max-width:279px){
    [data-energy-simple=compact]:not([data-energy-report-status]){padding:8px;gap:4px}
    [data-energy-simple=compact]:not([data-energy-report-status]) [data-energy-heading]{gap:8px;align-items:flex-start}
    [data-energy-simple=compact]:not([data-energy-report-status]) ha-icon{width:28px;height:28px;--mdc-icon-size:18px}
    [data-energy-simple=compact]:not([data-energy-report-status]) h2{font-size:14px;line-height:18px}
    [data-energy-simple=compact]:not([data-energy-report-status]) [data-energy-name],
    [data-energy-simple=compact]:not([data-energy-report-status]) [data-energy-primary-label]{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:break-word}
    [data-energy-simple=compact]:not([data-energy-report-status]) [data-energy-values]{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:4px 8px;align-items:baseline}
    [data-energy-simple=compact]:not([data-energy-report-status]) [data-energy-primary]{font-size:18px;line-height:22px;min-width:0;overflow-wrap:break-word}
    [data-energy-simple=compact]:not([data-energy-report-status]) [data-energy-cost]{font-size:16px;line-height:22px;min-width:0;text-align:end;overflow-wrap:break-word}
    [data-energy-simple=compact]:not([data-energy-report-status]) [data-energy-unit]{font-size:12px;line-height:16px;white-space:nowrap}
    [data-energy-simple=compact]:not([data-energy-report-status]) [data-energy-comparison]{grid-column:1/-1;display:block;max-width:none;margin:0;text-align:start;-webkit-line-clamp:unset;overflow:visible;overflow-wrap:break-word}
    [data-energy-simple=compact]:not([data-energy-report-status]) [data-energy-zonebar]{height:20px}
    [data-energy-simple=compact]:not([data-energy-report-status]) [data-energy-zone-legend]{gap:0 8px}
    [data-energy-simple=compact]:not([data-energy-report-status]) [data-energy-zone-legend] span{white-space:nowrap}
  }`;

  const emailStatusFor = host => host._emailStatusV100 ||= (() => {
    let scheduled = false;
    const active = () => name === 'ha-energy-email' && host.isConnected && host.preview !== true && simple(host);
    return host._getTariffHostV3().reportStatus({isActive:active,wantsExecute:() => active() && variant(host._config || {}) === 'compact' && visible(host._config || {}).includes('send') && host._hass?.user?.is_admin === true,onChange:() => {
      if (scheduled) return;
      scheduled = true; queueMicrotask(() => { scheduled = false; if (active()) host._render(); });
    }});
  })();
  // 4.1.2: Send now opens the full card in the shared window, on Reports with its
  // send form, like every other compact action; the compact card no longer turns
  // into the send form in place. The window's form owns channel, recipients and the
  // final confirmation; nothing is sent from here.
  const openCompactSend = async (host, opener) => {
    if (name !== 'ha-energy-email' || host.preview === true || !host.isConnected || !simple(host) || variant(host._config || {}) !== 'compact' || !visible(host._config || {}).includes('send') || host._hass?.user?.is_admin !== true) return;
    if (host._compactSendPendingV412 || host._fullDialogV41?.isConnected) return;
    const guard = host._getTariffHostV3().guard, token = guard.snapshot();
    const config = JSON.stringify(host._optionsConfigV5);
    if (!guard.current(token,true) || guard.occupied()) return;
    host._compactSendPendingV412 = true;
    let permitted = false;
    try { permitted = await emailStatusFor(host).authorizeExecute(); } finally { host._compactSendPendingV412 = false; }
    if (!host.isConnected || host.preview === true || host._hass?.user?.is_admin !== true || !simple(host) || variant(host._config || {}) !== 'compact' || !visible(host._config || {}).includes('send') || JSON.stringify(host._optionsConfigV5) !== config || !guard.current(token,true)) return;
    if (!permitted) { host.shadowRoot.querySelector('[data-energy-open]')?.focus({preventScroll:true}); return; }
    openDialog(host,opener,{section:'reports',send:true});
  };
  // Compact surface (button and tile are drawn by the shared module, see renderButton).
  const renderSimple = host => {
    const root = host.shadowRoot, config = host._config || {}, mode = variant(config);
    const unknown = t(host,'No data','Brak danych'), email = name === 'ha-energy-email';
    const summary = !email && mode === 'compact' ? summaryFor(host).state() : null;
    const analysis = summary?.status === 'ready' ? summary.snapshot : null;
    const format = createFormatUi.forHass(host._hass);
    const reportState = email ? emailStatusFor(host).state() : null;
    const report = reportState?.status === 'ready' ? reportState.snapshot : null;
    const quiet = email && reportState?.status === 'not_permitted';
    const nextReport = quiet ? t(host,'Reports are for the administrator','Raporty dostępne dla administratora') : report?.schedule_state === 'enabled' && report.next_report_at ? format.dateTime(report.next_report_at) || unknown : unknown;
    const attempt = report?.history_state === 'ready' ? report.last_attempt : null;
    const lastAttempt = attempt ? format.dateTime(attempt.timestamp) || unknown : unknown;
    const outcomes = {
      accepted_by_smtp:t(host,'Mail server accepted; delivery unconfirmed','Serwer poczty przyjął; doręczenie niepotwierdzone'),
      preparation_failed:t(host,'Preparation failed','Przygotowanie nieudane'),authentication_failed:t(host,'Authentication failed','Uwierzytelnienie nieudane'),
      recipients_refused:t(host,'Recipients refused','Odbiorcy odrzuceni'),partial_acceptance:t(host,'Accepted for some recipients only','Przyjęte tylko dla części odbiorców'),
      tls_failed:t(host,'Secure connection failed','Błąd bezpiecznego połączenia'),transport_outcome_unknown:t(host,'Transport outcome unknown','Wynik transportu nieznany'),
      send_failed:t(host,'Attempt failed','Próba nieudana'),cancelled_outcome_unknown:t(host,'Cancelled; outcome unknown','Anulowano; wynik nieznany'),outcome_unknown:unknown
    };
    const result = attempt ? outcomes[attempt.outcome] || unknown : unknown;
    const recipients = attempt?.recipient_count !== null && attempt?.recipient_count !== undefined ? format.number(attempt.recipient_count) : unknown;
    const numeric = value => (typeof value === 'number' || typeof value === 'string' && value.trim() !== '') && Number.isFinite(Number(value));
    const total = analysis?.totals, elapsed = elapsedComparison(analysis);
    // Display bounds preserve a nonzero producer reading that rounds below the visible unit.
    const brief = (value,places) => {
      const options={minimumFractionDigits:places,maximumFractionDigits:places},shown=format.number(value,options),raw=String(value).trim();
      return /[1-9]/.test(raw.split(/[eE]/)[0]) && shown.replace(/^[-+−]/,'')===format.number('0',options)
        ? (raw.startsWith('-')?'>−':'<')+format.number('0.'+'0'.repeat(places-1)+'1',options) : shown;
    };
    const energy = total?.measurement_complete !== false && numeric(total?.kwh) ? `${brief(total.kwh,1)} kWh` : unknown;
    const native = !analysis?.active_tariff_id && analysis?.native_pricing?.source === 'ha_energy' && analysis?.native_pricing?.schema === 1 ? analysis.native_pricing.period_cost : null;
    const nativeReady = native?.status === 'ready' && native.coverage?.complete === true && numeric(native.amount) && /^[A-Z]{3}$/.test(native.currency || '');
    const bookReady = total?.pricing_complete === true && numeric(total.usage_cost) && /^[A-Z]{3}$/.test(total.currency || '');
    const money = total?.pricing_complete === true && numeric(total.usage_cost) && /^[A-Z]{3}$/.test(total.currency || '')
      ? `${brief(total.usage_cost,2)} ${total.currency}` : nativeReady ? `${brief(native.amount,2)} ${native.currency}` : unknown;
    const difference = elapsed ? `${format.number(elapsed.percent,{maximumFractionDigits:1,signDisplay:'exceptZero'})}%` : unknown;
    const comparisonName = elapsed ? `${t(host,'vs yesterday through','vs wczoraj do')} ${format.clock(elapsed.cutoff)}` : t(host,'Yesterday at same hour','Wczoraj o tej samej godzinie');
    let section = root.querySelector(`[data-energy-simple="${mode}"]`);
    if (!section) {
      host._unbindButtonV41?.(); host._unbindButtonV41 = null; host._buttonHtmlV41 = null;
      host._analysisHostV53?.stop(); host._optionsResizeV5?.disconnect();
      host._featureAccessV53?.stop(); host._reportHostV53?.stop();
      host._timers?.forEach(timer => clearTimeout(timer)); host._timers?.clear(); host._renderScheduled = false;
      root.innerHTML = `<style>${host._getTariffHostV3().ui().css}${simpleStyle}${email ? compactActionsStyle + reportStatusStyle : ''}${narrowSimpleStyle}${narrowEnergyStyle}</style><ha-card data-energy-simple="${mode}" role="button" tabindex="0"${!email ? ' data-energy-open' : ''}><div data-energy-heading><ha-icon aria-hidden="true"></ha-icon><div data-energy-heading-text><h2><span data-energy-name></span></h2>${mode === 'compact' ? '<p data-energy-primary-label></p>' : '<div data-energy-primary role="status"></div>'}</div></div>${mode === 'compact' ? email ? '<div data-energy-primary role="status"></div><div data-energy-secondary><span data-energy-cost></span><span data-energy-comparison></span></div>' : '<div data-energy-values><div data-energy-primary role="status"></div><span data-energy-cost></span><span data-energy-comparison></span></div><div data-energy-zone-wrapper><p data-energy-zone-caption></p><div data-energy-zonebar role="img"></div><div data-energy-zone-axis></div><div data-energy-zone-legend></div></div>' : ''}${email ? mode === 'compact' ? '<div data-energy-actions><button type="button" data-energy-open></button></div>' : '<button type="button" data-energy-open></button>' : ''}</ha-card>`;
      section = root.querySelector('[data-energy-simple]');
      section.addEventListener('click', event => {
        if (event.target.closest?.('button,a,input,select,textarea')) return;
        open(host,'tap',section);
      });
      section.addEventListener('keydown', event => {
        if (event.target !== section || !['Enter',' '].includes(event.key)) return;
        event.preventDefault();
        if (!event.repeat) open(host,'tap',section);
      });
      const openButton = section.querySelector('[data-energy-open]');
      openButton?.addEventListener('click', () => open(host,'tap',openButton === section ? section : openButton));
      openButton?.addEventListener('keydown', event => {
        if (['Enter',' '].includes(event.key) && !event.repeat) { event.preventDefault(); event.currentTarget.click(); }
      });
    }
    if (email) section.dataset.energyReportStatus = '';
    const grant = reportState?.capabilities;
    // 4.1.2: every account sees the same two actions, so the compact card has one
    // height for every role. Send now is greyed with its reason where the account
    // cannot send (household members, or no send grant); no request is made for it.
    const showSend = email && mode === 'compact' && visible(config).includes('send') && host.preview !== true;
    let send = section.querySelector('[data-energy-send-now]');
    if (!showSend) send?.remove();
    else {
      if (!send) {
        send = document.createElement('button'); send.type = 'button'; send.dataset.energySendNow = '';
        send.addEventListener('click', () => { void openCompactSend(host,send); });
        send.addEventListener('keydown', event => { if (['Enter',' '].includes(event.key) && !event.repeat) { event.preventDefault(); event.currentTarget.click(); } });
        section.querySelector('[data-energy-actions]').append(send);
      }
      const admin = host._hass?.user?.is_admin === true, canSend = admin && grant?.visible === true && grant.execute === true;
      const reason = !admin ? t(host,'Sending reports is for the administrator.','Wysyłanie raportów jest dla administratora.') : t(host,'Sending is unavailable for this account.','Wysyłka jest niedostępna dla tego konta.');
      send.textContent = t(host,'Send now','Wyślij teraz');
      send.title = canSend ? t(host,'Opens the send form in a window; nothing is sent until you confirm there.','Otwiera formularz wysyłki w oknie; nic nie zostanie wysłane, dopóki go tam nie potwierdzisz.') : reason;
      send.setAttribute('aria-label',canSend ? t(host,'Send now — open the send form in a window','Wyślij teraz — otwórz formularz wysyłki w oknie') : `${t(host,'Send now','Wyślij teraz')} — ${reason}`);
      send.disabled = !canSend || reportState?.busy === true || host._getTariffHostV3().guard.occupied();
    }
    const icon = section.querySelector('ha-icon');
    icon.setAttribute('icon', email ? 'mdi:email-fast-outline' : 'mdi:lightning-bolt');
    icon.style.color = 'var(--primary-color)';
    const layout = layoutOf(host);
    if (layout.accent === 'theme') icon.style.color = 'var(--ha-tools-accent,var(--primary-color))';
    if (layout.icon) icon.setAttribute('icon',layout.icon);
    const surfaceName = layout.name ? layout.name : config.title && config.title !== title ? config.title : email ? t(host,'Energy report','Raport energii') : mode === 'compact' ? t(host,'Energy today','Energia dziś') : t(host,'Energy','Energia');
    section.querySelector('[data-energy-name]').textContent = surfaceName;
    section.querySelector('[data-energy-name]').title = surfaceName;
    const primary = section.querySelector('[data-energy-primary]');
    // Compact falls back to the entities the button reads when the analysis has no value.
    const facts = !email && mode === 'compact' && (energy === unknown || money === unknown) ? energyFacts(host,false) : null;
    const shownKwh = energy !== unknown ? total.kwh : facts?.kwh ?? null;
    const factCost = money === unknown && facts?.cost !== null && facts?.cost !== undefined ? facts : null;
    if (email) primary.textContent = nextReport;
    else {
      primary.replaceChildren(document.createTextNode(shownKwh !== null ? brief(shownKwh,1) + ' ' : unknown));
      if (shownKwh !== null) { const unit = document.createElement('span'); unit.dataset.energyUnit = ''; unit.textContent = 'kWh'; primary.append(unit); }
    }
    primary.title = email ? quiet ? nextReport : `${t(host,'Scheduled report','Zaplanowany raport')}: ${nextReport}` : primary.textContent;
    primary.setAttribute('aria-label',primary.title);
    if (mode === 'compact') {
      const primaryLabel=section.querySelector('[data-energy-primary-label]');
      const activeTariff=analysis?.active_tariff_id ? analysis.alternatives?.find(row=>row.tariff_id===analysis.active_tariff_id)?.tariff_name : null;
      const tariffLabel=typeof activeTariff==='string' && activeTariff.trim() ? activeTariff : unknown;
      primaryLabel.textContent = email ? t(host,'Scheduled report','Zaplanowany raport') : analysis?.period?.end ? `${t(host,'Through','Do')} ${format.clock(analysis.period.end) || unknown} · ${nativeReady?t(host,'Home Assistant Energy','Home Assistant Energy'):t(host,'Tariff','Taryfa')+' '+tariffLabel}` : unknown;
      primaryLabel.title=primaryLabel.textContent;
      section.querySelector('[data-energy-cost]').textContent = email ? quiet ? '' : `${t(host,'Last attempt','Ostatnia próba')}: ${lastAttempt}` : money;
      const costLine = section.querySelector('[data-energy-cost]');
      if (!email && money !== unknown) {
        const currency = bookReady ? total.currency : native.currency;
        costLine.replaceChildren(document.createTextNode(money.slice(0,-currency.length)));
        const unit = document.createElement('span'); unit.dataset.energyUnit = ''; unit.textContent = currency; costLine.append(unit);
      } else if (!email && factCost) {
        costLine.replaceChildren(document.createTextNode(`${brief(factCost.cost,2)} `));
        const unit = document.createElement('span'); unit.dataset.energyUnit = ''; unit.textContent = factCost.currency; costLine.append(unit);
      }
      costLine.title = !email && !bookReady && nativeReady ? `${t(host,'Cost recorded in HA','Koszt zapisany w HA')}: ${costLine.textContent}. ${t(host,'Source: Home Assistant Energy. Cost breakdown and fixed fees are unknown; this is not a complete bill.','Źródło: Home Assistant Energy. Rozbicie kosztu i opłaty stałe są nieznane; to nie jest pełny rachunek.')}` : email ? costLine.textContent : `${t(host,'Usage cost','Koszt zużycia')}: ${money}`;
      costLine.setAttribute('aria-label',costLine.title);
      section.querySelector('[data-energy-comparison]').textContent = email ? `${t(host,'Result','Wynik')}: ${result} · ${t(host,'Recipients of that attempt','Odbiorcy tej próby')}: ${recipients}` : elapsed ? `${difference} ${comparisonName}${numeric(elapsed.baseline) ? ` (${brief(elapsed.baseline,1)} kWh)` : ''}` : `${comparisonName}: ${difference}`;
      const caption = section.querySelector('[data-energy-zone-caption]');
      if (caption) caption.textContent = t(host,'Measured day energy','Zmierzona energia w ciągu dnia');
      paintZoneBar(section.querySelector('[data-energy-zonebar]'),analysis,host,format);
      const comparison = section.querySelector('[data-energy-comparison]');
      comparison.title = comparison.textContent;
      const axis = section.querySelector('[data-energy-zone-axis]');
      if (axis) {
        axis.replaceChildren();
        const start = Date.parse(analysis?.period?.start), end = Date.parse(analysis?.period?.calendar_end);
        if (Number.isFinite(start) && Number.isFinite(end) && end > start && end-start <= 48*3600000) {
          // Reuse the format layer's compact 24-hour axis notation. Full point
          // labels retain the user's 12/24-hour clock and DST offsets.
          const values=Array.from({length:Math.ceil((end-start)/3600000)},(_,index)=>new Date(start+index*3600000).toISOString());
          const ticks=format.chartTicks(values,'hour');
          const selected=[...new Set([0,Math.floor((ticks.length-1)/2),ticks.length-1])].map(index=>ticks[index]).filter(Boolean);
          axis.setAttribute('aria-label',t(host,'Hourly ticks (24-hour notation)','Godziny osi (zapis 24-godzinny)'));
          for(const tick of selected){
            const value=values[tick.index],instant=Date.parse(value),position=100*(instant-start)/(end-start);
            const point=document.createElement('span');point.textContent=tick.label;point.title=format.pointLabel(value)||unknown;
            point.style.left=`${position}%`;point.style.transform=position<=10?'translateX(0)':position>=90?'translateX(-100%)':'translateX(-50%)';
            axis.append(point);
          }
        }
      }
      const legend = section.querySelector('[data-energy-zone-legend]');
      if (legend) {
        legend.replaceChildren();
        for (const [zone,label] of [['cheap',t(host,'Cheap','Tania')],['expensive',t(host,'Expensive','Droga')],['unknown',unknown]]) {
          const item = document.createElement('span'); item.dataset.zone = zone; item.textContent = label; legend.append(item);
        }
      }
    }
    let note = section.querySelector('[data-energy-missing-entity]');
    const missing = missingEntities(host);
    if (!missing.length) note?.remove();
    else {
      if (!note) { note = document.createElement('p'); note.dataset.energyMissingEntity = ''; note.setAttribute('role','status'); section.querySelector('[data-energy-heading]').after(note); }
      const text = missingText(host,missing).long;
      if (note.textContent !== text) note.textContent = text;
    }
    surfaceOptions(section,layout);
    const available = canOpen(host);
    section.setAttribute('aria-disabled',String(!available));
    section.tabIndex = available ? 0 : -1;
    section.setAttribute('aria-label',[surfaceName,primary.title,section.querySelector('[data-energy-cost]')?.getAttribute('aria-label'),section.querySelector('[data-energy-comparison]')?.textContent].filter(Boolean).join('. '));
    const button = section.querySelector('[data-energy-open]');
    if (button) {
      button.textContent = t(host,'Open','Otwórz');
      button.setAttribute('aria-label',`${t(host,'Open','Otwórz')} ${surfaceName}`);
      button.disabled = !available;
    }
  };
  // 4.1.0 options on the compact surface (the tile is drawn by the shared module since 4.1.1). Defaults add no attributes.
  const appearanceStyle = `[data-energy-simple][data-energy-appearance=pill]{--ha-card-border-radius:var(--ha-tools-card-radius,999px)}
[data-energy-simple=compact][data-energy-appearance=pill]{--ha-card-border-radius:var(--ha-tools-card-radius,28px)}
[data-energy-simple][data-energy-appearance=flat]{--ha-card-background:var(--ha-tools-card-background,transparent);--ha-card-border-width:0;--ha-card-box-shadow:none;background:var(--ha-tools-card-background,transparent);border:var(--ha-tools-card-border,none);box-shadow:none}
[data-energy-hide~=icon] ha-icon{display:none}
[data-energy-hide~=name] h2{display:none} [data-energy-simple=compact][data-energy-hide~=state] [data-energy-primary-label]{display:none}`;
  const surfaceOptions = (section, layout) => {
    const set = (attribute, value) => { if (value) section.setAttribute(attribute,value); else if (section.hasAttribute(attribute)) section.removeAttribute(attribute); };
    set('data-energy-appearance',layout.appearance !== 'card' ? layout.appearance : '');
    set('data-energy-hide',[layout.show_icon === false && 'icon',layout.show_name === false && 'name',layout.show_state === false && 'state'].filter(Boolean).join(' '));
    // The style is added only for the new options or a width under the 4.0 minimum, so 4.0 YAML keeps its markup.
    const columns = (layout.grid_options || {}).columns;
    const needed = section.hasAttribute('data-energy-appearance') || section.hasAttribute('data-energy-hide') || (typeof columns === 'number' && columns < 6);
    const root = section.getRootNode?.();
    if (!root || typeof root.querySelector !== 'function') return;
    let style = root.querySelector('style[data-energy-appearance-style]');
    if (needed && !style) {
      style = document.createElement('style'); style.setAttribute('data-energy-appearance-style',''); style.textContent = appearanceStyle;
      section.before(style);
    } else if (!needed && style) style.remove();
  };
  // variant: button and (4.1.1) tile — the shared module's one-row surface with
  // Bubble Card's button metrics. A surface 140 px wide or less keeps only the
  // main value ("12,4 kWh", the report date), never a cut line.
  const buttonStyle = `:host{display:block;block-size:100%;min-width:0;font-family:var(--ha-font-family-body,var(--paper-font-body1_-_font-family,inherit))}
[data-energy-button]{block-size:100%}
.hat-l[data-variant=tile]{min-block-size:var(--hat-l-pill-h)}
@container (max-width:279px){.hat-l:is([data-variant=tile],[data-variant=button]) [data-energy-long]{display:none}}
@container (max-width:140px){.hat-l [data-energy-rest]{display:none}}`;
  const renderButton = host => {
    const root = host.shadowRoot;
    let mount = root.querySelector('[data-energy-button]');
    if (!mount) {
      host._analysisHostV53?.stop(); host._optionsResizeV5?.disconnect();
      host._featureAccessV53?.stop(); host._reportHostV53?.stop();
      host._timers?.forEach(timer => clearTimeout(timer)); host._timers?.clear(); host._renderScheduled = false;
      host._unbindButtonV41?.(); host._unbindButtonV41 = null;
      root.innerHTML = `<style>${LAYOUT.layoutCss}${buttonStyle}</style><div data-energy-button></div>`;
      mount = root.querySelector('[data-energy-button]'); host._buttonHtmlV41 = null;
    }
    const layout = layoutOf(host);
    let summary = null;
    try { summary = SPEC.summary(host._hass,layout,host); } catch (_) { summary = null; }
    const missing = missingEntities(host);
    if (missing.length) {
      // The value stays; the line says what is missing and the full text is spoken and in the title.
      const base = summary || {icon:email ? 'mdi:email-fast-outline' : 'mdi:lightning-bolt',name:title,value:t(host,'No data','Brak danych'),state:'idle'};
      const text = missingText(host,missing), shown = typeof layout.name === 'string' && layout.name ? layout.name : base.name;
      summary = {...base,secondary:text.short,state:'warn',spoken:[shown,typeof base.value === 'string' ? base.value : '',text.long].filter(Boolean).join('. ')};
    }
    let html = LAYOUT.renderSummary(layout,summary || {icon:email ? 'mdi:email-fast-outline' : 'mdi:lightning-bolt',name:title,value:t(host,'No data','Brak danych'),state:'idle'},escapeHtml);
    // The part a narrow surface drops sits in its own span: the cost after the
    // energy, or the word before the report date. The spoken label stays whole.
    const value = typeof summary?.value === 'string' ? summary.value : '', narrow = typeof summary?.narrow === 'string' ? summary.narrow : '';
    const at = narrow ? value.indexOf(narrow) : -1;
    if (typeof summary?.spoken === 'string') {
      const name = typeof layout.name === 'string' && layout.name ? layout.name : summary.name;
      const spoken = escapeHtml(summary.spoken);
      html = html.replace(`aria-label="${escapeHtml([name,value,summary.secondary].filter(Boolean).join(', '))}"`,`aria-label="${spoken}" title="${spoken}"`);
    }
    if (value && typeof summary?.valueHtml === 'string') html = html.replace(`<span class="hat-l-value">${escapeHtml(value)}</span>`,`<span class="hat-l-value">${summary.valueHtml}</span>`);
    else if (at >= 0 && narrow !== value) {
      // A word before the main part ("Next" before the report date) also leaves a tile under 280 px.
      const rest = (text, lead) => text ? `<span data-energy-rest${lead ? ' data-energy-long' : ''}>${escapeHtml(text)}</span>` : '';
      html = html.replace(`<span class="hat-l-value">${escapeHtml(value)}</span>`,
        `<span class="hat-l-value">${rest(value.slice(0,at),true)}${escapeHtml(narrow)}${rest(value.slice(at + narrow.length))}</span>`);
    }
    if (html !== host._buttonHtmlV41 || !host._unbindButtonV41) {
      const focused = root.activeElement?.hasAttribute?.('data-hat-open');
      host._unbindButtonV41?.();
      mount.innerHTML = html; host._buttonHtmlV41 = html;
      const target = mount.querySelector('[data-hat-open]');
      const gesture = which => LAYOUT.tapAction(layout,which).kind !== 'none' ? () => open(host,which,target) : undefined;
      host._unbindButtonV41 = target ? LAYOUT.bindCardActions(target,{tap:() => open(host,'tap',target),hold:gesture('hold'),doubleTap:gesture('double_tap')}) : null;
      if (focused) target?.focus({preventScroll:true});
    }
    mount.querySelector('[data-hat-open]')?.setAttribute('aria-disabled',String(!canOpen(host)));
  };
  const buttonHassKey = (host, value) => {
    const size = variant(host._config || {});
    if (!['button','tile'].includes(size) && !(name !== 'ha-energy-email' && size === 'compact')) return [null];
    const index = toolEntities(value), states = value?.states || {};
    const ids = [...(index?.ids || []),...(typeof host._config?.power_entity === 'string' ? [host._config.power_entity] : [])];
    return [value?.entities,ids.length,...ids.map(id => states[id])];
  };
  // Simple surfaces do not run the full cards' discovery/config/schedule paths.
  // Theme colors read computed CSS. Only a new HA themes object, a selected
  // theme, a dark-class change or a (re)connection can change them; ordinary
  // state pushes and repaints reuse the previous result.
  Card.prototype._applyThemeV150 = function(force = false) {
    const key = [this._hass?.themes, this._hass?.selectedTheme, this.isConnected, this.classList.contains('bento-dark')];
    const last = this._themeKeyV408;
    if (!force && last && key.every((value,index) => value === last[index])) return;
    this._themeKeyV408 = key;
    this._getTariffHostV3().ui().applyTheme(this);
  };
  // Simple surfaces repaint for identity, presentation or minute changes; their
  // own controllers repaint when data arrives. Unrelated entity updates do not.
  const simpleHassKey = (host,value) => {
    const user = value?.user || {}, config = host._config || {};
    return [value?.connection,value?.callWS,user.id,user.is_active,user.is_admin,user.is_owner,JSON.stringify(user.groups || []),JSON.stringify(user.group_ids || []),
      value?.connected,value?.connection?.connected,value?.config?.time_zone,value?.language,JSON.stringify(value?.locale || {}),value?.themes?.darkMode,
      config.tap_target === 'more-info' ? !!value?.states?.[config.entity] : null,...entityRefs(host).map(ref => !!value?.states?.[ref.id]),host.isConnected,host.preview === true,variant(config),Math.floor(Date.now()/60000),...buttonHassKey(host,value)];
  };
  const hassDescriptor = Object.getOwnPropertyDescriptor(Card.prototype,'hass');
  if (hassDescriptor?.set) Object.defineProperty(Card.prototype,'hass',{...hassDescriptor,set(value) {
    try {
      if (this._fullDialogV41?.isConnected) this._fullDialogV41.hass = value; else this._fullDialogV41 = null;
      // A real inert preview renders the actual card but does not start the
      // full surface's legacy discovery of SMTP, settings or schedules.
      if (!simple(this) && this.preview !== true) { const result = hassDescriptor.set.call(this,value); syncMissingEntity(this); return result; }
      this._hass = value;
      if (this.preview === true) this._lang = pl(this) ? 'pl' : 'en';
      this.classList.toggle('bento-dark',value?.themes?.darkMode === true);
      this._tariffHostController?.guard.observe();
      const key = simpleHassKey(this,value), last = this._simpleHassKeyV408;
      if (last && this.shadowRoot?.firstChild && key.every((item,index) => item === last[index])) return;
      this._simpleHassKeyV408 = key;
      this._render();
    } finally { this._syncDashboardPlacementV53(); this._applyThemeV150(); }
  }});
  const connected = Card.prototype.connectedCallback;
  Card.prototype.connectedCallback = function() {
    try {
      if (!simple(this) && this.preview !== true) return connected?.call(this);
      this._tariffHostController?.guard.resume(); this._render();
    } finally { this._syncDashboardPlacementV53(); this._applyThemeV150(true); }
  };
  for (const method of ['_repriceTariffV3','_syncAnalysisV53']) {
    const original = Card.prototype[method]; if (!original) continue;
    Card.prototype[method] = function(...args) { if (simple(this)) return this._render(); return original.apply(this,args); };
  }
  const render = Card.prototype._render;
  Card.prototype._render = function(...args) {
    try {
    // Preserve native showModal top-layer/focus state through ordinary source
    // updates. A source/role/config edge makes update() close it, then rendering resumes.
    const statisticsMount = this._energyStatisticsMountV110;
    if (statisticsMount?.isConnected && statisticsMount.querySelector('dialog[open]')) {
      this._energyStatisticsV110.update();
      if (statisticsMount.querySelector('dialog[open]')) return;
    }
    const placementMount = this._dashboardPlacementMountV53;
    if (placementMount?.isConnected && placementMount.querySelector('dialog[open]')) {
      this._dashboardPlacementV53.update();
      if (placementMount.querySelector('dialog[open]')) return;
    }
    const config = this._config || {};
    if (!simple(this) || this.preview === true) this._emailStatusV100?.stop();
    if (!simple(this) || variant(config) !== 'compact') this._simpleSummaryV95?.stop();
    if (!simple(this) || !['tile','button'].includes(variant(config))) this._simpleTileV95?.stop();
    if (!visible(config).includes(this[key])) this[key] = config.default_tab || visible(config)[0];
    if (simple(this) && ['button','tile'].includes(variant(config))) { renderButton(this); return; }
    if (this._unbindButtonV41) { this._unbindButtonV41(); this._unbindButtonV41 = null; this._buttonHtmlV41 = null; }
    if (simple(this)) { renderSimple(this); return; }
    if (variant(config) === 'legacy' && !this._optionsExpandedV5) {
      this._getTariffHostV3?.().backend?.snapshot();
      const snapshot = this._energySnapshotV5;
      const format = createFormatUi.forHass(this._hass);
      const value = snapshot?.today?.usage_cost;
      const none = t(this, 'No data', 'Brak danych');
      const cost = typeof value === 'number' && Number.isFinite(value) && snapshot?.currency ? `${format.number(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${snapshot.currency}` : none;
      const classes = {cheap: t(this, 'Cheap', 'Tania'), expensive: t(this, 'Expensive', 'Droga'), mixed: t(this, 'Mixed', 'Mieszana')};
      const zone = snapshot?.current?.available === true ? classes[snapshot.current.zone_class] || none : none;
      const next = snapshot?.next_cheap;
      const stamp = typeof next?.start === 'string' && Number.isFinite(Date.parse(next.start)) ? next.start : null;
      const cheap = next?.status === 'known' && stamp ? format.pointLabel(stamp) : next?.status === 'not_found_in_horizon' ? t(this, 'Not found in the next 8 days', 'Nie znaleziono w kolejnych 8 dniach') : none;
      const root = this.shadowRoot;
      let compact = root.querySelector('[data-energy-compact]');
      if (!compact) {
        root.innerHTML = `<style>${style}</style><section data-energy-compact><h2></h2><dl><dt></dt><dd data-cost></dd><dt></dt><dd data-zone></dd><dt></dt><dd data-next></dd></dl><p data-availability role="status"></p><button type="button" data-energy-expand></button></section>`;
        compact = root.querySelector('[data-energy-compact]');
        compact.querySelector('button').addEventListener('click', () => { this._optionsExpandedV5 = true; this._domBuilt = false; this._render(); const target = root.querySelector('[data-tab]:not([hidden])'); target?.focus({preventScroll:true}); });
      }
      compact.querySelector('h2').textContent = config.title ?? title;
      const names = [t(this, 'Cost today', 'Koszt dziś'),t(this, 'Current zone', 'Bieżąca strefa'),t(this, 'Next cheap period', 'Następny tani termin')];
      compact.querySelectorAll('dt').forEach((node, i) => node.textContent = names[i]);
      compact.querySelector('[data-cost]').textContent = cost;
      compact.querySelector('[data-zone]').textContent = zone;
      compact.querySelector('[data-next]').textContent = cheap;
      compact.querySelector('[data-availability]').textContent = !snapshot || snapshot.status === 'unavailable' || [cost,zone,cheap].includes(none) ? t(this, 'Some energy data is unavailable. Missing data is not zero.', 'Część danych energii jest niedostępna. Brak danych nie oznacza zera.') : snapshot.status === 'partial' ? t(this, 'Partial energy data.', 'Niepełne dane energii.') : '';
      compact.querySelector('button').textContent = t(this, 'Open full view', 'Otwórz pełny widok');
      return;
    }
    const restoreBack = this.shadowRoot.activeElement?.matches('[data-energy-back]');
    const result = render.apply(this, args);
    this._applyCardOptionsV5();
    if (restoreBack) this.shadowRoot.querySelector('[data-energy-back]')?.focus({preventScroll:true});
    return result;
    } finally { this._syncDashboardPlacementV53(); this._applyThemeV150(); }
  };
  Card.prototype._applyCardOptionsV5 = function() {
    this._syncDashboardPlacementV53();
    if (simple(this)) return;
    const root = this.shadowRoot, config = this._config || {}, allowed = visible(config);
    if (this._optionsExpandedV5 && ['tile','compact'].includes(variant(config)) && !root.querySelector('[data-energy-back]')) {
      const css = document.createElement('style'); css.textContent = simpleStyle; root.append(css);
      const back = document.createElement('button'); back.type = 'button'; back.dataset.energyBack = '';
      back.textContent = t(this,'Back to summary','Wróć do podsumowania');
      back.addEventListener('click', () => { this._optionsExpandedV5 = false; this._domBuilt = false; this._render(); root.querySelector('[data-energy-open]')?.focus({preventScroll:true}); });
      root.prepend(back);
    }
    const back = root.querySelector('[data-energy-back]');
    if (back) back.textContent = t(this,'Back to summary','Wróć do podsumowania');

    const heading = root.querySelector('[data-energy-card-title]'); if (heading) heading.textContent = config.title ?? title;
    // show_header: false (4.1.0) hides the card heading, e.g. inside the button's full-card dialog.
    const titleBlock = root.querySelector('.panel-header, .header, .card-title');
    if (titleBlock && config.show_header === false) titleBlock.style.display = 'none';
    else if (titleBlock?.style.display === 'none') titleBlock.style.removeProperty('display');
    // show_title: false (4.1.1, set by the full-card dialog) hides only the title text;
    // the icon, status line and header actions stay.
    const titleText = root.querySelector('h2.card-title, h1.panel-title, .header-title');
    if (titleText && this._optionsConfigV5?.show_title === false) titleText.style.display = 'none';
    else if (titleText?.style.display === 'none' && titleText !== titleBlock) titleText.style.removeProperty('display');
    for (const button of root.querySelectorAll('.tabs [data-tab]')) { button.hidden = !allowed.includes(button.dataset.tab); button.style.display = button.hidden ? 'none' : ''; }
    for (const option of root.querySelectorAll('.energy-tab-picker option, #email-tab-select option')) { option.hidden = !allowed.includes(option.value); option.disabled = option.hidden; }
    for (const select of root.querySelectorAll('.energy-tab-picker select, #email-tab-select')) select.value = this[key];
    syncNavigation(this);
    if (!this._optionsNavigationBoundV5) {
      this._optionsNavigationBoundV5 = true;
      // The ShadowRoot survives content redraws. Bind once and resolve live buttons.
      root.addEventListener('click', event => {
        if (event.target.closest?.('.tabs [data-tab]')) syncNavigation(this);
      });
      root.addEventListener('keydown', event => {
        if (event.altKey || event.ctrlKey || event.metaKey || !['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
        const current = event.target.closest?.('.tabs [data-tab]');
        const buttons = navigationButtons(this), index = buttons.indexOf(current);
        if (index < 0) return;
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
          : (index + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
        event.preventDefault();
        const id = buttons[next].dataset.tab;
        buttons[next].click(); // Preserve each card's existing navigation and request guards.
        syncNavigation(this);
        navigationButtons(this).find(button => button.dataset.tab === id)?.focus({preventScroll:true});
      });
    }
    // Only optional guidance is affected. Warnings, unknowns and setup errors stay visible.
    const helpKey = [name, 'options-help', config.instance_id || 'default', this._hass?.user?.id || 'anonymous'].join(':');
    if (this._helpStorageContextV5 !== helpKey) {
      this._helpStorageContextV5 = helpKey;
      this._helpManualOpenV5 = null; // null = responsive default; booleans = explicit gestures.
      try {
        const saved = localStorage.getItem(helpKey);
        if (saved === 'closed' || saved === 'open') this._helpManualOpenV5 = saved === 'open';
      } catch (_) { /* In-memory manual choice still works when storage is unavailable. */ }
    }
    let help = root.querySelector('[data-energy-options-help]');
    if (!help && root.children.length) {
      const css = document.createElement('style'); css.textContent = style; root.append(css);
      help = document.createElement('details'); help.dataset.energyOptionsHelp = '';
      if (name === 'ha-energy-optimizer') help.classList.add('energy-options-help-optimizer');
      help.innerHTML = '<summary></summary><p></p>';
      // Native keyboard activation also produces a summary click. Record intent before
      // the browser changes `open`; programmatic/queued toggle events never save state.
      help.querySelector('summary').addEventListener('click', () => {
        if (root.querySelector('[data-energy-options-help]') !== help) return;
        this._helpManualOpenV5 = !help.open;
        try { localStorage.setItem(this._helpStorageContextV5, this._helpManualOpenV5 ? 'open' : 'closed'); }
        catch (_) { /* Preserve the explicit choice for this element. */ }
      });
    }
    if (!help) return;
    // Keep this disclosure immediately after the header, before both the narrow
    // picker and the normal tabs. Move an existing node only when its anchor changes.
    const header = root.querySelector('.panel-header, .header, .card-title');
    const navigation = root.querySelector('.energy-tab-picker, .email-tab-picker, .tabs');
    if (header) {
      if (header.nextElementSibling !== help) header.after(help);
    } else if (navigation) {
      if (help.nextElementSibling !== navigation) navigation.before(help);
    } else if (help.parentNode !== root) root.append(help);
    help.hidden = config.show_help === false;
    help.querySelector('summary').textContent = t(this, 'Help', 'Pomoc');
    help.querySelector('p').textContent = t(this, 'Card options change the view only. Hour limits apply to hourly charts, without changing calendar periods, measurements or tariff prices.', 'Opcje karty zmieniają tylko widok. Limit godzin dotyczy wykresów godzinowych, bez zmiany okresów kalendarza, pomiarów ani cen taryfy.');
    this._helpResizeV5 = width => {
      // A queued callback from a discarded render cannot update its detached disclosure.
      if (root.querySelector('[data-energy-options-help]') !== help) return;
      this._helpDefaultOpenV5 = width >= 600;
      help.open = this._helpManualOpenV5 ?? this._helpDefaultOpenV5;
    };
    this._helpResizeV5(this.getBoundingClientRect().width);
    if (typeof ResizeObserver === 'function') {
      if (!this._optionsResizeV5) this._optionsResizeV5 = new ResizeObserver(entries => {
        if (entries[0]) this._helpResizeV5?.(entries[0].contentRect.width);
      });
      this._optionsResizeV5.observe(this); // Idempotent; resumes observation after reconnect.
    }
  };
  // Hour limits slice the presentation array, retaining source records and stable IDs.
  Card.prototype._limitChartRowsV5 = function(rows) {
    const hours = this._config?.chart_hours;
    if (!hours || !rows.length) return rows;
    const end = Math.max(...rows.map(row => Number(row.to || row.from)));
    return rows.filter(row => Number(row.from) >= end - hours * 3600000);
  };
  for (const method of ['_dashboardRowsV3','_patternsRows','_insightChartRowsV3']) {
    const original = Card.prototype[method]; if (!original) continue;
    Card.prototype[method] = function(...args) {
      const rows = original.apply(this,args);
      const hour = method === '_dashboardRowsV3' || (method === '_patternsRows' ? this._patternsState?.resolution === 'hour' : this._insightChartState?.resolution === 'hour');
      return hour && args[0] !== false ? this._limitChartRowsV5(rows) : rows;
    };
  }
  for (const method of ['_updateContent','_renderTab','_renderCurrentTab']) {
    const original = Card.prototype[method]; if (!original) continue;
    Card.prototype[method] = function(...args) { if (simple(this)) return this._render(); const value = original.apply(this,args); this._applyCardOptionsV5(); return value; };
  }
  const disconnect = Card.prototype.disconnectedCallback;
  Card.prototype.disconnectedCallback = function() { this._unbindButtonV41?.(); this._unbindButtonV41 = null; this._buttonHtmlV41 = null; stopPlacement(this); this._emailStatusV100?.stop(); this._simpleSummaryV95?.stop(); this._simpleTileV95?.stop(); this._optionsResizeV5?.disconnect(); return disconnect?.call(this); };
  // Reuse existing editor text fields and their focus/caret-preserving synchronization.
  const editorRender = Editor.prototype._render;
  Editor.prototype._render = function(...args) { editorRender.apply(this,args); this._renderOptionsV5(); };
  Editor.prototype._renderOptionsV5 = function() {
    const root = this.shadowRoot;
    let fields = root.querySelector('[data-energy-option-fields]');
    if (!fields) {
      fields = document.createElement('div'); fields.dataset.energyOptionFields = '';
      fields.innerHTML = `<style>label[data-option-row]{display:flex;align-items:center;gap:8px;min-height:44px}select,input[type=number],input[type=search]{min-height:44px;box-sizing:border-box;width:100%;font:inherit;color:var(--primary-text-color,#202124);background:var(--card-background-color,#fff);border:1px solid var(--divider-color,#888);border-radius:8px;padding:8px}fieldset{margin:12px 0;border:1px solid var(--divider-color,#888)}[data-option-row] input{width:24px;height:24px;min-height:24px;margin:0}select:focus-visible,input:focus-visible{outline:3px solid var(--primary-color,#1565c0);outline-offset:2px}[data-config-error]{color:var(--energy-value-red,#b91c1c)}</style><label data-option-label="variant" for="cf_variant"></label><select id="cf_variant" data-config="variant"><option value="" data-variant-label="legacy"></option><option value="button" data-variant-label="button"></option><option value="tile" data-variant-label="tile"></option><option value="compact" data-variant-label="compact"></option><option value="full" data-variant-label="full"></option></select><label data-option-label="tap_target" for="cf_tap_target"></label><select id="cf_tap_target" data-config="tap_target"><option value="full" data-target-label="full"></option><option value="energy" data-target-label="energy"></option><option value="more-info" data-target-label="more-info"></option><option value="navigate" data-target-label="navigate"></option></select><div data-entity-chooser><label data-option-label="entity_search" for="cf_entity_search"></label><input id="cf_entity_search" type="search" data-entity-search><label data-option-label="entity" for="cf_entity"></label><select id="cf_entity" data-config="entity"></select><p data-entity-hint></p></div><label data-option-label="default_tab" for="cf_default_tab"></label><select id="cf_default_tab" data-config="default_tab">${tabs.map(id=>`<option value="${id}"></option>`).join('')}</select><fieldset><legend data-option-label="tabs"></legend>${tabs.map(id=>`<label data-option-row><input type="checkbox" data-tab-option="${id}"><span data-tab-label="${id}"></span></label>`).join('')}</fieldset><label data-option-label="period_default" for="cf_period_default"></label><select id="cf_period_default" data-config="period_default">${['day','week','month','year'].map(v=>`<option value="${v}">${v}</option>`).join('')}</select>${['show_alternatives','compact','show_help','show_support'].map(id=>`<label data-option-row><input type="checkbox" data-config="${id}"><span data-option-label="${id}"></span></label>`).join('')}<label data-option-label="chart_hours" for="cf_chart_hours"></label><input id="cf_chart_hours" type="number" min="1" max="744" step="1" data-config="chart_hours"><p data-config-error role="alert"></p>`;
      root.append(fields);
      fields.addEventListener('input', event => { if (event.target.matches('[data-entity-search]')) this._renderOptionsV5(); });
      fields.addEventListener('change', event => {
        const field = event.target;
        if (!field.matches('[data-config],[data-tab-option]')) return;
        const candidate = {...this._config};
        if (field.dataset.tabOption) candidate.tabs = [...fields.querySelectorAll('[data-tab-option]:checked')].map(node=>node.dataset.tabOption);
        else { const option = field.dataset.config; if (['chart_hours','variant','entity'].includes(option) && field.value === '') delete candidate[option]; else candidate[option] = field.type === 'checkbox' ? field.checked : option === 'chart_hours' ? Number(field.value) : field.value; }
        // An implicit default is the first visible tab; explicit defaults must remain visible.
        try { validate(candidate); if (field.dataset.tabOption && !candidate.tabs.includes(candidate.default_tab || tabs[0])) throw new Error(t(this,'The default tab must remain visible.','Domyślna zakładka musi być widoczna.')); }
        catch(error) { fields.querySelector('[data-config-error]').textContent = error.message; this._renderOptionsV5(); return; }
        fields.querySelector('[data-config-error]').textContent = '';
        this._config = candidate;
        this.dispatchEvent(new CustomEvent('config-changed',{detail:{config:{...candidate}},bubbles:true,composed:true}));
        this._syncLayoutFormV41();
      });
    }
    const names = {period_default:t(this,'Default period','Domyślny okres'),show_alternatives:t(this,'Show tariff comparison','Pokaż porównanie taryf'),entity:t(this,'Existing entity for details','Istniejąca encja do szczegółów'),entity_search:t(this,'Find entity','Znajdź encję'),variant:t(this,'Variant','Wariant'),tap_target:t(this,'Open destination','Cel otwarcia'),default_tab:t(this,'Default tab','Domyślna zakładka'),tabs:t(this,'Visible tabs','Widoczne zakładki'),compact:t(this,'Compact view','Widok kompaktowy'),show_help:t(this,'Show help','Pokaż pomoc'),show_support:t(this,'Show project support','Pokaż wsparcie projektu'),chart_hours:t(this,'Hourly chart range (1–744 hours; empty = full range)','Zakres wykresów godzinowych (1–744 godz.; puste = cały zakres)')};
    const variants = {legacy:t(this,'Existing configuration (unchanged)','Istniejąca konfiguracja (bez zmian)'),button:t(this,'Button','Przycisk'),tile:t(this,'Tile','Kafelek'),compact:t(this,'Compact','Kompaktowy'),full:t(this,'Full','Pełny')};
    fields.querySelectorAll('[data-variant-label]').forEach(node => node.textContent = variants[node.dataset.variantLabel]);
    const targets = {full:t(this,'Window over the dashboard','Okno nad dashboardem'),energy:t(this,'Home Assistant Energy','Energia Home Assistant'),'more-info':t(this,'Entity details (existing entity required)','Szczegóły encji (wymagana istniejąca encja)'),navigate:t(this,'Open view (navigation path below)','Otwórz widok (ścieżka poniżej)')};
    fields.querySelectorAll('[data-target-label]').forEach(node => node.textContent = targets[node.dataset.targetLabel]);
    fields.querySelectorAll('[data-option-label]').forEach(node=>node.textContent=names[node.dataset.optionLabel]);
    // Native select: at most 200 matching existing entities, plus the selected
    // existing entity. Search finds any ID/name without rendering thousands of rows.
    const states = this._hass?.states || {}, search = fields.querySelector('[data-entity-search]');
    const query = search.value.trim().toLocaleLowerCase();
    const ids = Object.keys(states).filter(id => /^[a-z_]+\.[a-z0-9_]+$/.test(id));
    const matches = ids.filter(id => `${id} ${states[id]?.attributes?.friendly_name || ''}`.toLocaleLowerCase().includes(query)).sort().slice(0,200);
    if (states[this._config.entity] && !matches.includes(this._config.entity)) matches.unshift(this._config.entity);
    const select = fields.querySelector('[data-config="entity"]');
    const options = [[ '', t(this,'Choose an existing entity','Wybierz istniejącą encję') ],...matches.map(id => [id,`${states[id]?.attributes?.friendly_name || id} (${id})`])];
    const signature = JSON.stringify(options);
    if (select.dataset.optionsSignature !== signature) {
      select.replaceChildren(...options.map(([value,label]) => { const node = document.createElement('option'); node.value = value; node.textContent = label; return node; }));
      select.dataset.optionsSignature = signature;
    }
    select.value = states[this._config.entity] ? this._config.entity : '';
    const gone = typeof this._config.entity === 'string' && this._config.entity && Object.keys(states).length && !states[this._config.entity] ? this._config.entity : '';
    fields.querySelector('[data-entity-hint]').textContent = (gone ? t(this,`The configured entity ${gone} no longer exists (renamed or removed). `,`Skonfigurowana encja ${gone} już nie istnieje (przemianowana lub usunięta). `) : '')
      + t(this,'Choose an existing entity to enable Entity details. Search shows up to 200 matches.','Wybierz istniejącą encję, aby włączyć jej szczegóły. Wyszukiwanie pokazuje do 200 wyników.');

    tabs.forEach((id,index)=>{const label=labels[pl(this)?1:0][index];fields.querySelector(`[data-tab-label="${id}"]`).textContent=label;const option=fields.querySelector(`option[value="${id}"]`);option.textContent=label;option.disabled=!visible(this._config).includes(id);fields.querySelector(`[data-tab-option="${id}"]`).checked=visible(this._config).includes(id);});
    for(const field of fields.querySelectorAll('[data-config]')) {const option=field.dataset.config;field.setAttribute('aria-label',names[option]);if(option==='compact')field.disabled=!!this._config.variant;if(field.type==='checkbox')field.checked=option==='compact'?this._config[option]===true:this._config[option]!==false;else if(option!=='entity'&&root.activeElement!==field)field.value=this._config[option]??(option==='period_default'?'day':option==='default_tab'?visible(this._config)[0]:option==='tap_target'?'full':'');}
    this._syncLayoutFormV41();
  };
  // Shared-module fields on Home Assistant's ha-form: appearance for the small sizes,
  // hold and double tap for the button, the navigation path and the full card header.
  // The native fields above keep the 4.0 options; mergeEditorValue keeps YAML minimal.
  const layoutSchema = (config, language) => {
    const size = variant(config), small = ['button','tile','compact'].includes(size), out = [];
    for (const item of LAYOUT.editorSchema(SPEC,{language,config})) {
      // show_title (4.1.1) is this card's own key: false hides only its title text.
      if (item.name === 'content_group') out.push({...item,schema:[...item.schema.filter(field => field.name === 'show_header'),{name:'show_title',selector:{boolean:{}}}]});
      else if (item.name === 'appearance_group' && small) out.push(item);
      else if (item.name === 'interactions_group') {
        const fields = item.schema.filter(field => field.name === 'navigation_path' || size === 'button' && ['hold_action','double_tap_action'].includes(field.name));
        if (fields.length) out.push({...item,schema:fields});
      }
    }
    return out;
  };
  const LAYOUT_FORM_DEFAULTS = ['show_header','show_icon','show_name','show_state','appearance','accent','hold_action','double_tap_action'];
  Editor.prototype._syncLayoutFormV41 = function() {
    const fields = this.shadowRoot?.querySelector('[data-energy-option-fields]');
    if (!fields) return;
    const language = pl(this) ? 'pl' : 'en';
    let form = fields.querySelector('ha-form[data-energy-layout-form]');
    if (!form) {
      form = document.createElement('ha-form'); form.dataset.energyLayoutForm = '';
      form.addEventListener('value-changed', event => {
        event.stopPropagation();
        const candidate = LAYOUT.mergeEditorValue(this._config,event.detail?.value || {},SPEC);
        if (candidate.show_title === true || candidate.show_title === null || candidate.show_title === '') delete candidate.show_title;
        const error = fields.querySelector('[data-config-error]');
        try { validate(candidate); } catch (problem) { if (error) error.textContent = problem.message; this._syncLayoutFormV41(); return; }
        if (error) error.textContent = '';
        this._config = candidate;
        this.dispatchEvent(new CustomEvent('config-changed',{detail:{config:{...candidate}},bubbles:true,composed:true}));
        this._syncLayoutFormV41();
      });
      fields.insertBefore(form,fields.querySelector('[data-config-error]'));
    }
    let normalized = {};
    try { normalized = LAYOUT.normalizeCardLayoutConfig(this._config,SPEC); } catch (_) { /* Invalid YAML keeps its own message. */ }
    const data = {...this._config};
    for (const option of LAYOUT_FORM_DEFAULTS) if (data[option] === undefined && normalized[option] !== undefined && typeof normalized[option] !== 'object') data[option] = normalized[option];
    if (data.show_title === undefined) data.show_title = true;
    const names = {...LAYOUT.editorLabels(language),show_title:language === 'pl' ? 'Pokaż tytuł' : 'Show title'};
    form.hass = this._hass; form.data = data; form.schema = layoutSchema(this._config,language); form.computeLabel = item => names[item.name] ?? item.name;
  };
}
