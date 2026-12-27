// --- Bundled card: ha-energy-email (v3.3.0 bundle)
(function() {
  'use strict';

  // Component-local XSS protection: never reads from or publishes a global helper.
const _esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);

// HA_FORMAT_UI_START
// Localized presentation; raw values remain available to callers for details/export.
function createFormatUi(language = 'en', timeZone = 'UTC', preferences = {}) {
  const hourCycle = preferences.hourCycle || 'h23';
  const dateLanguage = preferences.dateLanguage || language;
  const clockLanguage = preferences.clockLanguage || language;
  // A 12-hour clock shows the hour like Home Assistant ("9:00 PM"); a 24-hour clock keeps two digits ("09:00").
  const hour = hourCycle === 'h11' || hourCycle === 'h12' ? 'numeric' : '2-digit';
  const stamp = value => typeof value === 'number' ? (Number.isFinite(value) ? value : NaN) : typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) ? Date.parse(value) : NaN;
  const localized = (value, options, locale = language) => {
    const time = stamp(value);
    if (!Number.isFinite(time)) return null;
    try { return new Intl.DateTimeFormat(locale, {timeZone, ...options}).format(time); } catch (_) { return null; }
  };
  const clock = (value, withOffset = false) => localized(value, {hour, minute:'2-digit', hourCycle, ...(withOffset ? {timeZoneName:'shortOffset'} : {})}, clockLanguage);
  const date = (value, short = false) => localized(value, {day:'numeric', month:'short', ...(short ? {} : {year:'numeric'})}, dateLanguage);
  // A calendar date has no instant or display zone. Use the selected date
  // locale but preserve its literal day, including historical tariff validity.
  const calendarDate = (value, short = false) => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const instant = new Date(value + 'T00:00:00Z');
    if (!Number.isFinite(instant.getTime()) || instant.toISOString().slice(0, 10) !== value) return null;
    try { return new Intl.DateTimeFormat(dateLanguage, {timeZone:'UTC', day:'numeric', month:'short', ...(short ? {} : {year:'numeric'})}).format(instant); }
    catch (_) { return null; }
  };
  const pointLabel = value => localized(value, {year:'numeric', month:'short', day:'numeric', hour, minute:'2-digit', hourCycle, timeZoneName:'shortOffset'}, dateLanguage);
  const chartLabels = (values, resolution = 'hour') => {
    const showDate = resolution === 'day' || values.length > 1 && stamp(values.at(-1)) - stamp(values[0]) >= 86400000;
    const labels = values.map(value => resolution === 'day' ? date(value, true) : `${showDate ? date(value, true) + ' ' : ''}${clock(value)}`);
    const counts = new Map();
    for (const label of labels) counts.set(label, (counts.get(label) || 0) + 1);
    return labels.map((label, index) => counts.get(label) < 2 ? label : resolution === 'day' ? pointLabel(values[index])
      : `${showDate ? date(values[index], true) + ' ' : ''}${clock(values[index], true)}`);
  };
  // Compact 24-hour axis notation follows the display zone; full point labels
  // keep the user's clock/date preferences. Never move or discard measurements.
  const chartTicks = (values, resolution = 'hour') => {
    const labels = chartLabels(values, resolution);
    const shortHourly = resolution === 'hour' && values.length > 1 && stamp(values.at(-1)) - stamp(values[0]) <= 26 * 3600000;
    if (!shortHourly) return [...new Set([0, Math.floor((values.length-1)/2), values.length-1])]
      .filter(index => index >= 0 && index < values.length).map(index => ({index, label:labels[index]}));
    const parts = new Intl.DateTimeFormat('en-GB-u-nu-latn', {timeZone, hour:'2-digit', minute:'2-digit', hourCycle:'h23'});
    const ticks = [];
    values.forEach((value, index) => {
      const time = stamp(value);
      if (!Number.isFinite(time)) return;
      const fields = Object.fromEntries(parts.formatToParts(time).map(part => [part.type, part.value]));
      if (Number(fields.hour) % 3 !== 0) return;
      const label = localized(value, {hour:'2-digit', ...(fields.minute === '00' ? {} : {minute:'2-digit'}), hourCycle:'h23'});
      ticks.push({index, label});
    });
    if (!ticks.length) return values.length ? [{index:0, label:labels[0]}] : [];
    const counts = new Map();
    for (const tick of ticks) counts.set(tick.label, (counts.get(tick.label) || 0) + 1);
    return ticks.map(tick => counts.get(tick.label) === 1 ? tick : {...tick, label:clock(values[tick.index], true)});
  };
  const key = JSON.stringify([language, timeZone, hourCycle, dateLanguage, clockLanguage]);
  const numbers = new Intl.NumberFormat(language);
  // Producer Decimal strings carry exact measurement/pricing precision. Keep
  // that precision in Data/details instead of Intl's default three places.
  // Explicit display options and older numeric projections retain their rules.
  const decimals = new Intl.NumberFormat(language, {maximumFractionDigits:100});
  const plurals = new Intl.PluralRules(language);
  const count = (value, forms) => `${numbers.format(value)} ${forms[plurals.select(value)] || forms.other}`;
  // Build1 R12 display roles. The ordinary number() remains exact for Data/history.
  const reportNumber=(value,places=1,signed=false)=>{
    if (typeof value==='boolean' || value===null || !['string','number'].includes(typeof value) || typeof value==='string'&&!value.trim() || !Number.isInteger(places) || places<0 || places>6) return null;
    const parsed=Number(value);if(!Number.isFinite(parsed))return null;
    const normalized=Number(parsed.toFixed(6)),n=Object.is(normalized,-0)?0:normalized;
    const text=new Intl.NumberFormat(language,{minimumFractionDigits:places,maximumFractionDigits:places,roundingMode:'halfExpand',useGrouping:'always'}).format(Math.abs(n));
    const zero=new Intl.NumberFormat(language,{minimumFractionDigits:places,maximumFractionDigits:places,useGrouping:'always'}).format(0);
    return (text===zero?signed?'±':'':n<0?'−':signed?'+':'')+text;
  };
  const reportUnknown=()=>String(language).startsWith('pl')?'Brak danych':'No data';
  const reportEnergy=(value,{role='tile',period='day'}={})=>{const n=reportNumber(value,role==='table'&&period==='day'?2:1);return n===null?reportUnknown():n+' kWh';};
  const reportMoney=(value,currency)=>{const n=reportNumber(value,2),unit=String(language).startsWith('pl')&&currency==='PLN'?'zł':currency;return n===null||typeof unit!=='string'||!unit?reportUnknown():n+' '+unit;};
  const reportRate=(value,currency)=>{const n=reportMoney(value,currency);return n===reportUnknown()?n:n+'/kWh';};
  const reportPercent=(value,{role='share'}={})=>{const n=reportNumber(value,role==='change'?1:0,role==='change');return n===null?reportUnknown():n+'%';};
  const reportPlural=(value,forms)=>{const n=Math.abs(Number(value)),key=String(language).startsWith('pl')&&Number.isFinite(n)&&!Number.isInteger(n)?'few':plurals.select(n);return forms[key]||forms.other||forms.many;};
  const dateTime = value => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(value)) return null;
    const time = Date.parse(value);
    if (!Number.isFinite(time)) return null;
    try { return new Intl.DateTimeFormat(dateLanguage, {timeZone, dateStyle:'medium', timeStyle:'short', hourCycle}).format(new Date(time)); }
    catch (_) { return null; }
  };
  const range = (from, to) => {
    const first = Date.parse(from), last = Date.parse(to);
    if (!Number.isFinite(first) || !Number.isFinite(last) || last < first) return null;
    try {
      const day = new Intl.DateTimeFormat(dateLanguage, {timeZone, dateStyle:'medium'});
      const clock = new Intl.DateTimeFormat(clockLanguage, {timeZone, hour, minute:'2-digit', hourCycle});
      return day.format(first) === day.format(last)
        ? `${day.format(first)} (${clock.format(first)}–${clock.format(last)})`
        : `${dateTime(from)} – ${dateTime(to)}`;
    } catch (_) { return null; }
  };
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const periodMarkup = ({start, end, label, source, measured, expected, unit, details = '', sourceTimeZone = ''}) => {
    const local = range(start, end);
    if (!local) return '';
    const coverage = typeof measured === 'number' && Number.isFinite(measured) && typeof expected === 'number' && Number.isFinite(expected)
      ? `${numbers.format(measured)}/${numbers.format(expected)} ${unit}` : '';
    const pl = String(language).startsWith('pl');
    return `<div class="energy-period-v4" style="overflow-wrap:break-word"><p data-energy-period-summary>${[source, label, local, coverage, timeZone].filter(Boolean).map(escape).join(' · ')}</p><details data-energy-period-details data-energy-period-key="${escape(start + '|' + end)}"><summary style="min-height:44px;box-sizing:border-box;padding:12px 0;display:list-item;list-style-position:inside;cursor:pointer">${pl ? 'Źródło i szczegóły czasu' : 'Source and time details'}</summary><p>${escape(details)}</p>${sourceTimeZone && sourceTimeZone !== timeZone ? `<p>${escape(pl ? 'Strefa pomiarów i granic okresu' : 'Measurement calendar time zone')}: ${escape(sourceTimeZone)}</p>` : ''}<p>UTC: ${escape(start)} — ${escape(end)}</p></details></div>`;
  };
  const capturePeriods = (root, previous, current) => {
    if (!previous || ['epoch','connection','user'].some(key => previous[key] !== current[key])) return [];
    return [...root.querySelectorAll('[data-energy-period-key]')].map(element => ({
      key:element.dataset.energyPeriodKey, open:element.open, focused:root.activeElement === element.querySelector('summary')
    }));
  };
  const restorePeriods = (root, records) => {
    for (const element of root.querySelectorAll('[data-energy-period-key]')) {
      const record = records.find(row => row.key === element.dataset.energyPeriodKey);
      if (!record) continue;
      element.open = record.open;
      if (record.focused) element.querySelector('summary')?.focus({preventScroll:true});
    }
  };
  return {reportNumber, reportEnergy, reportMoney, reportRate, reportPercent, reportPlural, language, dateLanguage, clockLanguage, hourCycle, timeZone, key, clock, date, calendarDate, pointLabel, chartLabels, chartTicks, number:(value, options)=>options ? new Intl.NumberFormat(language, options).format(value) : (typeof value === 'string' ? decimals : numbers).format(value), count, dateTime, range, periodMarkup, capturePeriods, restorePeriods};
}
// Presentation follows the HA profile; measurement and tariff calendars remain separate.
createFormatUi.forHass = hass => {
  const locale = hass?.locale || {};
  const systemLanguage = typeof navigator !== 'undefined' ? navigator.language : undefined;
  const language = locale.language || hass?.language || systemLanguage || 'en';
  const validZone = value => {
    if (typeof value !== 'string' || !(value === 'UTC' || value.includes('/')) || /^[+-]/.test(value)) return null;
    try { new Intl.DateTimeFormat('en', {timeZone:value}).format(0); return value; } catch (_) { return null; }
  };
  let systemZone, systemLocale;
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions();
    systemZone = validZone(resolved.timeZone);
    // Device region can differ from navigator's preferred content language.
    systemLocale = resolved.locale;
  } catch (_) {}
  const systemRegion = systemLocale || systemLanguage || language;
  const serverZone = validZone(hass?.config?.time_zone);
  const timeZone = (locale.time_zone === 'server' ? serverZone : systemZone) || serverZone || 'UTC';
  const clockLanguage = locale.time_format === 'system' ? systemRegion : language;
  const hourCycle = locale.time_format === '12' ? 'h12' : locale.time_format === '24' ? 'h23'
    : new Intl.DateTimeFormat(clockLanguage, {hour:'numeric'}).resolvedOptions().hourCycle;
  return createFormatUi(language, timeZone, {hourCycle, clockLanguage, dateLanguage:locale.date_format === 'system' ? systemRegion : language});
};
// Node tests use the canonical factory; vendored cards keep it local.
// HA_FORMAT_UI_END

  // Component-local persistence retains this card's existing localStorage keys.
  const haToolsPersistence = { _cache: {}, _hass: null, setHass(h) { this._hass = h; }, async save(k, d) { try { localStorage.setItem('ha-tools-' + k, JSON.stringify(d)); } catch(e) { console.debug('[ha-energy-email] caught:', e); } }, async load(k) { try { const r = localStorage.getItem('ha-tools-' + k); return r ? JSON.parse(r) : null; } catch(e) { return null; } }, loadSync(k) { try { const r = localStorage.getItem('ha-tools-' + k); return r ? JSON.parse(r) : null; } catch(e) { return null; } } };

// BEGIN vendored ha-tools-email-history factory
// Pure ES-module factory. Vendor this function inside each consumer's own IIFE.
// Neither the controller nor renderer sends, saves, retries, or reads on open.
function createHaToolsEmailHistory({ escape = value => String(value == null ? '' : value).replace(/[&<>"']/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), clock = () => Date.now(),
  setTimer = setTimeout, clearTimer = clearTimeout, changed = () => {}, formatDate = null, displayTimezone = null, renderExplanation = null } = {}) {
  const kinds = new Set(['manual', 'test', 'log_digest', 'energy_report']);
  const cadences = new Set(['daily', 'weekly', 'monthly']);
  const outcomes = new Set(['accepted_by_smtp', 'preparation_failed', 'authentication_failed',
    'recipients_refused', 'partial_acceptance', 'tls_failed', 'transport_outcome_unknown',
    'send_failed', 'cancelled_outcome_unknown', 'outcome_unknown']);
  // HA Tools Email 2.5.1+ answers with this code while it is installed but not running.
  const notLoaded = error => error?.code === 'not_loaded' ||
    (error?.translation_domain === 'ha_tools_email' && error?.translation_key === 'not_loaded');
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const periodPattern = /^(daily:\d{4}-\d{2}-\d{2}|weekly:\d{4}-W\d{2}|monthly:\d{4}-\d{2})$/;
  let epoch = 0, context = null, pending = null, cancelPending = null;
  const empty = status => ({ status, attempts: [], limit: 128, retentionDays: 90, observedAt: null });
  const controller = { state: empty('idle'), timeoutMs: 10000 };
  const publish = state => { controller.state = state; changed(); };
  controller.discard = () => {
    epoch++;
    if (cancelPending) cancelPending();
    cancelPending = null; pending = null;
    publish(empty('idle'));
  };
  controller.setContext = hass => {
    const next = { admin: hass?.user?.is_admin === true,
      user: hass?.user?.id ?? hass?.user, connection: hass?.connection ?? null,
      online: !!hass && hass.connected !== false && hass.connection?.connected !== false,
      timezone: typeof hass?.config?.time_zone === 'string' ? hass.config.time_zone : null };
    if (context && (context.admin !== next.admin || context.user !== next.user ||
      context.connection !== next.connection || context.online !== next.online)) controller.discard();
    context = next;
    return next.admin && next.online;
  };
  function decode(value) {
    if (!value || value.schema !== 1 || value.limit !== 128 || value.retention_days !== 90 ||
      !Array.isArray(value.attempts)) return empty('unconfirmed');
    const now = clock(), cutoff = now - 90 * 86400000, seen = new Set(), rows = [];
    let partial = value.attempts.length > 128;
    for (const raw of value.attempts.slice(0, 128)) {
      const stamp = typeof raw?.timestamp === 'string' && raw.timestamp.length <= 64 &&
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(raw.timestamp) ? Date.parse(raw.timestamp) : NaN;
      if (!raw || typeof raw.id !== 'string' || !uuid.test(raw.id) ||
        !Number.isFinite(stamp) || stamp < cutoff || stamp > now || seen.has(raw.id.toLowerCase())) {
        partial = true; continue;
      }
      seen.add(raw.id.toLowerCase());
      const source = ['manual', 'schedule', 'unknown'].includes(raw.source) ? raw.source : 'unknown';
      const kind = kinds.has(raw.kind) ? raw.kind : null;
      const cadence = cadences.has(raw.cadence) ? raw.cadence : null;
      const period = typeof raw.period === 'string' && periodPattern.test(raw.period) ? raw.period : null;
      const scheduleRef = typeof raw.schedule_ref === 'string' && /^[0-9a-f]{64}$/.test(raw.schedule_ref) ? raw.schedule_ref : null;
      const recipientCount = Number.isInteger(raw.recipient_count) && raw.recipient_count >= 0 && raw.recipient_count <= 100000 ? raw.recipient_count : null;
      const outcome = outcomes.has(raw.outcome) ? raw.outcome : 'outcome_unknown';
      if (source !== raw.source || kind !== raw.kind || cadence !== raw.cadence || period !== raw.period ||
        scheduleRef !== raw.schedule_ref || recipientCount !== raw.recipient_count || outcome !== raw.outcome) partial = true;
      rows.push({ id: raw.id, timestamp: raw.timestamp, source, kind, cadence, period,
        schedule_ref: scheduleRef, recipient_count: recipientCount, outcome });
    }
    return { ...empty(partial ? 'partial' : 'ready'), attempts: rows, observedAt: new Date(now).toISOString() };
  }
  controller.refresh = hass => {
    if (!controller.setContext(hass)) return Promise.resolve(controller.state);
    if (pending) return pending;
    const token = ++epoch;
    publish(empty('loading'));
    let timer;
    const invalidated = new Promise(resolve => { cancelPending = () => resolve({ stale: true }); });
    const deadline = new Promise(resolve => { timer = setTimer(() => resolve({ timeout: true }), controller.timeoutMs); });
    const read = Promise.resolve().then(() => {
      if (token !== epoch) return { stale: true };
      return hass.callWS({ type: 'ha_tools_email/get_attempt_history' });
    }).then(value => ({ value }), error => ({ failed: true, notLoaded: notLoaded(error) }));
    pending = Promise.race([read, deadline, invalidated]).then(result => {
      clearTimer(timer);
      if (token !== epoch) return controller.state;
      pending = null; cancelPending = null;
      if (result.stale) return controller.state;
      publish(result.timeout ? empty('unconfirmed') : result.failed ? empty(result.notLoaded ? 'not_loaded' : 'error') : decode(result.value));
      // The request epoch changes after the timeout; late results have no side effects.
      epoch++;
      return controller.state;
    });
    return pending;
  };
  controller.render = (language = 'en') => {
    const pl = language === 'pl', state = controller.state;
    let timezone = (typeof displayTimezone === 'function' ? displayTimezone() : null) || context?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
    try { new Intl.DateTimeFormat('en', { timeZone: timezone }).format(); }
    catch (_) { timezone = 'UTC'; }
    const labels = pl ? ['Data', 'Źródło', 'Rodzaj', 'Częstotliwość', 'Okres', 'Odbiorcy', 'Wynik'] :
      ['Date', 'Source', 'Type', 'How often', 'Period', 'Recipients', 'Result'];
    const text = {
      idle: pl ? 'Kliknij „Odśwież historię”, aby zobaczyć próby wysyłki.' : 'Select “Refresh history” to see the send attempts.',
      loading: pl ? 'Wczytywanie historii…' : 'Loading history…',
      error: pl ? 'Nie udało się wczytać historii. Spróbuj ponownie.' : 'The history could not be loaded. Try again.',
      // The history is read only for an administrator, so this says what to do, not whom to ask.
      not_loaded: pl ? 'Integracja HA Tools Email jest zainstalowana, ale nie działa. Otwórz Ustawienia → Urządzenia oraz usługi → HA Tools Email i przeładuj ją, włącz lub dodaj ponownie. Potem odśwież historię.' :
        'The HA Tools Email integration is installed but not running. Open Settings → Devices & services → HA Tools Email and reload it, turn it on or add it again. Then refresh the history.',
      unconfirmed: pl ? 'Wczytywanie trwało zbyt długo albo odpowiedź była niepełna. Spróbuj ponownie.' : 'Loading took too long or the answer was not complete. Try again.',
      partial: pl ? 'Części danych nie udało się odczytać. Widać tylko poprawne.' : 'Some of the data could not be read. Only the valid part is shown.',
      ready: state.attempts.length ? (pl ? 'Historia wczytana.' : 'History loaded.') :
        (pl ? 'Brak zapisanych prób wysyłki.' : 'No saved send attempts.')
    };
    const date = stamp => {
      if (typeof formatDate === 'function') return formatDate(stamp) || '—';
      const dt = new Date(stamp);
      return `${dt.toLocaleString(pl ? 'pl-PL' : 'en-US', { timeZone: timezone })} (${stamp})`;
    };
    const range = state.attempts.map(row => row.timestamp).sort((a, b) => Date.parse(a) - Date.parse(b));
    const outcomeLabels = pl ? {
      accepted_by_smtp: 'Przyjęte przez serwer poczty', preparation_failed: 'Nie udało się przygotować wiadomości',
      authentication_failed: 'Serwer poczty odrzucił login lub hasło', recipients_refused: 'Serwer poczty odrzucił odbiorców',
      partial_acceptance: 'Przyjęte tylko dla części odbiorców', tls_failed: 'Błąd bezpiecznego połączenia z serwerem poczty',
      transport_outcome_unknown: 'Błąd połączenia; wynik nieznany', send_failed: 'Nie udało się wysłać',
      cancelled_outcome_unknown: 'Przerwano; wynik nieznany', outcome_unknown: 'Wynik nieznany'
    } : {
      accepted_by_smtp: 'Accepted by the mail server', preparation_failed: 'The message could not be prepared',
      authentication_failed: 'The mail server refused the login or password', recipients_refused: 'The mail server refused the recipients',
      partial_acceptance: 'Accepted for some recipients only', tls_failed: 'Secure connection to the mail server failed',
      transport_outcome_unknown: 'Connection error; result unknown', send_failed: 'Could not be sent',
      cancelled_outcome_unknown: 'Interrupted; result unknown', outcome_unknown: 'Result unknown'
    };
    const sourceLabels = pl ? { manual: 'Ręcznie', schedule: 'Harmonogram', unknown: 'Brak danych' } :
      { manual: 'Manual', schedule: 'Scheduled', unknown: 'No data' };
    const kindLabels = pl ? { manual: 'Wiadomość', test: 'Test', log_digest: 'Raport dziennika', energy_report: 'Raport energii' } :
      { manual: 'Message', test: 'Test', log_digest: 'Log report', energy_report: 'Energy report' };
    const cadenceLabels = pl ? { daily: 'Codziennie', weekly: 'Co tydzień', monthly: 'Co miesiąc' } :
      { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' };
    const periodLabel = value => {
      if (value === null) return '—';
      const [cadence, key] = value.split(':');
      const prefix = pl ? { daily: 'Dzień', weekly: 'Tydzień', monthly: 'Miesiąc' } :
        { daily: 'Day', weekly: 'Week', monthly: 'Month' };
      return `${prefix[cadence]} ${key}`;
    };
    const rows = state.attempts.map(row => [date(row.timestamp), sourceLabels[row.source], kindLabels[row.kind] ?? '—', cadenceLabels[row.cadence] ?? '—',
      periodLabel(row.period), row.recipient_count ?? '—', outcomeLabels[row.outcome]]);
    const explanation = `<p>${pl ? 'Próby wysyłki zapisane przez Home Assistant. „Przyjęte przez serwer poczty” nie oznacza jeszcze, że wiadomość dotarła do skrzynki. Gdy wynik jest nieznany lub częściowy, wiadomość nie jest wysyłana ponownie automatycznie.' :
        'Send attempts saved by Home Assistant. “Accepted by the mail server” does not yet mean that the message reached the inbox. When the result is unknown or partial, the message is not sent again automatically.'}</p>
      <p>${pl ? 'Strefa czasowa' : 'Time zone'}: ${escape(timezone)}.</p>
      <p>${pl ? 'Widać najwyżej 128 prób z ostatnich 90 dni. Starsze są usuwane.' : 'At most 128 attempts from the last 90 days are shown. Older ones are removed.'}</p>
      <p>${pl ? 'Wczytano' : 'Loaded'}: ${state.observedAt ? escape(date(state.observedAt)) : '—'}.</p>
      <p>${pl ? 'Najstarsza' : 'Oldest'}: ${range.length ? escape(date(range[0])) : '—'} · ${pl ? 'Najnowsza' : 'Newest'}: ${range.length ? escape(date(range[range.length - 1])) : '—'}</p>`;
    return `<section class="attempt-history" aria-label="${pl ? 'Historia wysyłek' : 'Send history'}">
      <h3>${pl ? 'Historia wysyłek' : 'Send history'}${typeof renderExplanation === 'function' && ['ready', 'partial'].includes(state.status) ? ` (${rows.length})` : ''}</h3>
      ${typeof renderExplanation === 'function' ? renderExplanation(explanation, { language, state }) : explanation}
      <div class="history-actions"><button type="button" id="history-refresh" ${state.status === 'loading' ? 'aria-busy="true"' : ''}>${pl ? 'Odśwież historię' : 'Refresh history'}</button>
      <button type="button" id="history-discard"${state.status === 'idle' ? ' disabled' : ''}>${pl ? 'Ukryj historię' : 'Hide history'}</button></div>
      <p role="status" aria-live="polite">${text[state.status]}</p>
      ${rows.length ? `<table class="history-records" role="table"><caption>${pl ? 'Zapisane próby wysyłki' : 'Saved send attempts'}</caption><thead role="rowgroup"><tr role="row">${labels.map(label => `<th scope="col" role="columnheader">${label}</th>`).join('')}</tr></thead>
        <tbody role="rowgroup">${rows.map((cells, index) => {
          const row = state.attempts[index];
          return `<tr role="row" data-attempt-id="${escape(row.id)}" data-source="${escape(row.source)}" data-kind="${escape(row.kind ?? '')}" data-cadence="${escape(row.cadence ?? '')}" data-period="${escape(row.period ?? '')}" data-outcome="${escape(row.outcome)}">${cells.map((cell, i) => `<td role="cell" data-label="${labels[i]}">${escape(cell)}${i === 0 && typeof formatDate === 'function' ? `<details data-log-disclosure-key="attempt-${escape(row.id)}"><summary>${pl ? 'Dokładny czas' : 'Exact time'}</summary><p>${escape(row.timestamp)}</p></details>` : ''}</td>`).join('')}</tr>`;
        }).join('')}</tbody></table>` : ''}
    </section>`;
  };
  return controller;
}
// END vendored ha-tools-email-history factory

// BEGIN vendored ha-tools-email-schedules factory
// Pure frontend controller; the existing integration owns scheduling and DST.
// Vendor the exported factory inside consumer IIFEs; no global or second scheduler.
function createHaToolsEmailSchedules({ changed = () => {}, timeoutMs = 8000,
  kind = 'log_digest', recipientEditor = false, projectPreview = null, contextLost = () => {} } = {}) {
  if (!['log_digest', 'energy_report'].includes(kind)) throw new Error('Unsupported schedule kind');
  // Addresses are deliberately separate from controller metadata/history/export.
  recipientEditor = recipientEditor === true && kind === 'energy_report';
  let privateRows = new Map(), privateDraft = null, pendingRecipients = null;
  let connectionOffline = false, browserOffline = globalThis.navigator?.onLine === false, watchedConnection = null;
  let unwatch = () => {};
  const recipients = value => {
    if (!Array.isArray(value) || value.length > 128 || value.some(v => typeof v !== 'string' || !v.trim() || v.length > 255 || /[\r\n]/.test(v)))
      throw { code: 'invalid_recipients' };
    return [...value];
  };
  // Missing channels is the historical email contract. Never infer a target
  // from list position; native defaults/availability belong to the host UI.
  const normalizeChannels = (value, allowEmpty = false) => {
    if (!Array.isArray(value) || value.length > 32 || (!allowEmpty && !value.length)) throw {code:'invalid_channels'};
    const result=[];
    for (let target of value) {
      if (typeof target === 'string' && target.startsWith('notify:')) target='notify.'+target.slice(7);
      if (typeof target !== 'string' || !(['email','persistent_notification'].includes(target) || /^notify\.[a-z0-9_]{1,128}$/.test(target))) throw {code:'invalid_channels'};
      if (!result.includes(target)) result.push(target);
    }
    return result;
  };
  const cloneRow = row => ({...row,...(Array.isArray(row.channels)?{channels:[...row.channels]}:{})});
  const editable = ['id', 'kind', 'cadence', 'time', 'enabled', 'timezone', 'weekday', 'month_day', 'channels'];
  let hass = null, context = null, epoch = 0, checked = false, rows = [], draft = null;
  let calendarCompatible = false, mailCompatible = false;
  let reading = null, writing = false, previewing = null, pendingExpected = null, preview = null;
  let status = { state: 'not_checked', reason: 'initial' }, previewStatus = { state: 'not_checked', reason: 'initial' };
  const cancellations = new Set();
  const capture = value => ({ user: value?.user?.id ?? value?.user ?? null, admin: value?.user?.is_admin === true,
    connection: value?.connection ?? null, online: !!value && !browserOffline && !connectionOffline && value.connected !== false && value.connection?.connected !== false });
  const allowed = () => !!hass && context?.admin && context?.online && !browserOffline && !connectionOffline && hass.user?.is_admin === true && hass.connected !== false && hass.connection?.connected !== false;
  const notify = () => changed();
  const reset = () => {
    epoch++; for (const cancel of [...cancellations]) cancel(); cancellations.clear();
    calendarCompatible = false; mailCompatible = false; checked = false; rows = []; draft = null; privateRows = new Map(); privateDraft = null; pendingRecipients = null; reading = null; writing = false; previewing = null;
    pendingExpected = null; preview = null; status = { state: 'not_checked', reason: 'initial' };
    previewStatus = { state: 'not_checked', reason: 'initial' };
  };
  const request = (source, message, holder = null) => new Promise((resolve, reject) => {
    let done = false;
    const finish = (fn, value) => { if (done) return; done = true; clearTimeout(timer); cancellations.delete(cancel); fn(value); };
    const cancel = () => finish(reject, { code: 'stale_context' });
    const deadline = message.type === 'ha_tools_email/preview_energy_report' && message.cadence === 'monthly' ? 120000 : timeoutMs;
    const timer = setTimeout(() => finish(reject, { code: 'request_timeout' }), deadline);
    cancellations.add(cancel);
    if (holder) holder.cancel = cancel;
    Promise.resolve().then(() => { if (!done && allowed()) return source.callWS(message); if (!done) throw { code: 'stale_context' }; }).then(value => finish(resolve, value), error => finish(reject, error));
  });
  const same = (expected, actual) => expected.deleted ? !actual : !!actual && editable.every(key =>
    key === 'channels' ? JSON.stringify(expected.channels || ['email']) === JSON.stringify(actual.channels || ['email']) : Object.prototype.hasOwnProperty.call(expected, key) ? actual[key] === expected[key] : key !== 'timezone' || actual[key] === undefined) &&
    (pendingRecipients === null || JSON.stringify(pendingRecipients) === JSON.stringify(privateRows.get(expected.id)));
  const cleanRows = result => {
    if (!result || !Array.isArray(result.schedules) || result.schedules.length > 5000) throw { code: 'invalid_response' };
    const ids = new Set(), nextPrivate = new Map();
    const cleanList = result.schedules.map(raw => {
      if (!raw || typeof raw.id !== 'string' || !/^[\w.:-]{1,255}$/.test(raw.id) || ids.has(raw.id) || typeof raw.kind !== 'string') throw { code: 'invalid_response' };
      ids.add(raw.id);
      // Only allowlisted calendar metadata is exposed; arbitrary stored fields stay on the server.
      if (recipientEditor && raw.kind === kind) nextPrivate.set(raw.id, recipients(raw.recipients ?? []));
      const clean = { id: raw.id, kind: ['log_digest', 'energy_report'].includes(raw.kind) ? raw.kind : 'unknown' };
      if (raw.kind === kind) {
        if(Object.hasOwn(raw,'channels')&&kind!=='energy_report')throw {code:'invalid_response'};
        for (const key of editable.filter(key => !['id', 'kind'].includes(key))) if (Object.prototype.hasOwnProperty.call(raw, key)) clean[key] = key === 'channels' ? normalizeChannels(raw[key]) : raw[key];
        if (raw.timezone !== undefined && typeof raw.timezone !== 'string') throw { code: 'invalid_response' };
        if (raw.weekday !== undefined && (!Number.isInteger(raw.weekday) || raw.weekday < 0 || raw.weekday > 6)) throw { code: 'invalid_response' };
        if (raw.month_day !== undefined && (!Number.isInteger(raw.month_day) || raw.month_day < 1 || raw.month_day > 31)) throw { code: 'invalid_response' };
        if (raw.timezone) try { new Intl.DateTimeFormat('en', { timeZone: raw.timezone }); } catch (_) { throw { code: 'invalid_response' }; }
        clean.next_fire = typeof raw.next_fire === 'string' && /^\d{4}-\d{2}-\d{2}T[\d:.]+(?:Z|[+-]\d{2}:\d{2})$/.test(raw.next_fire) && Number.isFinite(Date.parse(raw.next_fire)) ? raw.next_fire : null;
        clean.effective_timezone = null;
        if (typeof raw.effective_timezone === 'string' && raw.effective_timezone.length <= 128)
          try { new Intl.DateTimeFormat('en', { timeZone: raw.effective_timezone }); clean.effective_timezone = raw.effective_timezone; } catch (_) {}
      }
      if (raw.kind === kind && (!['daily', 'weekly', 'monthly'].includes(raw.cadence) ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(raw.time) || typeof raw.enabled !== 'boolean')) throw { code: 'invalid_response' };
      return clean;
    });
    privateRows = nextPrivate;
    return cleanList;
  };
  // list_schedules also exists in 2.1.2, which silently drops calendar fields.
  // Confirm the loaded integration through HA's manifest API before any mutation.
  const supportsCalendar = (manifest, minimumMinor = 2) => {
    if (manifest?.domain !== 'ha_tools_email' || typeof manifest.version !== 'string' ||
      !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(manifest.version)) return false;
    const version = manifest.version.split('.').map(Number);
    return version.every(Number.isSafeInteger) && version.join('.') === manifest.version && (version[0] > 2 || version[0] === 2 && version[1] >= minimumMinor);
  };
  const unavailable = error => ['unknown_command', 'not_found'].includes(error?.code);
  // HA Tools Email 2.5.1+ answers with this code while it is installed but not running.
  const notLoaded = error => error?.code === 'not_loaded' ||
    (error?.translation_domain === 'ha_tools_email' && error?.translation_key === 'not_loaded');
  const read = () => {
    if (!allowed()) return Promise.resolve();
    if (typeof hass.callWS !== 'function') { checked = true; status = { state: 'not_checked', reason: 'unavailable' }; notify(); return Promise.resolve(); }
    if (reading) return reading.promise;
    const token = { epoch, promise: null }, source = hass;
    reading = token; calendarCompatible = false; mailCompatible = false; checked = true; status = { state: pendingExpected ? 'unconfirmed' : 'not_checked', reason: 'loading' };
    token.promise = (async () => {
      try {
        const manifest = await request(source, { type: 'manifest/get', integration: 'ha_tools_email' }, token);
        if (epoch !== token.epoch || reading !== token || !allowed()) return;
        mailCompatible = supportsCalendar(manifest, 3);
        if (!supportsCalendar(manifest)) throw { code: 'not_found' };
        // The whole list, without offset and limit: every version answers it the same way (before 2.5.1 the extra
        // keys are refused as invalid_format), and a page would also count schedules of the other report type.
        const response = await request(source, { type: 'ha_tools_email/list_schedules' }, token);
        if (epoch !== token.epoch || reading !== token || !allowed()) return;
        rows = cleanRows(response); calendarCompatible = true;
        if (pendingExpected) {
          if (same(pendingExpected, rows.find(row => row.id === pendingExpected.id))) {
            const deleted = pendingExpected.deleted;
            pendingExpected = null; pendingRecipients = null; privateDraft = null; draft = null; status = { state: 'success', reason: deleted ? 'deleted' : 'saved' };
          } else status = { state: 'unconfirmed', reason: 'readback_mismatch' };
        } else status = { state: rows.some(row => row.kind === kind) ? 'success' : 'no_data', reason: 'loaded' };
      } catch (error) {
        if (epoch !== token.epoch || reading !== token || !allowed()) return;
        rows = []; privateRows.clear();
        status = { state: pendingExpected ? 'unconfirmed' : 'not_checked',
          reason: notLoaded(error) ? 'not_loaded' : unavailable(error) ? 'unavailable' : error?.code === 'request_timeout' ? 'read_timeout' : 'read_failed' };
      } finally { if (epoch === token.epoch && reading === token) { reading = null; notify(); } }
    })();
    notify(); return token.promise;
  };
  const validate = value => {
    if (Object.hasOwn(value,'channels')) { if(kind !== 'energy_report')throw {code:'invalid_channels'}; normalizeChannels(value.channels); }
    if (!['daily', 'weekly', 'monthly'].includes(value.cadence) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.time)) throw { code: 'invalid_fields' };
    if (value.timezone) {
      if (value.timezone.length > 128 || /^(posix\/|right\/)|^(localtime|posixrules)$/.test(value.timezone)) throw { code: 'invalid_timezone' };
      try { new Intl.DateTimeFormat('en', { timeZone: value.timezone }); } catch (_) { throw { code: 'invalid_timezone' }; }
    }
    if (value.cadence === 'weekly' && (!Number.isInteger(value.weekday) || value.weekday < 0 || value.weekday > 6)) throw { code: 'invalid_fields' };
    if (value.cadence === 'monthly' && (!Number.isInteger(value.month_day) || value.month_day < 1 || value.month_day > 31)) throw { code: 'invalid_fields' };
  };
  const save = async () => {
    if (!allowed() || !calendarCompatible || !draft || writing || reading || pendingExpected || !['success', 'no_data', 'error'].includes(status.state)) return;
    let expected;
    try {
      validate(draft);
      expected = { id: draft.id, kind, cadence: draft.cadence, time: draft.time, enabled: draft.enabled === true };
      if (Object.hasOwn(draft,'channels')) expected.channels=normalizeChannels(draft.channels);
      if (draft.timezone) expected.timezone = draft.timezone;
      if (draft.cadence === 'weekly') expected.weekday = draft.weekday;
      if (draft.cadence === 'monthly') expected.month_day = draft.month_day;
      if (recipientEditor && privateDraft !== null) expected.recipients = recipients(privateDraft);
    } catch (error) { status = { state: 'error', reason: error.code || 'invalid_fields' }; notify(); return; }
    const useHaTimezone = !!rows.find(row => row.id === draft.id)?.timezone && !draft.timezone;
    const requestEpoch = epoch, source = hass;
    pendingRecipients = expected.recipients ? [...expected.recipients] : null;
    pendingExpected = Object.fromEntries(Object.entries(expected).filter(([key]) => key !== 'recipients')); writing = true; status = { state: 'not_checked', reason: 'saving' }; notify();
    try {
      await request(source, { type: 'ha_tools_email/set_schedule', action: 'upsert', schedule: useHaTimezone ? { ...expected, use_ha_timezone: true } : expected });
      if (requestEpoch !== epoch || !allowed()) return;
      // The acknowledgement (and its embedded schedules) cannot confirm storage: use a separate read.
      await read();
    } catch (error) {
      if (requestEpoch !== epoch || !allowed()) return;
      const rejected = notLoaded(error) || ['invalid_payload', 'unauthorized', 'unknown_command', 'not_found'].includes(error?.code);
      if (rejected) { pendingExpected = null; pendingRecipients = null; }
      status = { state: rejected ? 'error' : 'unconfirmed', reason: notLoaded(error) ? 'not_loaded' : rejected ? 'save_rejected' : 'write_unknown' };
    } finally { if (requestEpoch === epoch) { writing = false; notify(); } }
  };
  const previewRead = (manual = null) => {
    if (!allowed() || (!manual && !calendarCompatible) || reading || previewing || writing || pendingExpected) return previewing?.promise || Promise.resolve();
    const selection = manual || draft || rows.find(row => row.kind === kind);
    if (!selection) return Promise.resolve();
    try { if (manual) {
      if (!['daily', 'weekly', 'monthly'].includes(selection.cadence) || !['rolling', 'calendar'].includes(selection.period_mode)) throw { code: 'invalid_fields' };
    } else validate(selection); } catch (error) { previewStatus = { state: 'error', reason: error.code }; notify(); return Promise.resolve(); }
    const token = { epoch, promise: null }, source = hass;
    const message = { type: 'ha_tools_email/' + (kind === 'energy_report' ? 'preview_energy_report' : 'preview_log_digest'), cadence: selection.cadence };
    if (kind === 'energy_report') message.calendar_period = true;
    if (selection.timezone) message.timezone = selection.timezone;
    previewing = token; preview = null; previewStatus = { state: 'not_checked', reason: 'loading' };
    token.promise = (async () => {
      try {
        if (manual) {
          const manifest = await request(source, { type: 'manifest/get', integration: 'ha_tools_email' }, token);
          if (epoch !== token.epoch || previewing !== token || !allowed()) return;
          if (!supportsCalendar(manifest, 3)) throw { code: 'mail_upgrade_required' };
        }
        if (manual || mailCompatible) {
          delete message.calendar_period;
          message.format = 'mail'; message.period_mode = manual?.period_mode || 'calendar';
          if (kind === 'log_digest' && manual?.max_entries !== undefined) message.max_entries = manual.max_entries;
        }
        const response = await request(source, message, token);
        if (epoch !== token.epoch || previewing !== token || !allowed()) return;
        if (message.format === 'mail') {
          const rawPeriod = response?.period;
          const from = rawPeriod?.from ?? (kind === 'energy_report' ? rawPeriod?.start : undefined);
          const to = rawPeriod?.to ?? (kind === 'energy_report' ? rawPeriod?.end : undefined);
          if (!response || response.cadence !== message.cadence || typeof response.subject !== 'string' ||
            typeof response.body !== 'string' || typeof response.html !== 'string' || response.html.length > 2000000 ||
            typeof from !== 'string' || typeof to !== 'string' ||
            !Number.isFinite(Date.parse(from)) || !Number.isFinite(Date.parse(to)) ||
            Date.parse(from) >= Date.parse(to) ||
            (rawPeriod.from != null && rawPeriod.start != null && Date.parse(rawPeriod.from) !== Date.parse(rawPeriod.start)) ||
            (rawPeriod.to != null && rawPeriod.end != null && Date.parse(rawPeriod.to) !== Date.parse(rawPeriod.end)) ||
            response.period.semantics !== (message.period_mode === 'calendar' ? 'previous_completed_calendar_period' :
              kind === 'log_digest' ? 'rolling_retained_last_observed' : 'rolling_completed_hours') ||
            typeof response.source !== 'object' || response.source === null ||
            response.source.name !== (kind === 'log_digest' ? 'system_log' : 'recorder') ||
            typeof response.source.complete !== 'boolean' ||
            typeof response.generated_at !== 'string' || !Number.isFinite(Date.parse(response.generated_at))) throw { code: 'invalid_response' };
          preview = { cadence: response.cadence, subject: response.subject, body: response.body, html: response.html,
            period: { ...response.period, from, to }, source: { ...response.source }, generated_at: response.generated_at,
            effective_timezone: response.effective_timezone };
          previewStatus = { state: response.source.status === 'no_data' ? 'no_data' : response.source.complete === false ? 'partial' : 'success', reason: 'loaded' }; return;
        }
        if (kind === 'energy_report') {
          if (typeof projectPreview !== 'function') throw { code: 'invalid_response' };
          const projected = projectPreview(response, message);
          if (!projected || !['success', 'partial', 'no_data'].includes(projected.state)) throw { code: 'invalid_response' };
          preview = projected.value; previewStatus = { state: projected.state, reason: 'loaded' };
          return;
        }
        if (!response || response.cadence !== message.cadence || !(response.total === null || (Number.isInteger(response.total) && response.total >= 0)) ||
          typeof response.period?.from !== 'string' || typeof response.period?.to !== 'string' ||
          response.period.semantics !== 'previous_completed_calendar_period' || typeof response.effective_timezone !== 'string' ||
          response.source?.name !== 'system_log' || response.source.count_semantics !== 'retained_aggregates' ||
          typeof response.source.complete !== 'boolean' || !Number.isInteger(response.source.retained_entries) ||
          response.source.retained_entries < 0) throw { code: 'invalid_response' };
        const c = response.source.coverage;
        const storedCoverage = c && typeof c === 'object' && !Array.isArray(c) &&
          typeof c.complete === 'boolean' && c.complete === response.source.complete &&
          Number.isFinite(c.covered_seconds) && c.covered_seconds >= 0 &&
          Number.isFinite(c.requested_seconds) && c.requested_seconds > 0 && c.covered_seconds <= c.requested_seconds
          ? { complete: c.complete, covered_seconds: c.covered_seconds, requested_seconds: c.requested_seconds } : null;
        preview = { cadence: response.cadence, total: response.total,
          unique_problems: Number.isInteger(response.unique_problems) && response.unique_problems >= 0 ? response.unique_problems : null,
          counts_complete: response.counts_complete === true,
          period: { from: response.period.from, to: response.period.to, semantics: response.period.semantics },
          effective_timezone: response.effective_timezone,
          source: { name: response.source.name, complete: response.source.complete, count_semantics: response.source.count_semantics, retained_entries: response.source.retained_entries, coverage: storedCoverage } };
        previewStatus = { state: response.source.complete ? (storedCoverage || response.source.retained_entries ? 'success' : 'no_data') : 'partial', reason: 'loaded' };
      } catch (error) {
        if (epoch !== token.epoch || previewing !== token || !allowed()) return;
        preview = null; previewStatus = { state: 'not_checked', reason: notLoaded(error) ? 'not_loaded' : error?.code === 'mail_upgrade_required' ? 'mail_upgrade_required' : unavailable(error) ? 'unavailable' : error?.code === 'request_timeout' ? 'read_timeout' : 'read_failed' };
      } finally { if (epoch === token.epoch && previewing === token) { previewing = null; notify(); } }
    })();
    notify(); return token.promise;
  };
  return {
    setContext(value) {
      if (watchedConnection !== (value?.connection ?? null)) {
        unwatch(); connectionOffline = false; watchedConnection = value?.connection ?? null;
        const source = watchedConnection;
        const disconnect = () => { if (watchedConnection !== source) return; connectionOffline = true; reset(); if (context) context.online = false; contextLost(); notify(); };
        const ready = () => { if (watchedConnection !== source) return; connectionOffline = false; reset(); if (context) context.online = !browserOffline && hass?.connected !== false; contextLost(); notify(); };
        const offline = () => { browserOffline = true; reset(); if (context) context.online = false; contextLost(); notify(); };
        const online = () => { browserOffline = false; reset(); if (context) context.online = !connectionOffline && hass?.connected !== false && source?.connected !== false; contextLost(); notify(); };
        source?.addEventListener?.('disconnected', disconnect); source?.addEventListener?.('ready', ready);
        globalThis.addEventListener?.('offline', offline); globalThis.addEventListener?.('online', online);
        unwatch = () => { source?.removeEventListener?.('disconnected', disconnect); source?.removeEventListener?.('ready', ready);
          globalThis.removeEventListener?.('offline', offline); globalThis.removeEventListener?.('online', online); };
      }
      const next = capture(value);
      if (!context || Object.keys(next).some(key => next[key] !== context[key]) || !next.admin || !next.online) reset();
      hass = value; context = next;
    },
    discard() { unwatch(); watchedConnection = null; reset(); hass = null; context = null; },
    online() { return allowed(); },
    recipientsFor(id) { return allowed() && recipientEditor && privateRows.has(id) ? [...privateRows.get(id)] : null; },
    recipientModel() { return allowed() && recipientEditor && draft && privateDraft !== null ? [...privateDraft] : null; },
    updateRecipients(value) {
      if (!allowed() || !recipientEditor || !draft || writing || pendingExpected) return;
      privateDraft = [...value];
    },
    ensureRead() { if (!checked && allowed()) return read(); },
    refresh() { if (!writing) return read(); },
    edit(id) {
      if (!allowed() || !calendarCompatible || writing || pendingExpected || reading || !['success', 'no_data', 'error'].includes(status.state)) return;
      const row = rows.find(value => value.id === id && value.kind === kind);
      if (!row) return;
      previewing?.cancel?.(); previewing = null;
      privateDraft = recipientEditor ? [...(privateRows.get(id) || [])] : null;
      draft = { ...cloneRow(row), timezone: row.timezone || '', weekday: row.weekday ?? 0, month_day: row.month_day ?? 1 };
      preview = null; previewStatus = { state: 'not_checked', reason: 'initial' }; notify();
    },
    create(options = {}) {
      if (!allowed() || !calendarCompatible || reading || writing || pendingExpected || !['success', 'no_data'].includes(status.state)) return;
      let newChannels;
      if(Object.hasOwn(options,'channels')) {try {if(kind!=='energy_report')throw {code:'invalid_channels'};newChannels=normalizeChannels(options.channels,true);}catch(error){status={state:'error',reason:error.code};notify();return;}}
      // New IDs are allocated only after the explicit New action, never on open.
      let id;
      try {
        if (globalThis.crypto?.randomUUID) id = globalThis.crypto.randomUUID();
        else {
          const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
          bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
          const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
          id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
        }
      } catch (_) { status = { state: 'error', reason: 'id_unavailable' }; notify(); return; }
      previewing?.cancel?.(); previewing = null;
      privateDraft = recipientEditor ? [] : null;
      draft = { id, kind, cadence: 'daily', time: '08:00', enabled: false,
        timezone: '', weekday: 0, month_day: 1, ...(newChannels?{channels:newChannels}:{}) };
      preview = null; previewStatus = { state: 'not_checked', reason: 'initial' }; notify();
    },
    update(key, value) {
      if (!allowed() || !draft || writing || pendingExpected || !editable.includes(key) || ['id', 'kind'].includes(key)) return;
      if(key==='channels') {try {if(kind!=='energy_report')throw {code:'invalid_channels'};value=normalizeChannels(value,true);}catch(error){status={state:'error',reason:error.code};notify();return;}}
      draft = { ...draft, [key]: value };
      // A preview belongs to its exact selection; invalidate callbacks after an edit.
      if (previewing) { previewing.cancel?.(); previewing = null; }
      preview = null; previewStatus = { state: 'not_checked', reason: 'initial' };
    },
    cancel() { draft = null; privateDraft = null; preview = null; previewing?.cancel?.(); previewing = null; previewStatus = { state: 'not_checked', reason: 'initial' }; notify(); },
    save, preview: () => previewRead(), previewMail: selection => previewRead({ ...selection }),
    clearPreview() { previewing?.cancel?.(); previewing = null; preview = null; previewStatus = { state: 'not_checked', reason: 'initial' }; },
    async remove(id) {
      if (!allowed() || !calendarCompatible || reading || writing || pendingExpected || !rows.some(row => row.id === id && row.kind === kind) || !['success', 'no_data', 'error'].includes(status.state)) return;
      const requestEpoch = epoch, source = hass;
      pendingExpected = { id, deleted: true }; pendingRecipients = null; writing = true;
      status = { state: 'not_checked', reason: 'saving' }; notify();
      try {
        await request(source, { type: 'ha_tools_email/set_schedule', action: 'delete', schedule_id: id });
        if (requestEpoch === epoch && allowed()) await read();
      } catch (error) {
        if (requestEpoch !== epoch || !allowed()) return;
        const rejected = notLoaded(error) || ['invalid_payload', 'unauthorized', 'unknown_command', 'not_found'].includes(error?.code);
        if (rejected) pendingExpected = null;
        status = { state: rejected ? 'error' : 'unconfirmed', reason: notLoaded(error) ? 'not_loaded' : rejected ? 'save_rejected' : 'write_unknown' };
      } finally { if (requestEpoch === epoch) { writing = false; notify(); } }
    },
    model() { return { rows: rows.map(cloneRow), draft: draft ? cloneRow(draft) : null, status: { ...status },
      reading: !!reading, writing, locked: !!pendingExpected, previewing: !!previewing,
      preview: preview ? { ...preview } : null, previewStatus: { ...previewStatus } }; }
  };
}


// Local presentation only: consumers supply the existing immutable backend HTML.
// Reuse this factory for Log manual/schedule frames without sharing card/user state.
function createHaToolsMailPresentation({ escape = value => String(value), language = () => 'en' } = {}) {
  let states = new Map();
  const stateFor = id => {
    if (!states.has(id)) states.set(id, { device: 'phone', theme: 'light' });
    return states.get(id);
  };
  const supportsTheme = html => /<meta\b(?=[^>]*\sname\s*=\s*["']ha-tools-mail-presentation["'])(?=[^>]*\scontent\s*=\s*["']1["'])[^>]*>/i.test(html.replace(/<!--[\s\S]*?-->/g, ''));
  const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src 'none'; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'">`;
  const text = (pl, en) => language() === 'pl' ? pl : en;
  return {
    clear() { states = new Map(); },
    render(html, id, title) {
      const state = stateFor(id), themed = supportsTheme(html);
      if (!themed) state.theme = 'light';
      const button = (group, value, label, disabled = false) => `<button type="button" data-mail-preview-${group}="${value}" aria-pressed="${state[group] === value}" ${disabled ? 'disabled' : ''} style="min-height:44px;min-width:44px;padding:8px 12px;font:inherit;border:1px solid var(--divider-color,#888);border-radius:8px;background:var(--card-background-color,#fff);color:var(--primary-text-color,#222);${disabled ? 'opacity:.5;cursor:not-allowed' : 'cursor:pointer'}">${label}</button>`;
      return `<div data-mail-presentation="${escape(id)}" style="min-width:0;max-width:100%">
        <div role="group" aria-label="${text('Rozmiar podglądu', 'Preview size')}" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0"><span>${text('Rozmiar:', 'Size:')}</span>${button('device', 'phone', text('Telefon', 'Phone'))}${button('device', 'desktop', text('Komputer', 'Computer'))}</div>
        <div role="group" aria-label="${text('Motyw podglądu', 'Preview theme')}" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0"><span>${text('Motyw:', 'Theme:')}</span>${button('theme', 'light', text('Jasny', 'Light'))}${button('theme', 'dark', text('Ciemny', 'Dark'), !themed)}</div>
        ${!themed ? `<p role="status">${text('Ciemny podgląd wymaga HA Tools Email 2.4+.', 'Dark preview requires HA Tools Email 2.4+.')}</p>` : ''}
        <div data-mail-preview-scroll style="max-width:100%;min-width:0;overflow-x:auto"><iframe id="${escape(id)}" title="${escape(title)}" sandbox="" referrerpolicy="no-referrer" style="display:block;box-sizing:border-box;width:${state.device === 'phone' ? 390 : 680}px;max-width:none;height:600px;border:1px solid var(--divider-color,#ddd);background:white"></iframe></div></div>`;
    },
    bind(root, id, html) {
      const frame = root.getElementById(id), state = stateFor(id), themed = supportsTheme(html);
      const controls = frame?.closest('[data-mail-presentation]');
      if (!controls) return;
      if (!themed) state.theme = 'light';
      const paint = () => {
        frame.style.width = `${state.device === 'phone' ? 390 : 680}px`;
        // Prefix before CSP and the untouched payload: explicit light also beats OS dark.
        const srcdoc = `<html data-mail-preview-theme="${state.theme}">` + csp + html;
        if (frame.srcdoc !== srcdoc) frame.srcdoc = srcdoc;
        for (const button of controls.querySelectorAll('button')) {
          const selected = button.dataset.mailPreviewDevice ? state.device === button.dataset.mailPreviewDevice : state.theme === button.dataset.mailPreviewTheme;
          button.setAttribute('aria-pressed', String(selected));
          button.style.fontWeight = selected ? '700' : '400';
          button.style.boxShadow = selected ? 'inset 0 0 0 2px var(--primary-color,#395fd1)' : '';
        }
      };
      for (const button of controls.querySelectorAll('button')) button.onclick = () => {
        if (button.disabled) return;
        const device = button.dataset.mailPreviewDevice, theme = button.dataset.mailPreviewTheme;
        if (device === 'phone' || device === 'desktop') state.device = device;
        if (themed && (theme === 'light' || theme === 'dark')) state.theme = theme;
        paint();
      };
      paint();
    }
  };
}
// END vendored ha-tools-email-schedules factory

  const OWN_SUPPORT_FOOTER = ENERGY_OPTIMIZER_DONATE_HTML;
  const LOCAL_BENTO_CSS = `.donate-section[data-source="own-card"]{margin:24px 0 4px;padding:18px 20px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;border:1px solid var(--bento-border);border-radius:var(--bento-radius-sm);background:var(--bento-primary-light);color:var(--bento-text)}.donate-section[data-source="own-card"] .donate-text{display:flex;flex-direction:column;gap:4px;flex:1;min-width:220px}.donate-section[data-source="own-card"] .donate-buttons{display:flex;flex-wrap:wrap;gap:8px}.donate-section[data-source="own-card"] a{color:var(--bento-primary);font-weight:700;text-decoration:none}`;

  /**
   * HA Energy Email Card v3.4.0
   * Send daily/weekly/monthly energy usage reports as HTML email.
   * v3.4.0: HA Tools Email v2.0.0 websocket backend for SMTP status, schedules, and send_now.
   *         HA-native persistent storage (input_text helpers) for cross-device sync.
   *         Legacy automation creation remains available when backend WS is unavailable.
   *         Auto-discovery of energy sensors and notify services.
   *         Falls back to manual config (sensor.energy_report_devices) if available.
   *
   * Config:
   *   type: custom:ha-energy-email
   *   title: Energy Email Reports          (optional)
   *   recipient: your@email.com            (optional, auto-detected from notify service)
   *   currency: EUR                        (optional, defaults to Home Assistant currency)
   *   energy_price: 0.30                   (optional tariff; no assumed default)
   *   notify_service: email_report         (optional, auto-detected)
   */
  // HA_ENERGY_REPORT_V53_START
'use strict';

// One read lane across identities. Invalidating a view does not cancel a wire.
function createEnergyReportV53({card, format}) {
  let root=null, identity=null, session=0, revision=0, intent=0, active=false;
  let ack=null, unsubscribe=null, raw=null, pending=null, capabilities=null, report=null;
  let status='idle', legacy=false, watched=null, offline=false, focusHint=null, stopped=false;
  let selection={period:'day',comparison:'previous'};
  const urls=new Set();
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const preferences=()=>{
    const ui=format.forHass(card._hass);
    return {key:ui.key,language:String(ui.language).startsWith('pl')?'pl':'en',date_language:String(ui.dateLanguage).startsWith('pl')?'pl':'en',timezone:ui.timeZone,
      hour_cycle:['h11','h12'].includes(ui.hourCycle)?'12':'24'};
  };
  const context=()=>{
    const h=card._hass,p=preferences();
    return [h?.connection,h?.user?.id,h?.user?.is_active,h?.user?.is_admin,h?.config?.time_zone,
      h?.connected,h?.connection?.connected,card.isConnected,offline,p.key,p.language,p.timezone,p.hour_cycle,
      JSON.stringify(h?.locale||{})];
  };
  const same=(a,b)=>a&&b&&a.length===b.length&&a.every((v,i)=>v===b[i]);
  const available=()=>card.isConnected && !!card._hass?.user?.id && card._hass?.user?.is_active!==false &&
    card._hass?.connected!==false && card._hass?.connection?.connected!==false && !offline;
  const mounted=()=>active&&root?.isConnected&&card._activeTab==='preview';
  const current=(s,r)=>mounted()&&s===session&&(r===undefined||r===revision)&&same(identity,context())&&available();
  const text=(en,pl)=>preferences().language==='pl'?pl:en;
  function purge(){const focused=root?.getRootNode()?.activeElement?.dataset?.energyReport;if(['period','comparison','anchor','read'].includes(focused))focusHint=focused;report=null;card._mailPreview?.clearPreview();card._backendReportPreviews=null;for(const url of urls)URL.revokeObjectURL(url);urls.clear();root?.replaceChildren();}
  function cancel(){
    session++;revision++;intent++;active=false;ack=null;pending=null;capabilities=null;legacy=false;status='idle';purge();
    if(unsubscribe){const dispose=unsubscribe;unsubscribe=null;try{dispose();}catch(_) {}}
    // raw remains occupied until the actual underlying request settles.
  }
  function unwatch(){
    if(!watched)return;
    watched.removeEventListener?.('disconnected',disconnected);watched.removeEventListener?.('ready',ready);
    window.removeEventListener('offline',disconnected);window.removeEventListener('online',ready);watched=null;
  }
  function disconnected(){offline=true;observe();paint();}
  function ready(){offline=false;const target=root;observe();if(target?.isConnected)mount(target);}
  function watch(){
    const connection=card._hass?.connection;if(watched===connection)return;
    unwatch();offline=false;watched=connection;
    connection?.addEventListener?.('disconnected',disconnected);connection?.addEventListener?.('ready',ready);
    window.addEventListener('offline',disconnected);window.addEventListener('online',ready);
  }
  function observe(){
    const next=context(),contextChanged=!same(identity,next);
    if(contextChanged){cancel();identity=next;}
    return {...state(),contextChanged};
  }
  function fallback(error){
    if(error?.code==='unknown_command'&&card._hass?.user?.is_admin===true&&available()){
      purge();capabilities=null;pending=null;legacy=true;status='legacy';paint();return true;
    }
    return false;
  }
  function queue(kind,request=null){pending={kind,request,session,revision,intent};pump();}
  function pump(){
    if(raw||!pending)return;
    const task=pending;pending=null;
    if(!current(task.session,task.revision)||legacy)return;
    const source=card._hass;
    const token={task};raw=token;
    Promise.resolve().then(()=>{
      if(!current(task.session,task.revision)||legacy)return null;
      return source.callWS(task.kind==='caps'?{type:'ha_tools_email/feature_capabilities'}:task.request);
    }).then(result=>{
      if(!current(task.session,task.revision)||legacy)return;
      if(task.kind==='caps'){
        const c=result?.capabilities?.energy_reports;
        if(result?.status!=='ready'||!c||['visible','read','execute'].some(k=>typeof c[k]!=='boolean'))throw Error('invalid_capabilities');
        capabilities={visible:c.visible,read:c.read,execute:c.execute};status=c.visible&&c.read?'idle':'denied';paint();
      } else {
        if(task.intent!==intent)return;
        const p=task.request;
        if(!capabilities?.visible||!capabilities?.read||!result||typeof result.snapshot_id!=='string'||!result.snapshot_id||
          ['html','text','csv'].some(k=>typeof result[k]!=='string')||result.context?.access_purpose!=='report_read'||
          result.period?.kind!==p.period||result.display?.language!==p.language||result.display?.date_language!==p.date_language||result.display?.timezone!==p.timezone||result.display?.hour_cycle!==p.hour_cycle)throw Error('invalid_report');
        report={snapshot_id:result.snapshot_id,html:result.html,text:result.text,csv:result.csv};status='ready';paint();
      }
    }).catch(error=>{
      if(!current(task.session,task.revision)||task.kind==='report'&&task.intent!==intent)return;
      if(!fallback(error)){purge();if(task.kind==='caps'||error?.code==='unauthorized')capabilities=null;status=error?.code==='unauthorized'?'denied':'error';stopped=energyNotLoadedV53(error);paint();}
    }).finally(()=>{if(raw===token)raw=null;pump();});
  }
  function signal(){
    if(!mounted())return;
    revision++;intent++;pending=null;capabilities=null;legacy=false;status='loading';purge();paint();queue('caps');
  }
  function start(){
    if(active)return;
    if(!available()){status='error';return;}
    active=true;identity=context();status='loading';const s=session;
    const connection=card._hass.connection;
    if(typeof connection?.subscribeMessage!=='function'){status='error';paint();return;}
    ack=Promise.resolve().then(()=>{
      if(!current(s))return null;
      return connection.subscribeMessage(()=>{if(current(s)&&unsubscribe)signal();},{type:'ha_tools_email/subscribe_analysis_updates'});
    }).then(dispose=>{
      if(typeof dispose!=='function'){if(current(s))throw Error('subscription_unavailable');return;}
      if(!current(s)){try{dispose();}catch(_){}return;}
      unsubscribe=dispose;queue('caps');
    }).catch(error=>{if(current(s)&&!fallback(error)){status='error';stopped=energyNotLoadedV53(error);purge();paint();}});
  }
  function read(){
    observe();if(!mounted()||legacy||!unsubscribe||!capabilities?.visible||!capabilities?.read)return;
    intent++;purge();status='loading';
    const p=preferences();const request={type:'ha_tools_email/energy_report',...selection,language:p.language,date_language:p.date_language,timezone:p.timezone,hour_cycle:p.hour_cycle};
    queue('report',request);paint();
  }
  function navigate(){
    const admin=card._hass?.user?.is_admin===true;
    for(const tab of ['schedule','send','config','history']){
      if(!admin){card.shadowRoot.querySelector('.tabs [data-tab="'+tab+'"]')?.remove();card.shadowRoot.querySelector('#email-tab-select option[value="'+tab+'"]')?.remove();}
    }
    if(capabilities?.visible===false){card.shadowRoot.querySelector('.tabs [data-tab="preview"]')?.remove();card.shadowRoot.querySelector('#email-tab-select option[value="preview"]')?.remove();}
  }
  function download(kind){
    observe();if(!mounted()||!report||!capabilities?.read||!capabilities?.visible)return;
    const types={csv:['text/csv;charset=utf-8','csv'],text:['text/plain;charset=utf-8','txt'],html:['text/html;charset=utf-8','html']};
    if(!types[kind])return;
    const [type,extension]=types[kind],snapshot=report;
    const url=URL.createObjectURL(new Blob([snapshot[kind]],{type}));urls.add(url);
    const anchor=root.ownerDocument.createElement('a');anchor.href=url;
    anchor.download='energy-report-'+snapshot.snapshot_id.replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,96)+'.'+extension;
    root.append(anchor);try{anchor.click();}finally{anchor.remove();URL.revokeObjectURL(url);urls.delete(url);}
  }
  function action(event){
    const node=event.target.closest?.('[data-energy-report]');if(!node||!root?.contains(node))return;
    const name=node.dataset.energyReport;
    if(event.type==='click'){
      if(name==='read')read();else if(name.startsWith('download-'))download(name.slice(9));else if(name==='retry'){if(unsubscribe)signal();else{cancel();identity=context();start();paint();}}
      return;
    }
    if(!['period','anchor','comparison'].includes(name))return;
    const value=node.value;
    if(name==='period'&&!['day','week','month','year'].includes(value))return;
    if(name==='comparison'&&!['previous','year_ago','same_weekday','mean7'].includes(value))return;
    if(name==='anchor'&&value&&!/^\d{4}-\d{2}-\d{2}$/.test(value))return;
    if(name==='anchor'&&!value)delete selection.anchor;else selection[name]=value;
    const choices=selection.period==='day'?['previous','same_weekday','mean7']:['previous','year_ago'];
    if(!choices.includes(selection.comparison))selection.comparison='previous';
    intent++;if(pending?.kind==='report')pending=null;purge();status=capabilities?.read?'idle':status;paint();
  }
  function paint(){
    if(!root?.isConnected||card._activeTab!=='preview')return;
    navigate();
    if(legacy){
      // Old mail preview is still explicitly requested by an active administrator.
      root.innerHTML=card._tabPreview();card._bindMailControls();card._bindMailFrame('manual-mail-frame',card._mailPreview.model().preview);return;
    }
    const focus=root.getRootNode().activeElement?.dataset?.energyReport||focusHint;focusHint=null;
    const labels=preferences().language==='pl'?['Dzień','Tydzień','Miesiąc','Rok']:['Day','Week','Month','Year'];
    const comparisons=selection.period==='day'?['previous','same_weekday','mean7']:['previous','year_ago'];
    const names={previous:text('Previous period','Poprzedni okres'),same_weekday:text('Same weekday','Ten sam dzień tygodnia'),mean7:text('Mean of 7 previous days','Średnia z 7 poprzednich dni'),year_ago:text('Same period last year','Ten sam okres rok temu')};
    const message=status==='ready'?text('Report ready. Downloads use the same report.','Raport gotowy. Pliki zawierają ten sam raport.'):status==='loading'?text('Loading…','Wczytywanie…'):status==='denied'?text('Ask your administrator for access to energy reports.','Poproś administratora o dostęp do raportów energii.'):status==='error'&&stopped?energyNotLoadedTextV53(preferences().language==='pl',card._hass?.user?.is_admin===true):status==='error'?text('Report unavailable. Check access and update HA Tools Email, then retry.','Raport niedostępny. Sprawdź dostęp i zaktualizuj HA Tools Email, a następnie ponów.'):text('Choose a period and read your energy report here. Email setup is optional.','Wybierz okres i odczytaj raport energii tutaj. Konfiguracja email jest opcjonalna.');
    const enabled=available()&&capabilities?.visible&&capabilities?.read;
    const select=(name,title,values)=>`<label style="display:grid;gap:4px">${title}<select id="energy-report-${name}" data-energy-report="${name}">${values.map(([value,label])=>`<option value="${value}" ${selection[name]===value?'selected':''}>${esc(label)}</option>`).join('')}</select></label>`;
    root.innerHTML=`<section aria-label="${text('Energy report','Raport energii')}" style="min-width:0;overflow-wrap:break-word;font-size:14px"><h3>${text('Energy report in Home Assistant','Raport energii w Home Assistant')}</h3><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px">${select('period',text('Period','Okres'),['day','week','month','year'].map((v,i)=>[v,labels[i]]))}<label style="display:grid;gap:4px">${text('Date in the measurement calendar (optional)','Data w kalendarzu pomiarów (opcjonalnie)')}<input id="energy-report-anchor" type="date" data-energy-report="anchor" value="${esc(selection.anchor||'')}" style="min-height:44px;font:inherit"></label>${select('comparison',text('Compare with','Porównaj z'),comparisons.map(v=>[v,names[v]]))}</div><p data-energy-report="status" role="status">${message}</p><button id="energy-report-read" type="button" data-energy-report="read" ${enabled?'':'disabled'}>${text('Read report','Odczytaj raport')}</button>${status==='error'||status==='denied'?`<button type="button" data-energy-report="retry">${text('Check access again','Sprawdź dostęp ponownie')}</button>`:''}<div data-energy-report="output"></div></section>`;
    if(report&&enabled){
      const output=root.querySelector('[data-energy-report="output"]'),doc=root.ownerDocument;
      const frame=doc.createElement('iframe');frame.dataset.energyReport='html';frame.title=text('Energy report','Raport energii');frame.setAttribute('sandbox','');frame.setAttribute('referrerpolicy','no-referrer');frame.style.cssText='width:100%;height:560px;border:0;display:block;';
      frame.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">'+report.html;
      output.append(frame);
      const details=doc.createElement('details'),summary=doc.createElement('summary'),pre=doc.createElement('pre');summary.textContent=text('Text and full numbers','Tekst i pełne liczby');pre.dataset.energyReport='text';pre.textContent=report.text;pre.style.cssText='white-space:pre-wrap;overflow-wrap:break-word;font:inherit;';details.append(summary,pre);output.append(details);
      for(const [kind,label] of [['csv','CSV'],['text',text('Text','Tekst')],['html','HTML']]){const button=doc.createElement('button');button.type='button';button.dataset.energyReport='download-'+kind;button.textContent=text('Download ','Pobierz ')+label;output.append(button);}
    }
    if(focus)root.querySelector('[data-energy-report="'+focus+'"]')?.focus({preventScroll:true});
  }
  function mount(next){
    watch();observe();
    if(!next?.isConnected||!card.isConnected){stop();return;}
    if(root!==next){if(root){root.removeEventListener('click',action);root.removeEventListener('change',action);root.replaceChildren();}root=next;root.addEventListener('click',action);root.addEventListener('change',action);}
    start();paint();
  }
  function stop(){cancel();unwatch();if(root){root.removeEventListener('click',action);root.removeEventListener('change',action);root.replaceChildren();root=null;}identity=null;}
  function state(){return {status,report:report?{...report}:null,capabilities:capabilities?{...capabilities}:null,legacy,selection:{...selection}};}
  return {mount,stop,observe,state,read};
}
// HA_ENERGY_REPORT_V53_END

// HA_FEATURE_ACCESS_V53_START
"use strict";

// Settings only. This editor never derives grants from visibility or from a user list.
// Native HA authorization is independently rechecked by the backend on every call.
function createFeatureAccessV53({card, guard}) {
  const catalog={energy_analysis:['visible','read'],energy_tariff:['visible','read','execute'],energy_reports:['visible','read','execute'],log_reports:['visible','read','execute']};
  const modes=['inherit','household','admin','selected_users'];
  const clone=value=>value===null?null:JSON.parse(JSON.stringify(value));
  const canonical=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
  const language=()=>String(card._hass?.locale?.language||card._hass?.language||card._lang||'en').startsWith('pl');
  const text=(en,pl)=>language()?pl:en;
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const userId=id=>typeof id==='string'&&id.length>0&&id.length<=128&&id===id.trim()&&!/[\u0000-\u001f\u007f-\u009f]/.test(id);
  function policy(value) {
    if(!value||typeof value!=='object'||Array.isArray(value)||value.schema!==1||!value.features||typeof value.features!=='object'||Array.isArray(value.features)||Object.keys(value).sort().join(',')!=='features,schema')throw {code:'invalid_feature_access'};
    if(JSON.stringify(value).length>65536)throw {code:'invalid_feature_access'};
    for(const [feature,operations] of Object.entries(value.features)) {
      if(!Object.hasOwn(catalog,feature)||!operations||typeof operations!=='object'||Array.isArray(operations))throw {code:'invalid_feature_access'};
      for(const [operation,rule] of Object.entries(operations)) {
        if(!catalog[feature].includes(operation)||!rule||!modes.includes(rule.mode)||Array.isArray(rule))throw {code:'invalid_feature_access'};
        const selected=rule.mode==='selected_users',keys=Object.keys(rule).sort().join(',');
        if(keys!=='mode'&&(!selected||keys!=='mode,user_ids'))throw {code:'invalid_feature_access'};
        if(selected&&rule.user_ids!==undefined&&(!Array.isArray(rule.user_ids)||rule.user_ids.length>128||!rule.user_ids.every(userId)))throw {code:'invalid_feature_access'};
      }
    }
    return clone(value);
  }
  function envelope(value) {
    if(value?.status!=='ready'||!Number.isSafeInteger(value.revision)||value.revision<0)throw {code:'invalid_feature_access'};
    return {policy:policy(value.policy),revision:value.revision};
  }
  let root=null,identity=null,generation=0,opened=false,running=false,pendingLoad=false;
  let draft=null,revision=null,baseline=null,users=[],usersUnavailable=false,dirty=false,blocked=false,revoked=false,status='idle';
  let unsubscribe=null,unsubscribeWire=null;
  const same=(a,b)=>a&&b&&a.length===b.length&&a.every((v,i)=>v===b[i]);
  const context=()=>{const t=guard.observe();return [t.connection,t.callWS,t.user,t.admin,t.owner,t.active,t.groups,t.groupIds,t.connected,t.online,card._hass?.connected,card.isConnected,card._activeTab,t.epoch];};
  const allowed=()=>card.isConnected&&card._activeTab==='config'&&card._hass?.connected!==false&&guard.current(guard.observe(),true);
  const active=()=>allowed()&&opened&&root?.open&&root.isConnected&&!revoked;
  const busy=()=>running||guard.occupied();
  function clear(close=true) {
    generation++;pendingLoad=false;draft=null;revision=null;baseline=null;users=[];dirty=false;blocked=false;revoked=false;usersUnavailable=false;status='idle';
    // running and the shared guard's raw occupation intentionally survive epochs.
    if(close){opened=false;if(root)root.open=false;}
    root?.querySelector('[data-feature-access-body]')?.replaceChildren();
  }
  function observe() {
    const next=context(),contextChanged=!same(identity,next);
    if(contextChanged) {
      if(!same(identity?.slice(0,-1),next.slice(0,-1)))clear();
      else {
        // A tariff/config epoch is not a user gesture to discard an access draft.
        // Keep it, fence old responses and require an explicit policy reload.
        generation++;pendingLoad=false;blocked=true;
        if(!revoked)status=draft?'conflict':'error';
      }
      identity=next;paint();
    }
    return {contextChanged};
  }
  const current=(g,token)=>g===generation&&active()&&guard.current(token,true)&&same(identity,context());
  function failure(error,writing=false) {
    if(error?.code==='unauthorized'||error?.code==='not_allowed') {
      generation++;pendingLoad=false;draft=null;revision=null;baseline=null;users=[];usersUnavailable=false;dirty=false;blocked=true;revoked=true;status='denied';
    } else if(energyNotLoadedV53(error)) {
      // Refused before anything was written: the draft stays and can be saved again.
      status=writing?'not_saved_stopped':'stopped';
    } else {
      if(writing)blocked=true;
      status=error?.code==='unknown_command'?'unsupported':error?.code==='feature_access_revision_conflict'||error?.code==='feature_access_changed'?'conflict':writing?'unconfirmed':'error';
    }
  }
  function queueLoad() {
    observe();if(!active())return;
    pendingLoad=true;status='loading';paint();pump();
  }
  function nativeUsers(value) {
    if(!Array.isArray(value))throw {code:'user_list_unavailable'};
    const ids=new Set(),result=[];
    for(const user of value) {
      if(!user||!userId(user.id)||ids.has(user.id)||user.system_generated===true)continue;
      ids.add(user.id);result.push({id:user.id,name:typeof user.name==='string'&&user.name.trim()?user.name.slice(0,256):text('Unnamed account','Konto bez nazwy'),active:user.is_active!==false});
    }
    return result.sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
  }
  async function pump() {
    if(!pendingLoad||running||guard.occupied()||!active())return;
    pendingLoad=false;running=true;
    const g=generation,token=guard.observe();status='loading';paint();
    try {
      const result=envelope(await guard.call(token,{type:'ha_tools_email/get_feature_access'},true));
      if(!current(g,token))return;
      let choices=[],unavailable=false;
      try {choices=nativeUsers(await guard.call(token,{type:'config/auth/list'},true));}
      catch(error){if(error?.code==='unauthorized'||error?.code==='not_allowed')throw error;unavailable=true;}
      if(!current(g,token))return;
      draft=result.policy;revision=result.revision;baseline=canonical(draft);dirty=false;blocked=false;users=choices;usersUnavailable=unavailable;status='ready';
    } catch(error) {if(current(g,token))failure(error);}
    finally {running=false;paint();pump();}
  }
  async function save() {
    observe();if(!active()||busy()||blocked||!dirty||draft===null||revision===null)return;
    const g=generation,token=guard.observe(),expected=revision,sent=policy(draft);
    running=true;status='saving';paint();
    try {
      const result=envelope(await guard.call(token,{type:'ha_tools_email/set_feature_access',policy:sent,expected_revision:expected},true));
      if(!current(g,token))return;
      if(result.revision!==expected+1||canonical(result.policy)!==canonical(sent))throw {code:'feature_access_save_unconfirmed'};
      draft=result.policy;revision=result.revision;baseline=canonical(draft);dirty=false;blocked=false;status='saved';
    } catch(error) {if(current(g,token))failure(error,true);}
    finally {running=false;paint();pump();}
  }
  function changed() {dirty=canonical(draft)!==baseline;if(!blocked)status='ready';paint();}
  function action(event) {
    const node=event.target.closest?.('[data-feature-access]');if(!node||!root?.contains(node))return;
    if(event.type==='click') {if(node.dataset.featureAccess==='save')void save();else if(node.dataset.featureAccess==='reload'&&!busy()&&!revoked)queueLoad();return;}
    observe();if(!active()||busy()||!draft)return;
    const row=node.closest('[data-access-feature]'),feature=row?.dataset.accessFeature,operation=row?.dataset.accessOperation;
    if(!Object.hasOwn(catalog,feature)||!catalog[feature].includes(operation))return;
    if(node.dataset.featureAccess==='mode') {
      if(!modes.includes(node.value))return;
      const previous=draft.features[feature]?.[operation];
      const rule={mode:node.value};if(node.value==='selected_users')rule.user_ids=previous?.mode==='selected_users'?[...(previous.user_ids||[])]:[];
      (draft.features[feature]||={})[operation]=rule;changed();
    } else if(node.dataset.featureAccess==='user') {
      const user=users[Number(node.dataset.accessUser)],rule=draft.features[feature]?.[operation];
      if(!user?.active||rule?.mode!=='selected_users')return;
      const ids=new Set(rule.user_ids||[]);if(node.checked)ids.add(user.id);else ids.delete(user.id);
      if(ids.size>128)return;rule.user_ids=[...ids].sort();changed();
    }
  }
  function toggle() {
    if(!root)return;
    const next=root.open;if(next===opened)return;
    if(!next){clear();paint();return;}
    observe();if(!allowed()){root.open=false;return;}
    opened=true;queueLoad();
  }
  function watch() {
    if(unsubscribe)return;
    unsubscribe=guard.subscribe(()=>{root?.querySelector('[data-feature-access-body]')?.replaceChildren();queueMicrotask(()=>{observe();paint();});});
    unsubscribeWire=guard.subscribeWire(()=>queueMicrotask(()=>{observe();paint();pump();}));
  }
  function message() {
    if(!allowed()||status==='denied')return text('Administrator access is required. Reopen after your account access is confirmed.','Wymagany jest dostęp administratora. Otwórz ponownie po potwierdzeniu uprawnień konta.');
    if(status==='unsupported')return text('Update HA Tools Email to manage household access, then reload. No changes were saved.','Zaktualizuj HA Tools Email, aby zarządzać dostępem domowników, a następnie wczytaj ponownie. Nie zapisano zmian.');
    if(status==='conflict')return text('Access settings changed elsewhere. Your changes are kept here. Reload before saving.','Ustawienia dostępu zmieniły się w innym miejscu. Twoje zmiany zachowano tutaj. Przed zapisem wczytaj ponownie.');
    if(status==='unconfirmed')return text('Save could not be confirmed. Your draft is kept. Reload before trying another save.','Nie udało się potwierdzić zapisu. Zachowano szkic. Wczytaj ponownie przed kolejnym zapisem.');
    if(['stopped','not_saved_stopped'].includes(status))return (status==='stopped'?'':text('No changes were saved. ','Nie zapisano zmian. '))+esc(energyNotLoadedTextV53(text('en','pl')==='pl',true));
    if(status==='error')return text('Access settings could not be read. Reload to try again.','Nie udało się odczytać ustawień dostępu. Wczytaj ponownie, aby ponowić próbę.');
    if(busy()||pendingLoad)return text('Waiting for the current operation…','Oczekiwanie na bieżącą operację…');
    if(usersUnavailable&&status==='ready')return text('Access loaded. The user account list is unavailable; saved choices are kept.','Wczytano dostęp. Lista kont użytkowników jest niedostępna; zachowano zapisane wybory.');
    if(status==='saved')return text('Saved. Home Assistant still checks each user’s own permissions.','Zapisano. Home Assistant nadal sprawdza własne uprawnienia każdego użytkownika.');
    return dirty?text('Unsaved changes. Save to apply them.','Niezapisane zmiany. Użyj Zapisz, aby je zastosować.'):text('Choose access separately for each action.','Ustaw dostęp osobno dla każdego działania.');
  }
  function paint() {
    const body=root?.querySelector('[data-feature-access-body]');if(!body)return;
    if(!opened){body.replaceChildren();return;}
    const focus=root.getRootNode().activeElement?.id,disabled=!active()||busy()||pendingLoad;
    const titles={energy_analysis:text('Energy analysis','Analiza energii'),energy_tariff:text('Energy tariffs','Taryfy energii'),energy_reports:text('Energy reports','Raporty energii'),log_reports:text('Log reports','Raporty dziennika')};
    const operations={visible:text('Visible in the interface','Widoczność w interfejsie'),read:text('Read data','Odczyt danych'),execute:text('Run actions or change settings','Uruchamianie działań lub zmiana ustawień')};
    const modeName={inherit:text('Default','Domyślnie'),household:text('Household','Domownicy'),admin:text('Administrators','Administratorzy'),selected_users:text('Selected users','Wybrani użytkownicy')};
    const defaultRole=(feature,operation)=>feature==='energy_analysis'||feature==='energy_tariff'&&operation!=='execute'?modeName.household:modeName.admin;
    const row=(feature,operation)=>{
      const rule=draft.features[feature]?.[operation]||{mode:'inherit'},prefix='feature-access-'+feature+'-'+operation;
      let choices='';
      if(rule.mode==='selected_users') {
        const ids=new Set(rule.user_ids||[]),available=new Set(users.map(user=>user.id));
        choices=users.map((user,index)=>!user.active&&!ids.has(user.id)?'':`<label class="fa-user"><input id="${prefix}-user-${index}" type="checkbox" data-feature-access="user" data-access-user="${index}" ${ids.has(user.id)?'checked':''} ${disabled||!user.active?'disabled':''}><span>${esc(user.name)}${!user.active?' ('+text('inactive; saved choice retained','nieaktywne; zachowano wybór')+')':''}</span></label>`).join('');
        const missing=[...ids].filter(id=>!available.has(id)).length;
        if(missing)choices+=`<p>${missing} ${text('saved account choices are unavailable; they are kept.','zapisanych kont jest niedostępnych; zachowano je.')}</p>`;
        if(!users.some(user=>user.active))choices+=`<p>${text('No available accounts to add. Existing choices are kept.','Brak dostępnych kont do dodania. Zachowano dotychczasowe wybory.')}</p>`;
      }
      return `<div class="fa-rule" data-access-feature="${feature}" data-access-operation="${operation}"><label for="${prefix}">${operations[operation]}</label><select id="${prefix}" data-feature-access="mode" ${disabled?'disabled':''}>${modes.map(mode=>`<option value="${mode}" ${mode===rule.mode?'selected':''}>${modeName[mode]}${mode==='inherit'?' ('+defaultRole(feature,operation)+')':''}</option>`).join('')}</select>${choices}</div>`;
    };
    body.innerHTML=`<style>[data-feature-access-body]{font-size:14px;overflow-wrap:break-word;min-width:0}[data-feature-access-body] fieldset{border:1px solid var(--divider-color,#888);border-radius:8px;margin:16px 0;padding:12px;min-width:0}[data-feature-access-body] legend{font-weight:600;padding:0 4px}[data-feature-access-body] .fa-rule{display:grid;gap:6px;margin:10px 0}[data-feature-access-body] select,[data-feature-access-body] button{font:inherit;min-height:44px;color:var(--primary-text-color,#202124);background:var(--card-background-color,#fff);border:1px solid var(--divider-color,#888);border-radius:8px;padding:8px;max-width:100%}[data-feature-access-body] .fa-user{display:flex;align-items:center;gap:8px;min-height:44px}[data-feature-access-body] .fa-user input{width:22px;height:22px;flex:0 0 auto}[data-feature-access-body] :focus-visible{outline:3px solid var(--primary-color,#1565c0);outline-offset:2px}[data-feature-access-body] .fa-actions{display:flex;flex-wrap:wrap;gap:8px}</style>
      <p data-feature-access="explanation">${text('Visibility controls whether a feature is shown; visibility does not grant permission to read data or run actions. Home Assistant permissions remain the upper bound for each user. Active administrators retain access. Default keeps the existing household and administrator rules.','Widoczność określa, czy funkcja jest pokazywana; widoczność nie nadaje uprawnień do odczytu ani uruchamiania działań. Uprawnienia Home Assistant pozostają górną granicą dla każdego użytkownika. Aktywni administratorzy zachowują dostęp. Domyślnie zachowuje dotychczasowe reguły domowników i administratorów.')}</p>
      <p data-feature-access="status" role="status" aria-live="polite">${message()}</p>
      ${usersUnavailable?`<p>${text('The account list is unavailable. Existing selected users are kept. Reload to try again.','Lista kont jest niedostępna. Zachowano dotychczasowych wybranych użytkowników. Wczytaj ponownie, aby spróbować jeszcze raz.')}</p>`:''}
      ${draft?Object.keys(catalog).map(feature=>`<fieldset><legend>${titles[feature]}</legend>${catalog[feature].map(op=>row(feature,op)).join('')}</fieldset>`).join(''):''}
      <div class="fa-actions"><button id="feature-access-save" type="button" data-feature-access="save" ${disabled||blocked||!dirty||!draft?'disabled':''}>${text('Save','Zapisz')}</button><button id="feature-access-reload" type="button" data-feature-access="reload" ${!active()||busy()?'disabled':''}>${dirty?text('Discard changes and reload','Odrzuć zmiany i wczytaj ponownie'):text('Reload','Wczytaj ponownie')}</button></div>
      <p>${text('Closing this section discards unsaved changes.','Zamknięcie tej sekcji odrzuca niezapisane zmiany.')}</p>`;
    if(focus)body.querySelectorAll('[id]').forEach(node=>{if(node.id===focus)node.focus({preventScroll:true});});
  }
  function mount(next) {
    observe();watch();
    if(!next?.isConnected||!allowed()){stop();return;}
    if(root!==next){if(root){root.removeEventListener('click',action);root.removeEventListener('change',action);root.removeEventListener('toggle',toggle);root.replaceChildren();}root=next;root.open=opened;root.addEventListener('click',action);root.addEventListener('change',action);root.addEventListener('toggle',toggle);paint();}
  }
  function stop() {
    clear();if(root){root.removeEventListener('click',action);root.removeEventListener('change',action);root.removeEventListener('toggle',toggle);root.replaceChildren();root=null;}
    unsubscribe?.();unsubscribeWire?.();unsubscribe=null;unsubscribeWire=null;identity=null;
  }
  function state() {observe();return {draft:clone(draft),revision,users:clone(users),dirty,status,opened,busy:busy()};}
  return {mount,stop,observe,state};
}
// HA_FEATURE_ACCESS_V53_END

  // Schedules shown at a time on the Schedule tab.
  const ENERGY_SCHEDULE_PAGE = 25;

  class HAEnergyEmail extends HTMLElement {
    static getConfigElement() { return document.createElement('ha-energy-email-editor'); }
    constructor() {
      super();
      this._lang = (navigator.language || '').startsWith('pl') ? 'pl' : 'en';
      this.attachShadow({ mode: 'open' });
      this._toolId = this.tagName.toLowerCase().replace('ha-', '');
      this._hass = null;
      this._config = {
        title: 'Energy Email Reports',
        recipient: '',
        currency: '',
        energy_price: null,
        energy_tariff_mode: 'flat',
        energy_price_day: null,
        energy_price_night: null,
        energy_price_weekday: null,
        energy_price_weekend: null,
        energy_price_wd_day: null,
        energy_price_wd_night: null,
        energy_price_we_day: null,
        energy_price_we_night: null,
        energy_day_hour_start: 6,
        energy_night_hour_start: 22,
        notify_service: '',
      };
      this._activeTab = 'overview';
      this._emailContextVersion = 0;
      this._emailContextIdentity = null;
      this._backendConfigRead = null;
      this._serverSchedules = createHaToolsEmailSchedules({ kind: 'energy_report', recipientEditor: true,
        projectPreview: (response, message) => this._projectCalendarPreview(response, message),
        contextLost: () => { this._clearEmailContext(); this._scheduleSaveFocus = null; this._render(); },
        changed: () => { if (this._activeTab === 'schedule') this._renderTab(); } });
      this._mailPresentation = createHaToolsMailPresentation({ escape: _esc, language: () => this._lang });
      this._mailCadence = 'daily';
      this._mailPeriodMode = 'rolling';
      this._scheduleShown = ENERGY_SCHEDULE_PAGE; this._schedulePinned = null;
      this._mailPreview = createHaToolsEmailSchedules({ kind: 'energy_report',
        changed: () => { if (this._activeTab === 'preview') this._renderTab(); } });
      this._attemptHistory = createHaToolsEmailHistory({ escape: _esc, changed: () => { if (this._activeTab === 'history') this._renderTab(); } });
      this._lastSent = {};
      this._lastSentOutcome = {};
      this._sending = false;
      this._firstRender = false;
      this._lastRenderTime = 0;
      this._renderScheduled = false;
      this._timers = new Set();
      this._reportPeriod = 'week';
      this._overviewPeriod = 'day';
      this._discoveredDevices = null;
      this._detectedRecipient = null;
      this._detectedService = null;
      this._helpersChecked = false;
      this._helpersReady = false;
      this._discoveryDone = false;
      this._excludedDevices = new Set();
      this._devicePage = 0;
      this._devicesPerPage = 20;
      // Default schedule times
      this._scheduleDefaults = { daily: '07:30', weekly_day: 'mon', weekly_time: '08:00', monthly_time: '08:00' };
      this._emailBackendChecked = false;
      this._emailBackendAvailable = false;
      this._emailBackendReportsUnsupported = false;
      this._emailBackendConfig = null;
      this._emailBackendError = null;
      this._emailBackendMissing = false;
      this._emailBackendNotLoaded = false;
      this._backendReportPreviews = {};
      this._emailSchedules = [];
      this._scheduleBusy = {};
      this._legacySchedules = this._loadLegacySchedules();
      this._smtpTesting = false;
      this._smtpStatus = null;
    }


    _loadLegacySchedules() {
      const defaults = {
        daily: { kind: 'energy_report', cadence: 'daily', time: '07:30', recipients: [], enabled: false },
        weekly: { kind: 'energy_report', cadence: 'weekly', time: '08:00', recipients: [], enabled: false },
        monthly: { kind: 'energy_report', cadence: 'monthly', time: '08:00', recipients: [], enabled: false }
      };
      try {
        const raw = localStorage.getItem('ha-energy-email-schedules');
        if (!raw) return defaults;
        const saved = JSON.parse(raw);
        return {
          daily: { ...defaults.daily, ...(saved.daily || {}) },
          weekly: { ...defaults.weekly, ...(saved.weekly || {}) },
          monthly: { ...defaults.monthly, ...(saved.monthly || {}) }
        };
      } catch (e) {
        console.debug('[ha-energy-email] legacy schedule load failed:', e);
        return defaults;
      }
    }

    _saveLegacySchedules() {
      try {
        localStorage.setItem('ha-energy-email-schedules', JSON.stringify(this._legacySchedules || {}));
      } catch (e) {
        this._showToast(this._lang === 'pl' ? 'Nie udało się zapisać harmonogramu lokalnie' : 'Could not save local schedule');
      }
    }

    _renderError(e) {
      console.error('[ha-energy-email] render error:', e);
      const msg = _esc(e && e.message ? e.message : String(e));
      if (this.shadowRoot) {
        this.shadowRoot.innerHTML = `<div style="padding:16px;font-family:system-ui,sans-serif;color:#b91c1c;"><strong>Energy Email render error.</strong><br>${msg}</div>`;
      }
    }

    // Theme luminance reads computed CSS. Only a new HA themes object or selected
    // theme (or a (re)connection, see connectedCallback) can change it; ordinary
    // state pushes reuse the same references and must not force style reads.
    _syncThemeLuminanceV408(hass, force = false) {
      if (!force && this._themeLuminanceAppliedV408 && this._themeLuminanceThemesV408 === hass?.themes &&
          this._themeLuminanceSelectedV408 === hass?.selectedTheme) return;
      this._themeLuminanceAppliedV408 = this.isConnected;
      this._themeLuminanceThemesV408 = hass?.themes;
      this._themeLuminanceSelectedV408 = hass?.selectedTheme;
      try {
        const style = this.isConnected ? getComputedStyle(this) : null;
        var _bg = style ? (style.getPropertyValue('--card-background-color') || style.getPropertyValue('--primary-background-color') || '').trim() : '';
        var _d = false;
        if (_bg) {
          var _h, _r, _g, _b, _m;
          if (_bg.charAt(0) === '#') { _h = _bg.slice(1); if (_h.length === 3) _h = _h.replace(/(.)/g, '$1$1'); _r = parseInt(_h.slice(0,2),16); _g = parseInt(_h.slice(2,4),16); _b = parseInt(_h.slice(4,6),16); }
          else { _m = _bg.match(/[\d.]+/g); if (_m) { _r = +_m[0]; _g = +_m[1]; _b = +_m[2]; } }
          if (_r != null) _d = (0.2126*_r + 0.7152*_g + 0.0722*_b) / 255 < 0.5;
        } else if (hass && hass.themes) { _d = !!hass.themes.darkMode; }
        this.classList.toggle('bento-dark', _d);
      } catch (e) {}
    }

    set hass(hass) {
      this._syncThemeLuminanceV408(hass);
      try {
        const previousLanguage = this._lang;
        const presentationKey = createFormatUi.forHass(hass).key;
        const presentationChanged = this._presentationKeyV4 !== undefined && this._presentationKeyV4 !== presentationKey;
        this._presentationKeyV4 = presentationKey;
        const language = hass?.locale?.language || hass?.language;
        if (language) this._lang = language.startsWith('pl') ? 'pl' : 'en';
        // Keep scalar values: Home Assistant may mutate hass in place.
        const measurementBinding = { present: !!hass, connection: hass?.connection ?? null,
          user: hass?.user?.id ?? null, zone: hass?.config?.time_zone ?? null };
        const previousBinding = this._measurementBindingV3;
        const measurementsChanged = !!previousBinding && Object.keys(measurementBinding).some(key => previousBinding[key] !== measurementBinding[key]);
        this._measurementBindingV3 = measurementBinding;
        if (measurementsChanged) {
          for (const period of ['day', 'week', 'month']) {
            this[`_periodCache_${period}`] = null;
            this[`_periodRaw_${period}`] = null;
            this[`_periodWindow_${period}`] = null;
            this[`_periodCoverage_${period}`] = null;
            this[`_periodStatus_${period}`] = 'no_data';
            this[`_periodCacheTime_${period}`] = 0;
          }
          // Keep an occupied refresh promise until its old wire really settles.
          this._lastPeriodRefresh = 0;
          this._lastRenderTime = 0;
        }
        const emailContextChanged = this._resetEmailContext(hass);
        this._resetTariffContext(hass);
        this._hass = hass;
        this._analysisHostV53?.observe();
        const reportObservation = this._reportHostV53?.observe();
        const accessObservation = this._featureAccessV53?.observe();
        this._serverSchedules.setContext(hass);
        this._mailPreview.setContext(hass);
        this._attemptHistory.setContext(hass);
        if (this._activeTab === 'history') this._render();
        if (!hass) { this.shadowRoot.replaceChildren(); return; }
        if (this._activeTab==='config') {
          // Closed access settings never trigger legacy SMTP discovery or repaint on ordinary HA traffic.
          const needsRender = !this._firstRender || !this._featureAccessV53 || accessObservation?.contextChanged || previousLanguage !== this._lang || presentationChanged;
          this._firstRender = true;
          if (needsRender) this._render();
          return;
        }
        if (this._activeTab==='preview' && this._firstRender) {
          // Ordinary HA state traffic must preserve the report iframe, scroll,
          // open disclosures and focused controls. Identity/format changes purge.
          if (!this._reportHostV53 || reportObservation?.contextChanged) this._render();
          return;
        }
        if (this._initialDiscoveryStartedV3) this._ensureInitialDiscovery();
        if ((emailContextChanged || measurementsChanged) && this._firstRender) { this._render(); return; }
        const now = Date.now();
        if (!this._firstRender) {
          this._firstRender = true;
          this._initialDiscoveryStartedV3 = true;
          this._ensureInitialDiscovery();
          this._render();
          this._lastRenderTime = now;
          return;
        }
        if (previousLanguage !== this._lang || presentationChanged) {
          this._renderPreservingDrafts();
          this._lastRenderTime = now;
          return;
        }
        if (!this._emailBackendChecked && !['schedule','preview'].includes(this._activeTab)) this._loadEmailBackendConfig().catch(e => this._showToast('⚠️ ' + (e?.message || e)));
        if (now - this._lastRenderTime < 10000) {
          if (!this._renderScheduled) {
            this._renderScheduled = true;
            this._schedule(() => {
              this._renderScheduled = false;
              if (!this.isConnected) return;
              try {
                this._updateLiveData();
                this._lastRenderTime = Date.now();
              } catch (e) {
                this._renderError(e);
              }
            }, 5000);
          }
          return;
        }
        this._updateLiveData();
        this._lastRenderTime = now;
      } catch (e) {
        this._renderError(e);
      }
    }




    get _t() {
      const T = {
        pl: {
          title: 'Email Energetyczny',
          loading: 'Wczytywanie...',
          noData: 'Brak danych',
          error: 'Błąd',
          refresh: 'Odśwież',
          save: 'Zapisz',
          cancel: 'Anuluj',
          smtpConfigWarning: 'Skonfiguruj serwer poczty w: Ustawienia \u2192 Urz\u0105dzenia oraz us\u0142ugi \u2192 HA Tools Email \u2192 Konfiguruj.',
          locale: (this._lang === 'pl' ? 'pl-PL' : 'en-US'),
        },
        en: {
          title: 'Energy Email',
          loading: 'Loading...',
          noData: 'No data',
          error: 'Error',
          refresh: 'Refresh',
          save: 'Save',
          cancel: 'Cancel',
          smtpConfigWarning: 'Set up the mail server in: Settings \u2192 Devices & services \u2192 HA Tools Email \u2192 Configure.',
          locale: 'en-US',
        },
      };
      return T[this._lang] || T.en;
    }

    setConfig(config) {
      const cfg = config || {};
      const price = (key) => {
        const value = cfg[key];
        if (value === undefined) return this._config[key];
        if (value === null || value === '') return null;
        const parsed = Number(value);
        return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
      };
      this._config = {
        ...this._config,
        ...cfg,
        title: cfg.title || this._config.title || 'Energy Email Reports',
        recipient: cfg.recipient || this._config.recipient || '',
        currency: cfg.currency || this._config.currency || '',
        energy_price: price('energy_price'),
        energy_tariff_mode: cfg.energy_tariff_mode || this._config.energy_tariff_mode || 'flat',
        energy_price_day: price('energy_price_day'),
        energy_price_night: price('energy_price_night'),
        energy_price_weekday: price('energy_price_weekday'),
        energy_price_weekend: price('energy_price_weekend'),
        energy_price_wd_day: price('energy_price_wd_day'),
        energy_price_wd_night: price('energy_price_wd_night'),
        energy_price_we_day: price('energy_price_we_day'),
        energy_price_we_night: price('energy_price_we_night'),
        energy_day_hour_start: Number.isInteger(Number(cfg.energy_day_hour_start)) ? Number(cfg.energy_day_hour_start) : this._config.energy_day_hour_start,
        energy_night_hour_start: Number.isInteger(Number(cfg.energy_night_hour_start)) ? Number(cfg.energy_night_hour_start) : this._config.energy_night_hour_start,
        notify_service: cfg.notify_service || this._config.notify_service || '',
      };
      this._observeTariffContextV3();
      if (this._hass?.states) this._render();
    }


    getCardSize() { return 4; }

    getGridOptions() { return { columns: 12, min_rows: 3, min_columns: 6 }; }

    _getTariffV3(proposed) {
      const host = this._getTariffHostV3();
      return arguments.length ? host.model(proposed) : this._sharedTariffNeedsConfirmationV3() ? host.model({ schema: 0 }) : host.model();
    }
    _getTariffHostV3() {
      if (this._tariffHostController) return this._tariffHostController;
      // HA_TARIFF_V3_START sha256=0278a1514618bf70f03c5f152675e2cdd8e24cec1a16e192bf499225f84a9bd1
// HA Tools v3: vendored inside each consumer's own closure, never a window API.
function createUiV3({ language = 'en' } = {}) {
  const pl = String(language).startsWith('pl');
  const states = {
    success: ['Success', 'Sukces', '✓'],
    partial: ['Partial', 'Częściowo', '½'],
    unconfirmed: ['Unconfirmed', 'Niepotwierdzony', '?'],
    error: ['Error', 'Błąd', '✕'],
    not_checked: ['Not checked', 'Nie sprawdzono', '–'],
    no_data: ['No data', 'Brak danych', '∅'],
  };
  const status = (value) => {
    const code = typeof value === 'string' && Object.hasOwn(states, value) ? value : 'not_checked';
    const row = states[code];
    return { code, label: row[pl ? 1 : 0], icon: row[2], countsAsSuccess: code === 'success' };
  };
  const statusHtml = (value) => {
    const result = status(value);
    return `<span class="ht-result-state ht-result-state--${result.code}" data-result-state="${result.code}"><span aria-hidden="true">${result.icon}</span> ${result.label}</span>`;
  };
  const parseColor = value => {
    const text = typeof value === 'string' ? value.trim() : '';
    const hex = /^#([a-f0-9]{3}|[a-f0-9]{6})$/i.exec(text);
    if (hex) return (hex[1].length === 3 ? [...hex[1]].map(c=>c+c).join('') : hex[1]).match(/../g).map(c=>parseInt(c,16));
    const rgb = /^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)(?:\s*,\s*1(?:\.0+)?)?\s*\)$/i.exec(text);
    return rgb ? rgb.slice(1,4).map(c=>Math.min(255,Math.round(Number(c)))) : null;
  };
  const hexColor = rgb => '#' + rgb.map(c=>c.toString(16).padStart(2,'0')).join('');
  const luminance = rgb => rgb.map(c=>c/255).map(c=>c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4)
    .reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],0);
  const ratio = (a,b) => (Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
  const primaryColors = (value, {dark = false} = {}) => {
    const original = parseColor(value) || parseColor(dark ? '#818cf8' : '#2563eb');
    const white = [255,255,255], ink = [15,23,42];
    const foreground = ratio(original,white) >= ratio(original,ink) ? white : ink;
    const target = foreground === white ? 0 : 255;
    let fill = original;
    // The nearest 5% step keeps a supplied theme color when it is readable.
    for (let step=1; ratio(fill,foreground)<4.5 && step<=20; step++)
      fill = original.map(c=>Math.round(c+(target-c)*step*.05));
    return {fill:hexColor(fill),foreground:hexColor(foreground),contrast:ratio(fill,foreground)};
  };
  const applyTheme = host => {
    const view = host?.ownerDocument?.defaultView;
    if (!host?.isConnected || !view?.getComputedStyle) return null;
    const raw = view.getComputedStyle(host).getPropertyValue('--primary-color').trim();
    let resolved = raw;
    // Resolve ordinary named colors through the browser without a persistent node.
    if (raw && !parseColor(raw) && !raw.includes('var(') && raw !== 'transparent' && view.CSS?.supports?.('color',raw)) {
      const probe = host.ownerDocument.createElement('span');
      probe.style.display = 'none'; probe.style.color = raw;
      host.append(probe);
      try { resolved = view.getComputedStyle(probe).color; } finally { probe.remove(); }
    }
    const result = primaryColors(resolved,{dark:host.classList.contains('bento-dark') || host.classList.contains('hat-dark')});
    for (const [key,value] of [['--hat-primary-fill-computed',result.fill],['--hat-on-primary-computed',result.foreground]])
      if (host.style.getPropertyValue(key) !== value) host.style.setProperty(key,value);
    return result;
  };
  // v5.3: public tokens stay inheritable; private defaults follow the HA dark flag.
  const css = `
:host, .hat {
  color-scheme: light;
  /* powierzchnie i tekst — z motywu HA, w nawiasie wartość domyślna */
  --_hat-bg:       var(--primary-background-color, #f3f4f6);
  --_hat-card:     var(--ha-card-background, var(--card-background-color, #ffffff));
  --_hat-chip:     var(--secondary-background-color, #f3f4f6);
  --_hat-border:   var(--ha-card-border-color, var(--divider-color, #e5e7eb));
  --_hat-text:     var(--primary-text-color, #111827);
  --_hat-text-2:   var(--secondary-text-color, #4b5563);
  --_hat-text-3:   var(--hat-text-3-theme, #6b7280);   /* tylko na tle karty; ≥ 12 px */
  --_hat-grid:     color-mix(in srgb, var(--hat-text, var(--_hat-text)) 6%, var(--hat-card, var(--_hat-card)));
  --_hat-radius:   var(--ha-card-border-radius, 12px);

  /* Computed values supplied by the host when available; literals are explicit fallback colors, not dynamic contrast. */
  --_hat-primary:      var(--primary-color, #2563eb);
  --_hat-primary-fill: var(--hat-primary-fill-computed, #2563eb);
  --_hat-on-primary:   var(--hat-on-primary-computed, #ffffff);

  /* stany: wypełnienie (≥ 3:1) i tekst (≥ 4,5:1) */
  --_hat-good: #0ca30c;  --_hat-good-text: #15803d;
  --_hat-warn: #fab219;  --_hat-warn-text: #a16207;  --_hat-warn-readout: #9a5b05;
  --_hat-crit: #d03b3b;  --_hat-crit-text: #b91c1c;

  /* serie (W23) */
  --_hat-s1: #2a78d6; --_hat-s2: #eb6834; --_hat-s3: #1baf7a; --_hat-s4: #eda100; --_hat-s5: #e87ba4;
  --_hat-zone-cheap: #1baf7a; --_hat-zone-exp: #2a78d6;
  --_hat-d1: #eb6834; --_hat-d2: #6250d6; --_hat-d3: #e87ba4; --_hat-d4: #eda100;
  --_hat-unmeasured: #9ca3af;

  /* typografia (W16: treść ≥ 14, metadane ≥ 12, wersaliki ≥ 11) */
  --_hat-font: var(--ha-font-family-body, Roboto, Inter, system-ui, sans-serif);
  --_hat-fs-display: 28px;  --_hat-fs-number2: 20px;  --_hat-fs-title: 16px;
  --_hat-fs-body: 14px;     --_hat-fs-meta: 12px;     --_hat-fs-caps: 11px;
  --_hat-fw-regular: 400;   --_hat-fw-medium: 500;    --_hat-fw-bold: 600;

  /* odstępy (siatka 4 px) i rozmiary */
  --_hat-space-1: 4px; --_hat-space-2: 8px; --_hat-space-3: 12px; --_hat-space-4: 16px; --_hat-space-5: 24px;
  --_hat-icon-lg: 36px; --_hat-icon-lg-glyph: 20px;   /* nagłówek, kafelek */
  --_hat-icon-md: 28px; --_hat-icon-md-glyph: 16px;   /* wiersz, launcher */
  --_hat-icon-sm: 24px; --_hat-icon-sm-glyph: 14px;   /* odznaka */
  --_hat-tint: 18%;                                   /* tło ikony = akcent 18 % */
  --_hat-pill-h: 32px;  --_hat-pill-h-mini: 28px;  --_hat-target: 44px;
  --_hat-row-h: 56px;   --_hat-gap: 8px;           /* siatka Sections HA */
  --_hat-motion: 150ms ease;
  font-family: var(--hat-font, var(--_hat-font));
  color: var(--hat-text, var(--_hat-text));
}

/* ---------- 2. Tokeny: ciemny (hass.themes.darkMode → klasa .hat-dark) ---------- */
:host(.hat-dark), :host(.bento-dark), .hat.hat-dark {
  --_hat-bg:     var(--primary-background-color, #111214);
  --_hat-card:   var(--ha-card-background, var(--card-background-color, #1c1c1e));
  --_hat-chip:   var(--secondary-background-color, #26272b);
  --_hat-border: var(--ha-card-border-color, var(--divider-color, #2e2f33));
  --_hat-text:   var(--primary-text-color, #e5e7eb);
  --_hat-text-2: var(--secondary-text-color, #a1a1aa);
  --_hat-text-3: var(--hat-text-3-theme, #8b8b93);
  --_hat-primary-fill: var(--hat-primary-fill-computed, #818cf8);
  --_hat-on-primary:   var(--hat-on-primary-computed, #0f172a);
  --_hat-good: #22c55e;  --_hat-good-text: #22c55e;
  --_hat-warn: #fab219;  --_hat-warn-text: #fab219;  --_hat-warn-readout: #fab219;
  --_hat-crit: #e05252;  --_hat-crit-text: #f87171;
  --_hat-s1: #3987e5; --_hat-s2: #d95926; --_hat-s3: #199e70; --_hat-s4: #c98500; --_hat-s5: #d55181;
  --_hat-zone-cheap: #199e70; --_hat-zone-exp: #3987e5;
  --_hat-d1: #d95926; --_hat-d2: #9085e9; --_hat-d3: #d55181; --_hat-d4: #c98500;
  --_hat-unmeasured: #6b7280;
  color-scheme: dark;
}



.ht-result-state { display:inline-flex;align-items:center;gap:var(--hat-space-1,4px);min-height:24px;padding:0 10px;border:1px solid currentColor;border-radius:999px;font-size:var(--hat-fs-meta,12px);font-weight:600;line-height:16px;white-space:normal;background:transparent; }
.ht-result-state--success { color:var(--hat-good-text, var(--_hat-good-text)); }
.ht-result-state--partial,.ht-result-state--unconfirmed { color:var(--hat-warn-text, var(--_hat-warn-text)); }
.ht-result-state--error { color:var(--hat-crit-text, var(--_hat-crit-text)); }
.ht-result-state--not_checked,.ht-result-state--no_data { color:var(--hat-text-2, var(--_hat-text-2)); }
.ht-result-state--no_data { border-style:dashed; }
`;
  return { status, statusHtml, css, primaryColors, applyTheme };
}
// Node tests use the canonical factory; this line is excluded from runtime copies.

// Canonical, side-effect-free tariff model. Consumers vendor this factory inside
// their own scope. Rates are user settings, never a country's assumed defaults.
function createEnergyTariffV3(input) {
  const errors = [];
  const fail = (path, reason) => errors.push({ path, reason });
  const record = value => value && typeof value === 'object' && !Array.isArray(value);
  const finite = value => typeof value === 'number' && Number.isFinite(value);
  const dateKey = value => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return false;
    const stamp = Date.parse(value + 'T00:00:00Z');
    return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === value;
  };
  const monthDay = value => typeof value === 'string' && /^\d{2}-\d{2}$/.test(value) && dateKey('2000-' + value);
  const timestamp = value => {
    let stamp;
    if (finite(value)) stamp = Math.trunc(value);
    else {
      // One shared calendar/offset contract; Date.parse alone normalizes Feb 30
      // and 24:00, unlike the server. Milliseconds truncate in both consumers.
      const match = typeof value === 'string' && value.match(/^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.\d+)?)?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/);
      if (!match || !dateKey(match[1])) return NaN;
      stamp = Date.parse(value);
    }
    return finite(stamp) && stamp >= -62135596800000 && stamp <= 253402300799999 ? stamp : NaN;
  };
  const minutes = (value, end = false) => {
    if (end && value === '24:00') return 1440;
    if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return NaN;
    return Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
  };
  const p = record(input) ? input : {};
  if (!record(input)) fail('profile', 'invalid_profile');
  if (p.schema !== 1) fail('schema', 'unsupported_schema');
  if (typeof p.currency !== 'string' || !/^[A-Z]{3}$/.test(p.currency)) fail('currency', 'invalid_currency');
  if (!['gross', 'net'].includes(p.priceBasis)) fail('priceBasis', 'invalid_price_basis');
  let formatter;
  try {
    if (typeof p.timezone !== 'string' || !p.timezone) throw new Error('timezone');
    formatter = new Intl.DateTimeFormat('en-CA', { timeZone: p.timezone,
      calendar: 'gregory', numberingSystem: 'latn', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  } catch (_) { fail('timezone', 'invalid_timezone'); }
  const clock = record(p.clock) ? { ...p.clock } : {};
  if (!['civil', 'fixed'].includes(clock.mode)) fail('clock.mode', 'invalid_clock');
  if (clock.mode === 'fixed' && (!Number.isInteger(clock.offsetMinutes) || clock.offsetMinutes < -840 || clock.offsetMinutes > 840))
    fail('clock.offsetMinutes', 'invalid_offset');
  for (const key of ['validFrom', 'validTo']) if (p[key] != null && !dateKey(p[key])) fail(key, 'invalid_date');
  if (dateKey(p.validFrom) && dateKey(p.validTo) && p.validFrom > p.validTo) fail('validTo', 'reversed_validity');
  if (p.fixedMonthly != null && (!finite(p.fixedMonthly) || p.fixedMonthly < 0)) fail('fixedMonthly', 'invalid_fee');
  const energyRate = (value, path) => {
    if (!finite(value) || (value < 0 && p.allowNegativeEnergy !== true)) fail(path, 'invalid_rate');
    return value;
  };
  const variableRate = (value, path) => {
    if (value == null) return null;
    if (!finite(value) || value < 0) fail(path, 'invalid_fee');
    return value;
  };
  const classification = (value, path) => { if (value != null && !['cheap','expensive','mixed'].includes(value)) fail(path, 'invalid_classification'); return value ?? null; };
  const zones = new Map();
  if (!Array.isArray(p.zones) || !p.zones.length || p.zones.length > 32) fail('zones', 'invalid_zones');
  for (const [i, z] of (Array.isArray(p.zones) ? p.zones : []).entries()) {
    const path = `zones.${i}`;
    if (!record(z) || typeof z.id !== 'string' || !/^[\w-]{1,64}$/.test(z.id) || zones.has(z.id)) {
      fail(path, 'invalid_zone'); continue;
    }
    zones.set(z.id, { zone: z.id, label: typeof z.label === 'string' ? z.label : z.id,
      energyRate: energyRate(z.energyRate, path + '.energyRate'), variableRate: variableRate(z.variableRate, path + '.variableRate'), classification: classification(z.classification, path + '.classification') });
  }
  const defaultZone = p.defaultZone == null ? null : p.defaultZone;
  if (defaultZone !== null && !zones.has(defaultZone)) fail('defaultZone', 'unknown_zone');
  const parseRules = (value, kind) => {
    if (value == null) return [];
    if (!Array.isArray(value) || value.length > 512) { fail(kind, 'invalid_rules'); return []; }
    return value.map((r, i) => {
      const path = `${kind}.${i}`;
      if (!record(r)) { fail(path, 'invalid_rule'); return null; }
      if (!zones.has(r.zone)) fail(path + '.zone', 'unknown_zone');
      const priority = r.priority == null ? 0 : r.priority;
      if (!Number.isInteger(priority) || Math.abs(priority) > 10000) fail(path + '.priority', 'invalid_priority');
      let weekdays = null, dates = null, season = null;
      if (r.weekdays != null) {
        if (!Array.isArray(r.weekdays) || !r.weekdays.length || r.weekdays.some(d => !Number.isInteger(d) || d < 0 || d > 6)) fail(path + '.weekdays', 'invalid_weekdays');
        else weekdays = new Set(r.weekdays);
      }
      if (r.dates != null || kind === 'exceptions') {
        if (!Array.isArray(r.dates) || !r.dates.length || r.dates.length > 3660 || r.dates.some(d => !dateKey(d))) fail(path + '.dates', 'invalid_dates');
        else dates = new Set(r.dates);
      }
      if (r.season != null) {
        if (!record(r.season) || !monthDay(r.season.from) || !monthDay(r.season.to)) fail(path + '.season', 'invalid_season');
        else season = { from: r.season.from, to: r.season.to };
      }
      const intervals = [];
      if (!Array.isArray(r.intervals) || !r.intervals.length || r.intervals.length > 48) fail(path + '.intervals', 'invalid_intervals');
      else for (const [j, interval] of r.intervals.entries()) {
        const from = minutes(interval?.from), to = minutes(interval?.to, true);
        if (!Number.isFinite(from) || !Number.isFinite(to) || from === to) fail(`${path}.intervals.${j}`, 'invalid_interval');
        else intervals.push({ from, to });
      }
      return { zone: r.zone, priority, weekdays, dates, season, intervals };
    }).filter(Boolean);
  };
  const rules = parseRules(p.rules, 'rules'), exceptions = parseRules(p.exceptions, 'exceptions');
  let dynamic = null;
  if (p.dynamic != null) {
    if (!record(p.dynamic) || !Array.isArray(p.dynamic.intervals) || p.dynamic.intervals.length > 10000) fail('dynamic', 'invalid_dynamic');
    else {
      dynamic = p.dynamic.intervals.map((r, i) => {
        const from = timestamp(r?.from), to = timestamp(r?.to);
        if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) fail(`dynamic.intervals.${i}`, 'invalid_interval');
        return { from, to, zone: 'dynamic', label: 'Dynamic',
          energyRate: energyRate(r?.energyRate, `dynamic.intervals.${i}.energyRate`),
          variableRate: variableRate(r?.variableRate, `dynamic.intervals.${i}.variableRate`), classification: classification(r?.classification, `dynamic.intervals.${i}.classification`) };
      }).sort((a, b) => a.from - b.from);
      for (let i = 1; i < dynamic.length; i++) if (dynamic[i].from < dynamic[i - 1].to) fail('dynamic', 'overlapping_prices');
    }
  }
  const valid = errors.length === 0;
  const unavailable = reason => ({ available: false, reason });
  const localParts = stamp => {
    if (clock.mode === 'fixed') {
      const d = new Date(stamp + clock.offsetMinutes * 60000);
      return { date: d.toISOString().slice(0, 10), minute: d.getUTCHours() * 60 + d.getUTCMinutes() };
    }
    const values = Object.fromEntries(formatter.formatToParts(stamp).filter(v => v.type !== 'literal').map(v => [v.type, v.value]));
    return { date: `${values.year}-${values.month}-${values.day}`, minute: Number(values.hour) * 60 + Number(values.minute) };
  };
  const matchesDay = (rule, day) => {
    if (rule.dates && !rule.dates.has(day)) return false;
    if (rule.weekdays && !rule.weekdays.has(new Date(day + 'T00:00:00Z').getUTCDay())) return false;
    const mmdd = day.slice(5), s = rule.season;
    return !s || (s.from <= s.to ? mmdd >= s.from && mmdd <= s.to : mmdd >= s.from || mmdd <= s.to);
  };
  const matches = (rule, day, minute) => rule.intervals.some(interval => {
    if (interval.from < interval.to) return minute >= interval.from && minute < interval.to && matchesDay(rule, day);
    if (minute >= interval.from) return matchesDay(rule, day);
    if (minute < interval.to) {
      const previousDay = new Date(Date.parse(day + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
      return matchesDay(rule, previousDay);
    }
    return false;
  });
  const rateAt = instant => {
    if (!valid) return unavailable('invalid_profile');
    const stamp = timestamp(instant);
    if (!Number.isFinite(stamp)) return unavailable('invalid_timestamp');
    const local = localParts(stamp);
    if ((p.validFrom && local.date < p.validFrom) || (p.validTo && local.date > p.validTo)) return unavailable('outside_validity');
    if (dynamic) {
      // Price periods use absolute timestamps, so repeated DST hours are distinct.
      let low = 0, high = dynamic.length;
      while (low < high) { const mid = (low + high) >>> 1; if (dynamic[mid].from <= stamp) low = mid + 1; else high = mid; }
      const price = dynamic[low - 1];
      return price && stamp < price.to ? { available: true, ...price, date: local.date } : unavailable('missing_rate');
    }
    const special = exceptions.filter(r => matches(r, local.date, local.minute));
    const candidates = special.length ? special : rules.filter(r => matches(r, local.date, local.minute));
    let zone = defaultZone;
    if (candidates.length) {
      const priority = Math.max(...candidates.map(r => r.priority));
      const ids = new Set(candidates.filter(r => r.priority === priority).map(r => r.zone));
      if (ids.size !== 1) return unavailable('ambiguous_rules');
      zone = [...ids][0];
    }
    return zones.has(zone) ? { available: true, ...zones.get(zone), date: local.date } : unavailable('missing_rate');
  };
  const samePrice = (a, b) => a.available && b.available && a.energyRate === b.energyRate && a.variableRate === b.variableRate;
  const priceBucket = row => {
    const from = timestamp(row?.from), to = timestamp(row?.to), kwh = row?.kwh;
    if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from || to - from > 86400000 || !finite(kwh) || kwh < 0)
      return { available: false, reason: 'invalid_measurement', from, to };
    const first = rateAt(from);
    if (!first.available) return { ...first, from, to };
    // Never apportion an aggregate measurement across different prices. Every
    // minute boundary and every dynamic boundary is checked, including the end.
    const checkpoints = new Set([to - 1]);
    for (let t = (Math.floor(from / 60000) + 1) * 60000; t < to; t += 60000) checkpoints.add(t);
    if (dynamic) for (const price of dynamic) for (const t of [price.from, price.to]) if (t > from && t < to) checkpoints.add(t);
    const zoneIds = new Set([first.zone]);
    for (const stamp of checkpoints) {
      const next = rateAt(stamp);
      if (!next.available) return { ...next, from, to };
      if (!samePrice(first, next)) return { available: false, reason: 'mixed_rate_bucket', from, to };
      zoneIds.add(next.zone);
    }
    const energyCost = kwh * first.energyRate, variableCost = first.variableRate === null ? null : kwh * first.variableRate;
    const usageCost = variableCost === null ? null : energyCost + variableCost;
    if (![energyCost, variableCost, usageCost].every(v => v === null || finite(v)))
      return { available: false, reason: 'nonfinite_cost', from, to };
    const ids = [...zoneIds].sort();
    return { available: true, from, to, kwh, zone: ids.length === 1 ? ids[0] : null,
      zones: ids, zoneAttribution: ids.length === 1 ? 'single' : 'multiple', energyRate: first.energyRate,
      variableRate: first.variableRate, energyCost, variableCost, usageCost };
  };
  const priceBuckets = (rows, coverage) => {
    const issues = [], priced = [];
    if (!valid) issues.push({ reason: 'invalid_profile' });
    if (!Array.isArray(rows) || !rows.length) issues.push({ reason: 'no_data' });
    for (const [index, row] of (Array.isArray(rows) ? rows : []).entries()) {
      const result = priceBucket(row); priced.push({ index, ...result });
      if (!result.available) issues.push({ index, reason: result.reason });
    }
    const ordered = [...priced].sort((a, b) => a.from - b.from);
    for (let i = 1; i < ordered.length; i++) if (ordered[i].from < ordered[i - 1].to) issues.push({ index: ordered[i].index, reason: 'overlapping_measurement' });
    if (coverage != null) {
      const from = timestamp(coverage.from), to = timestamp(coverage.to);
      if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) issues.push({ reason: 'invalid_coverage' });
      else if (!ordered.length || ordered[0].from !== from || ordered.at(-1).to !== to || ordered.some((r, i) => i && r.from !== ordered[i - 1].to))
        issues.push({ reason: 'missing_measurement' });
    }
    let complete = !issues.length;
    let kwh = complete ? priced.reduce((sum, r) => sum + r.kwh, 0) : null;
    let energyCost = complete ? priced.reduce((sum, r) => sum + r.energyCost, 0) : null;
    let variableCost = complete && priced.every(r => r.variableCost !== null) ? priced.reduce((sum, r) => sum + r.variableCost, 0) : null;
    let usageCost = energyCost !== null && variableCost !== null ? energyCost + variableCost : null;
    if (complete && ![kwh, energyCost, variableCost, usageCost].every(v => v === null || finite(v))) {
      issues.push({ reason: 'nonfinite_total' }); complete = false;
      kwh = energyCost = variableCost = usageCost = null;
    }
    return { complete, issues, rows: priced, kwh, energyCost, variableCost, usageCost,
      currency: p.currency ?? null, priceBasis: p.priceBasis ?? null, timezone: p.timezone ?? null,
      clock: { ...clock }, fixedMonthly: valid && finite(p.fixedMonthly) ? p.fixedMonthly : null };
  };
  return { valid, errors, rateAt, priceBuckets };
}

function energyTariffProfileV3(config, haConfig, kind) {
  const c = config || {}, h = haConfig || {};
  if (Object.hasOwn(c, 'tariff_profile')) return c.tariff_profile;
  const isOptimizer = kind === 'optimizer';
  const number = value => typeof value === 'number' && Number.isFinite(value) ? value : null;
  // Older Optimizer YAML accepted decimal strings. Preserve those explicit
  // prices, while refusing empty strings, booleans and automatic sample rates.
  const optimizerNumber = value => number(value) ?? (typeof value === 'string' && value.trim() && Number.isFinite(Number(value)) ? Number(value) : null);
  const mode = c.energy_tariff_mode || (isOptimizer && c.off_peak_rate != null ? 'day_night' : 'flat');
  const start = c.energy_day_hour_start ?? c.peak_hours?.start ?? 6;
  const end = c.energy_night_hour_start ?? c.peak_hours?.end ?? 22;
  const clockTime = value => Number.isInteger(value) && value >= 0 && value <= 24 ? `${String(value).padStart(2, '0')}:00` : 'invalid';
  // Legacy weekday/weekend classification used the current calendar day, even
  // after midnight. Custom overnight rules intentionally use the start day.
  const day = start === end ? [{ from: '00:00', to: '24:00' }] :
    Number.isInteger(start) && Number.isInteger(end) && start > end && start <= 24 && end >= 0 ?
      [...(start < 24 ? [{ from: clockTime(start), to: '24:00' }] : []),
        ...(end > 0 ? [{ from: '00:00', to: clockTime(end) }] : [])] :
      [{ from: clockTime(start), to: clockTime(end) }];
  const zone = (id, energyRate) => ({ id, label: id, energyRate, variableRate: null });
  const profile = { schema: 1, name: 'Configured tariff', currency: c.currency || h.currency || '',
    timezone: h.time_zone || '', clock: { mode: 'civil' }, priceBasis: c.energy_price_basis || 'gross',
    fixedMonthly: null, defaultZone: 'flat', zones: [], rules: [] };
  if (mode === 'flat') profile.zones = [zone('flat', isOptimizer ? optimizerNumber(c.peak_rate ?? c.energy_price) : number(c.energy_price))];
  else if (mode === 'day_night') {
    profile.zones = [zone('day', isOptimizer ? optimizerNumber(c.peak_rate ?? c.energy_price) : number(c.energy_price_day)),
      zone('night', isOptimizer ? optimizerNumber(c.off_peak_rate) : number(c.energy_price_night))];
    profile.defaultZone = 'night'; profile.rules = [{ zone: 'day', intervals: day }];
  } else if (mode === 'weekday_weekend') {
    profile.zones = [zone('weekday', number(c.energy_price_weekday)), zone('weekend', number(c.energy_price_weekend))];
    profile.defaultZone = 'weekday'; profile.rules = [{ zone: 'weekend', weekdays: [0, 6], intervals: [{ from: '00:00', to: '24:00' }] }];
  } else if (mode === 'mixed') {
    profile.zones = [zone('wd_day', number(c.energy_price_wd_day)), zone('wd_night', number(c.energy_price_wd_night)),
      zone('we_day', number(c.energy_price_we_day)), zone('we_night', number(c.energy_price_we_night))];
    profile.defaultZone = 'wd_night'; profile.rules = [
      { zone: 'wd_day', weekdays: [1, 2, 3, 4, 5], intervals: day },
      { zone: 'we_night', weekdays: [0, 6], intervals: [{ from: '00:00', to: '24:00' }] },
      { zone: 'we_day', weekdays: [0, 6], priority: 1, intervals: day }];
  } else profile.schema = 0;
  return profile;
}

// One wire fence for the card-owned host and settings editor. A public timeout
// is uncertainty, never permission to dispatch another raw operation.
function createTariffGuardV3({ getHass, getContext = () => null, browser = typeof window === 'object' ? window : null, timeoutMs = 15000 }) {
  const canonical = value => JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
  let epoch = 0, association, connection, connectionOffline = false, browserOffline = browser?.navigator?.onLine === false;
  let raw = null, reservation = null, suspended = false;
  const listeners = new Set(), wireListeners = new Set();
  const notify = () => { epoch++; for (const listener of [...listeners]) listener(); };
  const connectionEvent = event => {
    if (event.type === 'disconnected' || event.type === 'reconnect-error') connectionOffline = true;
    else if (event.type === 'ready') connectionOffline = false;
    notify();
  };
  const types = ['disconnected', 'ready', 'reconnect-error'];
  const bind = next => {
    if (connection === next) return;
    for (const type of types) connection?.removeEventListener?.(type, connectionEvent);
    connection = next; connectionOffline = next?.connected === false;
    if (!suspended) for (const type of types) connection?.addEventListener?.(type, connectionEvent);
  };
  const browserEvent = event => { browserOffline = event.type === 'offline'; notify(); };
  browser?.addEventListener?.('offline', browserEvent);
  browser?.addEventListener?.('online', browserEvent);
  const read = h => {
    bind(h?.connection);
    return { user: h?.user?.id, admin: h?.user?.is_admin === true, owner: h?.user?.is_owner === true,
      active: h?.user?.is_active !== false, groups: canonical(h?.user?.groups || []), groupIds: canonical(h?.user?.group_ids || []),
      connection: h?.connection, callWS: h?.callWS,
      connected: h?.connection?.connected !== false && !connectionOffline,
      online: !suspended && !browserOffline && browser?.navigator?.onLine !== false,
      haConfig: canonical(h?.config || {}), context: canonical(getContext()) };
  };
  const equal = (a, b) => a && b && Object.keys(b).every(k => a[k] === b[k]);
  const observe = (...prospectiveHass) => {
    const now = read(prospectiveHass.length ? prospectiveHass[0] : getHass()), changed = association && !equal(association, now);
    association = now;
    if (changed) notify();
    return { ...now, epoch };
  };
  const available = a => !!a?.user && a.active && !!a.connection && a.connected && a.online && typeof a.callWS === 'function';
  const snapshot = () => observe();
  const current = (token, admin = false) => {
    const now = observe();
    return token?.epoch === now.epoch && equal(token, Object.fromEntries(Object.entries(now).filter(([k]) => k !== 'epoch'))) && available(now) && (!admin || now.admin);
  };
  const reserve = token => {
    if (!current(token)) throw { code: 'authority_changed' };
    if (raw || reservation) throw { code: 'wire_occupied' };
    const owner = { release: () => {
      if (reservation !== owner) return;
      reservation = null;
      if (!raw) for (const listener of [...wireListeners]) listener();
    } };
    reservation = owner; return owner;
  };
  // HA Tools Email builds a yearly report in about 64 s and serializes report reads,
  // so a reserved day/week/month model or report preview can wait behind one yearly scan.
  const annualReportTimeoutMs = 240000, periodModelTimeoutMs = 120000;
  const call = (token, payload, admin = false, owner = null) => {
    if (!current(token, admin)) return Promise.reject({ code: 'authority_changed' });
    if (raw || reservation && reservation !== owner) return Promise.reject({ code: 'wire_occupied' });
    let resolvePublic, rejectPublic, finished = false;
    const result = new Promise((resolve, reject) => { resolvePublic = resolve; rejectPublic = reject; });
    const slot = {}; raw = slot;
    // Yearly model and explicitly reserved read-only previews can scan Recorder.
    // Other reads and every write keep the default deadline.
    const yearlyRead = !!owner && owner === reservation && !admin && payload?.type === 'ha_tools_email/energy_report' &&
      payload.period === 'year' && (payload.representation === 'model' ||
        payload.representation === undefined && typeof payload.language === 'string' &&
        typeof payload.date_language === 'string' && typeof payload.timezone === 'string' && ['12','24'].includes(payload.hour_cycle));
    const periodModelRead = !yearlyRead && !!owner && owner === reservation && !admin && payload?.type === 'ha_tools_email/energy_report' &&
      ['day','week','month'].includes(payload.period) && (payload.representation === 'model' ||
        payload.representation === undefined && typeof payload.language === 'string' &&
        typeof payload.date_language === 'string' && typeof payload.timezone === 'string' && ['12','24'].includes(payload.hour_cycle));
    const timer = setTimeout(() => { finished = true; rejectPublic({ code: 'timeout' }); },
      yearlyRead ? annualReportTimeoutMs : periodModelRead ? Math.max(timeoutMs, periodModelTimeoutMs) : timeoutMs);
    let request;
    try { request = Promise.resolve(token.callWS.call(getHass(), payload)); }
    catch (error) { request = Promise.reject(error); }
    // Both branches handle late settlement; no floating rejected finally promise.
    const settled = () => {
      clearTimeout(timer); if (raw === slot) raw = null;
    };
    const notifySettled = () => { for (const listener of [...wireListeners]) listener(); };
    request.then(value => {
      settled();
      if (!finished) { finished = true; current(token, admin) ? resolvePublic(value) : rejectPublic({ code: 'authority_changed' }); }
      notifySettled();
    }, error => { settled(); if (!finished) { finished = true; rejectPublic(error); } notifySettled(); });
    return result;
  };
  const suspend = () => {
    if (suspended) return;
    suspended = true;
    for (const type of types) connection?.removeEventListener?.(type, connectionEvent);
    browser?.removeEventListener?.('offline', browserEvent); browser?.removeEventListener?.('online', browserEvent);
    notify();
  };
  const resume = () => {
    if (!suspended) return;
    suspended = false; browserOffline = browser?.navigator?.onLine === false;
    for (const type of types) connection?.addEventListener?.(type, connectionEvent);
    browser?.addEventListener?.('offline', browserEvent); browser?.addEventListener?.('online', browserEvent);
    notify(); observe();
  };
  const dispose = () => {
    for (const type of types) connection?.removeEventListener?.(type, connectionEvent);
    browser?.removeEventListener?.('offline', browserEvent); browser?.removeEventListener?.('online', browserEvent);
    notify(); listeners.clear(); wireListeners.clear(); // Raw occupancy intentionally survives disposal.
  };
  observe(); // Observe typed edges before the card/editor is ever mounted.
  return { snapshot, observe, current, available, call, reserve, occupied: () => raw !== null || reservation !== null,
    subscribeWire: listener => { wireListeners.add(listener); return () => wireListeners.delete(listener); },
    subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener); }, invalidate: notify, suspend, resume, dispose };
}
// Node-only dependency; runtime consumers vendor the guard in their own closure.




// Vendor inside each card's closure. The parent owns state and its mount; no
// global registration, helper services, SMTP configuration or browser storage.
function createTariffSettingsV3({ root, getHass, language = 'en', state, validate, onSaved, onLoaded, onCancel, ui, guard, wireProfile = false }) {
  if (!root || !state || typeof getHass !== 'function' || typeof validate !== 'function') throw new TypeError('tariff_settings_adapter');
  const translations = new Map();
  const pl = () => String(typeof language === 'function' ? language() : language).startsWith('pl');
  const t = (en, polish) => { translations.set(en, polish); return pl() ? polish : en; };
  // Refused before anything was read or written.
  const notRunning = (en = '', polish = '') => { const admin = getHass()?.user?.is_admin === true; return t(en + energyNotLoadedTextV53(false, admin), polish + energyNotLoadedTextV53(true, admin)); };
  const localMessage = () => {
    const message = state.message || '';
    for (const [en, polish] of translations) {
      if (message === en || message === polish) return pl() ? polish : en;
    }
    return message;
  };
  const family = () => typeof ui === 'function' ? ui() : ui;
  const clone = value => value == null ? value : JSON.parse(JSON.stringify(value));
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const object = value => !!value && typeof value === 'object' && !Array.isArray(value);
  const canonical = value => JSON.stringify(value, function (_, v) {
    return object(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v;
  });
  const equal = (a, b) => canonical(a) === canonical(b);
  const validateDraft = (profile, saving=true) => {
    if (!wireProfile) return validate(profile);
    if (!object(profile) || profile.schema !== 2 || !Array.isArray(profile.fixed) || 'tariffs' in profile)
      return {valid:false,errors:[{path:'profile',reason:'wire_profile_required'}]};
    if (saving && (!profile.name || !profile.validFrom || profile.validTo && profile.validTo <= profile.validFrom || profile.requiresHolidayDates === true))
      return {valid:false,errors:[{path:'validFrom/name/holidays',reason:'explicit_values_required'}]};
    if(profile.fixed.length>128 || new Set(profile.fixed.map(f=>f.id)).size!==profile.fixed.length || profile.fixed.some(f=>!object(f)||typeof f.id!=='string'||!f.id||typeof f.label!=='string'||!f.label||f.monthly!==null&&(!Number.isFinite(f.monthly)||f.monthly<0)))return {valid:false,errors:[{path:'fixed',reason:'invalid_fee_rows'}]};
    if(saving && profile.templateSource && profile.zones?.some(z=>z.energyRate===null||z.variableRate===null))return {valid:false,errors:[{path:'zones',reason:'template_prices_required'}]};
    const engine=clone(profile);engine.schema=1;delete engine.fixed;delete engine.fixedMonthly;
    // Only local field validation; the server remains the schedule/history proof.
    return validate(engine);
  };
  const validProfile = profile => { try {
    return validateDraft(profile,false)?.valid === true;
  } catch (_) { return false; } };
  const canEdit = token => wireProfile
    ? state.wireCapabilities?.energy_tariff?.visible === true && state.wireCapabilities?.energy_tariff?.read === true
      && state.wireCapabilities?.energy_tariff?.execute === true && !state.wireMigrationRequired && !state.wireMigrationWriteUnknown
    : token.admin;
  // The server returns only this bounded marker when persisted validation fails.
  // Its confirmed revision lets an administrator explicitly replace the profile.
  const invalidMarker = profile => object(profile) && profile.schema === 0 && Object.keys(profile).length === 1;
  const statuses = () => ({ success: t('Success', 'Sukces'), partial: t('Partial', 'Częściowo'),
    unconfirmed: t('Unconfirmed', 'Niepotwierdzony'), error: t('Error', 'Błąd'),
    not_checked: t('Not checked', 'Nie sprawdzono'), no_data: t('No data', 'Brak danych') });
  const statusHtml = () => family()?.statusHtml(state.status) || `<span data-result-state="${esc(state.status)}"><span aria-hidden="true">${({ success: '✓', partial: '½', unconfirmed: '?', error: '✕', not_checked: '–', no_data: '∅' })[state.status] || '–'}</span> ${esc(statuses()[state.status] || statuses().not_checked)}</span>`;
  const blank = () => ({ schema: wireProfile ? 2 : 1, type: 'Custom', name: '', currency: getHass()?.config?.currency || '',
    timezone: getHass()?.config?.time_zone || '', clock: { mode: 'civil' }, priceBasis: 'gross',
    ...(wireProfile ? {fixed:[]} : {fixedMonthly:null}), defaultZone: null, zones: [], rules: [], exceptions: [] });
  const seed = profile => invalidMarker(profile) ? blank() : clone(profile) || blank();
  if (!object(state.draft) || invalidMarker(state.draft)) state.draft = seed(state.profile);
  if (!statuses()[state.status]) state.status = 'not_checked';
  if (invalidMarker(state.profile) && state.status === 'not_checked') state.status = 'error';
  guard ||= createTariffGuardV3({ getHass });
  let operation = 0, association, resumeFocus = null, disposed = false;
  const observe = () => (association = guard.observe());
  const available = a => guard.available(a);
  const ticket = () => ({ ...observe(), operation: ++operation });
  const current = (token, admin = false) => token.operation === operation && guard.current(token, admin && !wireProfile);
  const call = async (token, payload, admin = false) => {
    if (!current(token, admin)) throw {code:'authority_changed'};
    if (!wireProfile) return guard.call(token,payload,admin);
    const authorized = caps => caps?.status==='ready' && Number.isSafeInteger(caps.revision) && caps.revision>=0
      && caps.capabilities?.energy_tariff?.visible===true && caps.capabilities.energy_tariff.read===true
      && (!admin || caps.capabilities.energy_tariff.execute===true);
    const rejectAuthority = caps => {
      const grant=caps?.capabilities?.energy_tariff;
      if(caps?.status==='ready'&&grant?.visible===true&&grant.read===true)state.wireCapabilities=clone(caps.capabilities);
      else{state.wireCapabilities=null;state.wireEnvelope=null;state.wireTemplates=[];state.wireDrafts={};state.wireMigrationPreview=null;state.wireMigrationChoice='';state.draft=blank();state.profile=null;root.replaceChildren();}
    };
    const before=await guard.call(token,{type:'ha_tools_email/feature_capabilities'});
    if (!current(token) || !authorized(before)) {rejectAuthority(before);throw {code:'unauthorized'};}
    let request=payload;
    if(payload.type==='ha_tools_email/get_tariff'){
      const select=state.wireReadback || state.wireRequested || {};
      request={type:'ha_tools_email/get_tariff_profile',...(select.tariff_id?{tariff_id:select.tariff_id}:{}),...(select.version_id?{version_id:select.version_id}:{})};
    }else if(payload.type==='ha_tools_email/set_tariff'){
      request={...payload,type:'ha_tools_email/set_tariff_profile',historical_edit_ack:state.wireHistoricalAck===true,
        ...(state.wireEnvelope?.tariff_id?{tariff_id:state.wireEnvelope.tariff_id}:{})};
    }
    if(request.type==='ha_tools_email/set_tariff_profile'&&state.wireMigrationSaving)state.wireMigrationDispatched=true;
    let result;try{result=await guard.call(token,request);}catch(error){if(['unauthorized','not_allowed'].includes(error?.code))rejectAuthority(null);throw error;}
    const after=await guard.call(token,{type:'ha_tools_email/feature_capabilities'});
    if(!current(token) || !authorized(after) || after.revision!==before.revision){rejectAuthority(after);throw {code:'unauthorized'};}
    state.wireCapabilities=clone(after.capabilities);
    if(request.type==='ha_tools_email/get_tariff_profile'){
      if(!object(result)||!['ready','empty','inactive','migration_required'].includes(result.status)||!Array.isArray(result.tariff_profiles)||result.tariff_profiles.length>32||!Array.isArray(result.tariffs)||result.tariffs.length>8||result.tariff_profiles.some(v=>!object(v)||typeof v.version_id!=='string'||!object(v.profile)||v.profile.schema!==2||typeof v.profile.name!=='string'||!Array.isArray(v.profile.fixed))||result.tariffs.some(tariff=>!object(tariff)||typeof tariff.id!=='string'||typeof tariff.name!=='string'))throw {code:'malformed'};
      if(result.migration_preview!==true)state.wireEnvelope=clone(result);
    }
    if(request.type==='ha_tools_email/set_tariff_profile')state.wireReadback={tariff_id:result.tariff_id,version_id:result.version_id};
    return result;
  };
  const unsubscribe = guard.subscribe(() => {
    if (disposed) return;
    operation++; resumeFocus = null;
    state.profile = null; state.revision = null; state.updated_at = null;
    state.draft = blank(); state._draftBaseline = clone(state.draft);
    state.feedText = undefined; state.feedError = null; state.backendAvailable = false;
    if(wireProfile){state.wireCapabilities=null;state.wireEnvelope=null;state.wireTemplates=[];state.wireDrafts={};state.wireRequested=null;state.wireReadback=null;state.wireKey=null;state.wireHistoricalAck=false;state.wireMigrationPreview=null;state.wireMigrationChoice='';state.wireMigrationHistoricalAck=false;state.wireMigrationWriteUnknown=false;state.wireMigrationSaving=false;state.wireMigrationStale=false;state.wireMigrationDirty=false;}
    state.busy = false; state.status = 'unconfirmed'; state.message = '';
    // This mount may already have been detached; erase it too, synchronously.
    root.replaceChildren();
  });
  const unsubscribeWire = guard.subscribeWire(() => { if (!disposed && root.isConnected && available(guard.observe())) render(); });
  const envelope = value => object(value) && Object.hasOwn(value, 'profile') &&
    (value.profile === null || invalidMarker(value.profile) || (object(value.profile) && validProfile(value.profile))) && Number.isSafeInteger(value.revision) && value.revision >= 0 &&
    Object.hasOwn(value, 'updated_at') && (value.updated_at === null ||
      (typeof value.updated_at === 'string' && /T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value.updated_at) && Number.isFinite(Date.parse(value.updated_at))));
  const message = (status, text) => { state.status = status; state.message = text; };
  const unknown = () => { state.writeUnconfirmed = true; message('unconfirmed', t('Saving was not confirmed. Check the stored tariff before retrying. Your draft is preserved.',
    'Nie potwierdzono zapisu. Sprawdź zapisaną taryfę przed ponowieniem. Szkic został zachowany.')); };
  const load = async () => {
    if (disposed || state.busy || guard.occupied()) return;
    const token = ticket();
    if (!available(token)) { message('error', t('Tariffs are unavailable.', 'Taryfy są niedostępne.')); render(); return; }
    const pristine = equal(state.draft, seed(state.profile)), draft = clone(state.draft), draftRevision=state.revision;
    if(wireProfile)state.wireReadback=null;
    state.busy = true; state.message = t('Loading stored tariff…', 'Wczytywanie zapisanej taryfy…'); render();
    try {
      const result = await call(token, { type: 'ha_tools_email/get_tariff' });
      if (!current(token)) return;
      if(wireProfile && result?.status==='migration_required'){
        state.wireMigrationRequired=true;state.backendAvailable=false;
        if(!state.wireMigrationWriteUnknown)state.wireMigrationPreview=null;
        message('unconfirmed',t('This tariff was saved by an earlier version. Convert it below before editing. No prices were guessed.', 'Tę taryfę zapisała wcześniejsza wersja. Przekształć ją poniżej przed edycją. Żadnych cen nie zgadywano.'));return;
      }
      if (!envelope(result)) throw { code: 'malformed' };
      if(wireProfile){state.wireMigrationRequired=false;state.wireHistoricalAck=false;if(!state.wireMigrationWriteUnknown){state.wireMigrationPreview=null;state.wireMigrationChoice='';state.wireMigrationHistoricalAck=false;}}
      state.profile = clone(result.profile); state.revision = result.revision; state.updated_at = result.updated_at;
      state.backendAvailable = true; state.writeUnconfirmed = false;
      const switchKey=wireProfile && state.wireSwitch?.startsWith('tariff:') ? 'version:'+result.tariff_id+':'+result.version_id : state.wireSwitch;
      state.draft = wireProfile && state.wireSwitch
        ? clone(state.wireDrafts?.[switchKey]?.draft) || seed(result.profile)
        : pristine ? seed(result.profile) : draft;
      if(wireProfile){
        const cached=switchKey&&state.wireDrafts?.[switchKey];
        const oldRevision=cached&&!equal(cached.draft,seed(cached.profile))?cached.revision:!switchKey&&!pristine?draftRevision:null;
        state.wireConflict=Number.isSafeInteger(oldRevision)&&oldRevision!==result.revision;
        if(state.wireConflict){state.revision=oldRevision;state.writeUnconfirmed=true;}
        state.wireKey=switchKey || state.wireKey || 'version:'+result.tariff_id+':'+result.version_id;state.wireSwitch=null;state._draftBaseline=seed(result.profile);
      }
      if (pristine) { state.feedText = undefined; state.feedError = null; }
      if (invalidMarker(result.profile)) message('error', t('The stored tariff is invalid. Review and save a replacement; costs stay unavailable until a valid profile is confirmed.',
        'Zapisana taryfa jest niepoprawna. Sprawdź i zapisz nowy profil; koszty pozostają niedostępne do potwierdzenia poprawnej taryfy.'));
      else message(result.profile ? 'not_checked' : 'no_data', t('Stored tariff loaded. Review the fields before saving.', 'Wczytano taryfę. Sprawdź pola przed zapisem.'));
      if(wireProfile && state.wireConflict)message('unconfirmed',t('The tariff was changed elsewhere after you started editing. Compare it with the saved version and load the saved one before editing again.', 'Taryfę zmieniono w innym miejscu po rozpoczęciu edycji. Porównaj ją z zapisaną wersją i przed dalszą edycją wczytaj zapisaną.'));
      if (current(token) && typeof onLoaded === 'function') onLoaded(clone(result));
    } catch (error) {
      if (current(token)) { state.backendAvailable = false; message('error', energyNotLoadedV53(error) ? notRunning() : t('The tariff could not be read. Your changes are kept.', 'Nie udało się odczytać taryfy. Twoje zmiany zachowano.')); }
    } finally { if (current(token)) { state.busy = false; render(); } }
  };
  const save = async () => {
    if (disposed || state.busy || guard.occupied()) return;
    const token = ticket();
    if (!available(token) || !canEdit(token) || state.writeUnconfirmed || state.backendAvailable === false || !Number.isSafeInteger(state.revision)) {
      message('error', t('Only an administrator can save, after the tariff has loaded.', 'Zapisać może tylko administrator, po wczytaniu taryfy.')); render(); return;
    }
    if (state.feedError) { message('error', state.feedError); render(); return; }
    const proposed = clone(state.draft);
    let result;
    try { result = validateDraft(proposed); } catch (_) { result = { valid: false }; }
    if (!result?.valid) {
      message('error', t('The tariff is not valid. Check these fields: ', 'Niepoprawna taryfa. Sprawdź wskazane pola: ') +
        (result?.errors || []).map(e => `${e.path}: ${e.reason}`).join('; ')); render(); return;
    }
    const previousRevision = state.revision;let answered=false;
    if(wireProfile)state.wireSaving=true;
    state.busy = true; message('not_checked', t('Saving and checking the saved tariff…', 'Zapisywanie i sprawdzanie zapisanej taryfy…')); render();
    try {
      const written = await call(token, { type: 'ha_tools_email/set_tariff', profile: proposed, expected_revision: previousRevision }, true);
      answered = true;
      if (!current(token, true)) return;
      if (!object(written) || !Number.isSafeInteger(written.revision) || written.revision !== previousRevision + 1) { unknown(); return; }
      const stored = await call(token, { type: 'ha_tools_email/get_tariff' }, true);
      if (!current(token, true)) return;
      if (!envelope(stored) || stored.updated_at === null || stored.revision !== written.revision || !equal(stored.profile, proposed)) { unknown(); return; }
      state.writeUnconfirmed = false;
      state.profile = clone(stored.profile); state.draft = clone(stored.profile); state.revision = stored.revision; state.updated_at = stored.updated_at;
      if(wireProfile){state.wireReadback=null;state.wireKey='version:'+stored.tariff_id+':'+stored.version_id;state.wireRequested={tariff_id:stored.tariff_id,version_id:stored.version_id};state._draftBaseline=clone(stored.profile);state.wireHistoricalAck=false;state.wireConflict=false;}
      message('success', t('Tariff saved and confirmed.', 'Taryfa zapisana i potwierdzona.'));
      if (current(token, true) && typeof onSaved === 'function') onSaved(clone(stored));
    } catch (error) {
      if(!answered && current(token) && energyNotLoadedV53(error)){
        message('error',notRunning('The tariff was not saved. ','Taryfa nie została zapisana. '));
      }else if(wireProfile && current(token) && error?.code==='historical_edit_ack_required'){
        message('error',t('This changes past dates. Check the version and tick the confirmation before saving.', 'To zmienia daty z przeszłości. Sprawdź wersję i zaznacz potwierdzenie przed zapisem.'));
      }else if(wireProfile && current(token) && error?.code==='invalid_tariff_profile'){
        message('error',t('The tariff was not accepted. Correct the fields; your changes are kept.', 'Taryfa nie została przyjęta. Popraw pola; Twoje zmiany zachowano.'));
      }else if (current(token, true) && ['conflict', 'revision_conflict', 'tariff_revision_conflict'].includes(error?.code)) {
        state.writeUnconfirmed = true;
        message('error', t('The tariff was changed elsewhere. Load the saved tariff and compare it with your changes.', 'Taryfę zmieniono w innym miejscu. Wczytaj zapisaną taryfę i porównaj ją ze swoimi zmianami.'));
      } else if (current(token)) unknown();
    } finally { if (current(token)) { state.busy = false;if(wireProfile)state.wireSaving=false; render(); } }
  };
  const cancel = () => {
    // A dispatched save cannot be undone safely. The button remains disabled.
    if (disposed || state.busy || guard.occupied()) return;
    operation++; state.draft = seed(state.profile); state.feedError = null; state.feedText = undefined;
    message('not_checked', ''); render(); if (typeof onCancel === 'function') onCancel();
  };
  const read = path => path.split('.').reduce((value, key) => value?.[key], state.draft);
  const write = (path, value) => {
    const keys = path.split('.'); let at = state.draft;
    for (const key of keys.slice(0, -1)) { if (!object(at[key]) && !Array.isArray(at[key])) at[key] = {}; at = at[key]; }
    at[keys.at(-1)] = value;
  };
  const mutable = () => canEdit(observe()) && !state.busy && !guard.occupied() && available(association);
  const field = (path, label, kind = 'text', choices) => {
    const value = read(path);
    const attrs = `data-path="${esc(path)}" aria-label="${esc(label)}"${mutable() ? '' : ' disabled'}`;
    let input;
    if (choices) input = `<select ${attrs}>${choices.map(([v, l]) => `<option value="${esc(v)}"${String(value ?? '') === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    else input = `<input ${attrs} type="${kind === 'number' ? 'number' : kind}"${kind === 'number' ? ' step="any"' : ''} value="${esc(Array.isArray(value) ? value.join(', ') : value)}">`;
    return `<label class="ht-tariff-field"><span>${esc(label)}</span>${input}</label>`;
  };
  const button = (action, label) => `<button type="button" data-action="${esc(action)}"${mutable() ? '' : ' disabled'}>${esc(label)}</button>`;
  const zoneChoices = () => [['', t('Choose a zone', 'Wybierz strefę')], ...(state.draft.zones || []).map(z => [z.id, z.label || z.id])];
  const intervals = (kind, i, row) => (row.intervals || []).map((_, j) => `<div class="ht-tariff-row">${
    field(`${kind}.${i}.intervals.${j}.from`, t('From HH:MM', 'Od HH:MM'))}${
    field(`${kind}.${i}.intervals.${j}.to`, t('To HH:MM (24:00 allowed)', 'Do HH:MM (także 24:00)'))}${
    mutable() ? button(`remove-interval:${kind}:${i}:${j}`, t('Remove interval', 'Usuń przedział')) : ''}</div>`).join('') +
    (mutable() ? button(`add-interval:${kind}:${i}`, t('Add interval', 'Dodaj przedział')) : '');
  const rows = kind => (state.draft[kind] || []).map((row, i) => `<fieldset><legend>${esc(t(kind === 'rules' ? 'Rule' : 'Date exception', kind === 'rules' ? 'Reguła' : 'Wyjątek daty'))} ${i + 1}</legend><div class="ht-tariff-grid">${
    field(`${kind}.${i}.zone`, t('Zone', 'Strefa'), 'text', zoneChoices())}${field(`${kind}.${i}.priority`, t('Priority', 'Priorytet'), 'number')}${
    kind === 'exceptions' ? field(`${kind}.${i}.dates`, t('Dates YYYY-MM-DD, comma separated', 'Daty RRRR-MM-DD, oddzielone przecinkami')) :
      field(`${kind}.${i}.season.from`, t('Season from MM-DD (optional)', 'Sezon od MM-DD (opcjonalny)')) + field(`${kind}.${i}.season.to`, t('Season to MM-DD (optional)', 'Sezon do MM-DD (opcjonalny)'))}</div>${
    kind === 'rules' ? `<div class="ht-tariff-days">${weekdayNames().map((label, d) => `<label><input type="checkbox" data-weekday="${i}:${d}"${row.weekdays?.includes(d) ? ' checked' : ''}${mutable() ? '' : ' disabled'}><span>${esc(label)}</span></label>`).join('')}</div><p>${esc(t('No checked days = every day. Overnight intervals start on the selected day.', 'Brak zaznaczonych dni = codziennie. Przedział nocny zaczyna się w zaznaczonym dniu.'))}</p>` : ''}${
    intervals(kind, i, row)}${mutable() ? button(`remove-row:${kind}:${i}`, t('Remove rule', 'Usuń regułę')) : ''}</fieldset>`).join('');
  // Read-only view (household members, or while the account cannot save): the stored
  // values as text, never disabled inputs or save actions. Reads (load, saved versions,
  // the read-only migration preview) stay available.
  const weekdayNames = () => [t('Sunday', 'Niedziela'), t('Monday', 'Poniedziałek'), t('Tuesday', 'Wtorek'), t('Wednesday', 'Środa'), t('Thursday', 'Czwartek'), t('Friday', 'Piątek'), t('Saturday', 'Sobota')];
  const readView = p => {
    const unknown = t('Unknown', 'Nieznane'), shown = value => value === null || value === undefined || value === '' ? unknown : String(value);
    const item = (label, value) => `<div class="ht-tariff-read-item"><dt>${esc(label)}</dt><dd>${esc(shown(value))}</dd></div>`;
    const zoneName = id => { const zone = (p.zones || []).find(z => z.id === id); return zone ? zone.label || zone.id : id; };
    const classes = {cheap:t('Cheap', 'Tania'), expensive:t('Expensive', 'Droga'), mixed:t('Mixed', 'Mieszana')};
    const hours = row => (row.intervals || []).map(i => `${i.from}–${i.to}`).join(', ');
    const clock = p.clock?.mode === 'fixed' ? `${t('Fixed time, no summer time', 'Stały czas, bez czasu letniego')} ${shown(p.clock?.offsetMinutes)} min` : t('Local time (with summer time)', 'Czas lokalny (z czasem letnim)');
    const list = (title, rows) => rows.length ? `<h4>${esc(title)}</h4><ul class="ht-tariff-read-list">${rows.map(row => `<li>${row}</li>`).join('')}</ul>` : '';
    const dynamic = p.dynamic == null ? t('Off', 'Wyłączony') : `${t('On', 'Włączony')} (${(Array.isArray(p.dynamic.intervals) ? p.dynamic.intervals.length : 0)} ${t('intervals', 'przedziałów')})`;
    return `<dl class="ht-tariff-read" data-tariff-read>${
      item(t('Tariff name type', 'Typ nazwy taryfy'), p.type)}${item(t('Tariff name', 'Nazwa taryfy'), p.name)}${item(t('Currency', 'Waluta'), p.currency)}${
      item(t('Timezone', 'Strefa czasowa'), p.timezone)}${item(t('Tariff clock', 'Zegar taryfy'), clock)}${
      item(t('Price basis', 'Podstawa ceny'), p.priceBasis === 'net' ? t('Net', 'Netto') : p.priceBasis === 'gross' ? t('Gross', 'Brutto') : p.priceBasis)}${
      item(t('Valid from', 'Obowiązuje od'), p.validFrom)}${item(wireProfile ? t('Valid until (exclusive)', 'Do dnia (bez tego dnia)') : t('Valid to', 'Ważna do'), p.validTo)}${
      wireProfile ? '' : item(t('Fixed monthly fee (separate)', 'Opłata stała miesięczna (osobno)'), p.fixedMonthly)}${
      item(t('Default zone', 'Strefa domyślna'), p.defaultZone ? zoneName(p.defaultZone) : null)}${
      item(t('Hourly prices', 'Ceny godzinowe'), dynamic)}${
      item(t('Negative energy prices', 'Ujemne ceny energii'), p.allowNegativeEnergy === true ? t('Allowed', 'Dozwolone') : t('Disabled', 'Wyłączone'))}</dl>${
      wireProfile ? list(t('Fixed monthly fees', 'Opłaty stałe miesięczne'), (p.fixed || []).map(f => `${esc(f.label || f.id)}: ${esc(shown(f.monthly))}`)) : ''}${
      list(t('Zones: energy / variable fees per kWh', 'Strefy: energia / opłaty zmienne za kWh'), (p.zones || []).map(z => `${esc(z.label || z.id)}: ${esc(shown(z.energyRate))} / ${esc(shown(z.variableRate))}${z.classification ? ` · ${esc(classes[z.classification] || z.classification)}` : ''}`))}${
      list(t('Schedule rules', 'Reguły harmonogramu'), (p.rules || []).map(r => `${esc(zoneName(r.zone))} · ${esc(r.weekdays?.length ? r.weekdays.map(d => weekdayNames()[d]).join(', ') : t('Every day', 'Codziennie'))}${r.season ? ` · ${esc(shown(r.season.from))}–${esc(shown(r.season.to))}` : ''} · ${esc(hours(r))}`))}${
      list(t('Date exceptions', 'Wyjątki dat'), (p.exceptions || []).map(r => `${esc(zoneName(r.zone))} · ${esc((r.dates || []).join(', '))} · ${esc(hours(r))}`))}`;
  };
  const wireRead = () => `${migrationControls()}<fieldset data-wire-panel><legend>${esc(t('Saved versions','Zapisane wersje'))}</legend>
    <button type="button" data-wire-action="history" data-wire-focus="reload"${state.busy?' disabled':''}>${esc(t('Reload history','Wczytaj historię'))}</button>
    <label>${esc(t('Saved tariff','Zapisana taryfa'))}<select data-wire-tariff data-wire-focus="tariff"${state.busy?' disabled':''}><option value="">${esc(t('Choose','Wybierz'))}</option>${(state.wireEnvelope?.tariffs||[]).map(tariff=>`<option value="${esc(tariff.id)}">${esc(tariff.name)}</option>`).join('')}</select></label>
    <label>${esc(t('Saved version','Zapisana wersja'))}<select data-wire-history data-wire-focus="history"${state.busy?' disabled':''}><option value="">${esc(t('Choose','Wybierz'))}</option>${(state.wireEnvelope?.tariff_profiles||[]).map(v=>`<option value="${esc(v.version_id)}">${esc(v.profile.name)} · ${esc(v.profile.validFrom||t('Unknown start','Nieznany początek'))} → ${esc(v.profile.validTo||t('Open end','Bez daty końca'))}</option>`).join('')}</select></label></fieldset>`;
  const css = `.ht-tariff-v3{box-sizing:border-box;color:var(--primary-text-color,#172033);font:inherit;width:100%;min-width:0;max-width:100%;padding:12px;background:var(--ha-card-background,var(--card-background-color,#fff));border-radius:var(--bento-radius,20px)}
.ht-tariff-v3 *{box-sizing:border-box;min-width:0}.ht-tariff-v3 .ht-tariff-read{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:8px 16px;margin:12px 0}.ht-tariff-v3 .ht-tariff-read dt{font-size:12px;color:var(--secondary-text-color,#5b6475)}.ht-tariff-v3 .ht-tariff-read dd{margin:0;overflow-wrap:break-word}.ht-tariff-v3 .ht-tariff-read-list{margin:4px 0 12px;padding-inline-start:20px}.ht-tariff-v3 h4{margin:12px 0 4px}.ht-tariff-v3 h3,.ht-tariff-v3 p{overflow-wrap:break-word}.ht-tariff-v3 fieldset{border:1px solid var(--divider-color,#d8dce5);border-radius:14px;margin:12px 0;padding:12px}.ht-tariff-v3 legend{max-width:100%;overflow-wrap:break-word}.ht-tariff-v3 .ht-tariff-grid,.ht-tariff-v3 .ht-tariff-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:12px;margin:8px 0}.ht-tariff-v3 .ht-tariff-field{display:flex;flex-direction:column;gap:6px;overflow-wrap:break-word}.ht-tariff-v3 input,.ht-tariff-v3 select,.ht-tariff-v3 textarea,.ht-tariff-v3 button{font:inherit;color:inherit;border:1px solid var(--divider-color,#c7cdd9);border-radius:10px;background:var(--secondary-background-color,#f7f8fa);min-height:44px;max-width:100%;width:100%;padding:10px}.ht-tariff-v3 textarea{resize:vertical;min-height:110px}.ht-tariff-v3 button{cursor:pointer;width:auto;white-space:normal;overflow-wrap:break-word}.ht-tariff-v3 button:disabled{cursor:default;opacity:.6}.ht-tariff-v3 :is(input,select,textarea,button):focus-visible{outline:3px solid var(--primary-color,#395fd1);outline-offset:2px}.ht-tariff-v3 .ht-tariff-days,.ht-tariff-v3 .ht-tariff-actions{display:flex;flex-wrap:wrap;gap:8px}.ht-tariff-v3 .ht-tariff-days label{display:flex;align-items:center;gap:8px;min-height:44px}.ht-tariff-v3 input[type=checkbox]{width:24px;min-height:24px;height:24px}.ht-tariff-v3 [role=status]{padding:12px;border-radius:12px;overflow-wrap:break-word;background:var(--secondary-background-color,#f1f3f6);margin:12px 0}.ht-tariff-v3 [data-status=success]{color:var(--bento-success,#16804a);background:var(--bento-success-light,#e8f5ed)}.ht-tariff-v3 [data-status=error]{color:var(--error-color,#ba1a1a)}.ht-tariff-v3 [data-status=unconfirmed],.ht-tariff-v3 [data-status=partial]{color:var(--warning-color,#a15b00)}.ht-tariff-v3 details{margin:12px 0}.ht-tariff-v3 summary{min-height:44px;cursor:pointer}`;
  const stashWire = () => {state.wireDrafts ||= {};if(state.wireKey)state.wireDrafts[state.wireKey]={draft:clone(state.draft),profile:clone(state.profile),revision:state.revision};};
  const migrationReadAllowed = () => {
    const grant=state.wireCapabilities?.energy_tariff;
    return wireProfile && grant?.visible===true && grant.read===true && available(observe());
  };
  const migrationPreviewCurrent = () => {
    const preview=state.wireMigrationPreview;
    return preview && preview.epoch===observe().epoch && preview.choice===state.wireMigrationChoice
      && typeof preview.legacyCombined==='boolean' && !state.wireMigrationStale;
  };
  const migrationControls = () => {
    if(!state.wireMigrationRequired&&!state.wireMigrationPreview&&!state.wireMigrationWriteUnknown)return '';
    const preview=state.wireMigrationPreview,p=preview?.envelope?.profile,locked=state.busy||guard.occupied()||!migrationReadAllowed();
    const executable=migrationReadAllowed()&&state.wireCapabilities?.energy_tariff?.execute===true;
    const unknown=t('Unknown','Nieznane');
    return `<fieldset data-wire-migration><legend>${esc(t('Convert the earlier saved tariff','Przekształcenie wcześniej zapisanej taryfy'))}</legend>
      <p>${esc(t('Check your tariff or invoice and choose what the old energy rate included. No rates, fees or dates are guessed. The preview changes nothing; you save separately.', 'Wybierz znaczenie starej stawki energii na podstawie taryfy lub faktury. Ceny, opłaty ani daty nie są zgadywane. Podgląd jest tylko do odczytu; zapis to osobna czynność.'))}</p>
      <label>${esc(t('Meaning of the old energy rate','Znaczenie starej stawki energii'))}<select data-wire-migration-choice data-wire-focus="migration-choice"${locked||state.wireMigrationWriteUnknown?' disabled':''}>
      <option value=""${!state.wireMigrationChoice?' selected':''}>${esc(t('Choose','Wybierz'))}</option>
      <option value="components"${state.wireMigrationChoice==='components'?' selected':''}>${esc(t('Energy only; variable distribution is separate or unknown','Sama energia; dystrybucja zmienna osobno lub nieznana'))}</option>
      <option value="combined"${state.wireMigrationChoice==='combined'?' selected':''}>${esc(t('Combined rate; variable distribution is already included','Stawka łączna; dystrybucja zmienna jest już wliczona'))}</option></select></label>
      <button type="button" data-wire-action="migration-preview" data-wire-focus="migration-preview"${locked||!state.wireMigrationChoice||state.wireMigrationWriteUnknown?' disabled':''}>${esc(t('Preview without saving','Pokaż podgląd bez zapisu'))}</button>
      ${p?`<section data-wire-migration-preview aria-label="${esc(t('Preview of the converted tariff','Podgląd przekształconej taryfy'))}"><h4>${esc(p.name)}</h4><p>${esc(p.currency)} · ${esc(p.priceBasis)} · ${esc(p.validFrom||unknown)} → ${esc(p.validTo||unknown)}</p>
      <ul>${(p.zones||[]).map(z=>`<li>${esc(z.label||z.id)}: ${esc(z.energyRate??unknown)} / ${esc(z.variableRate??unknown)}</li>`).join('')}</ul>
      <ul>${(p.fixed||[]).map(f=>`<li>${esc(f.label)} [${esc(f.id)}]: ${esc(f.monthly??unknown)}</li>`).join('')}</ul>
      <details><summary>${esc(t('Full tariff data and where it comes from','Pełne dane taryfy i ich pochodzenie'))}</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(JSON.stringify(p,null,2))}</pre></details></section>`:''}
      <label><input type="checkbox" data-wire-migration-ack data-wire-focus="migration-ack"${state.wireMigrationHistoricalAck?' checked':''}${locked||!executable||!p||state.wireMigrationWriteUnknown?' disabled':''}>${esc(t('I accept that past calculations may change after this conversion. Archived reports remain unchanged.', 'Zgadzam się, że po przekształceniu mogą się zmienić obliczenia z przeszłości. Archiwalne raporty pozostają bez zmian.'))}</label>
      <button type="button" data-wire-action="migration-save" data-wire-focus="migration-save"${locked||!executable||!migrationPreviewCurrent()||state.wireMigrationWriteUnknown?' disabled':''}>${esc(t('Save the converted tariff','Zapisz przekształconą taryfę'))}</button>
      ${state.wireMigrationWriteUnknown?`<p role="status">${esc(t('It is not known whether the tariff was saved. Saving again is blocked until you read the saved tariff.', 'Nie wiadomo, czy taryfa została zapisana. Ponowny zapis jest zablokowany, dopóki nie odczytasz zapisanej taryfy.'))}</p><button type="button" data-wire-action="migration-confirm" data-wire-focus="migration-confirm"${locked||!p?' disabled':''}>${esc(t('Read and confirm the stored result','Odczytaj i potwierdź zapisany wynik'))}</button>`:''}
    </fieldset>`;
  };
  const previewMigration = async () => {
    if(disposed||state.busy||guard.occupied()||!migrationReadAllowed()||state.wireMigrationWriteUnknown||!['components','combined'].includes(state.wireMigrationChoice))return;
    const token=ticket(),choice=state.wireMigrationChoice,legacyCombined=choice==='combined';
    state.busy=true;state.wireMigrationPreview=null;state.wireMigrationHistoricalAck=false;render();
    try{
      const result=await call(token,{type:'ha_tools_email/get_tariff_profile',legacy_combined:legacyCombined});
      if(!current(token))return;
      if(!envelope(result)||result.status!=='ready'||result.migration_preview!==true||!object(result.profile)||result.profile.rateSemantics!==(legacyCombined?'legacy_combined':'components')||typeof result.tariff_id!=='string'||typeof result.version_id!=='string')throw {code:'malformed'};
      state.wireMigrationStale=false;state.wireMigrationPreview={envelope:clone(result),choice,legacyCombined,epoch:token.epoch};
      message('not_checked',t('This is only a preview. Nothing has been saved. Review the values and save separately if appropriate.', 'To tylko podgląd. Niczego nie zapisano. Sprawdź wartości i w razie potrzeby zapisz osobno.'));
    }catch(_){if(current(token))message('error',t('This interpretation could not be previewed. The original tariff and drafts are unchanged.', 'Nie udało się wyświetlić tej interpretacji. Oryginalna taryfa i szkice pozostają bez zmian.'));}
    finally{if(current(token)){state.busy=false;render();}}
  };
  const finishMigration = (stored, dirty) => {
    state.wireMigrationWriteUnknown=false;state.wireMigrationRequired=false;state.wireMigrationPreview=null;state.wireMigrationChoice='';state.wireMigrationHistoricalAck=false;state.wireMigrationStale=false;state.wireMigrationDirty=false;state.wireReadback=null;
    state.profile=clone(stored.profile);state.updated_at=stored.updated_at;state.backendAvailable=true;state.wireRequested={tariff_id:stored.tariff_id,version_id:stored.version_id};
    state.wireKey='version:'+stored.tariff_id+':'+stored.version_id;state._draftBaseline=clone(stored.profile);
    if(dirty){state.wireConflict=true;state.writeUnconfirmed=true;message('unconfirmed',t('The converted tariff is saved. Your other unsaved changes are kept; compare them with the saved version.', 'Przekształcona taryfa jest zapisana. Pozostałe niezapisane zmiany zachowano; porównaj je z zapisaną wersją.'));}
    else{state.draft=clone(stored.profile);state.revision=stored.revision;state.wireConflict=false;state.writeUnconfirmed=false;message('success',t('The converted tariff is saved and confirmed.', 'Przekształcona taryfa jest zapisana i potwierdzona.'));}
    if(typeof onSaved==='function')onSaved(clone(stored));
  };
  const confirmMigrationResult = (stored, preview) => envelope(stored)&&stored.status==='ready'&&stored.migration_preview!==true
    &&stored.updated_at!==null&&stored.revision===preview.envelope.revision+1&&stored.tariff_id===preview.envelope.tariff_id&&stored.version_id===preview.envelope.version_id
    &&equal(stored.profile,preview.envelope.profile);
  const saveMigration = async () => {
    if(disposed||state.busy||guard.occupied()||state.wireMigrationWriteUnknown||!migrationReadAllowed()||state.wireCapabilities?.energy_tariff?.execute!==true||!migrationPreviewCurrent())return;
    const token=ticket(),preview=clone(state.wireMigrationPreview),dirty=!equal(state.draft,seed(state.profile));let answered=false;
    state.busy=true;state.wireMigrationSaving=true;state.wireMigrationDispatched=false;state.wireMigrationDirty=dirty;render();
    try{
      const written=await call(token,{type:'ha_tools_email/set_tariff_profile',profile:clone(preview.envelope.profile),expected_revision:preview.envelope.revision,
        legacy_combined:preview.legacyCombined,historical_edit_ack:state.wireMigrationHistoricalAck===true},true);
      answered=true;
      if(!current(token))return;
      if(!object(written)||written.revision!==preview.envelope.revision+1)throw {code:'unconfirmed'};
      const stored=await call(token,{type:'ha_tools_email/get_tariff_profile',tariff_id:preview.envelope.tariff_id,version_id:preview.envelope.version_id});
      if(!current(token))return;
      if(!confirmMigrationResult(stored,preview))throw {code:'unconfirmed'};
      finishMigration(stored,dirty);
    }catch(error){if(current(token)){
      if(!answered&&energyNotLoadedV53(error))message('error',notRunning('The converted tariff was not saved. ','Przekształconej taryfy nie zapisano. '));
      else if(error?.code==='historical_edit_ack_required')message('error',t('Check the preview and tick the confirmation about past dates before saving.', 'Sprawdź podgląd i przed zapisem zaznacz potwierdzenie dotyczące przeszłych dat.'));
      else if(['tariff_revision_conflict','revision_conflict','conflict'].includes(error?.code)){state.wireMigrationStale=true;message('error',t('The tariff was changed elsewhere. Show the preview again; nothing was saved.', 'Taryfę zmieniono w innym miejscu. Pokaż podgląd ponownie; niczego nie zapisano.'));}
      else if(error?.code==='invalid_tariff_profile'||!state.wireMigrationDispatched)message('error',t('The converted tariff was not saved. The original tariff and your changes are unchanged.', 'Przekształconej taryfy nie zapisano. Oryginalna taryfa i Twoje zmiany pozostają bez zmian.'));
      else{state.wireMigrationWriteUnknown=true;state.writeUnconfirmed=true;unknown();}
    }}finally{if(current(token)){state.busy=false;state.wireMigrationSaving=false;render();}}
  };
  const confirmUnknownMigration = async () => {
    if(disposed||state.busy||guard.occupied()||!migrationReadAllowed()||!state.wireMigrationWriteUnknown||!state.wireMigrationPreview)return;
    const token=ticket(),preview=clone(state.wireMigrationPreview),dirty=state.wireMigrationDirty===true;state.busy=true;render();
    try{const stored=await call(token,{type:'ha_tools_email/get_tariff_profile',tariff_id:preview.envelope.tariff_id,version_id:preview.envelope.version_id});
      if(!current(token))return;if(!confirmMigrationResult(stored,preview))throw {code:'unconfirmed'};finishMigration(stored,dirty);
    }catch(_){if(current(token))message('unconfirmed',t('It is still not known whether the tariff was saved. Saving again stays blocked.', 'Nadal nie wiadomo, czy taryfa została zapisana. Ponowny zapis pozostaje zablokowany.'));}
    finally{if(current(token)){state.busy=false;render();}}
  };
  const wireFields = () => `${migrationControls()}<fieldset data-wire-panel><legend>${esc(t('Saved versions and templates','Zapisane wersje i szablony'))}</legend>
    <button type="button" data-wire-action="history" data-wire-focus="reload"${state.busy?' disabled':''}>${esc(t('Reload history','Wczytaj historię'))}</button>
    <button type="button" data-wire-action="templates" data-wire-focus="templates"${state.busy?' disabled':''}>${esc(t('Load G11 / G12 / G12w templates','Wczytaj szablony G11 / G12 / G12w'))}</button>
    ${state.wireConflict?`<button type="button" data-wire-action="stored"${state.busy?' disabled':''}>${esc(t('Use the newly loaded stored profile','Użyj właśnie wczytanego zapisanego profilu'))}</button>`:''}
    <label>${esc(t('Saved tariff','Zapisana taryfa'))}<select data-wire-tariff data-wire-focus="tariff"${state.busy?' disabled':''}><option value="">${esc(t('Choose','Wybierz'))}</option>${(state.wireEnvelope?.tariffs||[]).map(tariff=>`<option value="${esc(tariff.id)}">${esc(tariff.name)}</option>`).join('')}</select></label>
    <label>${esc(t('Saved version','Zapisana wersja'))}<select data-wire-history data-wire-focus="history"${state.busy?' disabled':''}><option value="">${esc(t('Choose','Wybierz'))}</option>${(state.wireEnvelope?.tariff_profiles||[]).map(v=>`<option value="${esc(v.version_id)}">${esc(v.profile.name)} · ${esc(v.profile.validFrom||t('Unknown start','Nieznany początek'))} → ${esc(v.profile.validTo||t('Open end','Bez daty końca'))}</option>`).join('')}</select></label>
    <label>${esc(t('Template (draft only)','Szablon (tylko szkic)'))}<select data-wire-template data-wire-focus="template"${!mutable()?' disabled':''}><option value="">${esc(t('Choose','Wybierz'))}</option>${(state.wireTemplates||[]).map(item=>`<option value="${esc(item.id)}">${esc(item.id)}</option>`).join('')}</select></label>
    <p>${esc(t('A template never saves or activates itself. Set your effective date and prices. Existing fixed fees are retained. Drafts are kept when switching versions.', 'Szablon nie zapisuje ani nie aktywuje taryfy. Ustaw datę obowiązywania i własne ceny. Dotychczasowe opłaty stałe pozostają. Szkice są zachowane przy zmianie wersji.'))}</p></fieldset>
    <fieldset><legend>${esc(t('Fixed monthly fee rows','Składniki opłat stałych'))}</legend>${(state.draft.fixed||[]).map((f,i)=>`<div class="ht-tariff-grid">${field('fixed.'+i+'.id',t('Identifier','Identyfikator'))}${field('fixed.'+i+'.label',t('Label','Etykieta'))}${field('fixed.'+i+'.monthly',t('Monthly amount (blank = unknown)','Kwota miesięczna (pusta = nieznana)'),'number')}${button('remove-fixed:'+i,t('Remove fee row','Usuń składnik'))}</div>`).join('')}${button('add-fixed',t('Add fixed fee','Dodaj opłatę stałą'))}</fieldset>
    ${state.draft.requiresHolidayDates===true?`<label><input type="checkbox" data-wire-holidays data-wire-focus="holidays"${!mutable()?' disabled':''}>${esc(t('I reviewed the public holiday exceptions below; an empty list means no holidays selected.', 'Sprawdzono wyjątki świąteczne poniżej; pusta lista oznacza brak wybranych świąt.'))}</label>`:''}
    <label><input type="checkbox" data-wire-historical data-wire-focus="ack"${state.wireHistoricalAck?' checked':''}${!mutable()?' disabled':''}>${esc(t('I acknowledge edits to the selected historical version. Archived reports stay unchanged.', 'Potwierdzam edycję wybranej wersji historycznej. Archiwalne raporty pozostają bez zmian.'))}</label>`;
  const fetchTemplates = async () => {
    if(!wireProfile || disposed || state.busy || guard.occupied())return;
    const token=ticket();state.busy=true;render();
    try{const result=await call(token,{type:'ha_tools_email/list_tariff_templates'});
      if(!current(token))return;
      if(!Array.isArray(result?.templates)||result.templates.length>8||result.templates.some(x=>!['G11','G12','G12w'].includes(x.id)||x.profile?.schema!==2||!Array.isArray(x.profile.zones)||!Array.isArray(x.profile.fixed)||!Array.isArray(x.profile.rules)||!Array.isArray(x.profile.exceptions)||x.profile.zones.some(z=>!object(z)||z.energyRate!==null||z.variableRate!==null)))throw {code:'malformed'};
      state.wireTemplates=clone(result.templates);message('not_checked',t('Choose a template. Nothing has been saved.', 'Wybierz szablon. Niczego nie zapisano.'));
    }catch(_){if(current(token)){state.wireTemplates=[];message('error',t('Templates could not be confirmed. Draft preserved.','Nie potwierdzono szablonów. Zachowano szkic.'));}}
    finally{if(current(token)){state.busy=false;render();}}
  };
  async function openMode(mode='edit'){
    if(!wireProfile || disposed)return;
    await load();if(mode==='templates'&&!state.wireMigrationRequired)await fetchTemplates();
  }
  const bindWire = () => {
    if(!wireProfile)return;
    root.querySelector('[data-wire-migration-choice]')?.addEventListener('change',event=>{
      if(state.busy||guard.occupied()||state.wireMigrationWriteUnknown||!migrationReadAllowed())return;
      if(!['','components','combined'].includes(event.target.value))return;
      state.wireMigrationChoice=event.target.value;state.wireMigrationPreview=null;state.wireMigrationHistoricalAck=false;state.wireMigrationStale=false;render();
    });
    root.querySelector('[data-wire-migration-ack]')?.addEventListener('change',event=>{if(!state.busy&&!state.wireMigrationWriteUnknown&&migrationReadAllowed())state.wireMigrationHistoricalAck=event.target.checked;});
    root.querySelector('[data-wire-action="migration-preview"]')?.addEventListener('click',()=>void previewMigration());
    root.querySelector('[data-wire-action="migration-save"]')?.addEventListener('click',()=>void saveMigration());
    root.querySelector('[data-wire-action="migration-confirm"]')?.addEventListener('click',()=>void confirmUnknownMigration());
    root.querySelector('[data-wire-action="stored"]')?.addEventListener('click',()=>{if(state.busy||guard.occupied())return;stashWire();state.draft=seed(state.profile);state.revision=state.wireEnvelope?.revision;state.writeUnconfirmed=false;state.wireConflict=false;state.feedText=undefined;state.feedError=null;render();});
    root.querySelector('[data-wire-action="history"]')?.addEventListener('click',()=>void load());
    root.querySelector('[data-wire-action="templates"]')?.addEventListener('click',()=>void fetchTemplates());
    root.querySelector('[data-wire-tariff]')?.addEventListener('change',event=>{
      const id=event.target.value;if(!id||state.busy||guard.occupied())return;
      stashWire();state.wireSwitch='tariff:'+id;state.wireRequested={tariff_id:id};void load();
    });
    root.querySelector('[data-wire-history]')?.addEventListener('change',event=>{
      const id=event.target.value;if(!id||state.busy||guard.occupied())return;
      stashWire();state.wireSwitch='version:'+state.wireEnvelope?.tariff_id+':'+id;state.wireRequested={tariff_id:state.wireEnvelope?.tariff_id,version_id:id};void load();
    });
    root.querySelector('[data-wire-template]')?.addEventListener('change',event=>{
      if(!mutable())return;
      const item=state.wireTemplates?.find(row=>row.id===event.target.value);if(!item)return;
      stashWire();const key='template:'+(state.wireEnvelope?.tariff_id||'')+':'+item.id,base=state.draft,template=clone(item.profile);
      state.draft=clone(state.wireDrafts?.[key]?.draft)||{...clone(base),...template,
        fixed:clone(base.fixed||template.fixed),origin:clone(base.origin||template.origin),
        templateSource:clone(item.origin),rateSemantics:'components',validityClock:'civil',validFrom:null,validTo:null};
      if(!state.wireDrafts?.[key]){delete state.draft.dynamic;delete state.draft.provenance;}state.wireKey=key;state.wireHistoricalAck=false;state.feedText=undefined;state.feedError=null;
      message('not_checked',t('Template draft only: enter effective date and every energy price before saving.','To tylko szkic szablonu: wpisz datę i wszystkie ceny energii przed zapisem.'));render();
      root.querySelector('[data-path="validFrom"]')?.focus();
    });
    root.querySelector('[data-wire-historical]')?.addEventListener('change',event=>{if(mutable())state.wireHistoricalAck=event.target.checked;});
    root.querySelector('[data-wire-holidays]')?.addEventListener('change',event=>{if(mutable()&&event.target.checked){state.draft.requiresHolidayDates=false;render();}});
  };
  function render() {
    if (disposed) return;
    const active = root.getRootNode().activeElement;
    const focused = active && root.contains(active) ? active : root.querySelector(':focus');
    const focusKey = focused ? { path: focused.dataset.path, action: focused.dataset.action, weekday: focused.dataset.weekday, feed: focused.dataset.feed, wire: focused.dataset.wireFocus,
      selection: typeof focused.selectionStart === 'number' ? { start: focused.selectionStart, end: focused.selectionEnd, direction: focused.selectionDirection } : null } : resumeFocus;
    const documentFocus = root.ownerDocument.activeElement, ownerRoot = root.getRootNode();
    const externalFocus = documentFocus && documentFocus !== root.ownerDocument.body &&
      documentFocus !== ownerRoot.host && !root.contains(documentFocus);
    if (focused && state.busy) resumeFocus = focusKey;
    const a = observe();
    if (state.busy && (!wireProfile || state.wireSaving) && (!available(a) || !canEdit(a)) && state.message) unknown();
    const p = state.draft;
    root.innerHTML = `<style>${css}${family()?.css || ''}</style><section class="ht-tariff-v3" aria-label="${esc(t('Tariff settings', 'Ustawienia taryfy'))}"><h3>${esc(t('Your electricity tariff', 'Twoja taryfa energii'))}</h3><p>${esc(!canEdit(a) ? t('Prices and hours of the saved tariff.', 'Ceny i godziny zapisanej taryfy.') : wireProfile ? t('Choose the hours from a template, then enter your prices, effective date and holiday exceptions.', 'Wybierz godziny z szablonu, a potem wpisz ceny, datę obowiązywania i wyjątki świąteczne.') : t('Enter your own rates and hours. Names G11/G12/G12w/G12n do not fill rates, holidays or schedules.', 'Wpisz własne ceny i godziny. Nazwy G11/G12/G12w/G12n nie uzupełniają cen, świąt ani harmonogramu.'))}</p>${
      !canEdit(a) ? `<p>${esc(t('Household access: read only.', 'Dostęp domownika: tylko odczyt.'))}</p>` : ''}${
      !available(a) || state.backendAvailable === false ? `<p>${esc(t('Tariffs are unavailable. Check HA Tools Email.', 'Taryfy są niedostępne. Sprawdź HA Tools Email.'))}</p>` :
        !Number.isSafeInteger(state.revision) ? `<p>${esc(t('Load the tariff first.', 'Najpierw wczytaj taryfę.'))}</p>` : ''}
${invalidMarker(state.profile) ? `<p role="alert">${esc(t('The stored tariff is invalid. Create and save a valid replacement. No rates were guessed.', 'Zapisana taryfa jest niepoprawna. Utwórz i zapisz poprawny profil. Nie przyjęto domyślnych stawek.'))}</p>` : ''}
${canEdit(a) ? `<div class="ht-tariff-grid">${field('type', t('Tariff name type', 'Typ nazwy taryfy'), 'text', ['Custom', 'G11', 'G12', 'G12w', 'G12n'].map(v => [v, v]))}${field('name', wireProfile?t('Tariff name (required)', 'Nazwa taryfy (wymagana)'):t('Tariff name (optional)', 'Nazwa taryfy (opcjonalna)'))}${field('currency', t('Currency (three letters, for example EUR)', 'Waluta (trzy litery, na przykład PLN)'))}${field('timezone', t('Time zone, for example Europe/Warsaw', 'Strefa czasowa, na przykład Europe/Warsaw'))}${field('clock.mode', t('Tariff clock', 'Zegar taryfy'), 'text', [['civil', t('Local time (with summer time)', 'Czas lokalny (z czasem letnim)')], ['fixed', t('Fixed time, no summer time', 'Stały czas, bez czasu letniego')]])}${field('clock.offsetMinutes', t('Fixed offset minutes', 'Stałe przesunięcie w minutach'), 'number')}${field('priceBasis', t('Price basis', 'Podstawa ceny'), 'text', [['gross', t('Gross', 'Brutto')], ['net', t('Net', 'Netto')]])}${field('validFrom', wireProfile?t('Valid from (required)', 'Obowiązuje od (wymagane)'):t('Valid from (optional)', 'Ważna od (opcjonalnie)'), 'date')}${field('validTo', wireProfile?t('Valid until (exclusive)', 'Do dnia (bez tego dnia)'):t('Valid to (optional)', 'Ważna do (opcjonalnie)'), 'date')}${wireProfile ? '' : field('fixedMonthly', t('Fixed monthly fee (separate)', 'Opłata stała miesięczna (osobno)'), 'number')}</div>
${wireProfile ? wireFields() : ''}
<h3>${esc(t('Energy and variable fees per kWh', 'Energia i opłaty zmienne za kWh'))}</h3><p>${esc(wireProfile ? t('Empty fees stay unknown; zero is a known zero. The share of fees for a period is calculated for you.', 'Puste opłaty pozostają nieznane; zero jest znaną wartością. Udział opłat za okres jest obliczany automatycznie.') : t('Empty = unknown; zero is a known zero. Fixed monthly fees are shown separately, never prorated.', 'Puste = nieznane; zero jest znaną wartością zero. Opłata stała jest osobna, bez proporcjonalnego naliczania.'))}</p>${
(p.zones || []).map((_, i) => `<fieldset><legend>${esc(t('Zone', 'Strefa'))} ${i + 1}</legend><div class="ht-tariff-grid">${field(`zones.${i}.id`, t('Zone ID', 'ID strefy'))}${field(`zones.${i}.label`, t('Zone label', 'Etykieta strefy'))}${field(`zones.${i}.energyRate`, t('Energy / kWh', 'Energia / kWh'), 'number')}${field(`zones.${i}.variableRate`, t('Variable fees / kWh (optional)', 'Opłaty zmienne / kWh (opcjonalne)'), 'number')}${field(`zones.${i}.classification`, t('Zone type (optional)', 'Rodzaj strefy (opcjonalnie)'), 'text', [['', t('Unknown', 'Nieznana')], ['cheap', t('Cheap', 'Tania')], ['expensive', t('Expensive', 'Droga')], ['mixed', t('Mixed', 'Mieszana')]])}</div>${mutable() ? button(`remove-zone:${i}`, t('Remove zone', 'Usuń strefę')) : ''}</fieldset>`).join('')}${mutable() ? button('add-zone', t('Add zone', 'Dodaj strefę')) : ''}${field('defaultZone', t('Default zone (optional)', 'Strefa domyślna (opcjonalna)'), 'text', zoneChoices())}
<h3>${esc(t('Schedule rules', 'Reguły harmonogramu'))}</h3>${rows('rules')}${mutable() ? button('add-rule', t('Add rule', 'Dodaj regułę')) : ''}<h3>${esc(t('Date exceptions', 'Wyjątki dat'))}</h3>${rows('exceptions')}${mutable() ? button('add-exception', t('Add date exception', 'Dodaj wyjątek daty')) : ''}
<details><summary>${esc(t('Advanced: hourly prices', 'Zaawansowane: ceny godzinowe'))}</summary><p>${esc(t('Optional hourly prices replace the prices of the schedule. Enter them as JSON; each time needs its time zone (for example +01:00). An interval may say classification: cheap, expensive or mixed.', 'Opcjonalny feed dynamiczny zastępuje ceny harmonogramu. Użyj znaczników UTC lub z przesunięciem. JSON służy wyłącznie temu feedowi. Przedział może mieć classification: cheap, expensive lub mixed; brak oznacza nieznaną strefę.'))}</p><label class="ht-tariff-field"><span>${esc(t('Hourly prices as JSON (empty = off)', 'Ceny godzinowe jako JSON (puste = wyłączone)'))}</span><textarea data-feed="true"${mutable() ? '' : ' disabled'}>${esc(state.feedText ?? (p.dynamic == null ? '' : JSON.stringify(p.dynamic, null, 2)))}</textarea></label>${field('allowNegativeEnergy', t('Negative energy prices', 'Ujemne ceny energii'), 'text', [['false', t('Disabled', 'Wyłączone')], ['true', t('Allowed', 'Dozwolone')]])}</details>` : readView(p) + (wireProfile ? wireRead() : '')}
<div role="status" aria-live="polite" data-status="${esc(state.status)}">${statusHtml()}${state.message ? ': ' + esc(localMessage()) : ''}</div><div class="ht-tariff-actions"><button type="button" data-action="load"${state.busy || guard.occupied() || !available(a) ? ' disabled' : ''}>${esc(t('Load stored tariff', 'Wczytaj zapisaną taryfę'))}</button>${canEdit(a) ? `<button type="button" data-action="save"${state.busy || guard.occupied() || !available(a) || state.writeUnconfirmed || state.backendAvailable === false || !Number.isSafeInteger(state.revision) ? ' disabled' : ''}>${esc(t('Save tariff', 'Zapisz taryfę'))}</button><button type="button" data-action="cancel"${state.busy || guard.occupied() ? ' disabled' : ''}>${esc(t('Cancel', 'Anuluj'))}</button>` : ''}</div></section>`;
    bindWire();
    root.querySelectorAll('[data-path]').forEach(el => el.addEventListener('input', () => {
      if (!mutable()) { render(); return; }
      const path = el.dataset.path;
      let value = el.value;
      if (el.type === 'number') value = value.trim() === '' ? null : Number(value);
      else if (path.endsWith('.dates')) value = value.split(/[\s,]+/).filter(Boolean);
      else if (path === 'allowNegativeEnergy') value = value === 'true';
      else if ((['validFrom', 'validTo', 'defaultZone'].includes(path) || path.endsWith('.classification'))) value = value || null;
      write(path, value);
      if (path.includes('.season.')) {
        const base = path.split('.').slice(0, 2).join('.'), season = read(base + '.season');
        if (!season.from && !season.to) delete read(base).season;
      }
      message('not_checked', '');
      const badge = root.querySelector('[role=status]');
      if (badge) { badge.dataset.status = 'not_checked'; badge.innerHTML = statusHtml(); }
    }));
    root.querySelectorAll('[data-path]').forEach(el => el.addEventListener('change', () => {
      if (/^zones\.\d+\.(id|label)$/.test(el.dataset.path)) render();
    }));
    root.querySelectorAll('[data-weekday]').forEach(el => el.addEventListener('change', () => {
      if (!mutable()) { render(); return; }
      const [i, day] = el.dataset.weekday.split(':').map(Number), row = p.rules[i], days = new Set(row.weekdays || []);
      if (el.checked) days.add(day); else days.delete(day);
      if (days.size) row.weekdays = [...days].sort(); else delete row.weekdays;
      message('not_checked', ''); render();
    }));
    root.querySelector('[data-feed]')?.addEventListener('input', event => {
      if (!mutable()) { render(); return; }
      state.feedText = event.target.value;
      try { const dynamic = state.feedText.trim() ? JSON.parse(state.feedText) : null;
        if (dynamic !== null && !object(dynamic)) throw Error();
        p.dynamic = dynamic; state.feedError = null; message('not_checked', '');
      } catch (_) { state.feedError = t('The hourly prices are not valid JSON.', 'Ceny godzinowe nie są poprawnym JSON-em.'); message('error', state.feedError); }
      const badge = root.querySelector('[role=status]');
      if (badge) { badge.dataset.status = state.status; badge.innerHTML = statusHtml() + (state.message ? ': ' + esc(localMessage()) : ''); }
    });
    root.querySelectorAll('[data-action]').forEach(el => el.addEventListener('click', () => {
      const [action, ...args] = el.dataset.action.split(':');
      if (action === 'load') { void load(); return; }
      if (!mutable()) return;
      if (action === 'save') { void save(); return; }
      if (action === 'cancel') { cancel(); return; }
      if(wireProfile && action==='add-fixed'){
        p.fixed ||= [];let id='fee-'+(p.fixed.length+1);while(p.fixed.some(f=>f.id===id))id+='-new';p.fixed.push({id,label:'',monthly:null});
      }else if(wireProfile && action==='remove-fixed')p.fixed.splice(Number(args[0]),1);
      else if (action === 'add-zone') {
        p.zones ||= []; let id = `zone-${p.zones.length + 1}`;
        while (p.zones.some(z => z.id === id)) id += '-new';
        p.zones.push({ id, label: '', energyRate: null, variableRate: null });
      } else if (action === 'remove-zone') p.zones.splice(Number(args[0]), 1);
      else if (action === 'add-rule' || action === 'add-exception') {
        const kind = action === 'add-rule' ? 'rules' : 'exceptions'; p[kind] ||= [];
        p[kind].push({ zone: p.defaultZone || p.zones?.[0]?.id || '', priority: 0,
          ...(kind === 'exceptions' ? { dates: [] } : {}), intervals: [{ from: '00:00', to: '24:00' }] });
      } else if (action === 'remove-row') p[args[0]].splice(Number(args[1]), 1);
      else if (action === 'add-interval') { const row = p[args[0]][Number(args[1])]; row.intervals ||= []; row.intervals.push({ from: '00:00', to: '24:00' }); }
      else if (action === 'remove-interval') p[args[0]][Number(args[1])].intervals.splice(Number(args[2]), 1);
      message('not_checked', ''); render();
    }));
    if (focusKey) {
      const target = [...root.querySelectorAll('input,select,textarea,button')].find(el =>
        (focusKey.path && el.dataset.path === focusKey.path) || (focusKey.action && el.dataset.action === focusKey.action) ||
        (focusKey.weekday && el.dataset.weekday === focusKey.weekday) || (focusKey.feed && el.dataset.feed === focusKey.feed) || (focusKey.wire && el.dataset.wireFocus===focusKey.wire));
      if (target && !target.disabled && !externalFocus) {
        target.focus();
        if (focusKey.selection && typeof target.selectionStart === 'number') {
          const length = target.value.length;
          target.setSelectionRange(Math.min(focusKey.selection.start, length), Math.min(focusKey.selection.end, length), focusKey.selection.direction || 'none');
        }
      }
    }
    if (!state.busy) resumeFocus = null;
  }
  return { render, load, cancel, openMode, dispose: () => { disposed = true; operation++; unsubscribe(); unsubscribeWire(); } };
}

// Pricing stays in HA Tools Email. This controller only queues bounded reads,
// validates replies and combines already-priced measurement partitions.
function createEnergyBackendV5({card, guard, describe, onPrices = () => {}, onRevision = () => {}, refreshMs = 30000, retryMs = 300000}) {
  const canonical = value => JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
  const copy = value => value == null ? value : JSON.parse(JSON.stringify(value));
  const finite = v => typeof v === 'number' && Number.isFinite(v);
  const number = v => v === null || finite(v);
  const stamp = v => finite(v) ? Math.trunc(v) : typeof v === 'string' && /T.*(?:Z|[+-]\d{2}:\d{2})$/.test(v) ? Date.parse(v) : NaN;
  const clock = value => value && ['civil','fixed'].includes(value.mode) && (value.mode !== 'fixed' || Number.isInteger(value.offsetMinutes) && Math.abs(value.offsetMinutes) <= 840);
  let context, generation = 0, busy = false, scheduled = false, snapshotSlot = null, snapshotWindow = null, refreshTimer = null;
  const records = new Map(), jobs = [];
  const updatePriceStatus = () => {
    let status = null;
    for (const record of records.values()) {
      if (record.priceError === 'backend_request_limit') { status = record.priceError; break; }
      if (record.priceError) status = record.priceError;
    }
    card._energyPriceStatusV5 = status;
  };
  const clear = () => {
    clearTimeout(refreshTimer); refreshTimer = null;
    generation++; records.clear(); jobs.length = 0; context = undefined;
    snapshotSlot = null; snapshotWindow = null; card._energySnapshotV5 = null; card._energyPriceStatusV5 = null;
  };
  guard.subscribe(clear);
  const active = () => {
    const descriptor = describe();
    const key = canonical(descriptor);
    if (key !== context) { clear(); context = key; }
    return descriptor;
  };
  const unknown = (buckets, descriptor, reason = 'backend_pending') => ({complete:false,issues:[{reason}],
    rows:buckets.map((r,index)=>({index,from:stamp(r?.from),to:stamp(r?.to),available:false,reason})),
    kwh:null,energyCost:null,variableCost:null,usageCost:null,currency:descriptor.profile?.currency || null,
    priceBasis:descriptor.profile?.priceBasis || null,timezone:descriptor.profile?.timezone || null,
    clock:descriptor.profile?.clock || {},fixedMonthly:descriptor.profile?.fixedMonthly ?? null});
  const envelope = (result, descriptor) => {
    if (!result || result.schema !== 1 || result.profile_source !== descriptor.source ||
      (descriptor.source === 'shared' ? !Number.isSafeInteger(result.tariff_revision) || result.tariff_revision < 0 : result.tariff_revision !== null))
      throw Error('invalid_backend_response');
    if (descriptor.source === 'shared' && result.tariff_revision !== descriptor.revision) {
      clear(); onRevision(result.tariff_revision); return false;
    }
    return descriptor.source === 'shared' ? Number.isSafeInteger(result.tariff_revision) : result.tariff_revision === null;
  };
  const validatePrice = (r, buckets, profile) => {
    if (!r || typeof r.complete !== 'boolean' || !Array.isArray(r.rows) || r.rows.length !== buckets.length || !Array.isArray(r.issues) ||
      !['kwh','energyCost','variableCost','usageCost','fixedMonthly'].every(k=>number(r[k])) ||
      r.currency !== (profile?.currency ?? null) || r.priceBasis !== (profile?.priceBasis ?? null) || r.timezone !== (profile?.timezone ?? null) || !clock(r.clock)) return false;
    return r.rows.every((row,i) => row && row.index === i && row.from === stamp(buckets[i]?.from) && row.to === stamp(buckets[i]?.to) &&
      typeof row.available === 'boolean' && (!row.available || ['kwh','energyRate','variableRate','energyCost','variableCost','usageCost'].every(k=>number(row[k])) &&
        finite(row.kwh) && finite(row.energyRate) && finite(row.energyCost) && row.kwh === buckets[i].kwh &&
        Array.isArray(row.zones) && row.zones.every(v=>typeof v === 'string') && ['single','multiple'].includes(row.zoneAttribution)));
  };
  const combine = record => {
    const parts = record.parts, first = parts[0];
    const rows = parts.flatMap((part,i) => part.rows.map(row=>({...row,index:row.index+record.offsets[i]})));
    const issues = parts.flatMap((part,i)=>part.issues.map(issue=>({reason:issue.reason,...(Number.isInteger(issue.index)?{index:issue.index+record.offsets[i]}:{})})));
    const ordered = [...rows].sort((a,b)=>a.from-b.from);
    for(let i=1;i<ordered.length;i++) if(ordered[i].from<ordered[i-1].to) issues.push({reason:'overlapping_measurement',index:ordered[i].index});
    const coverage = record.coverage;
    if(coverage) {
      const from=stamp(coverage.from),to=stamp(coverage.to);
      if(!finite(from)||!finite(to)||to<=from) issues.push({reason:'invalid_coverage'});
      else if(!ordered.length || ordered[0].from!==from || ordered.at(-1).to!==to || ordered.some((r,i)=>i && r.from!==ordered[i-1].to)) issues.push({reason:'missing_measurement'});
    }
    let complete=parts.every(p=>p.complete)&&issues.length===0;
    const sum=key=>complete && parts.every(p=>p[key]!==null) ? parts.reduce((n,p)=>n+p[key],0):null;
    let kwh=sum('kwh'),energyCost=sum('energyCost'),variableCost=sum('variableCost'),usageCost=sum('usageCost');
    if(![kwh,energyCost,variableCost,usageCost].every(number)) {complete=false;kwh=energyCost=variableCost=usageCost=null;issues.push({reason:'nonfinite_total'});}
    return {...first,complete,rows,issues,kwh,energyCost,variableCost,usageCost};
  };
  // Match the server's conservative workload bound; split large/complex histories
  // before dispatch. This examines interval counts, never tariff rules or prices.
  const partition = (buckets, profile) => {
    const rules=[...(profile?.rules || []),...(profile?.exceptions || [])];
    const weight=1+rules.reduce((n,r)=>n+Math.max(1,r.intervals?.length || 0),0);
    const boundaries=(profile?.dynamic?.intervals || []).flatMap(r=>[stamp(r.from),stamp(r.to)]).filter(finite).sort((a,b)=>a-b);
    const lower = value => {let a=0,b=boundaries.length;while(a<b){const m=(a+b)>>>1;if(boundaries[m]<value)a=m+1;else b=m;}return a;};
    const result=[];let rows=[],work=0,minutes=0,bytes=0,offset=0;
    const push=()=>{result.push({buckets:rows,work,minutes,bytes,offset});offset+=rows.length;rows=[];work=minutes=bytes=0;};
    const profileBytes=JSON.stringify(profile).length*4;
    for(const row of buckets) {
      const from=stamp(row.from),to=stamp(row.to),span=finite(from)&&finite(to)&&to>from&&to-from<=86400000?Math.ceil((to-from)/60000):0;
      const cost=(span?span+2+lower(to)-lower(from+1):1)*weight, size=JSON.stringify(row).length*4+16;
      if(cost>1900000 || size+profileBytes>500000) throw Error('backend_request_limit');
      if(rows.length && (work+cost>1900000 || minutes+span>122000 || rows.length>=2000 || bytes+size+profileBytes>500000)) push();
      rows.push(row);work+=cost;minutes+=span;bytes+=size;
    }
    push();return result;
  };
  const schedule = () => {
    if(scheduled) return;
    scheduled=true;queueMicrotask(()=>{scheduled=false;void flush();});
  };
  const still = (token, version, key) => guard.current(token) && version===generation && context===key && canonical(describe())===key;
  const flush = async () => {
    if(busy || guard.occupied() || !jobs.length) return;
    for(let i=jobs.length-1;i>=0;i--) if(jobs[i].record?.failed) jobs.splice(i,1);
    if(!jobs.length) return;
    const token=guard.snapshot();
    if(!guard.available(token)) return;
    const descriptor=active(),version=generation,key=context;
    if(!jobs.length) return;
    const batch=[];let work=0,minutes=0,bytes=JSON.stringify(descriptor.profile).length*4;
    const isSnapshot=jobs[0].snapshot;
    while(jobs.length && batch.length<64 && !!jobs[0].snapshot===!!isSnapshot) {
      const job=jobs[0];
      if(batch.length && (isSnapshot || work+job.work>1900000 || minutes+job.minutes>122000 || bytes+job.bytes>500000 || batch.reduce((n,j)=>n+j.buckets.length,0)+job.buckets.length>2000)) break;
      jobs.shift();batch.push(job);work+=job.work || 0;minutes+=job.minutes || 0;bytes+=job.bytes || 0;
      if(isSnapshot) break;
    }
    busy=true;
    const request={type:`ha_tools_email/${isSnapshot?'energy_snapshot':'energy_price_queries'}`};
    const bookSnapshot = isSnapshot && descriptor.snapshot?.source === 'shared';
    const wireDescriptor = bookSnapshot ? {...descriptor,...descriptor.snapshot} : descriptor;
    if(wireDescriptor.source==='override') request.profile=copy(wireDescriptor.profile);
    if(!isSnapshot) request.queries=batch.map(j=>({buckets:j.buckets}));
    try {
      const result=await guard.call(token,request);
      if(!still(token,version,key) || isSnapshot && snapshotSlot !== batch[0] || !envelope(result,wireDescriptor)) return;
      if(isSnapshot) {
        const r=result;
        if(!['ready','partial','unavailable'].includes(r.status) || !finite(stamp(r.generated_at)) || !r.current || typeof r.current.available!=='boolean' ||
          ![null,'cheap','expensive','mixed'].includes(r.current.zone_class) || !['energy_rate','variable_rate','usage_rate'].every(k=>number(r.current[k])) ||
          ![null,true,false].includes(r.current.cheap) || !r.today || !['energy_cost','variable_cost','usage_cost'].every(k=>number(r.today[k])) ||
          !(r.currency===null || typeof r.currency==='string' && /^[A-Z]{3}$/.test(r.currency)) ||
          !r.next_cheap || !['known','unknown','not_found_in_horizon'].includes(r.next_cheap.status) ||
          r.next_cheap.status==='known' && !finite(stamp(r.next_cheap.start))) throw Error('invalid_backend_response');
        if(!bookSnapshot && r.currency !== (wireDescriptor.profile?.currency ?? null)) throw Error('invalid_backend_response');
        // Compact uses a bounded projection, never arbitrary backend extensions.
        const previous=card._energySnapshotV5;
        card._energySnapshotV5={schema:1,generated_at:r.generated_at,tariff_revision:r.tariff_revision,profile_source:r.profile_source,status:r.status,currency:r.currency,
          current:{available:r.current.available,zone_class:r.current.zone_class,cheap:r.current.cheap,energy_rate:r.current.energy_rate,variable_rate:r.current.variable_rate,usage_rate:r.current.usage_rate},
          today:{usage_cost:r.today.usage_cost,energy_cost:r.today.energy_cost,variable_cost:r.today.variable_cost},
          next_cheap:{status:r.next_cheap.status,start:r.next_cheap.start}};
        // generated_at is freshness metadata only; a periodic refresh with the
        // same visible projection must not repaint consumers.
        const visible=value=>value ? canonical({...value,generated_at:null}) : null;
        if(visible(previous)!==visible(card._energySnapshotV5)) onPrices();
      } else {
        if(!Array.isArray(result.results) || result.results.length!==batch.length || !batch.every((job,i)=>validatePrice(result.results[i],job.buckets,descriptor.profile))) throw Error('invalid_backend_response');
        let completed=false;
        batch.forEach((job,i)=>{
          const record=job.record;
          if(record.failed) return;
          record.parts[job.part]=copy(result.results[i]);record.remaining--;
          if(!record.remaining) {record.value=combine(record);record.priceError=null;completed=true;}
        });
        updatePriceStatus();
        if(completed) onPrices();
      }
    } catch(error) {
      if(still(token,version,key)) {
        const changed=!isSnapshot || card._energySnapshotV5!=null;
        if(isSnapshot) card._energySnapshotV5=null;
        else for(const job of batch) {job.record.failed=true;job.record.retryAfter=Date.now()+retryMs;job.record.priceError=error?.code==='invalid_energy_price_queries'?'backend_request_limit':'backend_unavailable';job.record.value=unknown(job.record.buckets,descriptor,job.record.priceError);}
        if(!isSnapshot) updatePriceStatus();
        if(changed) onPrices();
      }
    } finally {busy=false;if(jobs.length) schedule();}
  };
  guard.subscribeWire(schedule);
  const priceBuckets = (buckets, coverage) => {
    const token=guard.snapshot();
    const descriptor=active();
    const rows=Array.isArray(buckets)?buckets:[];
    if(!guard.available(token) || descriptor.ready === false) return unknown(rows,descriptor,'backend_unavailable');
    const key=canonical([rows,coverage ?? null]);
    const existing=records.get(key);
    if(existing && !(existing.failed && existing.retryAfter <= Date.now() && !guard.occupied())) return existing.value;
    if(existing) records.delete(key);
    const record={buckets:copy(rows),coverage:copy(coverage),value:unknown(rows,descriptor),parts:[],offsets:[],remaining:0,failed:false,priceError:existing?.priceError ?? null};
    records.set(key,record);
    try {
      const partitions=partition(record.buckets,descriptor.profile);
      record.remaining=partitions.length;
      partitions.forEach((part,i)=>{record.offsets[i]=part.offset;jobs.push({...part,record,part:i});});
      schedule();
    } catch(_) {record.failed=true;record.retryAfter=Infinity;record.priceError='backend_request_limit';record.value=unknown(rows,descriptor,record.priceError);updatePriceStatus();}
    return record.value;
  };
  const armRefresh = () => {
    if(refreshTimer !== null || !card.isConnected || !guard.available(guard.snapshot())) return;
    refreshTimer=setTimeout(()=>{
      refreshTimer=null;
      const token=guard.snapshot();
      if(!card.isConnected || !guard.available(token)) return;
      // priceBuckets owns bounded retries after the raw slot settles. Retain
      // expired errors until those queries recover, not just until a timer fires.
      // Nudge consumers only when a failed query became retryable, once per
      // failure, so an idle refresh never repaints unchanged prices.
      snapshot();
      if(guard.occupied()) return;
      let due=false;
      for(const record of records.values()) if(record.failed && record.retryAfter<=Date.now() && record.nudged!==record.retryAfter) {record.nudged=record.retryAfter;due=true;}
      if(due) onPrices();
    }, refreshMs);
    refreshTimer?.unref?.();
  };
  const snapshot = () => {
    guard.snapshot();const descriptor=active();
    armRefresh();const window=Math.floor(Date.now()/refreshMs);
    if(snapshotWindow!==window) {
      // Stale-while-revalidate: keep the last accepted snapshot visible until
      // the refresh answers; errors and context changes still clear it.
      snapshotSlot=null;snapshotWindow=window;
      // The raw request keeps its slot. At most one newest snapshot waits for it.
      for(let i=jobs.length-1;i>=0;i--) if(jobs[i].snapshot) jobs.splice(i,1);
    }
    if(descriptor.ready !== false && !snapshotSlot && guard.available(guard.snapshot())) {snapshotSlot={snapshot:true};jobs.unshift(snapshotSlot);schedule();}
    return card._energySnapshotV5;
  };
  return {priceBuckets,snapshot,invalidate:clear};
}
"use strict";
// Read-only bounded report facts. One retained raw lane; no private API fallback.
function createReportStatusV53({card,guard,purpose,getSourceKey = () => guard.snapshot().epoch,isActive = () => false,wantsExecute = () => false,onChange = () => {}}) {
  if (!['energy_report','log_digest'].includes(purpose)) throw Error('invalid_report_status_purpose');
  const outcomes = new Set(['accepted_by_smtp','preparation_failed','authentication_failed','recipients_refused','partial_acceptance','tls_failed','transport_outcome_unknown','send_failed','cancelled_outcome_unknown','outcome_unknown']);
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const keys = (value,known) => {
    if (!object(value)) return false;
    let count = 0;
    for (const key in value) if (Object.hasOwn(value,key)) { if (!known.includes(key)) return false; count++; }
    return count === known.length && known.every(key => Object.hasOwn(value,key));
  };
  const stamp = value => {
    if (typeof value !== 'string' || value.length > 64) return NaN;
    const parts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,6})?(?:Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
    if (!parts || Number(parts[1]) < 1 || Number(parts[4]) > 23 || Number(parts[5]) > 59 || Number(parts[6]) > 59 || Number(parts[8] || 0) > 23 || Number(parts[9] || 0) > 59) return NaN;
    const day = new Date(value.slice(0,10) + 'T00:00:00Z');
    if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0,10) !== value.slice(0,10)) return NaN;
    return Date.parse(value);
  };
  const validate = value => {
    if (!keys(value,['schema','purpose','generated_at','schedule_state','next_report_at','history_state','last_attempt']) || value.schema !== 1 || value.purpose !== purpose || !Number.isFinite(stamp(value.generated_at)) ||
        !['enabled','disabled','unconfigured','unavailable'].includes(value.schedule_state) || !['ready','unavailable'].includes(value.history_state)) throw {code:'invalid_report_status'};
    const generated = stamp(value.generated_at);
    if (value.next_report_at !== null && (!Number.isFinite(stamp(value.next_report_at)) || stamp(value.next_report_at) <= generated || value.schedule_state !== 'enabled') ||
        value.schedule_state === 'enabled' && value.next_report_at === null) throw {code:'invalid_report_status'};
    let attempt = null;
    if (value.last_attempt !== null) {
      const row = value.last_attempt;
      if (value.history_state !== 'ready' || !keys(row,['timestamp','outcome','recipient_count']) || !Number.isFinite(stamp(row.timestamp)) || stamp(row.timestamp) > generated ||
          typeof row.outcome !== 'string' || row.outcome.length > 64 || !outcomes.has(row.outcome) ||
          row.recipient_count !== null && (!Number.isSafeInteger(row.recipient_count) || row.recipient_count < 0 || row.recipient_count > 100000)) throw {code:'invalid_report_status'};
      attempt = {timestamp:row.timestamp,outcome:row.outcome,recipient_count:row.recipient_count};
    }
    // Copy only this schema's fixed primitives. No caller objects or future/private fields.
    return {schema:1,purpose,generated_at:value.generated_at,schedule_state:value.schedule_state,next_report_at:value.next_report_at,history_state:value.history_state,last_attempt:attempt};
  };
  let enabled = false, identity = null, generation = 0, revision = 0, activation = null, unsubscribe = null;
  let raw = null, pending = false, scheduled = false, snapshot = null, status = 'idle', expiry = null;
  let capabilities = null, pendingCapabilities = false, actionWaiter = null;
  // 4.1.1: an account that is not an administrator reads its grant first and asks for the
  // status only with visible+read on the report feature. null = not read yet; 'legacy' = a
  // backend without feature_capabilities (4.1.0 behaviour: the status read decides).
  let grant = null;
  const feature = purpose === 'energy_report' ? 'energy_reports' : 'log_reports';
  const needsGrant = () => card._hass?.user?.is_admin !== true;
  const wantsAction = () => { try { return wantsExecute() === true; } catch (_) { return false; } };
  const settleAction = allowed => { const waiter = actionWaiter; actionWaiter = null; waiter?.resolve(allowed); };
  const emit = () => { try { onChange(); } catch (_) { /* UI failures cannot release a wire. */ } };
  const active = () => card.isConnected && card.preview !== true && isActive() && card._hass?.connected !== false;
  const primitive = key => typeof key === 'number' && Number.isSafeInteger(key) && key >= 0;
  const source = () => { const key = getSourceKey(); if (!primitive(key)) throw Error('invalid_source_key'); return key; };
  const same = (a,b) => a && b && a.every((value,index) => value === b[index]);
  const reset = () => {
    clearTimeout(expiry); expiry = null;
    settleAction(false); capabilities = null; pendingCapabilities = false; grant = null;
    generation++; revision++; enabled = false; identity = null; activation = null; pending = false; snapshot = null; status = 'idle';
    const dispose = unsubscribe; unsubscribe = null; try { dispose?.(); } catch (_) {}
    // raw intentionally survives every authority change, stop, timeout and remount.
  };
  const controlCurrent = task => {
    try { return enabled && active() && task.generation === generation && task.key === source() && guard.current(task.token); }
    catch (_) { return false; }
  };
  const current = task => controlCurrent(task) && task.revision === revision;
  const queue = () => {
    if (scheduled) return;
    scheduled = true; queueMicrotask(() => { scheduled = false; update(); pump(); });
  };
  const invalidate = () => {
    clearTimeout(expiry); expiry = null;
    settleAction(false); capabilities = null; if (grant !== 'legacy') grant = null;
    revision++; snapshot = null; pending = enabled && active(); pendingCapabilities = pending && wantsAction(); status = pending ? 'loading' : 'idle'; emit(); queue();
  };
  const failure = error => error?.code === 'unauthorized' || error?.code === 'not_allowed' ? 'denied' : error?.code === 'unknown_command' ? 'unsupported' : 'unavailable';
  function update() {
    let token,key;
    try { token = guard.snapshot(); key = source(); }
    catch (_) { reset(); status = 'unavailable'; return; }
    if (!active() || !guard.available(token)) { if (enabled || identity || snapshot || pending) reset(); return; }
    const next = [token.epoch,key,card._hass?.connected];
    if (enabled && same(identity,next)) return;
    reset(); enabled = true; identity = next; pending = true; pendingCapabilities = wantsAction(); status = 'loading';
    const task = {generation,token,key};
    const connection = card._hass?.connection;
    if (typeof connection?.subscribeMessage !== 'function') { pendingCapabilities = pending = false; status = 'unavailable'; return; }
    const operation = Promise.resolve().then(() => {
      if (!controlCurrent(task)) return null;
      return connection.subscribeMessage(() => { if (unsubscribe && controlCurrent(task)) invalidate(); },{type:'ha_tools_email/subscribe_analysis_updates'});
    }).then(dispose => {
      if (typeof dispose !== 'function') { if (controlCurrent(task)) throw {code:'subscription_unavailable'}; return; }
      if (!controlCurrent(task)) { try { dispose(); } catch (_) {} return; }
      unsubscribe = dispose; pending = true; queue(); emit();
    }).catch(error => {
      if (controlCurrent(task)) { capabilities = null; pendingCapabilities = pending = false; settleAction(false); snapshot = null; status = failure(error); emit(); }
    }).finally(() => { if (activation === operation) activation = null; });
    activation = operation;
  }
  function pump() {
    if ((!pending && !pendingCapabilities) || !enabled || !unsubscribe || raw || guard.occupied() || !active()) return;
    let key,token;
    try { key = source(); token = guard.snapshot(); } catch (_) { reset(); status = 'unavailable'; emit(); return; }
    const kind = pending ? (needsGrant() && grant === null ? 'grant' : 'status') : 'capabilities';
    if (kind === 'capabilities' && !wantsAction()) { pendingCapabilities = false; settleAction(false); return; }
    const task = {generation,revision,key,token,kind,settled:false,publicDone:false,startedAt:performance.now()};
    if (!controlCurrent(task)) return;
    raw = task;
    if (kind === 'status') { pending = false; status = 'loading'; snapshot = null; }
    else pendingCapabilities = false;
    let request;
    try { request = guard.call(token,kind === 'status' ? {type:'ha_tools_email/get_report_status',purpose} : {type:'ha_tools_email/feature_capabilities'}); }
    catch (error) { request = Promise.reject(error); }
    Promise.resolve(request).then(value => {
      if (!current(task)) return;
      if (kind === 'grant') {
        const read = value?.status === 'ready' && object(value.capabilities?.[feature]) ? value.capabilities[feature] : null;
        if (read?.visible === true && read?.read === true) { grant = 'read'; return; }
        // No grant: no status read, a quiet read-only state instead of an error.
        grant = 'none'; pending = false; pendingCapabilities = false; settleAction(false); snapshot = null; status = 'not_permitted'; emit(); return;
      }
      if (kind === 'capabilities') {
        const feature = purpose === 'energy_report' ? 'energy_reports' : 'log_reports';
        const grant = value?.capabilities?.[feature];
        if (value?.status !== 'ready' || !Number.isSafeInteger(value.revision) || value.revision < 0 || !object(grant) || ['visible','read','execute'].some(k => typeof grant[k] !== 'boolean')) throw {code:'invalid_capabilities'};
        capabilities = {visible:grant.visible,read:grant.read,execute:grant.execute};
        settleAction(capabilities.visible && capabilities.execute && wantsAction()); emit(); return;
      }
      snapshot = validate(value); status = 'ready';
      if (snapshot.next_report_at) {
        // Re-read a known calendar boundary, never compute a new occurrence or
        // infer dispatch. Relative server timestamps avoid browser clock skew.
        // The server generated this DTO during the request, before receipt.
        // Subtract monotonic request time so transport/queue delay cannot extend
        // the lifetime. This may conservatively refresh early, without relying
        // on agreement between browser and server wall clocks.
        const remaining = stamp(snapshot.next_report_at)-stamp(snapshot.generated_at)-Math.max(0,performance.now()-task.startedAt);
        if (remaining <= 0) { invalidate(); return; }
        const delay = Math.max(1,Math.min(2147483647,remaining));
        expiry = setTimeout(() => { expiry = null; if (current(task)) invalidate(); },delay);
        expiry?.unref?.();
      }
      emit();
    }).catch(error => {
      if (current(task)) {
        if (kind === 'grant') { if (error?.code === 'unknown_command') grant = 'legacy'; else if (error?.code !== 'wire_occupied') { pending = false; snapshot = null; status = failure(error); } }
        else if (kind === 'capabilities') { capabilities = null; settleAction(false); if (error?.code === 'wire_occupied') pendingCapabilities = true; }
        else { snapshot = null; status = failure(error); if (error?.code === 'wire_occupied') pending = true; }
        emit();
      }
    }).finally(() => {
      task.publicDone = true;
      if (task.settled || !guard.occupied()) { if (raw === task) raw = null; queue(); emit(); }
      // A public timeout leaves raw retained until subscribeWire's actual settlement.
    });
  }
  guard.subscribe(() => { reset(); emit(); queue(); });
  guard.subscribeWire(() => {
    if (raw) { raw.settled = true; if (raw.publicDone) raw = null; }
    queue();
  });
  const stop = () => { const changed = enabled || identity || snapshot || pending || status !== 'idle'; reset(); if (changed) emit(); };
  const state = () => {
    update(); if (pending || pendingCapabilities) queue();
    return {status,busy:raw !== null,capabilities:capabilities ? {...capabilities} : null,snapshot:snapshot ? {...snapshot,last_attempt:snapshot.last_attempt ? {...snapshot.last_attempt} : null} : null};
  };
  const authorizeExecute = () => {
    update();
    if (!enabled || !active() || !unsubscribe || !wantsAction() || raw || guard.occupied()) return Promise.resolve(false);
    if (actionWaiter) return actionWaiter.promise;
    let resolve; const promise = new Promise(done => { resolve = done; });
    actionWaiter = {resolve,promise}; pendingCapabilities = true; queue(); emit(); return promise;
  };
  return {state,update:() => { update(); queue(); },stop,authorizeExecute};
}
// Native administrator UI; all pricing and statistics remain server owned.
function createEnergyStatisticsUiV53({card,guard,host,isActive}) {
  const text = (en,pl) => String(card._hass?.locale?.language || card._hass?.language || '').startsWith('pl') ? pl : en;
  const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const keys = (v,list) => object(v) && Object.keys(v).length === list.length && list.every(k => Object.hasOwn(v,k));
  const str = (v,max=1024) => typeof v === 'string' && v.length > 0 && v.length <= max;
  const integer = v => Number.isSafeInteger(v) && v >= 0;
  // Signatures are opaque JSON, never reconstructed from browser state. Bound
  // depth, nodes and characters before copying, including fields not rendered in UI.
  const detached = value => {
    let nodes=0,bytes=0;
    const copy = (v,depth) => {
      if (++nodes > 32768 || depth > 8) throw Error('invalid_statistics');
      if (v === null || typeof v === 'boolean') return v;
      if (typeof v === 'number' && Number.isFinite(v)) return v;
      if (typeof v === 'string') { bytes+=v.length; if(bytes>262144 || v.length>16384) throw Error('invalid_statistics'); return v; }
      if (Array.isArray(v)) { if(v.length>4096) throw Error('invalid_statistics'); return v.map(x=>copy(x,depth+1)); }
      if (!object(v)) throw Error('invalid_statistics');
      const out={};
      for(const k of Object.keys(v)) {
        if(k==='__proto__' || k==='constructor' || k==='prototype' || k.length>128) throw Error('invalid_statistics');
        bytes+=k.length; out[k]=copy(v[k],depth+1);
      }
      return out;
    };
    return copy(value,0);
  };
  const binding = value => {
    const v=detached(value);
    if(!keys(v,['entry_id','source_signature','normalization_signature','source_ids','measurement_timezone','policy_signature','feature_access_revision','tariff_id','currency','price_basis','membership_mode']) ||
      !['entry_id','measurement_timezone','tariff_id','currency','price_basis'].every(k=>str(v[k])) || v.membership_mode!=='current_snapshot' ||
      !Array.isArray(v.source_ids) || v.source_ids.length>4096 || v.source_ids.some(s=>!str(s)) || new Set(v.source_ids).size!==v.source_ids.length) throw Error('invalid_statistics');
    return v;
  };
  const status = value => {
    const v=detached(value);
    if(!keys(v,['enabled','revision','reader_scope','warning','membership_mode','pending','author_user_id','active_epoch','dataset','catalog',...(Object.hasOwn(v,'automation')?['automation']:[]),...(Object.hasOwn(v,'unconfirmed_history')?['unconfirmed_history']:[])]) || typeof v.enabled!=='boolean' || typeof v.pending!=='boolean' || !integer(v.revision) ||
      v.reader_scope!=='all_authenticated_ha_users' || v.membership_mode!=='current_snapshot' || !str(v.warning,4096) || (v.author_user_id!==null&&!str(v.author_user_id,128)) || (v.active_epoch!==null&&!str(v.active_epoch,128)) ||
      !Array.isArray(v.catalog) || v.catalog.length>4096) throw Error('invalid_statistics');
    if(Object.hasOwn(v,'unconfirmed_history') && (!integer(v.unconfirmed_history) || v.unconfirmed_history>4096)) throw Error('invalid_statistics');
    if(Object.hasOwn(v,'automation') && (!keys(v.automation,['state','last_completed_hour']) ||
      !['disabled','starting','active','paused','unavailable'].includes(v.automation.state) ||
      (v.automation.last_completed_hour!==null && (!str(v.automation.last_completed_hour,64) || !Number.isFinite(Date.parse(v.automation.last_completed_hour)))))) throw Error('invalid_statistics');
    if(v.dataset!==null) v.dataset=binding(v.dataset);
    if(v.enabled && (!v.dataset || !v.author_user_id || !v.active_epoch)) throw Error('invalid_statistics');
    const ids=new Set();
    for(const row of v.catalog) {
      if(!keys(row,['statistic_id','name','currency','price_basis','epoch','current_dataset']) || !['statistic_id','name','currency','price_basis','epoch'].every(k=>str(row[k])) || typeof row.current_dataset!=='boolean' || ids.has(row.statistic_id)) throw Error('invalid_statistics');
      ids.add(row.statistic_id);
    }
    return v;
  };
  const prepared = value => {
    if(!keys(value,['proposal','revision','warning','membership_mode']) || !integer(value.revision) || !str(value.warning,4096) || value.membership_mode!=='current_snapshot') throw Error('invalid_statistics');
    return {proposal:binding(value.proposal),revision:value.revision,warning:value.warning,membership_mode:value.membership_mode};
  };
  let dialog=null, token=null, generation=0, snapshot=null, proposal=null, checked=false, note='', opener=null;
  let raw=null, busy=false, uncertain=false, subscription=null;
  const allowed = () => card.isConnected && card.preview!==true && host.isConnected && isActive() && card._hass?.user?.is_admin===true;
  const current = task => {
    try { return !!dialog?.isConnected && dialog.open && allowed() && task.generation===generation && guard.current(task.token,true); } catch (_) { return false; }
  };
  const dispose = unsubscribe => { try { Promise.resolve(unsubscribe?.()).catch(()=>{}); } catch (_) { /* No transport diagnostic is rendered or logged. */ } };
  const close = () => {
    generation++; dispose(subscription); subscription=null; snapshot=null; proposal=null; checked=false; token=null; note='';
    const previous=opener; opener=null;
    if(dialog) { const previousDialog=dialog; dialog=null; if(previousDialog.open) previousDialog.close(); previousDialog.remove(); }
    // Do not free raw on cancel, public timeout, disconnect or role change.
    if(previous?.isConnected && allowed()) previous.focus({preventScroll:true});
  };
  const update = () => { if(dialog && (!allowed() || !guard.current(token,true) || !dialog.isConnected)) close(); };
  const paint = () => {
    if(!dialog || !current({generation,token})) { update(); return; }
    const busyNow=busy || !!raw || guard.occupied();
    dialog.querySelector('[data-statistics-note]').textContent=note || text('Review the dataset before enabling. Enabling starts automatic updates every hour.','Sprawdź zestaw przed włączeniem. Włączenie uruchamia automatyczną aktualizację co godzinę.');
    dialog.querySelector('[data-statistics-state]').textContent=snapshot ? text(snapshot.enabled?'Enabled':'Disabled',snapshot.enabled?'Włączone':'Wyłączone') + (snapshot.pending?text(' · Unconfirmed operation',' · Niepotwierdzona operacja'):'') : text('Status unavailable','Stan niedostępny');
    if(snapshot?.automation) {
      const state=snapshot.automation.state;
      const label=state==='paused' ? text('Paused — review sources and permissions, then enable again.','Wstrzymane — sprawdź źródła i uprawnienia, potem włącz ponownie.') :
        state==='active' ? text('Automatic updates every hour','Aktualizacja automatyczna co godzinę') :
        state==='starting' ? text('Starting automatic updates','Uruchamianie aktualizacji automatycznych') :
        state==='unavailable' ? text('Automatic updates unavailable — enable again after checking the integration.','Aktualizacja automatyczna niedostępna — sprawdź integrację i włącz ponownie.') :
        text('Automatic updates disabled','Aktualizacja automatyczna wyłączona');
      dialog.querySelector('[data-statistics-state]').textContent+=' · '+label;
    }
    const data=dialog.querySelector('[data-statistics-dataset]'); data.replaceChildren();
    const row=(parent,value)=>{const p=document.createElement('p');p.textContent=value;parent.append(p);};
    const p=proposal?.proposal;
    if(p) { row(data,text('Proposed dataset','Proponowany zestaw')+`: ${p.currency} · ${p.price_basis}`); row(data,text('Sources: ','Źródła: ')+p.source_ids.join(', ')); }
    const list=dialog.querySelector('[data-statistics-catalog]');list.replaceChildren();
    if(snapshot) {
      row(list,text('Existing statistics: ','Istniejące statystyki: ')+snapshot.catalog.length);
      if(snapshot.unconfirmed_history) row(list,text('Unconfirmed history: ','Niepotwierdzona historia: ')+snapshot.unconfirmed_history+text('. No retries. Previously queued work may still finish; published history remains readable.','. Bez ponowień. Wcześniej zakolejkowana praca może się zakończyć; opublikowana historia pozostaje czytelna.'));
      for(const item of snapshot.catalog) row(list,`${item.name} · ${item.statistic_id} · ${item.currency} · ${item.price_basis} · ${text(item.current_dataset?'current dataset':'earlier dataset',item.current_dataset?'bieżący zestaw':'wcześniejszy zestaw')}`);
    }
    const checkbox=dialog.querySelector('input');checkbox.checked=checked;checkbox.disabled=busyNow || uncertain || !proposal;
    const own=snapshot?.enabled && snapshot.author_user_id===card._hass?.user?.id;
    dialog.querySelector('[data-statistics-read]').disabled=busyNow;
    dialog.querySelector('[data-statistics-enable]').disabled=busyNow || uncertain || !checked || !proposal || !snapshot || (snapshot.pending && snapshot.author_user_id!==card._hass?.user?.id) || proposal.revision!==snapshot.revision;
    dialog.querySelector('[data-statistics-disable]').disabled=busyNow || uncertain || !snapshot || (!snapshot.enabled && !snapshot.pending);
    dialog.querySelector('[data-statistics-refresh]').disabled=busyNow || uncertain || !own || snapshot.pending;
    dialog.querySelector('[data-statistics-backfill]').disabled=busyNow || uncertain || !own || snapshot.pending || !checked || !proposal || proposal.revision!==snapshot.revision;
  };
  const subscribe = async task => {
    if(subscription) return;
    const connection=card._hass?.connection;
    if(typeof connection?.subscribeMessage!=='function' || raw || guard.occupied()) throw Error('statistics_subscription_unavailable');
    const lane={publicDone:false,settled:false};raw=lane;
    let expired=false,timer;
    const acknowledgement=Promise.resolve().then(()=>{
      if(!current(task)) throw Error('statistics_cancelled');
      return connection.subscribeMessage(()=>{if(current(task))close();},{type:'ha_tools_email/subscribe_analysis_updates'});
    }).then(dispose=>{
      if(typeof dispose!=='function') throw Error('statistics_subscription_unavailable');
      if(expired || !current(task)) { const lateDispose=dispose; try { Promise.resolve(lateDispose()).catch(()=>{}); } catch (_) {} throw Error('statistics_cancelled'); }
      subscription=dispose;
    }).finally(()=>{lane.settled=true;if(lane.publicDone && raw===lane)raw=null;paint();});
    try {
      await Promise.race([acknowledgement,new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;reject(Error('statistics_subscription_timeout'));},15000);})]);
    } finally {
      clearTimeout(timer);lane.publicDone=true;if(lane.settled && raw===lane)raw=null;
    }
  };
  const call = async (task,operation,payload={},write=false) => {
    if(!current(task) || raw || guard.occupied()) throw Error('statistics_busy');
    const lane={publicDone:false,settled:false,wire:true}; raw=lane;
    try {
      const value=await guard.call(task.token,{type:`ha_tools_email/energy_statistics_${operation}`,...payload},true);
      if(!current(task)) throw Error('statistics_cancelled');
      return value;
    } catch(error) { if(write) uncertain=true; throw error; }
    finally {
      lane.publicDone=true;
      if(lane.settled || !guard.occupied()) { if(raw===lane) raw=null; }
      paint();
    }
  };
  const run = async operation => {
    update(); if(!dialog || busy || raw || guard.occupied()) return;
    const task={generation,token}; if(!current(task)) return;
    busy=true;note='';paint();
    try {
      if(operation==='read') {
        proposal=null;checked=false;snapshot=null;
        await subscribe(task);
        if(!current(task))return;
        snapshot=status(await call(task,'status'));
        if(!current(task)) return;
        // Readback reconciles an uncertain write; no mutation is retried.
        uncertain=false;paint();
        // A confirmed pending intent can still be disabled, or reauthorized
        // for the same dataset with a fresh proposal and explicit consent.
        // Proposal/source failure must not discard the confirmed control state.
        try {
          const next=prepared(await call(task,'prepare'));
          if(!current(task)) return;
          if(next.revision!==snapshot.revision) throw Error('statistics_changed');
          proposal=next;
        } catch (_) {
          if(!current(task)) return;
          proposal=null;checked=false;
          note=text('Proposal unavailable. Sharing can still be disabled.','Propozycja niedostępna. Nadal można wyłączyć udostępnianie.');
        }
      } else {
        const before=snapshot, chosen=proposal;
        if(uncertain || !before) return;
        let payload;
        if(operation==='enable') {
          if(!checked || !chosen || chosen.revision!==before.revision || (before.pending && before.author_user_id!==card._hass?.user?.id)) return;
          payload={proposal:detached(chosen.proposal),expected_revision:chosen.revision,acknowledge_global:true,acknowledge_current_membership:true};
        } else if(operation==='disable') {
          if(!before.enabled && !before.pending) return; payload={expected_revision:before.revision};
        } else {
          if(before.pending || !before.enabled || before.author_user_id!==card._hass?.user?.id) return;
          if(operation==='backfill' && (!checked || !chosen || chosen.revision!==before.revision)) return;
          payload=operation==='backfill'?{backfill:true,acknowledge_current_membership:true}:{backfill:false,acknowledge_current_membership:false};
        }
        // A failed or malformed mutation ACK is uncertain until explicit readback.
        uncertain=true;proposal=null;checked=false;
        const result=status(await call(task,operation==='backfill'?'refresh':operation,payload,true));
        if(!current(task)) return;
        if((operation==='enable' && (!result.enabled || result.revision<=before.revision)) || (operation==='disable' && (result.enabled || result.revision<=before.revision))) throw Error('statistics_unconfirmed');
        snapshot=result;uncertain=false;
        note=result.pending ? text('Sharing change confirmed. A prior statistics import remains unconfirmed.','Zmiana udostępniania potwierdzona. Wcześniejszy import statystyk pozostaje niepotwierdzony.') : text('Operation confirmed. Read status to review a new proposal.','Operacja potwierdzona. Odczytaj stan, aby sprawdzić nową propozycję.');
      }
    } catch(error) {
      if(current(task)) {
        proposal=null;checked=false;
        if(error?.code==='unauthorized') { snapshot=null;note=text('Administrator access denied.','Brak dostępu administratora.'); }
        else note=uncertain ? text('Operation unconfirmed. Read status before another change; no automatic retry.','Operacja niepotwierdzona. Odczytaj stan przed kolejną zmianą; bez automatycznego ponawiania.') : text('Unavailable or dataset changed. Read status again.','Niedostępne lub zestaw się zmienił. Odczytaj stan ponownie.');
      }
    } finally { busy=false;paint(); }
  };
  const open = origin => {
    update(); if(dialog) return;
    const next=guard.snapshot(); if(!allowed() || !guard.available(next) || !guard.current(next,true)) return;
    token=next;generation++;opener=origin;
    dialog=document.createElement('dialog');dialog.dataset.energyStatisticsDialog='';dialog.setAttribute('aria-label',text('Cost statistics','Statystyki kosztów'));
    const style=document.createElement('style');style.textContent='[data-energy-statistics-dialog]{box-sizing:border-box;width:min(640px,calc(100vw - 32px));max-height:85vh;overflow:auto;border:1px solid var(--divider-color);border-radius:var(--ha-card-border-radius,12px);background:var(--card-background-color);color:var(--primary-text-color);padding:20px;font-size:14px}[data-energy-statistics-dialog]::backdrop{background:rgba(0,0,0,.45)}[data-energy-statistics-dialog] h2{font-size:20px}[data-energy-statistics-dialog] p{overflow-wrap:break-word}[data-energy-statistics-dialog] label{display:flex;gap:12px;align-items:center;min-height:44px}[data-energy-statistics-dialog] input{min-width:24px;min-height:24px}[data-energy-statistics-dialog] button{font:inherit;min-height:44px;min-width:44px;padding:10px 14px;margin:4px;border:1px solid var(--divider-color);border-radius:8px;background:var(--secondary-background-color);color:var(--primary-text-color)}[data-energy-statistics-dialog] button:focus-visible,[data-energy-statistics-dialog] input:focus-visible{outline:3px solid var(--primary-color);outline-offset:2px}[data-statistics-catalog]{font-size:12px}';
    dialog.append(style);
    const element=(tag,value,attr)=>{const e=document.createElement(tag);if(value)e.textContent=value;if(attr)e.setAttribute(attr,'');dialog.append(e);return e;};
    element('h2',text('Cost statistics','Statystyki kosztów'));
    element('p',text('Published history is readable by all authenticated Home Assistant users. Disabling stops future writes; existing history remains readable, including exported copies.','Opublikowaną historię mogą czytać wszyscy zalogowani użytkownicy Home Assistant. Wyłączenie zatrzymuje przyszłe zapisy; istniejąca historia pozostaje dostępna, także w wyeksportowanych kopiach.'));
    element('p',text('History uses the current source membership, including when adding the last 7 days. Historical membership is not reconstructed. After enabling, the last completed hour is added automatically, then every hour.','Historia używa aktualnego przypisania źródeł, także przy dodawaniu ostatnich 7 dni. Dawne przypisanie nie jest odtwarzane. Po włączeniu ostatnia zakończona godzina jest dodawana automatycznie, potem co godzinę.'));
    element('p',null,'data-statistics-state');element('p',null,'data-statistics-note').setAttribute('role','status');element('div',null,'data-statistics-dataset');element('div',null,'data-statistics-catalog');
    const label=element('label'),checkbox=document.createElement('input');checkbox.type='checkbox';label.append(checkbox,document.createTextNode(text('I agree to global sharing and using the current source membership for this dataset.','Zgadzam się na udostępnienie wszystkim oraz użycie aktualnego przypisania źródeł dla tego zestawu.')));
    checkbox.addEventListener('change',()=>{update();if(!dialog)return;checked=checkbox.checked;paint();});
    for(const [action,en,pl] of [['read','Read status','Odczytaj stan'],['enable','Enable','Włącz'],['disable','Disable','Wyłącz'],['refresh','Refresh statistics','Odśwież statystyki'],['backfill','Add 7 days with current membership','Dodaj 7 dni z aktualnym przypisaniem']]) {
      const button=element('button',text(en,pl),`data-statistics-${action}`);button.type='button';button.addEventListener('click',()=>{void run(action);});
    }
    const cancel=element('button',text('Close','Zamknij'),'data-statistics-close');cancel.type='button';cancel.addEventListener('click',close);
    dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
    dialog.addEventListener('close',()=>{if(dialog && !dialog.open)close();});
    host.append(dialog);
    if(typeof dialog.showModal!=='function') { close();return; }
    try { dialog.showModal(); } catch (_) { close();return; }
    cancel.focus({preventScroll:true});paint();void run('read');
  };
  guard.subscribe(()=>{if(dialog)close();});
  guard.subscribeWire(()=>{if(raw?.wire){raw.settled=true;if(raw.publicDone)raw=null;}paint();});
  return {open,close,stop:close,update};
}
// Node-only import; omitted in consumer closure.


// Card-owned adapter: it never writes card YAML, helpers, schedules or SMTP.
function createTariffHostV3({ card, kind, createModel, legacyProfile, createSettings, createUi, readTimeoutMs = 15000, guard, onRefresh }) {
  const clone = value => value == null ? value : JSON.parse(JSON.stringify(value));
  const language = () => card._hass?.locale?.language || card._hass?.language || card._lang || 'en';
  const text = (en, pl) => String(language()).startsWith('pl') ? pl : en;
  guard ||= createTariffGuardV3({ getHass: () => card._hass, getContext: () => card._config, timeoutMs: readTimeoutMs });
  const identity = () => guard.snapshot();
  const same = (a, b) => a?.epoch === b?.epoch && a?.user === b?.user && a?.connection === b?.connection;
  let confirmedRevision = null, confirmedUpdatedAt = null, pending = null, attemptedEpoch = null, cachedKey, cachedModel, editorRoot, editor, focusKey = null, wireRoot, wireEditor;
  const state = () => (card._tariffEditorState ||= { profile: null, revision: null, status: 'not_checked', busy: false });
  const effectiveConfig = () => {
    const config = card._config || {};
    if (Object.hasOwn(config, 'tariff_profile')) return config;
    return card._sharedTariffProfile != null && same(card._sharedTariffAssociation, identity(card._hass))
      ? { ...config, tariff_profile: card._sharedTariffProfile } : config;
  };
  const activeProfile = () => legacyProfile(effectiveConfig(), card._hass?.config, kind);
  const describe = () => {
    const confirmedShared = !Object.hasOwn(card._config || {}, 'tariff_profile') &&
      card._sharedTariffReadStatus === 'success' && same(card._sharedTariffAssociation, identity());
    const shared = confirmedShared && card._sharedTariffProfile != null;
    return {profile: activeProfile() ?? null, source: shared ? 'shared' : 'override', revision: shared ? confirmedRevision : null,
      ready: Object.hasOwn(card._config || {}, 'tariff_profile') || card._sharedTariffReadStatus === 'success',
      // The public household snapshot belongs to the server's active book.
      // Legacy price queries retain their profile and currency contract.
      ...(confirmedShared ? {snapshot:{source:'shared',revision:confirmedRevision}} : {})};
  };
  const backend = createEnergyBackendV5({card,guard,describe,
    onPrices: () => {
      // Consumers key derived projections by tariff-model identity. A newly
      // accepted backend result must invalidate pending-price projections too.
      cachedKey = undefined; cachedModel = undefined;
      if (card.isConnected) card._repriceTariffV3?.();
    },
    onRevision: revision => {
      card._analysisHostV53?.invalidate();
      const token = identity(), minimumRevision = Math.max(revision, confirmedRevision || 0);
      card._sharedTariffExpectedV3 = true;
      card._sharedTariffReadStatus = 'unconfirmed';
      card._sharedTariffProfile = null; card._sharedTariffAssociation = null; card._sharedTariffLoadedAt = 0;
      cachedKey = undefined; cachedModel = undefined;
      // Clear derived UI immediately; automatic confirmation is a read only and
      // must never release the editor's uncertain-write fence via onRefresh.
      if (card.isConnected) card._repriceTariffV3?.();
      queueMicrotask(async () => {
        if (!card.isConnected || !guard.current(token)) return;
        const confirmed = await load(true, minimumRevision);
        if (guard.current(token) && card.isConnected) {
          if (!confirmed || confirmedRevision < minimumRevision) card._sharedTariffReadStatus = 'unconfirmed';
          card._repriceTariffV3?.();
        }
      });
    }
  });
  const model = function (proposed) {
    identity();
    const profile = arguments.length ? proposed : activeProfile(), key = JSON.stringify(profile);
    if (!arguments.length) { backend.snapshot(); if (cachedModel && key === cachedKey) return cachedModel; }
    const validated = createModel(profile);
    const unavailable = rows => ({complete:false,issues:[{reason:'invalid_profile'}],rows:(rows || []).map((row,index)=>({index,from:row.from,to:row.to,available:false})),
      kwh:null,energyCost:null,variableCost:null,usageCost:null,currency:null,priceBasis:null,timezone:null,clock:{},fixedMonthly:null});
    if (!validated.valid) return {valid:false,errors:validated.errors,rateAt:()=>({available:false,reason:'invalid_profile'}),priceBuckets:unavailable};
    if (arguments.length) return {valid:true,errors:[],rateAt:()=>({available:false,reason:'backend_required'}),priceBuckets:unavailable};
    cachedKey = key; cachedModel = {valid:true,errors:[],rateAt:()=>({available:false,reason:'backend_required'}),priceBuckets:backend.priceBuckets};
    return cachedModel;
  };
  const currency = () => {
    const value = activeProfile()?.currency;
    return typeof value === 'string' && /^[A-Z]{3}$/.test(value) ? value : '';
  };
  const purge = () => {
    card._sharedTariffProfile = null; card._sharedTariffAssociation = null;
    card._sharedTariffLoadedAt = 0; card._tariffEditorState = null; confirmedRevision = null; confirmedUpdatedAt = null;
    card._sharedTariffReadStatus = 'not_checked'; card._tariffSettingsOpen = false;
    wireEditor?.dispose?.();wireRoot?.replaceChildren();wireRoot=null;wireEditor=null;card._tariffWireEditorState=null;card._tariffProfileModeV53=false;
    backend.invalidate();
    cachedKey = undefined; cachedModel = undefined; editorRoot?.replaceChildren(); editor?.dispose?.(); editorRoot = null; editor = null; focusKey = null;
    for (const mount of card.shadowRoot?.querySelectorAll('[data-tariff-mount]') || []) mount.replaceChildren();
    const details = card.shadowRoot?.querySelector('[data-tariff-details]'); if (details) details.open = false;
    // Pending raw request remains owned by guard; a new epoch cannot free it.
  };
  guard.subscribe(purge);
  const reset = (...nextHass) => guard.observe(...nextHass);
  // An explicit read blocked by another raw request waits for real settlement.
  // Acquire synchronously in the listener so queued snapshot jobs cannot steal it.
  const acquireRead = token => new Promise(resolve => {
    let finished = false, unWire = () => {}, unAuthority = () => {};
    const finish = owner => {
      if (finished) return;
      finished = true; unWire(); unAuthority(); resolve(owner);
    };
    const check = () => {
      if (finished) return;
      if (!guard.current(token)) { finish(null); return; }
      if (guard.occupied()) return;
      try { finish(guard.reserve?.(token) || { release: () => {} }); }
      catch (_) { finish(null); }
    };
    unWire = guard.subscribeWire(check);
    unAuthority = guard.subscribe(check);
    check();
  });
  const load = async (force = false, minimumRevision = 0) => {
    const token = identity();
    if (!guard.available(token)) return false;
    if (card._sharedTariffReadStatus === 'success' && same(card._sharedTariffAssociation, token) && confirmedRevision >= minimumRevision) return true;
    if (pending) return pending;
    // A timed-out tariff read keeps its original raw fence; never queue its replay.
    if (guard.occupied() && attemptedEpoch === token.epoch) return false;
    if (!force && attemptedEpoch === token.epoch) return false;
    attemptedEpoch = token.epoch;
    const operation = (async () => {
      let owner = null;
      if (guard.occupied()) {
        owner = await acquireRead(token);
        if (!owner) return false;
      }
      try {
        const result = await guard.call(token, { type: 'ha_tools_email/get_tariff' }, false, owner);
        if (!guard.current(token)) return false;
        if (!result || !Object.hasOwn(result, 'profile') || !Number.isSafeInteger(result.revision) || result.revision < minimumRevision ||
          !Object.hasOwn(result, 'updated_at') || (result.updated_at !== null &&
          (typeof result.updated_at !== 'string' || !/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(result.updated_at) || !Number.isFinite(Date.parse(result.updated_at)))))
          throw new Error('invalid_tariff_response');
        const valid = result.profile === null || createModel(result.profile).valid;
        const profile = result.profile === null ? null : valid ? clone(result.profile) : { schema: 0 };
        card._sharedTariffProfile = profile; card._sharedTariffAssociation = token; card._sharedTariffLoadedAt = Date.now();
        card._sharedTariffReadStatus = 'success'; confirmedRevision = result.revision; confirmedUpdatedAt = result.updated_at;
        backend.invalidate(); cachedKey = undefined; cachedModel = undefined;
        const saved = state(), pristine = !saved.draft || JSON.stringify(saved.draft) === JSON.stringify(saved._draftBaseline) || JSON.stringify(saved.draft) === JSON.stringify(saved.profile);
        saved.backendAvailable = true;
        // Pricing can advance independently of an unsaved editor draft. Keep its
        // original compare-and-swap baseline until the user explicitly loads.
        if (pristine) {
          saved.profile = clone(profile); saved.revision = result.revision; saved.updated_at = result.updated_at;
          saved.draft = valid ? clone(profile) : undefined; saved._draftBaseline = clone(saved.draft);
        }
        return true;
      } catch (_) {
        if (guard.current(token)) card._sharedTariffReadStatus = 'unconfirmed';
        return false;
      } finally { owner?.release(); }
    })();
    pending = operation;
    operation.then(() => { if (pending === operation) pending = null; }, () => { if (pending === operation) pending = null; });
    return operation;
  };
  const snapshot = () => {
    const token = identity(), own = Object.hasOwn(card._config || {}, 'tariff_profile');
    if (!guard.available(token)) return { profile: null, reason: 'tariff_authority_unavailable' };
    if (own) return { profile: clone(card._config.tariff_profile), revision: null, provenance: 'card_config' };
    if (!same(card._sharedTariffAssociation, token) || card._sharedTariffReadStatus !== 'success') return { profile: null, reason: 'tariff_unconfirmed' };
    return { profile: clone(card._sharedTariffProfile), revision: confirmedRevision, provenance: 'shared_backend', updated_at: confirmedUpdatedAt };
  };
  // Without HA Tools Email a household member can neither read a shared tariff nor save one,
  // so the settings disclosure is left out instead of offering an editor they cannot use.
  const householdWithoutTariff = () => card._hass?.user?.is_admin !== true && !Object.hasOwn(card._config || {}, 'tariff_profile')
    && Array.isArray(card._hass?.config?.components) && !card._hass.config.components.includes('ha_tools_email');
  const markup = () => {
    const active = card.shadowRoot?.activeElement;
    focusKey = active?.closest('[data-tariff-details]') ? {
      summary: active.tagName === 'SUMMARY', path: active.dataset.path,
      action: active.dataset.action, weekday: active.dataset.weekday, feed: active.dataset.feed, wire:active.dataset.wireFocus,
      selection: typeof active.selectionStart === 'number' ? { start: active.selectionStart, end: active.selectionEnd, direction: active.selectionDirection } : null
    } : null;
    return `<style>
    [data-energy-container]{container-type:inline-size;container-name:energy-card}
    .tabs{display:flex;flex-wrap:nowrap;overflow-x:auto;overflow-y:hidden;max-width:100%;scrollbar-width:thin;mask-image:linear-gradient(to right,transparent,#000 12px,#000 calc(100% - 12px),transparent);padding-inline:12px;box-sizing:border-box}
    .tabs>button{min-height:44px;min-width:44px;white-space:nowrap;flex:0 0 auto}
    button{min-height:44px;min-width:44px}
    .energy-tab-picker{display:none;margin:12px 0}
    .energy-tab-picker select{font:inherit;color:var(--primary-text-color,#172033);background:var(--card-background-color,#fff);width:100%;max-width:100%;min-height:44px;border:1px solid var(--divider-color,#d8dce5);border-radius:10px;padding:10px}
    .energy-tab-picker select:focus-visible{outline:3px solid var(--primary-color,#395fd1);outline-offset:2px}
    @container energy-card (max-width:279.99px){.tabs{display:none}.energy-tab-picker{display:block}}
    [data-tariff-details]{margin:16px 0;min-width:0;max-width:100%}
    [data-tariff-details]>summary{min-height:44px;display:flex;align-items:center;padding:10px;border:1px solid var(--divider-color,#d8dce5);border-radius:10px;cursor:pointer;overflow-wrap:break-word}
    [data-tariff-details]>summary:focus-visible{outline:3px solid var(--primary-color,#395fd1);outline-offset:2px}
    </style>${card._sharedTariffReadStatus === 'unconfirmed' ? `<p role="status">${text('The shared tariff could not be confirmed. Reload to confirm the prices. Costs stay empty until then.', 'Nie udało się potwierdzić wspólnej taryfy. Wczytaj ponownie, aby potwierdzić ceny. Do tego czasu koszty są puste.')}</p>` : ''}
    ${card._energyPriceStatusV5 === 'backend_request_limit' ? `<p role="status">${text('This history exceeds the pricing limit. Choose a shorter period or simplify the tariff, then reload the tariff.', 'Ta historia przekracza limit wyceny. Wybierz krótszy okres lub uprość taryfę i wczytaj ją ponownie.')}</p>` : card._energyPriceStatusV5 === 'backend_unavailable' ? `<p role="status">${card._hass?.user?.is_admin === true ? text('Energy pricing is unavailable. Check HA Tools Email and reload the tariff; unknown cost is not zero.', 'Wycena energii jest niedostępna. Sprawdź HA Tools Email i wczytaj taryfę ponownie; nieznany koszt nie oznacza zera.') : text('Energy costs are unavailable right now. An unknown cost is not zero.', 'Koszty energii są teraz niedostępne. Nieznany koszt nie oznacza zera.')}</p>` : ''}
    ${householdWithoutTariff() ? '' : `<details data-tariff-details${card._tariffSettingsOpen ? ' open' : ''}><summary>${text('Tariff settings', 'Ustawienia taryfy')}</summary>
    ${Object.hasOwn(card._config || {}, 'tariff_profile') ? `<p>${text('This card uses its own configured tariff. Shared settings apply to cards using the shared profile.', 'Ta karta używa własnej skonfigurowanej taryfy. Ustawienia współdzielone dotyczą kart korzystających ze wspólnego profilu.')}</p>` : ''}
    <div data-tariff-mount></div><div data-tariff-wire-mount hidden></div></details>`}`;
  };
  const mount = root => {
    if (editorRoot !== root || !editor) {
      editor?.dispose?.();
      const saved = state();
      if (!saved.draft) {
        const profile = activeProfile();
        if (createModel(profile).valid) saved.draft = clone(profile);
      }
      editorRoot = root;
      const mountToken = identity();
      const refreshed = envelope => {
        if (!guard.current(mountToken)) return;
        card._analysisHostV53?.invalidate();
        card._sharedTariffProfile = clone(envelope.profile); card._sharedTariffAssociation = identity(card._hass);
        card._sharedTariffLoadedAt = Date.now();
        card._sharedTariffReadStatus = 'success'; confirmedRevision = envelope.revision; confirmedUpdatedAt = envelope.updated_at;
        backend.invalidate(); cachedKey = undefined; cachedModel = undefined;
        // The editor finishes its pending state before the parent replaces DOM.
        queueMicrotask(() => {
          if (!guard.current(mountToken)) return;
          if (onRefresh) { onRefresh(envelope); return; }
          if (kind === 'insights') void card._fetchData();
          if (kind === 'email') void card._fetchAllPeriodStats().then(() => card._render());
          card._render();
        });
      };
      editor = createSettings({ root, getHass: () => card._hass, language, state: saved, validate: createModel,
        guard, ui: () => createUi({ language: language() }),
        onSaved: refreshed, onLoaded: refreshed,
        onCancel: () => {
          card._tariffSettingsOpen = false;
          const details = root.closest('[data-tariff-details]');
          if (details) { details.open = false; details.querySelector('summary')?.focus(); }
        } });
    }
    if (!Object.hasOwn(state(), '_draftBaseline')) state()._draftBaseline = clone(state().draft);
    editor.render();
  };
  const mountWire = root => {
    if(wireRoot!==root || !wireEditor){
      wireEditor?.dispose?.();wireRoot=root;
      const saved=card._tariffWireEditorState ||= {profile:null,revision:null,status:'not_checked',busy:false,backendAvailable:false};
      wireEditor=createSettings({root,getHass:()=>card._hass,language,state:saved,validate:createModel,guard,wireProfile:true,
        ui:()=>createUi({language:language()}),
        onSaved:()=>{backend.invalidate();cachedKey=undefined;cachedModel=undefined;card._analysisHostV53?.invalidate();card._build1ClientV53?.refresh();},
        onCancel:()=>{card._tariffSettingsOpen=false;const details=card.shadowRoot?.querySelector('[data-tariff-details]');if(details){details.open=false;details.querySelector('summary')?.focus();}}});
    }
    wireEditor.render();
  };
  const openProfile = async (mode='edit') => {
    if(!['edit','history','templates'].includes(mode))return false;
    card._tariffSettingsOpen=true;card._tariffProfileModeV53=true;
    const details=card.shadowRoot?.querySelector('[data-tariff-details]');if(!details)return false;
    details.open=true;bind();await wireEditor?.openMode?.(mode);
    if(guard.available(identity()))wireRoot?.querySelector(mode==='templates'?'[data-wire-template]':'[data-wire-history]')?.focus();
    return true;
  };
  const bind = () => {
    guard.observe();
    backend.snapshot();
    const tabs = card.shadowRoot.querySelector('.tabs');
    if (tabs && kind !== 'smart') {
      tabs.parentElement.setAttribute('data-energy-container', '');
      const buttons = [...tabs.querySelectorAll('button')];
      tabs.setAttribute('role', 'tablist');
      tabs.setAttribute('aria-label', text('Energy views', 'Widoki energii'));
      let picker = card.shadowRoot.querySelector('.energy-tab-picker select');
      if (!picker) {
        const label = document.createElement('label'); label.className = 'energy-tab-picker';
        picker = document.createElement('select'); label.append(picker); tabs.before(label);
        picker.addEventListener('change', () => buttons.find(button=>button.dataset.tab===picker.value)?.click());
      }
      picker.setAttribute('aria-label', text('Energy view', 'Widok energii'));
      picker.replaceChildren(...buttons.map((button, index) => {
        const option = document.createElement('option'); option.value = button.dataset.tab || String(index);
        option.textContent = button.textContent.trim(); option.selected = button.classList.contains('active');
        button.setAttribute('role', 'tab'); button.setAttribute('aria-selected', String(option.selected));
        if (!button.dataset.energyPickerBound) {
          button.dataset.energyPickerBound = 'true';
          button.addEventListener('click', () => queueMicrotask(() => {
            buttons.forEach((item, i) => {
              const active = item.classList.contains('active'); item.setAttribute('aria-selected', String(active));
              if (active) picker.value = item.dataset.tab || String(i);
            });
          }));
        }
        return option;
      }));
    }
    const details = card.shadowRoot.querySelector('[data-tariff-details]');
    if (!details) return;
    let root = details.querySelector('[data-tariff-mount]');
    if (editorRoot && editor && root !== editorRoot) { root.replaceWith(editorRoot); root = editorRoot; }
    let wire=details.querySelector('[data-tariff-wire-mount]');
    if(wireRoot && wire!==wireRoot){wire.replaceWith(wireRoot);wire=wireRoot;}
    root.hidden=card._tariffProfileModeV53===true;wire.hidden=!root.hidden;
    if (!details.dataset.bound) {
      details.dataset.bound = 'true';
      details.addEventListener('toggle', () => {
        card._tariffSettingsOpen = details.open;
        if (details.open) {if(card._tariffProfileModeV53)mountWire(wire);else mount(root);}
      });
    }
    if (details.open) {if(card._tariffProfileModeV53)mountWire(wire);else mount(root);}
    if (focusKey) {
      const key = focusKey; focusKey = null;
      const target = key.summary ? details.querySelector('summary') : details.open &&
        [...(card._tariffProfileModeV53?wire:root).querySelectorAll('input,select,textarea,button')].find(el =>
          (key.path && el.dataset.path === key.path) || (key.action && el.dataset.action === key.action) ||
          (key.weekday && el.dataset.weekday === key.weekday) || (key.feed && el.dataset.feed === key.feed) || (key.wire && el.dataset.wireFocus===key.wire));
      if (target && !target.disabled) {
        target.focus({ preventScroll: true });
        if (key.selection && typeof target.selectionStart === 'number') {
          const length = target.value.length;
          target.setSelectionRange(Math.min(key.selection.start, length), Math.min(key.selection.end, length), key.selection.direction || 'none');
        }
      }
    }
  };
  // Engine factories are local to this adapter in generated consumers. Keep
  // the public options helper independent of their lexical embedding location.
  const summary = ({onChange = () => {}, onInvalidate = () => {}} = {}) => {
    const controller = createEnergyAnalysisV53({card,onChange});
    return createEnergyAnalysisBindingV53({card,controller,onInvalidate});
  };
  const reportStatus = ({onChange,isActive,getSourceKey,wantsExecute} = {}) => createReportStatusV53({card,guard,purpose:'energy_report',onChange,isActive,wantsExecute,getSourceKey:getSourceKey || (() => guard.snapshot().epoch)});
  const statistics = options => createEnergyStatisticsUiV53({card,guard,...options});
  return { createGuard: createTariffGuardV3, statistics, reportStatus, summary, analysis: () => createEnergyAnalysisHostV53({card}), model, profile: activeProfile, currency, reset, load, snapshot, markup, bind, openProfile, guard, backend, ui: () => createUi({ language: language() }) };
}
"use strict";

// Read-only schema2 transport. The card owns event invalidation and visible refresh.
function createEnergyAnalysisV53({card, onChange = () => {}, refreshMs = 300000}) {
  const copy = value => JSON.parse(JSON.stringify(value));
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const decimal = value => value === null || typeof value === 'number' && Number.isFinite(value) ||
    typeof value === 'string' && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value) && Number.isFinite(Number(value));
  const stamp = value => typeof value === 'string' && /T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value) ? Date.parse(value) : NaN;
  const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/i.test(value);
  const ttl = Number.isFinite(refreshMs) && refreshMs > 0 ? refreshMs : 300000;
  let mounted = false, epoch = 0, identity = null, raw = null, queued = null, cache = null;
  let view = {status:'idle', selection:null, snapshot:null, error:null};
  const emit = () => { try { onChange(copy(view)); } catch (_) { /* Consumer failures do not poison the wire. */ } };
  const set = (status, selection = null, snapshot = null, error = null) => {
    view = {status, selection:selection && copy(selection), snapshot, error}; emit();
  };
  const context = () => {
    const h = card?._hass;
    return {connection:h?.connection, user:h?.user?.id, active:h?.user?.is_active, admin:h?.user?.is_admin, online:h?.connected, zone:h?.config?.time_zone,
      available:mounted && card?.isConnected !== false && !!h?.user?.id && h.user.is_active !== false &&
        h.connected !== false && !!h.connection && h.connection.connected !== false && typeof h.callWS === 'function'};
  };
  const equal = (a,b) => a && b && a.connection === b.connection && a.user === b.user &&
    a.zone === b.zone && a.active === b.active && a.admin === b.admin && a.online === b.online && a.available === b.available;
  const clear = () => {
    epoch++; cache = null;
    const abandoned = queued; queued = null;
    view = {status:'idle',selection:null,snapshot:null,error:null};
    if (abandoned) abandoned.resolve(copy(view));
  };
  const observe = () => {
    const next = context();
    if (!equal(identity,next)) { clear(); identity = next; }
    return next;
  };
  const state = () => { observe(); return copy(view); };
  const normalize = (selection, ctx) => {
    if(object(selection)&&selection.kind==='patterns'){
      if(!Number.isInteger(selection.days)||![7,30].includes(selection.days))throw Error('invalid_patterns_selection');
      return {kind:'patterns',days:selection.days};
    }
    if(object(selection)&&Object.hasOwn(selection,'kind'))throw Error('invalid_analysis_selection');
    if (!object(selection) || !['day','week','month','year'].includes(selection.period)) throw Error('invalid_analysis_selection');
    const result = {period:selection.period};
    if (Object.hasOwn(selection,'anchor')) {
      const a = selection.anchor;
      if (typeof a !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(a) || !Number.isFinite(Date.parse(a)) ||
        new Date(a).toISOString().slice(0,10) !== a || a.slice(0,4) === '0000') throw Error('invalid_analysis_anchor');
      let today;
      try {
        const parts = new Intl.DateTimeFormat('en-US',{timeZone:ctx.zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
        const fields = Object.fromEntries(parts.map(p=>[p.type,p.value]));
        today = `${fields.year.padStart(4,'0')}-${fields.month}-${fields.day}`;
      } catch (_) { throw Error('measurement_timezone_unavailable'); }
      if (a > today) throw Error('future_analysis_anchor');
      result.anchor = a;
    }
    if (Object.hasOwn(selection,'comparison')) {
      const allowed = result.period === 'day' ? ['previous','same_weekday','mean7'] : ['previous','year_ago'];
      if (!allowed.includes(selection.comparison)) throw Error('invalid_analysis_comparison');
      result.comparison = selection.comparison;
    }
    return result;
  };
  // Additive HA facts are separate from tariff-book totals. Reject malformed facts
  // before caching: neither a current price nor a partial amount is a period bill.
  const validateNativePricing = native => {
    if (native === null || native === undefined) return true;
    const keys = (v, allowed) => object(v) && Object.keys(v).every(k=>allowed.includes(k));
    const text = v => typeof v === 'string' && v.length > 0 && v.length <= 256;
    const reason = v => v === null || text(v);
    const amount = v => v === null || typeof v === 'string' && v.length <= 1024 && decimal(v);
    const currency = v => v === null || typeof v === 'string' && /^[A-Z]{3}$/.test(v);
    const integer = v => Number.isSafeInteger(v) && v >= 0;
    if (!keys(native,['schema','source','period_cost','current_prices','provenance']) || native.schema !== 1 || native.source !== 'ha_energy' ||
      !Array.isArray(native.current_prices) || native.current_prices.length > 512 || !Array.isArray(native.provenance) || native.provenance.length > 512) return false;
    const p=native.period_cost, c=p?.coverage;
    if (!keys(p,['status','amount','recorded_amount','currency','scope','coverage','components_status','fixed_fees_status','reason']) ||
      !['ready','partial','unavailable','not_configured'].includes(p.status) || !amount(p.amount) || !amount(p.recorded_amount) || !currency(p.currency) ||
      p.scope !== 'grid_import_recorded_cost' || p.components_status !== 'unknown' || p.fixed_fees_status !== 'unknown' || !reason(p.reason) ||
      !keys(c,['complete','expected_source_hours','measured_source_hours']) || typeof c.complete !== 'boolean' || !integer(c.expected_source_hours) ||
      !integer(c.measured_source_hours) || c.measured_source_hours > c.expected_source_hours ||
      c.complete !== (c.expected_source_hours > 0 && c.measured_source_hours === c.expected_source_hours)) return false;
    if (p.status === 'ready' ? !c.complete || p.amount === null || p.recorded_amount === null || p.currency === null || p.reason !== null : p.amount !== null || c.complete) return false;
    if (p.status === 'partial' && (p.recorded_amount === null || p.currency === null) ||
      ['unavailable','not_configured'].includes(p.status) && p.recorded_amount !== null) return false;
    return native.current_prices.every(row=>keys(row,['source_id','origin','price','currency','energy_unit','observed_at','historical','status','reason']) &&
      text(row.source_id) && ['number_energy_price','entity_energy_price'].includes(row.origin) && amount(row.price) && currency(row.currency) &&
      row.energy_unit === 'kWh' && Number.isFinite(stamp(row.observed_at)) && row.historical === false && reason(row.reason) &&
      (row.status === 'ready' ? row.price !== null && row.currency !== null && row.reason === null : row.status === 'unavailable' && row.price === null)) &&
      native.provenance.every(row=>keys(row,['energy_source_id','cost_statistic_id']) && text(row.energy_source_id) && (row.cost_statistic_id === null || text(row.cost_statistic_id)));
  };
  const validate = (dto, selection, ctx) => {
    if (!object(dto) || dto.schema !== 2 || !hash(dto.snapshot_id) || !hash(dto.measurement_fingerprint) ||
      !Number.isFinite(stamp(dto.generated_at)) || !object(dto.context) || dto.context.measurement_timezone !== ctx.zone ||
      dto.context.period_kind !== selection.period || !object(dto.period) || dto.period.kind !== selection.period ||
      dto.period.timezone !== ctx.zone || !Number.isFinite(stamp(dto.period.start)) ||
      !Number.isFinite(stamp(dto.period.end)) || stamp(dto.period.end) <= stamp(dto.period.start) ||
      stamp(dto.period.end) > stamp(dto.generated_at) || !object(dto.totals) ||
      !['ready','partial'].includes(dto.status) || !object(dto.chart) || !Array.isArray(dto.chart.bins) ||
      dto.chart.timezone !== ctx.zone || !['ready','unknown'].includes(dto.chart.status) ||
      dto.chart.grain !== ({day:'hour',week:'day',month:'day',year:'month'})[selection.period] ||
      !dto.chart.bins.every(bin=>object(bin) && Number.isFinite(bin.from) && Number.isFinite(bin.to) && bin.to > bin.from &&
        Number.isFinite(stamp(bin.start)) && Number.isFinite(stamp(bin.end))) ||
      !object(dto.groups) || !['devices','areas','floors','unassigned','unmeasured'].every(k=>object(dto.groups[k]))) return false;
    if (selection.anchor && (!Number.isFinite(stamp(dto.period.local_start)) ||
      // Weekly/monthly/yearly anchors may be normalized to the period start by HA.
      dto.period.local_start.slice(0,10) > selection.anchor ||
      !Number.isFinite(stamp(dto.period.calendar_local_end)) ||
      selection.anchor >= dto.period.calendar_local_end.slice(0,10) ||
      dto.context.period_anchor !== dto.period.local_start.slice(0,10))) return false;
    if (selection.comparison && (dto.context.comparison_kind !== selection.comparison ||
      !object(dto.comparisons) || !object(dto.comparisons[selection.comparison]))) return false;
    if (!['kwh','energy_cost','variable_cost','usage_cost','fixed_cost','total_cost','effective_price'].every(k=>Object.hasOwn(dto.totals,k) && decimal(dto.totals[k]))) return false;
    // Validate finite numeric leaves, including money nested in groups/comparisons,
    // without converting or rounding any server value. Bound traversal as well.
    // Supported annual hours plus 512 consumers and their room/floor comparison
    // rows exceed 200k leaves; leave room for the bounded 32-version tariff DTO.
    let count = 0;
    const walk = (value, key = '', depth = 0) => {
      if (++count > 2000000 || depth > 40) return false;
      // Producer reconciliation evidence is boolean metadata, not a kWh amount.
      if (key === 'reconciles_recorded_kwh') return typeof value === 'boolean';
      if (value === null) return true;
      if (typeof value === 'number') return Number.isFinite(value);
      const money = /(?:^|_)(?:kwh|cost|rate|price)$/.test(key) || /^(?:energyRate|variableRate|fixedMonthly|fixed_monthly|legacy_combined_monthly)$/.test(key);
      if (money && !object(value) && !Array.isArray(value)) return decimal(value);
      if (Array.isArray(value)) return value.every(v=>walk(v,'',depth+1));
      if (object(value)) return Object.entries(value).every(([k,v])=>walk(v,k,depth+1));
      return ['string','boolean'].includes(typeof value);
    };
    return validateNativePricing(dto.native_pricing) && walk(dto);
  };
  const validatePatterns = (dto, selection, ctx) => {
    const hour=3600000,calendarDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&
      Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
    const integer=(v,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
    const localDate=value=>{
      const parts=new Intl.DateTimeFormat('en-US',{timeZone:ctx.zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value));
      const fields=Object.fromEntries(parts.map(p=>[p.type,p.value]));return `${fields.year.padStart(4,'0')}-${fields.month}-${fields.day}`;
    };
    if(!object(dto)||dto.schema!==2||dto.kind!=='patterns'||!hash(dto.snapshot_id)||!hash(dto.measurement_fingerprint)||
      !Number.isFinite(stamp(dto.generated_at))||!['ready','partial'].includes(dto.status)||
      ['period','groups','buckets','alternatives'].some(k=>Object.hasOwn(dto,k))||!object(dto.context)||!object(dto.window)||!object(dto.patterns))return false;
    const c=dto.context,w=dto.window,p=dto.patterns,start=stamp(w.start),end=stamp(w.end),generated=stamp(dto.generated_at);
    if(c.request_kind!=='patterns'||c.access_purpose!=='analysis'||c.patterns_days!==selection.days||c.measurement_timezone!==ctx.zone||
      !hash(c.window_signature)||!hash(c.source_signature)||!hash(c.grid_source_signature)||
      !['entry_id','service_generation'].every(k=>typeof c[k]==='string'&&c[k].length>0&&c[k].length<=256)||
      !['tariff_revision','feature_access_revision','registry_revision'].every(k=>integer(c[k]))||
      w.status!=='ready'||w.reason!==null||w.kind!=='rolling_local_dates'||w.days!==selection.days||w.timezone!==ctx.zone||
      !calendarDate(w.first_date)||!calendarDate(w.last_date)||Number(w.first_date.slice(0,4))<1900||Number(w.last_date.slice(0,4))>2200||typeof w.boundary_complete!=='boolean'||
      !Number.isFinite(start)||!Number.isFinite(end)||end<=start||start%hour!==0||end%hour!==0||
      stamp(w.query_start)!==start||stamp(w.query_end)!==end||Math.floor(generated/hour)*hour!==end||
      !integer(w.hours,768)||w.hours<=0||(end-start)/hour!==w.hours||!Number.isFinite(stamp(w.requested_local_start))||
      Math.ceil(stamp(w.requested_local_start)/hour)*hour!==start||w.boundary_complete!==(stamp(w.requested_local_start)===start)||w.requested_local_start.slice(0,10)!==w.first_date||
      !Array.isArray(p.days)||p.days.length<1||p.days.length>selection.days||!Array.isArray(p.hours)||p.hours.length!==w.hours||
      !Array.isArray(p.weekdays)||p.weekdays.length!==7||p.rounding_stage!=='period_components_then_day_then_hour'||
      p.fixed_fee_scope!=='household_period_only'||typeof p.partial_window!=='boolean'||
      !Array.isArray(dto.rates)||dto.rates.length>32||!object(dto.fees)||dto.fees.scope!=='household_period_only'||
      !object(dto.totals)||!object(dto.coverage)||!Array.isArray(dto.issues))return false;
    try{
      if(localDate(end-hour)!==w.last_date||new Date(Date.parse(w.last_date)-(selection.days-1)*86400000).toISOString().slice(0,10)!==w.first_date)return false;
      const dates=new Map(),ids=new Set();
      const numeric=['kwh','recorded_kwh','energy_cost','variable_cost','legacy_combined_cost','usage_cost'];
      const costs=known=>object(known)&&['energy_cost','variable_cost','legacy_combined_cost'].every(k=>Object.hasOwn(known,k)&&decimal(known[k]));
      const rowBase=row=>object(row)&&Number.isSafeInteger(row.from)&&Number.isSafeInteger(row.to)&&row.to>row.from&&row.from>=start&&row.to<=end&&
        stamp(row.start)===row.from&&stamp(row.end)===row.to&&stamp(row.local_start)===row.from&&stamp(row.local_end)===row.to&&
        row.timezone===ctx.zone&&calendarDate(row.local_date)&&localDate(row.from)===row.local_date&&
        (row.fold===0||row.fold===1)&&typeof row.complete==='boolean'&&numeric.every(k=>Object.hasOwn(row,k)&&decimal(row[k]))&&
        costs(row.known_costs)&&(row.currency===null||typeof row.currency==='string'&&/^[A-Z]{3}$/.test(row.currency))&&(row.price_basis===null||['gross','net'].includes(row.price_basis))&&
        !Object.hasOwn(row,'fixed_cost')&&!Object.hasOwn(row,'total_cost');
      let previous=null;
      for(const row of p.days){
        if(!rowBase(row)||row.id!==row.local_date||row.id<w.first_date||row.id>w.last_date||dates.has(row.id)||
          previous!==null&&row.from<previous||!Number.isSafeInteger(row.calendar_from)||!Number.isSafeInteger(row.calendar_to)||row.calendar_to<=row.calendar_from||
          row.from<row.calendar_from-hour||row.to>row.calendar_to+hour||typeof row.calendar_complete!=='boolean'||
          !integer(row.expected_seconds,172800)||row.expected_seconds!==(row.calendar_to-row.calendar_from)/1000||
          !integer(row.measured_seconds,172800)||row.measured_seconds>row.expected_seconds+3600||
          row.complete&&(row.kwh===null||!row.calendar_complete||row.from!==row.calendar_from||row.to!==row.calendar_to||row.status!=='ready')||
          !row.complete&&(row.kwh!==null||row.status!=='partial'||['energy_cost','variable_cost','legacy_combined_cost','usage_cost'].some(k=>row[k]!==null)))return false;
        dates.set(row.id,{row,first:null,last:null});previous=row.to;
      }
      let cursor=start;
      for(const row of p.hours){
        if(!rowBase(row)||row.id!==String(row.from)||ids.has(row.id)||row.from!==cursor||row.to-row.from!==hour||
          row.expected_seconds!==3600||row.measured_seconds!==(row.complete?3600:0)||!dates.has(row.local_date)||
          row.complete&&(row.kwh===null||row.status!=='ready')||!row.complete&&(row.kwh!==null||row.status!=='unknown')||
          !object(row.raw_costs)||!costs(row.raw_costs)||typeof row.crosses_local_date!=='boolean'||!Array.isArray(row.tariff_zones))return false;
        ids.add(row.id);cursor=row.to;const day=dates.get(row.local_date);if(day.first===null)day.first=row.from;day.last=row.to;
      }
      if(cursor!==end||[...dates.values()].some(d=>d.first!==d.row.from||d.last!==d.row.to)||
        p.represented_days!==p.days.length||p.measured_days!==p.days.filter(d=>d.recorded_kwh!==null).length||
        p.complete_days!==p.days.filter(d=>d.complete).length)return false;
      const weekdays=new Set();
      for(const row of p.weekdays){if(!object(row)||!integer(row.weekday,6)||weekdays.has(row.weekday)||!integer(row.count,selection.days)||
        !decimal(row.kwh)||row.count===0&&row.kwh!==null||row.count>0&&row.kwh===null)return false;weekdays.add(row.weekday);}
    }catch(_){return false;}
    let count=0;
    const walk=(value,key='',depth=0,parent='')=>{
      if(++count>500000||depth>24)return false;
      // HA Tools Email zone_breakdown proof flag (days[] and hours[]): boolean, not a kWh amount.
      if(key==='reconciles_recorded_kwh'&&parent==='zone_breakdown')return typeof value==='boolean';
      if(value===null)return true;
      if(typeof value==='number')return Number.isFinite(value);
      if((/(?:^|_)(?:kwh|cost|rate|price)$/.test(key)||['energyRate','variableRate','subscription','capacity','distribution','other','legacy_combined_monthly','fixedMonthly'].includes(key))&&!object(value)&&!Array.isArray(value))return decimal(value)&&String(value).length<=1024;
      if(Array.isArray(value))return value.length<=10000&&value.every(v=>walk(v,'',depth+1));
      if(object(value))return Object.entries(value).every(([k,v])=>k.length<=256&&walk(v,k,depth+1,key));
      return typeof value==='boolean'||typeof value==='string'&&value.length<=16384;
    };
    return ['kwh','energy_cost','variable_cost','usage_cost','fixed_cost','total_cost','effective_price'].every(k=>Object.hasOwn(dto.totals,k)&&decimal(dto.totals[k]))&&walk(dto);
  };
  const current = job => mounted && job.epoch === epoch && equal(job.context, observe());
  const pump = () => {
    if (raw || !queued) return;
    const job = queued; queued = null;
    if (!current(job)) { job.resolve(state()); return; }
    raw = job;
    const h = card._hass;
    let request;
    try { request = Promise.resolve(h.callWS(job.selection.kind==='patterns'?{type:'ha_tools_email/energy_patterns',days:job.selection.days}:{type:'ha_tools_email/energy_analysis',...job.selection})); }
    catch (error) { request = Promise.reject(error); }
    // Both settlement branches are attached immediately; stale errors never escape.
    request.then(dto => {
      if (!current(job)) return;
      if (!(job.selection.kind==='patterns'?validatePatterns(dto,job.selection,job.context):validate(dto,job.selection,job.context))) throw Error(job.selection.kind==='patterns'?'invalid_patterns_response':'invalid_analysis_response');
      const snapshot = copy(dto);
      cache = {key:job.key,at:Date.now(),snapshot};
      set('ready',job.selection,snapshot);
    }).catch(error => {
      if (current(job)) { cache = null; set('error',job.selection,null,
        error?.code === 'not_loaded' || error?.translation_domain === 'ha_tools_email' && error?.translation_key === 'not_loaded' ? 'not_loaded' : typeof error?.code === 'string' ? error.code : ['invalid_analysis_response','invalid_patterns_response'].includes(error?.message) ? error.message : 'energy_analysis_unavailable'); }
    }).then(() => {
      if (raw === job) raw = null;
      job.resolve(state()); pump();
    });
  };
  const read = selection => {
    const ctx = observe();
    let selected;
    try { selected = normalize(selection,ctx); }
    catch (error) { clear(); set('error',null,null,error.message); return Promise.resolve(state()); }
    if (!ctx.available || typeof ctx.zone !== 'string' || !ctx.zone) return Promise.resolve(state());
    const key = JSON.stringify(selected);
    if (cache?.key === key && Date.now() >= cache.at && Date.now()-cache.at < ttl) return Promise.resolve(state());
    if (queued?.key === key && queued.epoch === epoch) return queued.promise.then(copy);
    if (raw?.key === key && raw.epoch === epoch) return raw.promise.then(copy);
    clear();
    let resolve;
    const promise = new Promise(done=>{resolve=done;});
    queued = {selection:selected,key,context:ctx,epoch,promise,resolve};
    set('loading',selected); pump(); return promise.then(copy);
  };
  const invalidate = () => { clear(); observe(); emit(); };
  const connect = () => { if (!mounted) { mounted = true; observe(); } };
  const disconnect = () => { mounted = false; clear(); identity = context(); emit(); };
  return {read,invalidate,connect,disconnect,state};
}
// Only an active analysis view owns these subscriptions; never auto-load cards.
function createEnergyAnalysisBindingV53({card, controller, onInvalidate = () => {}}) {
  let generation=0, intent=0, identity=null, activation=null, enabled=false, failure=null, access='pending', probe=null;
  const subscriptions=new Set();
  const context=()=>({connection:card?._hass?.connection,user:card?._hass?.user?.id,
    active:card?._hass?.user?.is_active,admin:card?._hass?.user?.is_admin,online:card?._hass?.connected,zone:card?._hass?.config?.time_zone,available:card?.isConnected!==false &&
    card?._hass?.connected!==false && card?._hass?.connection?.connected!==false && card?._hass?.user?.is_active!==false && !!card?._hass?.user?.id});
  const same=(a,b)=>a && b && a.connection===b.connection && a.user===b.user &&
    a.zone===b.zone && a.active===b.active && a.admin===b.admin && a.online===b.online && a.available===b.available;
  const stop=()=>{
    generation++;intent++;enabled=false;identity=null;activation=null;failure=null;access='pending';probe=null;
    for(const unsubscribe of subscriptions) {try{unsubscribe();}catch(_){} }
    subscriptions.clear();controller.disconnect();
  };
  const start=()=>{
    const next=context();
    if(enabled && same(identity,next))return activation;
    stop();
    if(!next.available)return Promise.resolve(false);
    if(typeof next.connection?.subscribeMessage!=='function') {failure='analysis_subscription_unavailable';return Promise.resolve(false);}
    enabled=true;identity=next;controller.connect();
    const token=generation;
    const current=()=>enabled && token===generation && same(next,context());
    activation=Promise.resolve().then(()=>{
      if(!current())return null;
      return next.connection.subscribeMessage(()=>{
        if(!current() || access!=='ack')return;
        controller.invalidate();onInvalidate();
      },{type:'ha_tools_email/subscribe_analysis_updates'});
    }).then(unsubscribe=>{
      if(typeof unsubscribe!=='function') {if(current())throw Error('analysis_subscription_unavailable');return false;}
      if(!current()){try{unsubscribe();}catch(_){}return false;}
      subscriptions.add(unsubscribe);access='ack';return true;
    }).catch(error=>{
      if(current() && error?.code==='unknown_command') {access='probe';return true;}
      if(current()){stop();failure='analysis_subscription_unavailable';}return false;
    });
    return activation;
  };
  const read=async selection=>{
    const ready=start(), selected=++intent;
    if(await ready && enabled && selected===intent && same(identity,context())) {
      if(access==='ack')return controller.read(selection);
      if(selection?.kind==='patterns'){stop();failure='patterns_backend_upgrade_required';return observe();}
      if(access==='legacy')return observe();
      if(access==='probe' || access==='probing') {
        // Share the single controller probe across selection changes. Observe
        // masks synchronous controller onChange until classification finishes.
        if(!probe) {
          access='probing';
          const token=generation;
          probe=(async()=>{
            const result=await controller.read(selection);
            if(token!==generation || !enabled || !same(identity,context()))return;
            if(result.status==='error' && result.error==='unknown_command') {
              access='legacy';return;
            }
            stop();failure='analysis_subscription_unavailable';
          })();
        }
        await probe;
      }
    }
    return observe();
  };
  const observe=()=>{
    if(enabled && !same(identity,context()))stop();
    if(enabled && access!=='ack' && access!=='legacy')return {status:'loading',selection:null,snapshot:null,error:null};
    return failure ? {status:'error',selection:null,snapshot:null,error:failure} : controller.state();
  };
  // A confirmed tariff revision or existing guard invalidation uses this path.
  const invalidate=()=>{controller.invalidate();if(enabled)onInvalidate();};
  return {read,observe,stop,invalidate};
}
if(typeof module!=='undefined' && module.exports)module.exports={createEnergyAnalysisBindingV53};
// Pure schema-2 presentation. The owner supplies snapshots and binds data-analysis-action.

var energyAnalysisFlowIdV53 = 0;
function createEnergyAnalysisViewV53({card, format} = {}) {
  const flowHatchId='analysis-flow-hatch-'+(++energyAnalysisFlowIdV53);
  const ui = format || createFormatUi.forHass(card?._hass);
  const language = card?._hass?.locale?.language || card?._hass?.language || 'en';
  const pl = String(language).startsWith('pl');
  const t = (en, polish) => pl ? polish : en;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const unknown = () => t('No data', 'Brak danych');
  const valid = value => typeof value === 'string' ? /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value) && Number.isFinite(Number(value)) : typeof value === 'number' && Number.isFinite(value);
  // Pass Decimal strings directly to the shared Intl formatter. Never reprice or round a bill here.
  const number = (value, options) => valid(value) ? ui.number(value, options) : unknown();
  const quantity = (value, unit = 'kWh', signed = false) => valid(value)
    ? `${signed && !String(value).startsWith('-') && /[1-9]/.test(String(value).split(/[eE]/)[0]) ? '+' : ''}${number(value)}${unit === '%' ? '' : ' '}${unit}` : unknown();
  const money = (value, currency, signed = false) => quantity(value, currency || t('currency unknown','waluta nieznana'), signed);
  // Presentation only: exact server values remain in Data and named details.
  const briefNumber=(value,places,minimum=places,signed=false)=>{
    if(!valid(value))return unknown();
    const options={minimumFractionDigits:minimum,maximumFractionDigits:places};
    const shown=number(value,options),direction=compare(value,'0');
    if(direction && shown.replace(/^[-+−]/,'')===number('0',options))
      return (direction<0?'>−':'<')+number(places===0?'1':'0.'+'0'.repeat(places-1)+'1',options);
    return (signed&&direction>0?'+':'')+shown;
  };
  const briefEnergy=(value,signed=false)=>valid(value)?`${briefNumber(value,1,1,signed)} kWh`:unknown();
  const briefMoney=(value,currency,signed=false)=>valid(value)?`${briefNumber(value,2,2,signed)} ${pl&&currency==='PLN'?'zł':currency||t('currency unknown','waluta nieznana')}`:unknown();
  const briefRate=(value,currency)=>valid(value)?`${briefNumber(value,4,2)} ${pl&&currency==='PLN'?'zł':currency||t('currency unknown','waluta nieznana')}`:unknown();
  const briefPercent=value=>valid(value)?ui.number(value,{style:'percent',maximumFractionDigits:0}).replace(/\s+(?=%)/g,''):unknown();
  const dateTime = value => {
    // Dynamic tariffs allow epoch milliseconds as well as ISO instants.
    if (typeof value === 'number') {
      const instant = new Date(value);
      value = Number.isFinite(instant.getTime()) ? instant.toISOString() : null;
    }
    return ui.dateTime(value) || unknown();
  };
  const range = period => ui.range(period?.start, period?.end) || unknown();
  // Calendar-only dates retain their day while following the user's date locale.
  const date = (value, short = false) => {
    if (typeof value !== 'string') return unknown();
    return (/^\d{4}-\d{2}-\d{2}$/.test(value) ? ui.calendarDate(value, short) : ui.date(value, short)) || unknown();
  };
  const basis = value => value === 'gross' ? t('gross','brutto') : value === 'net' ? t('net','netto') : unknown();
  const percentage = value => valid(value) ? ui.number(value, {style:'percent',maximumFractionDigits:1}) : unknown();
  const coverage = value => {
    if (valid(value)) return percentage(value);
    if (!value) return unknown();
    if (valid(value.ratio)) return percentage(value.ratio);
    if (valid(value.observed_hours) && valid(value.expected_hours)) return `${number(value.observed_hours)} / ${number(value.expected_hours)} ${t('hours','godzin')}`;
    if (valid(value.measured_source_seconds) && valid(value.expected_source_seconds)) return `${number(value.measured_source_seconds)} / ${number(value.expected_source_seconds)} s`;
    return unknown();
  };
  const table = (caption, columns, rows, attrs = '', rowAttribute = '') => `<div class="analysis-table-wrap"><table ${attrs}><caption>${esc(caption)}</caption><thead><tr>${columns.map(c=>`<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map((row,rowIndex)=>`<tr${rowAttribute ? ` ${rowAttribute}="${rowIndex}"` : ''}>${row.map((cell,i)=>`<${i ? 'td' : 'th scope="row"'}>${cell}</${i ? 'td' : 'th'}>`).join('')}</tr>`).join('') : `<tr><td colspan="${columns.length}">${esc(unknown())}</td></tr>`}</tbody></table></div>`;
  const button = (action, value, label, selected) => `<button type="button" data-analysis-action="${action}" data-analysis-value="${esc(value)}"${selected === undefined ? '' : ` aria-pressed="${selected}"`}>${esc(label)}</button>`;
  const select = (action, label, choices, selected) => `<label>${esc(label)}<select data-analysis-action="${action}" data-analysis-value="${esc(selected)}">${choices.map(([value,text])=>`<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(text)}</option>`).join('')}</select></label>`;
  const periods = [['day',t('Day','Dzień')],['week',t('Week','Tydzień')],['month',t('Month','Miesiąc')],['year',t('Year','Rok')]];
  const comparisons = {previous:t('Previous period','Poprzedni okres'),same_weekday:t('Same weekday','Ten sam dzień tygodnia'),mean7:t('Mean of 7 previous days','Średnia z 7 poprzednich dni'),year_ago:t('Same period last year','Ten sam okres rok temu')};
  const groupLabel = (groups, level, id) => {
    const devices = groups?.devices || {};
    if (level === 'devices') return devices[id]?.name || t('Unnamed device','Urządzenie bez nazwy');
    if (id === '__no_floor__') return t('No floor','Bez piętra');
    const key = level === 'areas' ? 'area' : 'floor';
    return Object.values(devices).find(row=>row[key+'_id'] === id && row[key+'_name'])?.[key+'_name'] || t('Unnamed group','Grupa bez nazwy');
  };
  // Exact ordering of server decimal values; Number conversion is reserved for bar geometry below.
  const parts = value => {
    const text=String(value), match=/^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(text);
    const digits=(match[2]+(match[3] || '')).replace(/^0+/,'');
    return {sign:!digits?0:match[1]==='-'?-1:1,digits,
      magnitude:digits.length+Number(match[4] || 0)-(match[3] || '').length};
  };
  const compare = (a,b) => {
    const x=parts(a),y=parts(b);
    if(x.sign!==y.sign)return x.sign-y.sign;
    if(!x.sign)return 0;
    const size=Math.max(x.digits.length,y.digits.length);
    const xd=x.digits.padEnd(size,'0'),yd=y.digits.padEnd(size,'0');
    return x.sign*(x.magnitude-y.magnitude || (xd>yd?1:xd<yd?-1:0));
  };
  const rowsFor = (groups, level, metadata = groups) => {
    const rows = Object.entries(groups?.[level] || {}).map(([id,row])=>({id,label:groupLabel(metadata,level,id),row}));
    rows.sort((a,b)=> valid(a.row.kwh) && valid(b.row.kwh) ? compare(b.row.kwh,a.row.kwh) : valid(a.row.kwh) ? -1 : valid(b.row.kwh) ? 1 : 0);
    if (level === 'areas' && groups?.unassigned) rows.push({id:'unassigned',label:t('No room','Bez pokoju'),row:groups.unassigned});
    if (groups?.unmeasured && valid(groups.unmeasured.kwh)) rows.push({id:'unmeasured',label:t('Unmeasured','Niezmierzone'),row:groups.unmeasured});
    return rows;
  };
  const width = (value, max) => valid(value) && Number.isFinite(Number(value)) && max > 0 ? Math.min(100,Math.abs(Number(value))/max*100) : 0;
  const maximum = values => Math.max(0,...values.filter(valid).map(value=>Math.abs(Number(value))).filter(Number.isFinite));
  const deviceCostNote = groups => groups?.device_cost_basis==='purchase_price_excluding_pv' ? `<p class="analysis-note" data-device-cost-basis>${esc(t('Device costs are estimates at the grid purchase price, excluding solar and battery use.','Koszty urządzeń są szacunkowe według ceny zakupu energii, bez uwzględnienia PV i baterii.'))}</p>` : '';
  const nativeCostLabel = () => t('Cost recorded in HA','Koszt zapisany w HA');
  const nativeDisclaimer = () => t('Source: Home Assistant Energy, recorded grid-import cost. Cost breakdown and fixed fees are unknown; this is not a complete bill.',
    'Źródło: Home Assistant Energy, zapisany koszt poboru z sieci. Rozbicie kosztu i opłaty stałe są nieznane; to nie jest pełny rachunek.');
  const nativeFacts = snapshot => !snapshot.active_tariff_id && snapshot.native_pricing?.schema === 1 && snapshot.native_pricing.source === 'ha_energy' ? snapshot.native_pricing : null;
  const nativeComplete = snapshot => {
    const p=nativeFacts(snapshot)?.period_cost;
    return p?.status === 'ready' && p.coverage?.complete === true && valid(p.amount) && /^[A-Z]{3}$/.test(p.currency || '') ? p : null;
  };
  const nativeMoney = p => `${number(p.amount,{minimumFractionDigits:2,maximumFractionDigits:2})} ${p.currency}`;
  const nativeDetails = snapshot => {
    const native=nativeFacts(snapshot); if (!native) return '';
    const p=native.period_cost, complete=nativeComplete(snapshot), c=p.coverage;
    const label=complete?nativeCostLabel():p.status==='partial'?t('Partial cost recorded in HA','Niepełny koszt zapisany w HA'):t('HA recorded cost unavailable','Zapisany koszt HA niedostępny');
    const value=complete?nativeMoney(complete):p.status==='partial'?money(p.recorded_amount,p.currency):unknown();
    const prices=native.current_prices.map(row=>[esc(row.source_id),esc(row.status==='ready'?money(row.price,row.currency)+'/kWh':unknown()),esc(dateTime(row.observed_at))]);
    return `<section data-analysis-native-pricing><h4>${esc(label)}</h4><p><strong>${esc(value)}</strong>${p.status==='partial'?' · '+esc(t('Only part of the period was recorded; the cost of the whole period is unavailable','Zapisano tylko część okresu; koszt całego okresu jest niedostępny')):''}</p><p class="analysis-note">${esc(nativeDisclaimer())}</p>
      <details data-analysis-native-details><summary>${esc(t('Exact HA cost and source details','Dokładny koszt HA i źródło'))}</summary><p>${esc(label)}: ${esc(p.amount ?? p.recorded_amount ?? unknown())} ${esc(p.currency || '')}</p><p>${esc(t('Source hours measured / expected','Godziny źródeł zmierzone / oczekiwane'))}: ${esc(c.measured_source_hours)} / ${esc(c.expected_source_hours)}</p><ul>${native.provenance.map(row=>`<li>${esc(row.energy_source_id)} · ${esc(row.cost_statistic_id || unknown())}</li>`).join('')}</ul></details>
      ${prices.length?`<h4>${esc(t('Current prices · now','Bieżące ceny · teraz'))}</h4><p class="analysis-note">${esc(t('Observed now; not a price for the selected period. No historical cost is calculated from these prices.','Odczytane teraz; nie są cenami za wybrany okres. Nie obliczamy z nich kosztu historycznego.'))}</p>${table(t('Current prices · now','Bieżące ceny · teraz'),[t('Source','Źródło'),t('Price now','Cena teraz'),t('Observed at','Czas odczytu')],prices)}<details data-analysis-native-price-details><summary>${esc(t('Exact current price values','Dokładne wartości bieżących cen'))}</summary><ul>${native.current_prices.map(row=>`<li>${esc(row.source_id)}: ${esc(row.price ?? unknown())} ${esc(row.currency || '')}/kWh · ${esc(dateTime(row.observed_at))}</li>`).join('')}</ul></details>`:''}</section>`;
  };
  // Common readings are a separate producer comparison, not the displayed subtotal.
  const kpiComparison = (snapshot,data=false) => {
    const kind=snapshot.context?.comparison_kind || 'previous', c=snapshot.comparisons?.[kind];
    const common=c?.comparison_scope==='common_measurements';
    const calendar=c?.comparison_scope==='calendar_totals' && snapshot.coverage?.complete===true &&
      snapshot.totals?.measurement_complete===true && valid(c.current_kwh) && valid(snapshot.totals.kwh) && compare(c.current_kwh,snapshot.totals.kwh)===0;
    if (!comparisons[kind] || c?.status!=='ready' || c.reason!=null || !valid(c.delta_kwh) ||
        !(calendar || common && valid(c.current_kwh) && valid(c.baseline_kwh)))
      return t('No comparable baseline — incomplete or unavailable data','Brak porównywalnego odniesienia — dane niepełne lub niedostępne');
    const direction=compare(c.delta_kwh,'0'), text=direction<0?t('Decrease','Spadek'):direction>0?t('Increase','Wzrost'):t('No change','Bez zmian');
    return `${common?t('Common readings','Wspólne odczyty')+' · ':''}${comparisons[kind]} · ${text} ${data?quantity(c.delta_kwh,'kWh',true):briefEnergy(c.delta_kwh,true)}${valid(c.percent)?' · '+(data?quantity(c.percent,'%',true):briefNumber(c.percent,0,0,true)+'%'):''}`;
  };
  const peakClock = (snapshot,peak) => {
    const plain=ui.clock(peak.start), start=Date.parse(peak.start);
    // Repeated local hours still require the offset, including the first fold.
    const repeated=[-120,-90,-60,-30,30,60,90,120].some(minutes=>{
      const other=new Date(start+minutes*60000).toISOString();
      return ui.clock(other)===plain && ui.date(other)===ui.date(peak.start);
    });
    return ui.clock(peak.start,ui.timeZone!==snapshot.period?.timezone || repeated);
  };
  const tiles = (snapshot, overview=false, data=false) => {
    const known=snapshot.coverage?.complete!==true&&snapshot.known_totals&&typeof snapshot.known_totals==='object'?snapshot.known_totals:null;
    const total=known || snapshot.totals || {}, supplied=overview&&Object.hasOwn(snapshot,'period_summary'), native=known?null:nativeComplete(snapshot);
    const base=[
      [known?t('Known source readings','Znane odczyty źródeł'):t('Consumption','Zużycie'),data?quantity(total.kwh):briefEnergy(total.kwh)], [native?nativeCostLabel():known?t('Known readings cost','Koszt znanych odczytów'):t('Cost','Koszt'),native?nativeMoney(native):data?money(known?total.usage_cost:total.total_cost,total.currency):briefMoney(known?total.usage_cost:total.total_cost,total.currency)],
      native ? [t('Source','Źródło'),'Home Assistant Energy'] : [t('Effective price','Cena efektywna'),(data?money(total.effective_price,total.currency):briefRate(total.effective_price,total.currency)) + (valid(total.effective_price) ? '/kWh' : '')],
      [t('Measurement coverage','Pokrycie pomiarów'),coverage(snapshot.coverage)]
    ];
    if(!supplied)return `<div class="analysis-tiles">${base.map(([label,value],index)=>`<div class="analysis-tile ${index<2?'analysis-tile-primary':'analysis-tile-secondary'}"><span>${esc(label)}</span><strong>${esc(value)}</strong>${index===0?`<span data-analysis-kpi-comparison>${esc(kpiComparison(snapshot,data))}</span>`:''}</div>`).join('')}</div>`;
    const frame=periodWindow(snapshot),share=shareProof(snapshot,frame),peak=peakProof(snapshot,frame);
    const knownPeak=peak&&peak.kwh!==null,localPeak=knownPeak&&peak.reason!=='measurement_timezone_unavailable',partialPeak=peak&&(peak.status==='partial'||knownPeak&&!snapshot.totals?.measurement_complete);
    const shareNote=share?.reason==='zero_total_kwh'?t('No share for a zero energy total','Brak udziału przy zerowym zużyciu'):share?.status==='ready'?(data?quantity(share.known_cheap_kwh):briefEnergy(share.known_cheap_kwh)):t('Full-period share unavailable','Brak udziału za cały okres');
    return `<div class="analysis-tiles">${base.slice(0,2).map(([label,value],index)=>`<div class="analysis-tile analysis-tile-primary"><span>${esc(label)}</span><strong>${esc(value)}</strong>${index===0?`<span data-analysis-kpi-comparison>${esc(kpiComparison(snapshot,data))}</span>`:''}${index===1?`<span>${esc(base[2][0])}: ${esc(base[2][1])}</span>`:''}</div>`).join('')}
      <div class="analysis-tile analysis-tile-secondary" data-analysis-cheap-share><span>${esc(t('Cheap-zone share','Udział taniej strefy'))}</span><strong>${esc(share?.status==='ready'?(data?percentage(share.ratio):briefPercent(share.ratio)):unknown())}</strong><span>${esc(shareNote)}</span></div>
      <div class="analysis-tile analysis-tile-secondary" data-analysis-peak${knownPeak?` data-analysis-peak-id="${esc(peak.id)}"`:''}><span>${esc(partialPeak?t('Highest observed hour','Najwyższe zarejestrowane zużycie'):t('Highest hour','Godzina szczytu'))}</span><strong>${esc(localPeak?peakClock(snapshot,peak)||unknown():unknown())}</strong><span>${esc(knownPeak?(data?quantity(peak.kwh):briefEnergy(peak.kwh))+(localPeak?' · '+date(peak.start):''):unknown())}</span>${partialPeak?`<span>${esc(t('Incomplete period','Niepełny okres'))}</span>`:''}${peak?.reason==='measurement_timezone_unavailable'?`<span>${esc(t('Measurement time zone unavailable','Brak strefy czasu pomiarów'))}</span>`:''}</div></div>`;
  };
  const baselineNote = () => `<p data-analysis-baseline="unknown">${esc(t('No matching comparison is available for these intervals.','Brak dopasowanego porównania dla tych przedziałów.'))}</p>`;
  const instant = value => {
    if(typeof value==='number')return Number.isSafeInteger(value)?value:null;
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value))return null;
    const stamp=Date.parse(value);return Number.isSafeInteger(stamp)?stamp:null;
  };
  const bounds=(from,to)=>{const a=instant(from),b=instant(to);return a!==null&&b!==null&&b>a?{from:a,to:b,key:a+'|'+b}:null;};
  const intervalText=value=>value?`${ui.pointLabel(new Date(value.from).toISOString())||unknown()} – ${ui.pointLabel(new Date(value.to).toISOString())||unknown()}`:unknown();
  const seconds=value=>Number.isSafeInteger(value)&&value>=0;
  // A producer marker is usable only with its complete projection contract.
  // No local-calendar reconstruction, array zipping, amount arithmetic or mean.
  const markerSeries=(snapshot,kind)=>{
    const comparison=snapshot.comparisons?.[kind],source=comparison?.chart,main=snapshot.chart;
    const empty={accepted:false,markers:new Map(),reconciles:false,mean:kind==='mean7',common:false};
    if(comparison?.status!=='ready'||!['ready','partial'].includes(source?.status)||!['ready','partial'].includes(main?.status)||
      !['hour','day','month'].includes(main.grain)||source.grain!==main.grain||source.timezone!==main.timezone||
      typeof source.timezone!=='string'||!source.timezone||source.coverage_kind!=='selected_household_comparison_mask'||
      source.fixed_fee_scope!=='household_period_only'||typeof source.reconciles_comparison_energy!=='boolean'||
      !['calendar_totals','common_measurements'].includes(source.comparison_scope)||source.comparison_scope!==comparison.comparison_scope||
      !Array.isArray(source.markers)||source.status==='ready'&&source.reason!==null)return empty;
    const mean=kind==='mean7',common=source.comparison_scope==='common_measurements';
    const periods=mean&&Array.isArray(source.baseline_periods)?source.baseline_periods.map(p=>bounds(p?.from,p?.to)):[];
    if(mean&&(source.baseline_aggregation!=='mean7'||periods.length!==7||periods.some(p=>!p)||new Set(periods.map(p=>p.key)).size!==7||periods.some((p,i)=>periods.some((q,j)=>i!==j&&p.from<q.to&&q.from<p.to))))return empty;
    const mainKeys=new Map(),currentKeys=new Map(),baselineKeys=new Map();
    const count=(map,key)=>{if(key)map.set(key,(map.get(key)||0)+1);};
    for(const row of main.bins||[])count(mainKeys,bounds(row.start,row.end)?.key);
    for(const marker of source.markers){
      if(!marker||typeof marker!=='object')continue;
      count(currentKeys,bounds(marker.current_from,marker.current_to)?.key);
      if(mean){for(const [i,p] of (Array.isArray(marker.baseline_ranges)?marker.baseline_ranges:[]).entries())count(baselineKeys,i+'|'+(bounds(p?.from,p?.to)?.key||''));}
      else count(baselineKeys,bounds(marker.baseline_from,marker.baseline_to)?.key);
    }
    const markers=new Map();
    for(const marker of source.markers){
      if(!marker||typeof marker!=='object')continue;
      const current=bounds(marker.current_from,marker.current_to);
      if(!current||mainKeys.get(current.key)!==1||currentKeys.get(current.key)!==1||marker.status!=='ready'||marker.reason!==null||
        !valid(marker.current_kwh)||!valid(marker.baseline_kwh)||!seconds(marker.expected_current_source_seconds)||
        !seconds(marker.selected_current_source_seconds)||marker.selected_current_source_seconds<=0||
        marker.selected_current_source_seconds>marker.expected_current_source_seconds)continue;
      const mapping=mean?(common?'mean7_common_source_frame_intersection':'mean7_calendar_frames'):(common?'common_source_frame_intersection':'calendar_frame_bijection');
      if(marker.mapping!==mapping||!common&&marker.selected_current_source_seconds!==marker.expected_current_source_seconds)continue;
      let ranges;
      if(mean){
        if(marker.baseline_aggregation!=='mean7'||marker.baseline_from!==null||marker.baseline_to!==null||
          !Array.isArray(marker.baseline_ranges)||marker.baseline_ranges.length!==7||
          !Array.isArray(marker.expected_baseline_source_seconds)||marker.expected_baseline_source_seconds.length!==7||
          !Array.isArray(marker.selected_baseline_source_seconds)||marker.selected_baseline_source_seconds.length!==7)continue;
        ranges=marker.baseline_ranges.map(p=>bounds(p?.from,p?.to));
        if(ranges.some((p,i)=>!p||p.from<periods[i].from||p.to>periods[i].to||baselineKeys.get(i+'|'+p.key)!==1)||new Set(ranges.filter(Boolean).map(p=>p.key)).size!==7||
          marker.expected_baseline_source_seconds.some((v,i)=>!seconds(v)||!seconds(marker.selected_baseline_source_seconds[i])||
            marker.selected_baseline_source_seconds[i]<=0||marker.selected_baseline_source_seconds[i]>v||
            marker.selected_baseline_source_seconds[i]!==marker.selected_current_source_seconds||(!common&&marker.selected_baseline_source_seconds[i]!==v)))continue;
      }else{
        const baseline=bounds(marker.baseline_from,marker.baseline_to);
        if(!baseline||baselineKeys.get(baseline.key)!==1||!seconds(marker.expected_baseline_source_seconds)||!seconds(marker.selected_baseline_source_seconds)||
          marker.selected_baseline_source_seconds<=0||marker.selected_baseline_source_seconds>marker.expected_baseline_source_seconds||
          marker.selected_baseline_source_seconds!==marker.selected_current_source_seconds||(!common&&marker.selected_baseline_source_seconds!==marker.expected_baseline_source_seconds))continue;
        ranges=[baseline];
      }
      markers.set(current.key,{current:marker.current_kwh,baseline:marker.baseline_kwh,ranges});
    }
    return {accepted:true,markers,mean,common,reconciles:source.status==='ready'&&source.reconciles_comparison_energy&&markers.size===(main.bins||[]).length&&source.markers.length===markers.size&&markers.size>0};
  };
  const zoneProof=(row,options)=>{
    const z=row?.zone_breakdown;
    if(!z||!(options?.period===true?['ready','partial','unknown']:['ready','partial']).includes(z.status)||z.scope!=='complete_household_hours'||z.fixed_fee_scope!=='household_period_only'||
      typeof z.reconciles_recorded_kwh!=='boolean'||typeof z.reconciles_known_costs!=='boolean'||
      !Array.isArray(z.zones)||!z.unattributed||typeof z.unattributed!=='object'||z.status==='ready'&&z.reason!==null)return null;
    const keys=new Set();
    for(const zone of z.zones){
      if(!zone||typeof zone.version_id!=='string'||!zone.version_id||typeof zone.zone_id!=='string'||!zone.zone_id||typeof zone.complete!=='boolean'||
        z.status==='ready'&&!zone.complete)return null;
      const key=JSON.stringify([zone.version_id,zone.zone_id]);if(keys.has(key))return null;keys.add(key);
    }
    return z;
  };
  // Explicit server classification gets a semantic color; other zones use identity colors.
  // Labels, rates and amounts never infer a classification.
  const zoneColor=(version,zone,snapshot)=>{
    const rates=(snapshot?.rates||[]).filter(rate=>rate.version_id===version);
    const matches=rates.length===1?rates[0].profile?.zones?.filter(row=>row.id===zone)||[]:[];
    if(matches.length===1&&matches[0].classification==='cheap')return 'var(--analysis-zone-cheap,var(--hat-zone-cheap, var(--_hat-zone-cheap)))';
    if(matches.length===1&&matches[0].classification==='expensive')return 'var(--analysis-zone-expensive,var(--hat-zone-exp, var(--_hat-zone-exp)))';
    let hash=0;for(const char of JSON.stringify([version,zone]))hash=(hash*31+char.charCodeAt(0))>>>0;
    return ['var(--hat-s1, var(--_hat-s1))','var(--hat-d2, var(--_hat-d2))','var(--hat-s2, var(--_hat-s2))','var(--hat-s5, var(--_hat-s5))','var(--hat-s3, var(--_hat-s3))','var(--hat-s4, var(--_hat-s4))','var(--hat-unmeasured, var(--_hat-unmeasured))','var(--hat-crit, var(--_hat-crit))'][hash%8];
  };
  const zoneEntries=(snapshot,row,{period=false}={})=>{
    const proof=zoneProof(row,{period});if(!proof)return null;
    const currency=typeof proof.currency==='string'&&/^[A-Z]{3}$/.test(proof.currency)&&['gross','net'].includes(proof.price_basis)?proof.currency:null;
    const amount=value=>currency?money(value,currency):unknown();
    const components=known=>[
      [t('Known energy cost','Znany koszt energii'),known?.energy_cost],
      [t('Known distribution cost','Znany koszt dystrybucji'),known?.variable_cost],
      [t('Known usage cost (earlier tariff)','Znany koszt zużycia (wcześniejsza taryfa)'),known?.legacy_combined_cost]
    ].map(([label,value])=>`${label}: ${amount(value)}`).join(' · ');
    const entries=proof.zones.filter(zone=>zone&&typeof zone.version_id==='string'&&typeof zone.zone_id==='string').map(zone=>{
      const rate=(snapshot.rates||[]).find(r=>r.version_id===zone.version_id);
      const label=proofZoneTitle(zone,snapshot);
      const version=rate?`${t('Rates from','Stawki od')} ${date(rate.valid_from)}${rate.valid_to?' – '+date(rate.valid_to):''}`:t('Rate version unavailable','Wersja stawek niedostępna');
      const complete=proof.status==='ready'&&zone.complete===true;
      const value=complete?quantity(zone.kwh):`${t('Recorded','Zarejestrowano')}: ${quantity(zone.recorded_kwh)}`;
      return {key:zone.version_id+'|'+zone.zone_id,color:zoneColor(zone.version_id,zone.zone_id,snapshot),text:`${label} · ${version} · ${value} · ${t('Usage cost','Koszt zużycia')}: ${amount(complete?zone.usage_cost:null)} · ${components(zone.known_costs)} · ${t('Measured time','Czas pomiaru')}: ${quantity(zone.measured_seconds,'s')}`};
    });
    const u=proof.unattributed;
    // Missing, measured-but-unattributed, and a genuine recorded zero remain distinct.
    entries.push({key:null,color:null,text:`${t('Unattributed','Bez przypisania do strefy')} · ${t('Recorded','Zarejestrowano')}: ${quantity(u.recorded_kwh)} · ${components(u.known_costs)} · ${t('Measured time','Czas pomiaru')}: ${quantity(u.measured_seconds,'s')} · ${t('Missing time','Brakujący czas')}: ${quantity(u.missing_seconds,'s')}`});
    return {entries,note:`${currency||t('Currency unavailable','Waluta niedostępna')} · ${basis(proof.price_basis)} · ${proof.status==='ready'&&proof.reconciles_recorded_kwh?(period?t('Complete selected-period breakdown','Pełne rozbicie wybranego okresu'):t('Complete interval breakdown','Pełne rozbicie przedziału')):(period?t('Selected period; known recorded amounts only','Wybrany okres; tylko znane zarejestrowane kwoty'):t('Partial interval; known amounts only','Niepełny przedział; tylko znane kwoty'))}${proof.reconciles_recorded_kwh?'':' · '+(period?t('The zones do not add up to the energy of the selected period','Suma stref nie zgadza się z energią wybranego okresu'):t('The zones do not add up to the energy of this interval','Suma stref nie zgadza się z energią przedziału'))}${proof.reconciles_known_costs?'':' · '+t('Known costs do not add up exactly','Znane koszty nie sumują się dokładnie')}`};
  };
  const zonesMarkup=(snapshot,row)=>{
    const result=zoneEntries(snapshot,row);
    return result?`<div data-analysis-zone-values><p>${esc(result.note)}</p><ul>${result.entries.map(entry=>`<li${entry.key!==null?` data-analysis-zone-key="${esc(entry.key)}" style="border-inline-start:6px solid ${entry.color};padding-inline-start:8px"`:' data-analysis-zone-unattributed'}>${esc(entry.text)}</li>`).join('')}</ul></div>`:`<span data-analysis-zone-values>${esc(t('No tariff-zone breakdown for this interval','Brak rozbicia stref dla tego przedziału'))}</span>`;
  };
  // Whole-period facts are independent server proofs. Never total chart bins,
  // derive a share, choose a peak or allocate fixed fees in this presentation.
  const decimal=(value,plain=false)=>typeof value==='string'&&(plain?/^[+-]?\d+(?:\.\d+)?$/:/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/).test(value)&&valid(value);
  const nonnegative=(value,plain=false)=>decimal(value,plain)&&compare(value,'0')>=0;
  const moneyFields=['energy_cost','variable_cost','legacy_combined_cost'];
  const periodWindow=snapshot=>{
    const p=snapshot.period,w=snapshot.period_summary?.window,frame=bounds(p?.start,p?.end);
    if(!frame||!w||typeof p.start!=='string'||typeof p.end!=='string'||typeof p.timezone!=='string'||!p.timezone||
      w.start!==p.start||w.end!==p.end||w.timezone!==p.timezone)return null;
    let timezoneKnown=true;try {new Intl.DateTimeFormat('en',{timeZone:p.timezone});}catch(_){timezoneKnown=false;}
    return {...frame,timezone:p.timezone,timezoneKnown};
  };
  const shareProof=(snapshot,frame)=>{
    const value=snapshot.period_summary?.cheap_zone_share,complete=snapshot.totals?.measurement_complete;
    if(!frame||!value||!['ready','partial','unknown'].includes(value.status)||value.scope!=='complete_household_hours'||
      value.classification_source!=='explicit_tariff_classification'||typeof complete!=='boolean'||snapshot.coverage?.complete!==complete)return null;
    const known=nonnegative(value.known_cheap_kwh,true)&&nonnegative(value.classified_kwh,true)&&compare(value.known_cheap_kwh,value.classified_kwh)<=0;
    const total=nonnegative(value.total_kwh,true)&&decimal(snapshot.totals.kwh)&&compare(value.total_kwh,snapshot.totals.kwh)===0;
    if(value.status==='ready')return value.reason===null&&complete&&known&&total&&compare(value.total_kwh,'0')>0&&compare(value.classified_kwh,value.total_kwh)===0&&
      nonnegative(value.ratio,true)&&compare(value.ratio,'1')<=0?value:null;
    if(value.ratio!==null)return null;
    if(value.status==='partial')return known&&(
      value.reason==='incomplete_household_measurements'&&!complete&&value.total_kwh===null||
      value.reason==='incomplete_classification'&&complete&&total&&compare(value.total_kwh,'0')>0&&compare(value.classified_kwh,value.total_kwh)<=0)?value:null;
    if(value.reason==='no_recorded_hours')return !complete&&value.known_cheap_kwh===null&&value.classified_kwh===null&&value.total_kwh===null?value:null;
    if(value.reason==='zero_total_kwh')return complete&&known&&total&&compare(value.total_kwh,'0')===0&&compare(value.classified_kwh,'0')===0?value:null;
    return ['tariff_unavailable','classification_unavailable'].includes(value.reason)&&complete&&known&&total&&compare(value.total_kwh,'0')>0&&compare(value.classified_kwh,'0')===0?value:null;
  };
  const localProof=(literal,stamp,zone)=>{
    if(typeof literal!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?[+-]\d{2}:\d{2}$/.test(literal)||instant(literal)!==stamp)return false;
    try {
      const fields=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(stamp)).map(part=>[part.type,part.value]));
      return `${fields.year}-${fields.month}-${fields.day}T${fields.hour}:${fields.minute}:${fields.second}`===literal.slice(0,19);
    }catch(_){return false;}
  };
  const peakProof=(snapshot,frame)=>{
    const p=snapshot.period_summary?.peak_hour,complete=snapshot.totals?.measurement_complete;
    if(!frame||!p||!['ready','partial','unknown'].includes(p.status)||p.scope!=='complete_household_hours'||typeof complete!=='boolean'||snapshot.coverage?.complete!==complete)return null;
    if(p.status==='unknown'&&p.reason==='no_recorded_hours')return !complete&&p.tied_count===0&&['id','from','to','start','end','local_start','local_end','fold','end_fold','kwh'].every(key=>p[key]===null)?p:null;
    if(!Number.isSafeInteger(p.from)||!Number.isSafeInteger(p.to)||p.to-p.from!==3600000||p.from<frame.from||p.to>frame.to||
      p.id!==p.from+':'+p.to||instant(p.start)!==p.from||instant(p.end)!==p.to||
      !Number.isSafeInteger(p.tied_count)||p.tied_count<1||p.tied_count>(frame.to-frame.from)/3600000||!nonnegative(p.kwh,true))return null;
    if(p.status==='unknown')return p.reason==='measurement_timezone_unavailable'&&!frame.timezoneKnown&&['local_start','local_end','fold','end_fold'].every(key=>p[key]===null)?p:null;
    if(p.status==='ready'?(p.reason!==null||!complete):(p.reason!=='incomplete_period'||complete))return null;
    return frame.timezoneKnown&&[0,1].includes(p.fold)&&[0,1].includes(p.end_fold)&&localProof(p.local_start,p.from,frame.timezone)&&localProof(p.local_end,p.to,frame.timezone)?p:null;
  };
  const periodZoneProof=(snapshot,frame)=>{
    const z=zoneProof(snapshot.period_summary,{period:true});if(!frame||!z)return null;
    const complete=snapshot.totals?.measurement_complete,secondsInWindow=(frame.to-frame.from)/1000;
    const calendar=value=>value===null||typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&ui.calendarDate(value)!==null;
    const duration=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=secondsInWindow;
    const known=value=>value&&typeof value==='object'&&moneyFields.every(key=>value[key]===null||decimal(value[key]));
    const currency=typeof z.currency==='string'&&/^[A-Z]{3}$/.test(z.currency)&&['gross','net'].includes(z.price_basis);
    if(!currency&&!(z.currency===null&&z.price_basis===null&&['currency_or_basis_mismatch','tariff_unavailable'].includes(z.reason)))return null;
    if(currency&&(z.currency!==snapshot.totals?.currency||z.price_basis!==snapshot.totals?.price_basis))return null;
    if(currency&&(z.status==='unknown'||z.reason==='currency_or_basis_mismatch'))return null;
    if(z.status==='ready'&&(!complete||snapshot.coverage?.complete!==true||!z.reconciles_recorded_kwh||!z.reconciles_known_costs)||
      z.status==='partial'&&(typeof z.reason!=='string'||!z.reason||z.reason.length>128)||
      z.status==='unknown'&&(z.reason!=='tariff_unavailable'||z.zones.length!==0)||!currency&&z.reconciles_known_costs)return null;
    const u=z.unattributed;
    if(!(u.recorded_kwh===null||nonnegative(u.recorded_kwh))||!duration(u.measured_seconds)||!duration(u.missing_seconds)||!known(u.known_costs)||
      !Array.isArray(u.reasons)||u.reasons.some(reason=>typeof reason!=='string'||!reason||reason.length>128)||
      z.status==='ready'&&(u.reasons.length||u.missing_seconds!==0||u.measured_seconds!==0||u.recorded_kwh!==null))return null;
    if(!currency&&moneyFields.some(key=>u.known_costs[key]!==null))return null;
    for(const zone of z.zones) {
      const rates=(snapshot.rates||[]).filter(rate=>rate.version_id===zone.version_id),rate=rates[0];
      const matches=rate?.profile?.zones?.filter(row=>row.id===zone.zone_id)||[];
      if(rates.length!==1||matches.length!==1||zone.tariff_id!==snapshot.active_tariff_id||typeof snapshot.active_tariff_id!=='string'||
        typeof zone.label!=='string'||zone.label!==matches[0].label||!calendar(rate.valid_from)||!calendar(rate.valid_to)||
        !/^[A-Z]{3}$/.test(rate.currency)||!['gross','net'].includes(rate.price_basis)||currency&&(rate.currency!==z.currency||rate.price_basis!==z.price_basis)||
        !nonnegative(zone.recorded_kwh)||!duration(zone.measured_seconds)||!known(zone.known_costs)||
        moneyFields.some(key=>!(zone[key]===null||decimal(zone[key])))||!(zone.usage_cost===null||decimal(zone.usage_cost))||
        (zone.complete?(!nonnegative(zone.kwh)||compare(zone.kwh,zone.recorded_kwh)!==0):zone.kwh!==null)||
        !currency&&(zone.usage_cost!==null||moneyFields.some(key=>zone[key]!==null||zone.known_costs[key]!==null)))return null;
    }
    return z;
  };
  const periodZonesMarkup=snapshot=>{
    if(!Object.hasOwn(snapshot,'period_summary'))return `<p data-analysis-zone-note class="analysis-note">${esc((snapshot.chart?.bins||[]).some(zoneProof)?t('Select a chart interval or open Data for tariff-zone details. A zone total for the whole period is not available.','Wybierz przedział na wykresie lub otwórz Dane, aby odczytać strefy taryfy. Suma stref za cały okres nie jest dostępna.'):t('Energy by tariff zone: no breakdown available.','Energia według stref taryfy: brak rozbicia.'))}</p>`;
    const frame=periodWindow(snapshot),proof=periodZoneProof(snapshot,frame),share=shareProof(snapshot,frame),peak=peakProof(snapshot,frame);
    const none=t('No data: a matching breakdown for this selected period is unavailable.','Brak danych: rozbicie dla wybranego okresu jest niedostępne.');
    const title=`<h4>${esc(t('Energy by tariff zone','Energia według stref taryfy'))}</h4>`;
    const details=proof?zoneEntries(snapshot,snapshot.period_summary,{period:true}):null;
    const rows=proof?.zones.map(zone=>{
      const ready=proof.status==='ready'&&zone.complete,label=proofZoneTitle(zone,snapshot);
      return `<li data-analysis-period-zone style="border-inline-start:6px solid ${zoneColor(zone.version_id,zone.zone_id,snapshot)}"><strong>${esc(label)}</strong><span>${esc((ready?'':t('Recorded','Zarejestrowano')+': ')+quantity(ready?zone.kwh:zone.recorded_kwh))}</span><span>${esc(t('Usage cost','Koszt zużycia'))}: ${esc(money(ready?zone.usage_cost:null,proof.currency))}</span></li>`;
    }).join('')||'';
    const u=proof?.unattributed;
    const unknownRow=u&&(u.recorded_kwh!==null||u.missing_seconds>0||u.reasons.length)?`<li data-analysis-period-unattributed><strong>${esc(t('Unattributed to a tariff zone','Bez przypisania do strefy taryfy'))}</strong><span>${esc(t('Recorded','Zarejestrowano'))}: ${esc(quantity(u.recorded_kwh))}</span></li>`:'';
    const note=proof?proof.status==='ready'?t('Entire selected period · usage costs exclude household fixed fees.','Cały wybrany okres · koszty zużycia nie obejmują opłat stałych gospodarstwa.'):proof.status==='unknown'?t('Tariff-zone assignment is unavailable. Recorded energy, if any, is shown separately.','Przypisanie do stref taryfy jest niedostępne. Zarejestrowaną energię, jeśli istnieje, pokazano osobno.'):proof.reason==='currency_or_basis_mismatch'?t('Recorded energy is shown. Costs cannot be combined across different currencies or price bases.','Pokazano zarejestrowaną energię. Nie można łączyć kosztów w różnych walutach lub podstawach cen.'):t('Partial breakdown · recorded energy and known amounts only.','Niepełne rozbicie · tylko zarejestrowana energia i znane kwoty.'):none;
    const shareDetail=share?`${t('Known cheap-zone energy','Znana energia w strefie taniej')}: ${quantity(share.known_cheap_kwh)} · ${t('Energy with known zone type','Energia ze znanym rodzajem strefy')}: ${quantity(share.classified_kwh)} · ${t('Full-period energy','Energia całego okresu')}: ${quantity(share.total_kwh)} · ${t('Full precision share','Udział z pełną precyzją')}: ${share.status==='ready'?ui.number(share.ratio,{style:'percent',maximumFractionDigits:100}):unknown()}`:t('Cheap-zone energy share is unavailable.','Udział energii w strefie taniej jest niedostępny.');
    const peakDetail=peak&&peak.kwh!==null?`${intervalText({from:peak.from,to:peak.to})} · ${quantity(peak.kwh)} · ${t('Hours tied at this value','Godziny z taką samą wartością')}: ${number(peak.tied_count)} · ${t('Measurement calendar','Kalendarz pomiarów')}: ${frame.timezone} · ${peak.reason==='measurement_timezone_unavailable'?t('Local measurement time is unavailable; absolute hour only.','Lokalny czas pomiaru jest niedostępny; znana jest tylko godzina bezwzględna.'):peak.local_start.slice(11,16)+' UTC'+peak.local_start.slice(-6)+' – '+peak.local_end.slice(11,16)+' UTC'+peak.local_end.slice(-6)}${peak.fold===1?' · '+t('Second occurrence of the local hour','Drugie wystąpienie lokalnej godziny'):''}${peak.status==='partial'||!snapshot.totals?.measurement_complete?' · '+t('Highest observed hour; the period is incomplete','Najwyższa zarejestrowana godzina; okres jest niepełny'):''}`:t('Highest hour is unavailable.','Najwyższa godzina jest niedostępna.');
    return `<section data-analysis-period-zone-total>${title}<p data-analysis-zone-note class="analysis-note">${esc(note)}</p>${proof?`<ul class="analysis-period-zones">${rows}${unknownRow}</ul>`:''}<details data-analysis-period-summary-details><summary>${esc(t('Selected-period values and measurement time','Wartości okresu i czas pomiarów'))}</summary>${frame?`<p>${esc(range(snapshot.period))} · ${esc(ui.timeZone)} · ${esc(t('Measurement calendar','Kalendarz pomiarów'))}: ${esc(frame.timezone)}</p>`:''}${details?`<p>${esc(details.note)}</p><ul>${details.entries.map(entry=>`<li>${esc(entry.text)}</li>`).join('')}</ul>`:`<p>${esc(none)}</p>`}<p>${esc(shareDetail)}</p><p>${esc(peakDetail)}</p></details></section>`;
  };
  // Only validate energy conservation here. Money stays in server literals.
  // Bounded integer scaling rejects mismatches below Number precision.
  const energyPartition=(values,total)=>{
    if(!nonnegative(total)||values.some(value=>!nonnegative(value)))return false;
    const all=[...values,total].map(parts),scales=all.map(value=>value.magnitude-value.digits.length),base=Math.min(...scales);
    if(all.some((value,i)=>value.digits.length>4096||scales[i]-base>4096))return false;
    const ints=all.map((value,i)=>BigInt(value.digits||'0')*10n**BigInt(scales[i]-base));
    return ints.slice(0,-1).reduce((sum,value)=>sum+value,0n)===ints.at(-1);
  };
  const groupPartition=(snapshot,rows)=>{
    const g=snapshot.groups,total=snapshot.totals;
    return g?.energy_domain==='grid_import'&&g.partition_complete===true&&g.membership_mode==='current_snapshot'&&
      Number.isSafeInteger(g.revision)&&g.registry_revision===g.revision&&total?.measurement_complete===true&&snapshot.coverage?.complete===true&&
      nonnegative(total.kwh)&&nonnegative(total.recorded_household_kwh)&&compare(total.kwh,total.recorded_household_kwh)===0&&
      rows.length>0&&rows.every(({row})=>row?.measurement_complete===true&&nonnegative(row.kwh)&&nonnegative(row.recorded_kwh)&&compare(row.kwh,row.recorded_kwh)===0)&&energyPartition(rows.map(({row})=>row.kwh),total.kwh);
  };
  const sourcePartition=snapshot=>{
    if(snapshot.groups?.energy_domain!=='grid_import')return null;
    const proof=periodZoneProof(snapshot,periodWindow(snapshot));
    return proof?.status==='ready'&&energyPartition(proof.zones.map(zone=>zone.kwh),snapshot.totals?.kwh)?proof:null;
  };
  const columnZone=(snapshot,row,visual)=>{
    const frame=bounds(row?.start,row?.end),period=bounds(snapshot.period?.start,snapshot.period?.end);
    if(!frame||!period||frame.from<period.from||frame.to>period.to||row.from!==frame.from||row.to!==frame.to||
      snapshot.chart?.timezone!==snapshot.period?.timezone||snapshot.chart?.coverage_kind!=='complete_household_hours'||
      snapshot.chart?.fixed_fee_scope!=='household_period_only'||!['ready','partial'].includes(snapshot.chart?.status)||
      row.complete!==true||row.currency!==snapshot.totals?.currency||row.price_basis!==snapshot.totals?.price_basis||
      !nonnegative(row.kwh)||!nonnegative(row.recorded_kwh)||compare(row.kwh,row.recorded_kwh)!==0||!valid(visual)||compare(row.kwh,visual)!==0||
      row.expected_seconds!==(frame.to-frame.from)/1000||row.measured_seconds!==row.expected_seconds)return null;
    // Interval completeness is independent of other missing hours in the selected period.
    const proof=periodZoneProof({...snapshot,totals:{...snapshot.totals,measurement_complete:true},coverage:{...snapshot.coverage,complete:true},period_summary:{zone_breakdown:row.zone_breakdown}},frame);
    if(proof?.status!=='ready'||proof.zones.length!==1||!energyPartition(proof.zones.map(z=>z.kwh),row.kwh))return null;
    const zone=proof.zones[0];if(zone.measured_seconds!==row.measured_seconds)return null;
    return {key:zone.version_id+'|'+zone.zone_id,label:proofZoneTitle(zone,snapshot),color:zoneColor(zone.version_id,zone.zone_id,snapshot)};
  };
  // Ratios only draw marks/labels. They never feed proof, prices, or money.
  const shareGeometry=(value,total)=>nonnegative(value)&&nonnegative(total)&&compare(total,'0')>0&&Number(total)>0?
    Math.max(0,Math.min(1,Number(value)/Number(total))):null;
  const flowMarkup=(snapshot,rows,colors)=>{
    const total=snapshot.totals?.kwh,groupReady=groupPartition(snapshot,rows),source=sourcePartition(snapshot);
    const positive=nonnegative(total)&&compare(total,'0')>0&&Number(total)>0;
    const destinations=groupReady?rows.filter(({row})=>compare(row.kwh,'0')>0).map(({id,label,row})=>({id,label,kwh:row.kwh,color:id==='unmeasured'?null:`var(--analysis-rank-${colors.get(id)??4})`})):[];
    const sources=source?source.zones.filter(zone=>compare(zone.kwh,'0')>0).map(zone=>({id:zone.version_id+'|'+zone.zone_id,label:zone.label,kwh:zone.kwh,color:zoneColor(zone.version_id,zone.zone_id,snapshot)})):[];
    const swatch=item=>`<i class="analysis-flow-swatch${item.color?'':' analysis-hatched'}" aria-hidden="true"${item.color?` style="background:${item.color}"`:''}></i>`;
    const legend=items=>`<ul class="analysis-flow-labels">${items.map(item=>`<li>${swatch(item)}<span>${esc(item.label)} · ${esc(briefEnergy(item.kwh))} · ${esc(briefPercent(shareGeometry(item.kwh,total)))}</span></li>`).join('')}</ul>`;
    const bar=(side,items,ready)=>ready&&positive?`<div class="analysis-composition" data-analysis-composition="${side}" aria-hidden="true">${items.map(item=>`<span data-analysis-segment class="${item.color?'':'analysis-hatched'}" style="width:${shareGeometry(item.kwh,total)*100}%;${item.color?'background:'+item.color:''}"></span>`).join('')}</div>`:`<p class="analysis-note">${esc(positive?unknown():nonnegative(total)&&compare(total,'0')===0?t('No energy recorded in this period.','W tym okresie zarejestrowano zerowe zużycie.'):unknown())}</p>`;
    let diagram='';
    if(groupReady&&source&&positive){
      const count=Math.max(sources.length,destinations.length),height=Math.max(220,count*34),gap=24,top=12,span=height-24-gap*(count-1),trunkTop=top+gap*(count-1)/2;
      const paths=(items,side)=>{let offset=0;return items.map((item,index)=>{
        const h=shareGeometry(item.kwh,total)*span,nodeY=top+offset+index*gap+(count-items.length)*gap/2,trunkY=trunkTop+offset;offset+=h;
        const y0=side==='source'?nodeY:trunkY,y1=side==='source'?trunkY:nodeY,x0=side==='source'?16:208,x1=side==='source'?192:384,m=(x0+x1)/2;
        const d=`M${x0},${y0} C${m},${y0} ${m},${y1} ${x1},${y1} L${x1},${y1+h} C${m},${y1+h} ${m},${y0+h} ${x0},${y0+h} Z`;
        return `<g data-analysis-flow-side="${side}" data-analysis-flow-id="${esc(item.id)}"><path d="${d}" fill="${item.color||'url(#'+flowHatchId+')'}" fill-opacity="0.28"/><rect data-analysis-flow-node x="${side==='source'?4:384}" y="${nodeY}" width="12" height="${h}" rx="2" fill="${item.color||'url(#'+flowHatchId+')'}"/><title>${esc(item.label+' · '+briefEnergy(item.kwh))}</title></g>`;
      }).join('');};
      diagram=`<div class="analysis-sankey-wrap">${legend(sources)}<div><p class="analysis-household">${esc(t('Household','Dom'))} · ${esc(briefEnergy(total))}</p><svg class="analysis-sankey" data-analysis-sankey style="height:${height}px" viewBox="0 0 400 ${height}" preserveAspectRatio="none" aria-hidden="true" focusable="false"><defs><pattern id="${flowHatchId}" patternUnits="userSpaceOnUse" width="7" height="7"><path d="M-1 1 L1 -1 M0 7 L7 0 M6 8 L8 6" stroke="currentColor" stroke-width="1.5"/></pattern></defs>${paths(sources,'source')}<rect x="192" y="${trunkTop}" width="16" height="${span}" fill="currentColor"/>${paths(destinations,'destination')}</svg></div>${legend(destinations)}</div>`;
    }
    const note=!groupReady||!source?t('Complete flow unavailable: the source or destination breakdown is incomplete or does not match this period. Known values remain below.','Pełny przepływ niedostępny: rozbicie źródeł lub odbiorców jest niepełne albo nie pasuje do okresu. Znane wartości pozostają poniżej.'):t('Tariff zones → household → selected groups. Each side describes the same imported energy; links do not assign a device to a specific tariff zone.','Strefy taryfy → dom → wybrane grupy. Obie strony opisują ten sam import; połączenia nie przypisują urządzenia do konkretnej strefy taryfy.');
    return {groupReady,markup:`<p class="analysis-flow-heading">${esc(snapshot.groups?.energy_domain==='grid_import'?t('Grid import','Import z sieci'):t('Measured energy','Zmierzona energia'))} · ${esc(briefEnergy(total))}</p>${diagram}<div class="analysis-mobile-composition"><h4>${esc(t('From','Skąd'))}</h4>${bar('source',sources,!!source)}${source?legend(sources):`<p>${esc(t('Tariff-zone breakdown unavailable','Brak rozbicia stref taryfy'))}</p>`}<h4>${esc(t('To','Dokąd'))}</h4>${bar('destination',destinations,groupReady)}</div>${groupReady&&source?`<details data-analysis-flow-details><summary>${esc(t('How to read the flow','Jak czytać przepływ'))}</summary>`:''}<p class="analysis-note" data-analysis-flow-note>${esc(note)}</p>${groupReady&&source?'</details>':''}`};
  };
  const chart = (snapshot, options) => {
    const bins=snapshot.chart?.bins || [],currency=snapshot.known_totals?.currency || snapshot.totals?.currency;
    const knownBins=Array.isArray(snapshot.known_chart?.bins)?snapshot.known_chart.bins:[];
    const knownByFrame=new Map(); for(const row of knownBins){const key=bounds(row.start,row.end)?.key;if(key)knownByFrame.set(key,knownByFrame.has(key)?null:row);}
    const allowed=snapshot.period?.kind==='day'?['previous','same_weekday','mean7']:['previous','year_ago'];
    const requested=options.comparison||snapshot.context?.comparison_kind,kind=allowed.includes(requested)?requested:'previous';
    const series=markerSeries(snapshot,kind);
    const axisTicks=ui.chartTicks(bins.map(row=>row.start),snapshot.chart?.grain==='hour'?'hour':'day');
    const axisLabels=new Map(axisTicks.map(tick=>[tick.index,tick.label]));
    const majorTicks=new Set([axisTicks[0]?.index,axisTicks[Math.floor((axisTicks.length-1)/2)]?.index,axisTicks.at(-1)?.index].filter(index=>index!==undefined));
    const points=bins.map((row,index)=>{
      const key=bounds(row.start,row.end)?.key,marker=series.markers.get(key),known=knownByFrame.get(key);
      const shown=known&&valid(known.kwh)?known.kwh:known&&valid(known.recorded_kwh)?known.recorded_kwh:row.kwh;
      return {row,index,marker,known,label:ui.pointLabel(row.start)||unknown(),current:series.common?marker?.current??null:marker?.current??shown,visualCurrent:marker?.current??shown};
    });
    const max=maximum(points.flatMap(p=>[p.visualCurrent,p.marker?.baseline]));
    const rangeMarkup=marker=>marker?marker.ranges.map(p=>`<span data-analysis-baseline-range>${esc(intervalText(p))}</span>`).join('<br>'):esc(unknown());
    const currentLabel=series.common?t('Current · common measurements','Bieżący · wspólne pomiary'):knownBins.length?t('Known source readings','Znane odczyty źródeł'):t('Current','Bieżący');
    const baselineLabel=series.mean?t('Baseline · mean of 7 days','Odniesienie · średnia z 7 dni'):t('Baseline','Odniesienie');
    const pointText=p=>`${p.label} · ${currentLabel}: ${quantity(p.current)} · ${baselineLabel}: ${quantity(p.marker?.baseline)} · ${t('Baseline interval','Przedział odniesienia')}: ${p.marker?p.marker.ranges.map(intervalText).join('; '):unknown()} · ${t('Whole household','Całe gospodarstwo')}: ${quantity(p.row.kwh)} · ${p.known?t('Known readings cost','Koszt znanych odczytów'):t('Household usage cost','Koszt zużycia gospodarstwa')}: ${money(p.known?.usage_cost??p.row.usage_cost,currency)}`;
    const hasZones=bins.some(zoneProof);
    const columnZones=new Map(points.map(point=>[point.index,options.section==='comparison'?null:columnZone(snapshot,point.row,point.visualCurrent)]));
    const colorKeys=new Map([...columnZones.values()].filter(Boolean).map(zone=>[zone.key,zone]));
    const zoneLegend=colorKeys.size?`<p data-analysis-chart-zones class="analysis-zone-legend">${[...colorKeys.values()].map(zone=>`<span><i class="analysis-flow-swatch" aria-hidden="true" style="background:${zone.color}"></i>${esc(zone.label)}</span>`).join('')}${[...columnZones.values()].some(zone=>!zone)?`<span>${esc(t('Other bars: zone unavailable or mixed','Pozostałe słupki: strefa nieznana lub mieszana'))}</span>`:''}</p>`:'';
    const rows=points.map(p=>[
      button('point',p.index,p.label,String(options.selected)===String(p.index)),
      `<span data-analysis-current-value>${esc(quantity(p.current))}</span>`,esc(money(p.known?.usage_cost??p.row.usage_cost,currency)),
      `<span data-analysis-baseline-value${p.marker?' data-analysis-marker aria-label="'+esc(pointText(p))+'"':''}>${esc(quantity(p.marker?.baseline))}</span>`,rangeMarkup(p.marker),
      ...(series.common?[`<span data-analysis-household-value>${esc(quantity(p.row.kwh))}</span>`]:[]),...(hasZones?[zonesMarkup(snapshot,p.row)]:[])
    ]);
    const selected=points.find(point=>String(point.index)===String(options.selected));
    const selection=selected?`<div data-analysis-point-detail><p role="status">${esc(pointText(selected))}</p>${selected.marker?`<p>${rangeMarkup(selected.marker)}</p>`:''}${zonesMarkup(snapshot,selected.row)}</div>`:'';
    const note=series.markers.size?`<p data-analysis-baseline="${series.reconciles?'ready':'partial'}">${esc(series.reconciles?t('Comparison covers the displayed intervals.','Porównanie obejmuje wyświetlone przedziały.'):t('Comparison is available for selected intervals only; it does not cover the whole period.','Porównanie obejmuje wybrane przedziały, ale nie cały okres.'))}</p>`:baselineNote();
    return `<section data-analysis-chart><div class="analysis-section-title"><h3>${esc(t('Consumption over time','Zużycie w czasie'))}</h3><div class="analysis-switch">${button('view','chart',t('Chart','Wykres'),options.view !== 'data')}${button('view','data',t('Data','Dane'),options.view === 'data')}</div></div>
      <p data-analysis-series-legend><span class="analysis-series-current">${esc(currentLabel)}</span> · <span class="analysis-series-baseline">${esc(baselineLabel)}</span>${series.common?' · '+esc(t('Selected amounts can differ from whole-household energy. Unmatched intervals retain household bars; their common comparison value is unavailable.','Wybrane ilości mogą różnić się od energii całego gospodarstwa. Bez dopasowania pozostaje słupek gospodarstwa; brak wartości wspólnego porównania.')):''}</p>
      ${knownBins.some(row=>row.complete===false&&(valid(row.kwh)||valid(row.recorded_kwh)))?`<p class="analysis-note">${esc(t('Hatched bars: known readings from incomplete intervals.','Kreskowane słupki: znane odczyty z niepełnych przedziałów.'))}</p>`:''}${zoneLegend}${options.view === 'data'?table(t('Measured intervals · usage cost without fixed fees','Przedziały pomiarowe · koszt zużycia bez opłat stałych'),[t('Period','Okres'),currentLabel+' kWh',t('Household usage cost','Koszt zużycia gospodarstwa'),baselineLabel+' kWh',t('Real baseline intervals','Rzeczywiste przedziały odniesienia'),...(series.common?[t('Whole household kWh','Całe gospodarstwo kWh')]:[]),...(hasZones?[t('Tariff zones in this interval','Strefy taryfy w przedziale')]:[])],rows,'','data-analysis-bin'):`<div class="analysis-chart-scroll"><div class="analysis-chart" style="--analysis-point-count:${Math.max(1,points.length)}" role="group" aria-label="${esc(t('Current and baseline consumption, select a point for values','Bieżące zużycie i odniesienie, wybierz punkt, aby odczytać wartości'))}">${points.map(p=>`<button type="button" class="analysis-point${p.visualCurrent==null?' analysis-missing':''}" data-analysis-action="point" data-analysis-value="${p.index}" aria-pressed="${String(options.selected)===String(p.index)}" aria-label="${esc(pointText(p))}"><span class="analysis-column analysis-series-current${p.known?.complete===false&&(valid(p.known?.kwh)||valid(p.known?.recorded_kwh))&&!p.marker?' analysis-known-partial':''}" aria-hidden="true" ${columnZones.get(p.index)?` data-analysis-column-zone="${esc(columnZones.get(p.index).key)}"`:''} style="height:${width(p.visualCurrent,max)*1.68}px${columnZones.get(p.index)?';background:'+columnZones.get(p.index).color:options.section==='comparison'?'':';background:var(--secondary-text-color,var(--hat-unmeasured, var(--_hat-unmeasured)))'}"></span>${p.marker?`<span data-analysis-marker class="analysis-baseline-line analysis-series-baseline" aria-label="${esc(pointText(p))}" style="bottom:${40+width(p.marker.baseline,max)*1.68}px"></span>`:''}<span class="analysis-point-label"${axisLabels.has(p.index)&&!majorTicks.has(p.index)?' data-analysis-axis-minor':''} aria-hidden="true">${esc(axisLabels.get(p.index)||'')}</span></button>`).join('')}</div></div>`}
      ${!points.length?`<p role="status">${esc(unknown())}</p>`:''}${selection}${note}<p class="analysis-note">${esc(t('Fixed fees apply once to the household period. Missing measurements are not zero.','Opłaty stałe dotyczą jednokrotnie całego okresu gospodarstwa. Brak pomiaru nie oznacza zera.'))}</p></section>`;
  };
  const groupsView = (snapshot,level,options={}) => {
    const groups=snapshot.groups, rows=rowsFor(groups,level);
    const max=maximum(rows.map(x=>x.row.kwh));
    const colors=new Map(Object.keys(groups?.[level] || {}).sort().map((id,index)=>[id,Math.min(index,4)]));
    const flow=flowMarkup(snapshot,rows,colors);
    const groupCurrency=typeof groups?.currency==='string'&&/^[A-Z]{3}$/.test(groups.currency)&&
      groups.currency===snapshot.totals?.currency&&['gross','net'].includes(groups.price_basis)&&groups.price_basis===snapshot.totals?.price_basis?groups.currency:null;
    const groupMoney=(value,brief=false)=>groupCurrency?(brief?briefMoney(value,groupCurrency):money(value,groupCurrency)):unknown();
    const details=table(t('Group measurements and usage costs','Pomiary grup i koszty zużycia'),[t('Group','Grupa'),'kWh',t('Usage cost','Koszt zużycia'),t('Coverage','Pokrycie')],rows.map(({label,row})=>[esc(label),esc(quantity(row.kwh)),esc(groupMoney(row.usage_cost)),esc(coverage(row.coverage))]))+
      `<p class="analysis-note">${esc(t('Assignments follow the current Home Assistant registry. No room and unmeasured energy are separate. Group costs exclude household fixed fees.','Przypisania pochodzą z aktualnego rejestru Home Assistant. Bez pokoju i Niezmierzone są osobnymi pozycjami. Koszty grup nie obejmują opłat stałych gospodarstwa.'))}</p>`;
    return `<section data-analysis-groups>${deviceCostNote(groups)}<h3>${esc(t('Energy flow — from and to','Przepływ energii — skąd i dokąd'))}</h3>${options.view==='data'?'':flow.markup}<div${options.view==='data'?'':' class="analysis-group-summary"'}><div><h4>${esc(flow.groupReady?t('Selected groups · share of household energy','Wybrane grupy · udział energii gospodarstwa'):t('Selected groups','Wybrane grupy'))}</h4>
      <ol class="analysis-ranking" data-analysis-ranking>${rows.map(({id,label,row})=>`<li data-analysis-rank-id="${esc(id)}" class="${id==='unmeasured'?'analysis-unmeasured':''}"><div><strong><i class="analysis-flow-swatch ${id==='unmeasured'?'analysis-hatched':'rank-'+(colors.get(id)??4)}" aria-hidden="true"></i>${esc(label)}</strong><span>${esc(options.view==='data'?quantity(row.kwh):briefEnergy(row.kwh))}${flow.groupReady?` · <span data-analysis-rank-share>${esc(options.view==='data'?percentage(shareGeometry(row.kwh,snapshot.totals?.kwh)):briefPercent(shareGeometry(row.kwh,snapshot.totals?.kwh)))}</span>`:''} · ${esc(groupMoney(row.usage_cost,options.view!=='data'))}</span></div><div class="analysis-track" aria-hidden="true"><span class="analysis-rank rank-${colors.get(id)??4}" style="width:${width(row.kwh,max)}%"></span></div></li>`).join('')}</ol>
      ${!rows.length?`<p>${esc(unknown())}</p>`:''}${options.view==='data'?'':`<details data-analysis-unmeasured-details><summary>${esc(t('Unmeasured energy explained','Co oznacza energia niezmierzona'))}</summary>`}<p class="analysis-note" data-analysis-unmeasured-explanation>${esc(groups?.energy_domain==='grid_import'?t('Unmeasured = grid import − measured devices. A device and the devices behind it are counted once. This is not the same as devices with no room. Fixed fees belong only to the household.','Niezmierzone = import z sieci − suma rozłącznych ilości zmierzonych urządzeń. Reszty urządzeń nadrzędnych i dzieci liczone są raz. To osobna pozycja od urządzeń bez pokoju. Opłaty stałe dotyczą tylko gospodarstwa.'):t('Unmeasured energy is separate from devices with no room. An import remainder is unavailable for this energy source.','Energia niezmierzona jest osobna od urządzeń bez pokoju. Dla tego źródła nie można podać reszty importu.'))}</p>
      ${options.view==='data'?'':'</details>'}</div>
      ${periodZonesMarkup(snapshot)}</div>
      ${options.view==='data'?details:`<details data-analysis-group-details><summary>${esc(t('Group measurements and costs','Pomiary i koszty grup'))}</summary>${details}</details>`}</section>`;
  };
  const costLabels = {energy_cost:t('Energy','Energia'),variable_cost:t('Variable distribution','Dystrybucja zmienna'),legacy_combined_cost:t('Usage (earlier tariff, one rate)','Koszt zużycia (wcześniejsza taryfa, jedna stawka)'),fixed_cost:t('Fixed fees for period','Opłaty stałe za okres'),total_cost:t('Total','Razem')};
  const feeLabels = {subscription:t('Subscription','Abonament'),capacity:t('Capacity','Opłata mocowa'),distribution:t('Fixed distribution','Dystrybucja stała'),other:t('Other','Pozostałe')};
  const weekdays = pl ? ['pon','wt','śr','czw','pt','sob','nd'] : ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const ruleText = rule => [
    rule.weekdays ? rule.weekdays.map(day=>weekdays[(day+6)%7] || unknown()).join(', ') : t('Every day','Codziennie'),
    ...(rule.dates || []).map(value=>date(value)), rule.season ? `${date('2000-'+rule.season.from,true)} – ${date('2000-'+rule.season.to,true)}` : '',
    (rule.intervals || []).map(interval=>`${interval.from}–${interval.to}`).join(', '),
    rule.priority == null ? '' : `${t('priority','priorytet')} ${number(rule.priority)}`
  ].filter(Boolean).join(' · ');
  const zoneTitle = (zone, profile={}) => {
    const label = zone?.label || t('Unnamed zone','Strefa bez nazwy');
    if (String(label).toLowerCase() !== 'flat') return label;
    const allDay = Array.isArray(profile.zones) && profile.zones.length === 1 &&
      profile.defaultZone === zone.id && !(profile.rules || []).length && !(profile.exceptions || []).length;
    return allDay ? t('All-day','Całodobowa') : t('Standard zone','Strefa standardowa');
  };
  const proofZoneTitle = (zone, snapshot) => {
    if (typeof zone?.label === 'string' && zone.label.toLowerCase() === 'flat') {
      const rate = (snapshot?.rates || []).find(row=>row.version_id === zone.version_id);
      return zoneTitle({id:zone.zone_id,label:zone.label}, rate?.profile || {});
    }
    return zone?.label || t('Unnamed tariff zone','Strefa taryfy bez nazwy');
  };
  const ratesView = (snapshot,options={}) => {
    const total=snapshot.coverage?.complete!==true&&snapshot.known_totals&&typeof snapshot.known_totals==='object'?snapshot.known_totals:(snapshot.totals || {}), groups=snapshot.groups || {}, data=options.view==='data';
    const summaryMoney=(value,currency,signed=false)=>data?money(value,currency,signed):briefMoney(value,currency,signed);
    const summaryRate=(value,currency)=>data?money(value,currency):briefRate(value,currency);
    const summaryEnergy=value=>data?quantity(value):briefEnergy(value);
    if (nativeFacts(snapshot)) return `<section class="analysis-rate76" data-analysis-rates><h3>${esc(t('Rates and costs','Stawki i koszty'))}</h3>${nativeDetails(snapshot)}</section>`;
    const currencyKnown=typeof total.currency==='string'&&/^[A-Z]{3}$/.test(total.currency)&&['gross','net'].includes(total.price_basis);
    const positive=value=>valid(value)&&compare(value,'0')>=0;
    const componentKeys=['energy_cost','variable_cost','legacy_combined_cost','fixed_cost'];
    // Only geometry uses Number. Amounts, rates, deltas and monthly fees remain
    // producer values passed directly to the shared formatter, never added here.
    const costReady=currencyKnown&&total.measurement_complete===true&&total.pricing_complete===true&&total.components_complete===true&&
      positive(total.total_cost)&&componentKeys.every(key=>positive(total[key])&&compare(total[key],total.total_cost)<=0);
    const componentLegend=componentKeys.map(key=>`<li><span class="analysis-rate76-swatch analysis-rate76-${key}" aria-hidden="true"></span><span>${esc(costLabels[key])}: <strong>${esc(summaryMoney(total[key],total.currency))}</strong></span></li>`).join('');
    const costGraphic=!data&&costReady?`<div class="analysis-rate76-track" aria-hidden="true">${componentKeys.map(key=>`<span class="analysis-rate76-${key}" data-analysis-rate76-bar style="width:${width(total[key],Number(total.total_cost))}%" title="${esc(costLabels[key]+': '+summaryMoney(total[key],total.currency))}"></span>`).join('')}</div>`:'';
    const visibleRates=(snapshot.rates || []).map(rate=>{
      const profile=rate.profile || {},zones=profile.zones || [],legacy=rate.rate_semantics==='legacy_combined';
      // Optional rates78 producer contract. Reject the whole projection on any
      // duplicate/foreign/missing zone or non-Decimal value; never synthesize it.
      const combined=rate.zone_usage_rates,zoneIds=zones.map(zone=>zone.id);
      const combinedValid=Array.isArray(combined)&&combined.length===zones.length&&new Set(zoneIds).size===zones.length&&zoneIds.every(id=>typeof id==='string'&&id.length>0)&&
        typeof rate.currency==='string'&&/^[A-Z]{3}$/.test(rate.currency)&&['gross','net'].includes(rate.price_basis)&&
        combined.every(row=>row&&typeof row.zone_id==='string'&&zoneIds.includes(row.zone_id)&&(row.usage_rate===null||typeof row.usage_rate==='string'&&valid(row.usage_rate)))&&
        new Set(combined.map(row=>row.zone_id)).size===zones.length;
      const combinedRates=new Map(combinedValid?combined.map(row=>[row.zone_id,row.usage_rate]):[]);
      const clock=profile.clock?.mode==='fixed'?t('Fixed time, no summer time','Stały czas, bez czasu letniego')+': '+quantity(profile.clock.offsetMinutes,'min',true):profile.clock?.mode==='civil'?t('Local time of the tariff','Czas lokalny taryfy'):unknown();
      const monthly=Object.entries(feeLabels).filter(([key])=>Object.hasOwn(rate.fixed_monthly || {},key)).map(([key,label])=>`<li>${esc(label)}: <strong>${esc(summaryMoney(rate.fixed_monthly[key],rate.currency))}</strong> / ${esc(t('month','miesiąc'))}</li>`);
      if(rate.legacy_combined_monthly!=null)monthly.push(`<li>${esc(t('Monthly fee (earlier tariff, one amount)','Opłata miesięczna (wcześniejsza taryfa, jedna kwota)'))}: <strong>${esc(summaryMoney(rate.legacy_combined_monthly,rate.currency))}</strong> / ${esc(t('month','miesiąc'))}</li>`);
      const dynamic=(profile.dynamic?.intervals || []).map(row=>[esc(`${dateTime(row.from)} – ${dateTime(row.to)}`),esc(summaryRate(row.energyRate,rate.currency)),esc(summaryRate(row.variableRate,rate.currency))]);
      return `<article class="analysis-rate76-card" data-analysis-rate76-version="${esc(rate.version_id)}"><h4>${esc(t('Rates effective from','Stawki obowiązujące od'))} ${esc(date(rate.valid_from))}${rate.valid_to?' – '+esc(date(rate.valid_to)):''}</h4>
        <p class="analysis-rate76-meta">${esc(rate.currency || unknown())} · ${esc(basis(rate.price_basis))} · ${esc(profile.timezone || unknown())} · ${esc(clock)}</p>
        <ul class="analysis-rate76-rate-list">${zones.map(zone=>{
          const rules=[...(profile.rules || []).filter(rule=>rule.zone===zone.id).map(rule=>ruleText(rule)),...(profile.exceptions || []).filter(rule=>rule.zone===zone.id).map(rule=>t('Exception','Wyjątek')+': '+ruleText(rule))];
          if(zone.id===profile.defaultZone)rules.push(zones.length===1 && !(profile.rules || []).length && !(profile.exceptions || []).length ? t('All day','Całą dobę') : t('Default outside matching rules','Domyślna poza pasującymi regułami'));
          return `<li><strong>${esc(zoneTitle(zone, profile))}</strong><div class="analysis-rate76-schedule">${rules.length?rules.map(rule=>`<p>${esc(rule)}</p>`).join(''):esc(unknown())}</div><dl class="analysis-rate76-rate-values"><div><dt>${esc(legacy?t('Combined usage / kWh','Łączna stawka zużycia / kWh'):t('Energy / kWh','Energia / kWh'))}</dt><dd>${esc(summaryRate(zone.energyRate,rate.currency))}</dd></div><div><dt>${esc(t('Distribution / kWh','Dystrybucja / kWh'))}</dt><dd>${esc(legacy?unknown():summaryRate(zone.variableRate,rate.currency))}</dd></div><div><dt>${esc(t('Total / kWh','Razem / kWh'))}</dt><dd data-analysis-rate76-total="${esc(zone.id)}">${esc(summaryRate(combinedRates.get(zone.id),rate.currency))}</dd></div></dl></li>`;
        }).join('')}</ul>
        ${!zones.length?`<p>${esc(unknown())}</p>`:''}
        ${dynamic.length?table(t('Dynamic rate intervals','Przedziały stawek dynamicznych'),[t('Period','Okres'),t('Energy / kWh','Energia / kWh'),t('Distribution / kWh','Dystrybucja / kWh')],dynamic,'class="analysis-rate76-table"'):''}
        <p class="analysis-rate76-meta">${esc(t('Monthly fees · for information, already counted in the period','Opłaty miesięczne · informacyjnie, już policzone w okresie'))}</p><ul class="analysis-rate76-monthly">${monthly.join('') || `<li>${esc(unknown())}</li>`}</ul></article>`;
    }).join('');
    const versions=(snapshot.rates || []).map(rate=>{
      const profile=rate.profile || {},zones=profile.zones || [],label=id=>zones.find(zone=>zone.id===id)?.label || t('Unnamed zone','Strefa bez nazwy');
      const rateRows=zones.map(zone=>[esc(zoneTitle(zone, profile)),esc(money(zone.energyRate,rate.currency)),esc(rate.rate_semantics === 'legacy_combined' ? unknown() : money(zone.variableRate,rate.currency)),esc(zone.id === profile.defaultZone ? t('Default outside matching rules','Domyślna poza pasującymi regułami') : '')]);
      const ruleRows=[...(profile.rules || []).map(rule=>[esc(t('Rule','Reguła')),esc(label(rule.zone)),esc(ruleText(rule))]),...(profile.exceptions || []).map(rule=>[esc(t('Exception','Wyjątek')),esc(label(rule.zone)),esc(ruleText(rule))])];
      const dynamic=(profile.dynamic?.intervals || []).map(row=>[esc(`${dateTime(row.from)} – ${dateTime(row.to)}`),esc(money(row.energyRate,rate.currency)),esc(money(row.variableRate,rate.currency))]);
      const fees=Object.entries(feeLabels).filter(([key])=>Object.hasOwn(rate.fixed_monthly || {},key)).map(([key,label])=>[esc(label),`<span data-analysis-monthly="${key}">${esc(money(rate.fixed_monthly[key],rate.currency))}</span>`]);
      if (rate.legacy_combined_monthly != null) fees.push([esc(t('Monthly fee (earlier tariff, one amount)','Opłata miesięczna (wcześniejsza taryfa, jedna kwota)')),esc(money(rate.legacy_combined_monthly,rate.currency))]);
      return `<section class="analysis-rate-version"><h4>${esc(t('Rates effective from','Stawki obowiązujące od'))} ${esc(date(rate.valid_from))}${rate.valid_to ? ' – '+esc(date(rate.valid_to)) : ''}</h4><p>${esc(rate.currency || unknown())} · ${esc(basis(rate.price_basis))} · ${esc(profile.timezone || unknown())} · ${esc(profile.clock?.mode === 'fixed' ? t('Fixed time, no summer time','Stały czas, bez czasu letniego')+': '+quantity(profile.clock.offsetMinutes,'min',true) : profile.clock?.mode === 'civil' ? t('Local time of the tariff','Czas lokalny taryfy') : unknown())}</p>
        ${table(t('Tariff rates per kWh','Stawki taryfy za kWh'),[t('Zone','Strefa'),rate.rate_semantics === 'legacy_combined' ? t('Combined usage / kWh','Łączna stawka zużycia / kWh') : t('Energy / kWh','Energia / kWh'),t('Distribution / kWh','Dystrybucja / kWh'),t('Application','Stosowanie')],rateRows)}
        ${ruleRows.length ? table(t('Schedules and exceptions','Godziny i wyjątki'),[t('Type','Rodzaj'),t('Zone','Strefa'),t('Calendar rules','Reguły kalendarza')],ruleRows) : ''}
        ${dynamic.length ? table(t('Dynamic rate intervals','Przedziały stawek dynamicznych'),[t('Period','Okres'),t('Energy / kWh','Energia / kWh'),t('Distribution / kWh','Dystrybucja / kWh')],dynamic) : ''}
        ${table(t('Monthly fees · for information, already counted in the period','Opłaty miesięczne · informacyjnie, już policzone w okresie'),[t('Component','Składnik'),t('Amount / month','Kwota / miesiąc')],fees)}
        <details><summary>${esc(t('Where the rates come from','Skąd pochodzą stawki'))}</summary><p>${esc(rate.provenance || unknown())}</p><p>UTC / ${esc(t('valid in the source','ważność w źródle'))}: ${esc(rate.valid_from)} – ${esc(rate.valid_to)}</p></details></section>`;
    }).join('');
    const proof=periodZoneProof(snapshot,periodWindow(snapshot));
    const zoneReady=proof?.status==='ready'&&currencyKnown&&positive(total.usage_cost)&&proof.zones.every(zone=>zone.complete&&positive(zone.usage_cost)&&compare(zone.usage_cost,total.usage_cost)<=0);
    const zoneDetails=proof?zoneEntries(snapshot,snapshot.period_summary,{period:true}):null;
    const zoneGraphic=!data&&zoneReady?`<div class="analysis-rate76-track" aria-hidden="true">${proof.zones.map(zone=>`<span data-analysis-rate76-bar style="background:${zoneColor(zone.version_id,zone.zone_id,snapshot)};width:${width(zone.usage_cost,Number(total.usage_cost))}%" title="${esc(proofZoneTitle(zone,snapshot)+': '+summaryMoney(zone.usage_cost,proof.currency))}"></span>`).join('')}</div>`:'';
    const zoneRows=proof?.zones.map(zone=>{
      const rate=(snapshot.rates || []).find(row=>row.version_id===zone.version_id),complete=proof.status==='ready'&&zone.complete;
      const known=[[t('Known energy cost','Znany koszt energii'),'energy_cost'],[t('Known distribution cost','Znany koszt dystrybucji'),'variable_cost'],[t('Known usage cost (earlier tariff)','Znany koszt zużycia (wcześniejsza taryfa)'),'legacy_combined_cost']].map(([label,key])=>`${label}: ${summaryMoney(zone.known_costs[key],proof.currency)}`).join(' · ');
      return `<li data-analysis-rate76-zone="${esc(zone.version_id+'|'+zone.zone_id)}"><span class="analysis-rate76-swatch" style="background:${zoneColor(zone.version_id,zone.zone_id,snapshot)}" aria-hidden="true"></span><div><strong>${esc(proofZoneTitle(zone,snapshot))}</strong><span class="analysis-rate76-meta"> · ${esc(t('Rates from','Stawki od'))} ${esc(rate?date(rate.valid_from):unknown())}</span><p>${esc(complete?summaryEnergy(zone.kwh):t('Recorded','Zarejestrowano')+': '+summaryEnergy(zone.recorded_kwh))} · <strong>${esc(summaryMoney(complete?zone.usage_cost:null,proof.currency))}</strong></p>${!complete?`<p class="analysis-rate76-meta">${esc(known)}</p>`:''}</div></li>`;
    }).join('') || '';
    const level=['areas','floors','devices'].includes(options.level)?options.level:'areas';
    const groupRows=rowsFor(groups,level).sort((a,b)=>valid(a.row.usage_cost)&&valid(b.row.usage_cost)?compare(b.row.usage_cost,a.row.usage_cost):valid(a.row.usage_cost)?-1:valid(b.row.usage_cost)?1:0);
    const groupCurrency=currencyKnown&&groups.currency===total.currency&&groups.price_basis===total.price_basis;
    const groupMax=maximum(groupRows.filter(({row})=>positive(row.usage_cost)).map(({row})=>row.usage_cost));
    const groupTitle=level==='devices'?t('Cost by device','Koszt według urządzeń'):level==='floors'?t('Cost by floor','Koszt według pięter'):t('Cost by room','Koszt według pokoi');
    const ranked=groupRows.map(({id,label,row})=>`<li data-analysis-rate76-group="${esc(id)}"${id==='unmeasured'?' class="analysis-rate76-unmeasured"':''}><div class="analysis-rate76-rank-value"><strong>${esc(label)}</strong><strong>${esc(summaryMoney(row.usage_cost,groups.currency))}</strong></div>${!data&&groupCurrency&&row.measurement_complete===true&&positive(row.usage_cost)?`<div class="analysis-rate76-track" aria-hidden="true"><span data-analysis-rate76-bar style="background:${zoneColor('group-'+level,id)};width:${width(row.usage_cost,groupMax)}%"></span></div>`:''}<p class="analysis-rate76-meta">${esc(data?quantity(row.kwh):briefEnergy(row.kwh))} · ${esc(coverage(row.coverage))}</p></li>`).join('');
    const groupValues=table(t('Group measurements and usage costs','Pomiary grup i koszty zużycia'),[t('Group','Grupa'),'kWh',t('Usage cost','Koszt zużycia')],groupRows.map(({label,row})=>[esc(label),esc(quantity(row.kwh)),esc(money(row.usage_cost,groups.currency))]));
    const alternativeRows=(snapshot.alternatives || []).filter(row=>row.tariff_id!==snapshot.active_tariff_id);
    const comparable=row=>row.comparable===true&&currencyKnown&&row.currency===total.currency&&row.price_basis===total.price_basis;
    const alternatives=alternativeRows.map(row=>[esc(row.tariff_name || t('Unnamed tariff','Taryfa bez nazwy')),esc(quantity(row.kwh)),esc(money(row.total_cost,row.currency)),esc(comparable(row)?money(row.delta_cost,row.currency,true):unknown())]);
    const costTable=table(t('Household cost for selected period','Koszt gospodarstwa za wybrany okres'),[t('Component','Składnik'),t('Cost','Koszt')],Object.entries(costLabels).map(([key,label])=>[esc(label),esc(money(total[key],total.currency))]),'data-analysis-cost-components class="analysis-rate76-table"');
    return `<section class="analysis-rate76" data-analysis-rates><div class="analysis-rate76-heading"><h3>${esc(t('Rates and costs','Stawki i koszty'))}</h3><div class="analysis-switch">${button('view','chart',t('Chart','Wykres'),!data)}${button('view','data',t('Data','Dane'),data)}</div></div>
      <div class="analysis-rate76-current" data-analysis-rate76-current>${visibleRates || `<p>${esc(unknown())}</p>`}</div>
      <div class="analysis-rate76-layout"><div><section class="analysis-rate76-card" data-analysis-rate76-cost><h4>${esc(total===snapshot.known_totals?t('Known readings cost','Koszt znanych odczytów'):t('Household cost for selected period','Koszt gospodarstwa za wybrany okres'))}</h4><p><strong>${esc(summaryMoney(total===snapshot.known_totals?total.usage_cost:total.total_cost,total.currency))}</strong> · ${esc(t('Effective price','Cena efektywna'))}: ${esc(summaryRate(total.effective_price,total.currency))}${valid(total.effective_price)?'/kWh':''}</p>${total===snapshot.known_totals?`<p>${esc(t('Fixed charges','Opłaty stałe'))}: <strong>${esc(summaryMoney(total.fixed_cost,total.currency))}</strong></p>${valid(total.total_cost)?`<p>${esc(t('Known readings plus fixed charges','Znane odczyty z opłatami stałymi'))}: <strong>${esc(summaryMoney(total.total_cost,total.currency))}</strong></p>`:''}`:''}
        ${costGraphic}<ul class="analysis-rate76-legend">${componentLegend}</ul>
        ${!costReady?`<p class="analysis-rate76-meta">${esc(t('A complete positive cost breakdown is unavailable. Available amounts retain their signs.','Pełne dodatnie rozbicie kosztu jest niedostępne. Dostępne kwoty zachowują swój znak.'))}</p>`:compare(total.total_cost,'0')===0?`<p class="analysis-rate76-meta">${esc(t('Zero cost','Koszt zerowy'))}</p>`:''}
        ${data?costTable:`<details class="analysis-rate76-history"><summary>${esc(t('Exact cost components','Dokładne składniki kosztu'))}</summary>${costTable}</details>`}
        ${snapshot.fees?.components?`<details class="analysis-rate76-history" data-analysis-fee-details><summary>${esc(t('Fixed fee components for period','Składniki opłat stałych za okres'))}</summary>${table(t('Fixed fee components for period','Składniki opłat stałych za okres'),[t('Component','Składnik'),t('Cost','Koszt')],Object.entries(snapshot.fees.components).map(([key,value])=>[esc(feeLabels[key]||t('Fee (earlier tariff, one amount)','Opłata (wcześniejsza taryfa, jedna kwota)')),esc(money(value,total.currency))]))}</details>`:''}</section>
      <section class="analysis-rate76-card" data-analysis-rate76-zones><h4>${esc(t('Cost by tariff zone','Koszt według stref taryfy'))}</h4><p class="analysis-rate76-meta">${esc(t('Whole selected period · usage cost without fixed fees','Cały wybrany okres · koszt zużycia bez opłat stałych'))}</p>${zoneGraphic}
        ${proof?`<ul class="analysis-rate76-zone-list">${zoneRows}</ul>${proof.status!=='ready'?`<p class="analysis-rate76-meta">${esc(proof.status==='partial'?t('Incomplete period · recorded energy and known costs only','Niepełny okres · tylko zarejestrowana energia i znane koszty'):t('No tariff cost data for this period','Brak kosztów taryfy za ten okres'))}</p>`:''}`:`<p>${esc(t('No data: zone costs for the whole period are unavailable.','Brak danych: brak zgodnych kosztów stref za cały okres.'))}</p>`}
        ${zoneDetails?`<details class="analysis-rate76-history"><summary>${esc(t('Zone coverage and sources','Pokrycie i źródła stref'))}</summary><p>${esc(zoneDetails.note)}</p><ul>${zoneDetails.entries.map(entry=>`<li>${esc(entry.text)}</li>`).join('')}</ul></details>`:''}</section></div>
      <section class="analysis-rate76-card" data-analysis-rate76-groups>${deviceCostNote(groups)}<h4>${esc(groupTitle)}</h4><p class="analysis-rate76-meta">${esc(groups.currency || unknown())} · ${esc(basis(groups.price_basis))}</p><ol class="analysis-rate76-rank-list">${ranked}</ol>${data?'':`<details data-analysis-rate76-group-values><summary>${esc(t('Group measurements and costs','Pomiary i koszty grup'))}</summary>${groupValues}</details>`}${!groupRows.length?`<p>${esc(unknown())}</p>`:''}<p class="analysis-rate76-meta">${esc(t('Group costs exclude household fixed fees. No room and unmeasured energy are separate. Bars rank known nonnegative costs in the same currency and basis.','Koszty grup nie obejmują opłat stałych gospodarstwa. Bez pokoju i Niezmierzone to osobne pozycje. Paski porównują znane nieujemne koszty w tej samej walucie i podstawie.'))}</p></section></div>
      <section><h4>${esc(t('The same measured energy in other tariffs · your tariff does not change','Ta sama zmierzona energia w innych taryfach · Twoja taryfa się nie zmienia'))}</h4><div class="analysis-rate76-alternatives">${alternativeRows.map(row=>`<article class="analysis-rate76-card" data-analysis-rate76-alternative><strong>${esc(row.tariff_name || t('Unnamed tariff','Taryfa bez nazwy'))}</strong><p>${esc(summaryEnergy(row.kwh))} · <strong>${esc(summaryMoney(row.total_cost,row.currency))}</strong> · ${esc(basis(row.price_basis))}</p><p>${esc(comparable(row)?t('Difference','Różnica')+': '+summaryMoney(row.delta_cost,row.currency,true):t('No comparable difference','Brak porównywalnej różnicy'))}</p><p class="analysis-rate76-meta">${esc(t('The same measured energy · your tariff does not change','Ta sama zmierzona energia · Twoja taryfa się nie zmienia'))}</p></article>`).join('') || `<p>${esc(t('No alternative tariff comparison available','Brak porównania alternatywnej taryfy'))}</p>`}</div>
      ${alternativeRows.length?`<details class="analysis-rate76-history"><summary>${esc(t('Alternative tariff values','Wartości alternatywnych taryf'))}</summary>${table(t('The same measured energy in other tariffs · your tariff does not change','Ta sama zmierzona energia w innych taryfach · Twoja taryfa się nie zmienia'),[t('Tariff','Taryfa'),'kWh',t('Total cost','Koszt całkowity'),t('Difference','Różnica')],alternatives)}</details>`:''}</section>
      <details class="analysis-rate76-history" data-analysis-rate-history><summary>${esc(t('Rates, schedules and history','Stawki, godziny i historia'))}</summary>${versions || `<p>${esc(unknown())}</p>`}</details>
      <p class="analysis-rate76-meta">${esc(t('Fixed fees apply once to the household period. Alternatives use the same measurements.','Opłaty stałe dotyczą jednokrotnie całego okresu gospodarstwa. Alternatywy korzystają z tych samych pomiarów.'))}</p></section>`;
  };
  const comparisonView = (snapshot,options,kind) => {
    const comparison=snapshot.comparisons?.[kind] || {}, ready=comparison.status === 'ready', costs=comparison.costs || {}, currency=costs.current?.currency || snapshot.totals?.currency, baselineCurrency=costs.baseline?.currency;
    const groups=comparison.groups || {}, rows=rowsFor(groups,options.level,snapshot.groups), max=maximum(rows.map(({row})=>row.delta_kwh));
    const signedValue=row=>row.status === 'ready' ? quantity(row.delta_kwh,'kWh',true) : unknown();
    return `<section><h3>${esc(t('Period comparison','Porównanie okresów'))}</h3><p>${esc(comparisons[kind])} · ${esc(ready ? comparison.comparison_scope === 'common_measurements' ? t('Common measurements only','Tylko wspólne pomiary') : t('Calendar totals','Sumy kalendarzowe') : unknown())}</p>
      ${chart(snapshot,options)}
      ${table(t('Household comparison','Porównanie gospodarstwa'),[t('Measurement','Pomiar'),t('Current','Bieżący'),t('Baseline','Odniesienie'),t('Difference','Różnica')],[
        [esc(t('Energy','Energia')),esc(quantity(comparison.current_kwh)),esc(quantity(comparison.baseline_kwh)),esc(ready ? quantity(comparison.delta_kwh,'kWh',true) : unknown())],
        [esc(t('Percentage change','Zmiana procentowa')),'','',esc(ready ? quantity(comparison.percent,'%',true) : unknown())],
        [esc(t('Usage cost without fixed fees','Koszt zużycia bez opłat stałych')),esc(money(costs.current?.usage_cost,currency)),esc(money(costs.baseline?.usage_cost,baselineCurrency)),esc(costs.status === 'ready' ? money(costs.delta_cost,currency,true) : unknown())],
        [esc(t('Household total cost','Całkowity koszt gospodarstwa')),esc(money(costs.current?.total_cost,currency)),esc(money(costs.baseline?.total_cost,baselineCurrency)),esc(costs.status === 'ready' ? money(costs.delta_total_cost,currency,true) : unknown())],
        [esc(t('Coverage','Pokrycie')),esc(coverage(comparison.coverage?.current)),esc(comparison.coverage?.baseline != null ? coverage(comparison.coverage.baseline) : (comparison.coverage?.baselines || []).map(coverage).join(' · ') || unknown()),'']
      ])}
      ${(comparison.baseline_periods||[]).length?`${options.view==='data'?'':`<details data-analysis-baseline-period-details><summary>${esc(t('Comparison dates','Daty porównania'))}</summary>`}${(comparison.baseline_periods||[]).map(period=>`<p>${esc(t('Baseline period','Okres odniesienia'))}: ${esc(range(period))}</p>`).join('')}${options.view==='data'?'':'</details>'}`:''}
      <section data-analysis-comparison-groups><h4>${esc(t('Change by group','Zmiana według grup'))}</h4>
      ${options.view === 'data' ? '' : `<ul class="analysis-deltas">${rows.map(({id,label,row})=>`<li class="${id === 'unmeasured' ? 'analysis-unmeasured' : ''}"><div>${esc(label)} <strong>${esc(signedValue(row))}</strong></div><div class="analysis-delta-track" aria-hidden="true"><span class="${String(row.delta_kwh).startsWith('-') ? 'analysis-decrease' : 'analysis-increase'}" style="width:${width(row.status === 'ready' ? row.delta_kwh : null,max)/2}%"></span></div></li>`).join('')}</ul>`}
      ${options.view==='data'?'':`<details data-analysis-comparison-details><summary>${esc(t('Group comparison values','Wartości porównania grup'))}</summary>`}${table(t('Group comparison · differences','Porównanie grup · różnice'),[t('Group','Grupa'),t('Energy difference','Różnica energii'),t('Usage cost difference','Różnica kosztu zużycia'),t('Change','Zmiana'),t('Current coverage','Pokrycie bieżące'),t('Baseline coverage','Pokrycie odniesienia')],rows.map(({label,row})=>[esc(label),esc(signedValue(row)),esc(row.status === 'ready' ? money(row.delta_usage_cost,groups.currency,true) : unknown()),esc(row.status === 'ready' ? quantity(row.percent,'%',true) : unknown()),esc(coverage(row.coverage?.current)),esc(row.coverage?.baseline != null ? coverage(row.coverage.baseline) : (row.coverage?.baselines || []).map(coverage).join(' · ') || unknown())]))}
      <p class="analysis-note">${esc(t('Groups can have readings for other hours than the whole household. An unknown difference is not zero.','Grupy mogą mieć odczyty z innych godzin niż całe gospodarstwo. Nieznana różnica nie oznacza zera.'))}</p>${options.view==='data'?'':'</details>'}</section></section>`;
  };
  const markup = (snapshot, options = {}) => {
    const section=['overview','rates','comparison'].includes(options.section) ? options.section : 'overview';
    const level=['areas','floors','devices'].includes(options.level) ? options.level : 'areas';
    options={...options,level};
    if (!snapshot || snapshot.schema !== 2) return `<div class="energy-analysis-v53"><p role="status">${esc(unknown())}</p></div>`;
    const period=snapshot.period || {},allowed=period.kind === 'day' ? ['previous','same_weekday','mean7'] : ['previous','year_ago'];
    const requested=options.comparison || snapshot.context?.comparison_kind,kind=allowed.includes(requested) ? requested : 'previous';
    const anchor=/^\d{4}-\d{2}-\d{2}$/.test(options.anchor || '') ? options.anchor : /^\d{4}-\d{2}-\d{2}$/.test(snapshot.context?.period_anchor || '') ? snapshot.context.period_anchor : '';
    const filters=`<div class="analysis-controls" data-analysis-filters>
      ${select('level',t('Group by','Grupuj według'),[['areas',t('Rooms','Pokoje')],...(snapshot.groups?.floor_supported===true?[['floors',t('Floors','Piętra')]]:[]),['devices',t('Devices','Urządzenia')]],level)}
      <details data-analysis-calendar-options><summary>${esc(t('Date and comparison','Data i porównanie'))}</summary><div class="analysis-calendar-fields">
      <label>${esc(t('Calendar date','Data kalendarzowa'))}<input type="date" data-analysis-action="anchor" data-analysis-value="${esc(anchor)}" value="${esc(anchor)}"></label>
      ${select('comparison',t('Compare with','Porównaj z'),allowed.map(key=>[key,comparisons[key]]),kind)}</div></details></div>`;
    return `<div class="energy-analysis-v53"><div class="analysis-period-controls"><div class="analysis-switch" role="group" aria-label="${esc(t('Period','Okres'))}">${periods.map(([value,label])=>button('period',value,label,period.kind===value)).join('')}</div><p class="analysis-period">${esc(range(period))} · ${esc(ui.timeZone)} · ${esc(coverage(snapshot.coverage))}</p></div>
      ${section==='overview'?tiles(snapshot,true,options.view==='data')+nativeDetails(snapshot):''}${section==='rates'?filters+ratesView(snapshot,options):section==='comparison'?comparisonView(snapshot,options,kind)+filters:chart(snapshot,options)+filters+groupsView(snapshot,level,options)}
      <details data-analysis-source-details><summary>${esc(t('Source and time details','Źródło i szczegóły czasu'))}</summary><p>${esc(t('Measurement calendar','Kalendarz pomiarów'))}: ${esc(period.timezone||unknown())}</p><p>UTC: ${esc(period.start)} – ${esc(period.end)}</p></details></div>`;
  };
  const styles = () => `

.energy-analysis-v53 .analysis-rate76{font-size:14px;line-height:20px;min-width:0;--analysis-rate76-energy:var(--hat-s1, var(--_hat-s1));--analysis-rate76-distribution:var(--hat-d2, var(--_hat-d2));--analysis-rate76-fixed:var(--hat-text-2, var(--_hat-text-2));--analysis-rate76-legacy:var(--hat-s3, var(--_hat-s3))}
.energy-analysis-v53 .analysis-rate76-meta{font-size:12px;color:var(--hat-text-2, var(--_hat-text-2));overflow-wrap:break-word}
.energy-analysis-v53 .analysis-rate76-heading{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}
.energy-analysis-v53 .analysis-rate76-card{min-width:0;border:1px solid var(--hat-border, var(--_hat-border));border-radius:var(--hat-radius, var(--_hat-radius));background:var(--hat-card, var(--_hat-card));padding:12px;overflow-wrap:break-word}
.energy-analysis-v53 .analysis-rate76-card h4{margin-top:0}
.energy-analysis-v53 .analysis-rate76-current{display:grid;gap:12px}
.energy-analysis-v53 .analysis-rate76-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;align-items:start}
.energy-analysis-v53 .analysis-rate76-layout>div{min-width:0}
.energy-analysis-v53 .analysis-rate76-rate-list,.energy-analysis-v53 .analysis-rate76-monthly,.energy-analysis-v53 .analysis-rate76-legend,.energy-analysis-v53 .analysis-rate76-zone-list,.energy-analysis-v53 .analysis-rate76-rank-list{list-style:none;padding:0;margin:8px 0}
.energy-analysis-v53 .analysis-rate76-rate-list>li{display:grid;grid-template-columns:minmax(80px,.6fr) minmax(0,1.2fr) minmax(0,1.2fr);gap:12px;align-items:start;padding:12px 0;border-top:1px solid var(--hat-border, var(--_hat-border))}
.energy-analysis-v53 .analysis-rate76-schedule p{margin:0 0 4px}
.energy-analysis-v53 .analysis-rate76-rate-values{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:0;font-variant-numeric:tabular-nums}
.energy-analysis-v53 .analysis-rate76-rate-values dt{font-size:12px;color:var(--hat-text-2, var(--_hat-text-2))}
.energy-analysis-v53 .analysis-rate76-rate-values dd{font-weight:600;margin:4px 0 0}
.energy-analysis-v53 .analysis-rate76-monthly{display:flex;flex-wrap:wrap;gap:8px 16px}
.energy-analysis-v53 .analysis-rate76-track{display:flex;height:14px;min-width:0;max-width:100%;background:var(--hat-chip, var(--_hat-chip));border-radius:4px;overflow:hidden;margin:10px 0}
.energy-analysis-v53 .analysis-rate76-track>span{display:block;min-width:0;height:100%;flex-shrink:0}
.energy-analysis-v53 .analysis-rate76-energy_cost{background:var(--analysis-rate76-energy)}
.energy-analysis-v53 .analysis-rate76-variable_cost{background:var(--analysis-rate76-distribution)}
.energy-analysis-v53 .analysis-rate76-fixed_cost{background:var(--analysis-rate76-fixed)}
.energy-analysis-v53 .analysis-rate76-legacy_combined_cost{background:var(--analysis-rate76-legacy)}
.energy-analysis-v53 .analysis-rate76-legend{display:flex;flex-wrap:wrap;gap:8px 16px}
.energy-analysis-v53 .analysis-rate76-legend>li,.energy-analysis-v53 .analysis-rate76-zone-list>li{display:flex;align-items:baseline;gap:6px;min-width:0}
.energy-analysis-v53 .analysis-rate76-zone-list>li{padding:8px 0;border-bottom:1px solid var(--hat-border, var(--_hat-border))}
.energy-analysis-v53 .analysis-rate76-swatch{display:inline-block;width:10px;height:10px;flex:0 0 10px;border-radius:2px}
.energy-analysis-v53 .analysis-rate76-rank-list>li{padding:12px 0;border-bottom:1px solid var(--hat-border, var(--_hat-border))}
.energy-analysis-v53 .analysis-rate76-rank-value{display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px 12px;font-variant-numeric:tabular-nums}
.energy-analysis-v53 .analysis-rate76-unmeasured .analysis-rate76-track>span{background:repeating-linear-gradient(135deg,transparent,transparent 3px,var(--hat-unmeasured, var(--_hat-unmeasured)) 3px,var(--hat-unmeasured, var(--_hat-unmeasured)) 4px)!important;border:1px solid var(--hat-unmeasured, var(--_hat-unmeasured))}
.energy-analysis-v53 .analysis-rate76-alternatives{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:12px}
.energy-analysis-v53 .analysis-rate76-history{border-top:1px solid var(--hat-border, var(--_hat-border));margin-top:12px}
.energy-analysis-v53 .analysis-rate76-history .analysis-table-wrap{overflow:visible}
.energy-analysis-v53 .analysis-rate76-history table,.energy-analysis-v53 .analysis-rate76-table{table-layout:fixed;width:100%;overflow-wrap:break-word}
@container energy-analysis (max-width:600px){.energy-analysis-v53 .analysis-rate76-layout{grid-template-columns:minmax(0,1fr);gap:0}.energy-analysis-v53 .analysis-rate76-rate-list>li{grid-template-columns:minmax(0,1fr);gap:6px}.energy-analysis-v53 .analysis-rate76-card{padding:12px}.energy-analysis-v53 .analysis-rate76-rate-values{gap:8px}.energy-analysis-v53 .analysis-rate76-history th,.energy-analysis-v53 .analysis-rate76-history td{padding:8px 4px}}
.energy-analysis-v53{font-family:var(--hat-font, var(--_hat-font));font-size:14px;line-height:20px;color:var(--hat-text, var(--_hat-text));min-width:0;max-width:100%;width:100%;overflow-wrap:break-word;container-type:inline-size;container-name:energy-analysis}
.energy-analysis-v53 *{box-sizing:border-box}
.energy-analysis-v53 h3,.energy-analysis-v53 h4{font-size:1em;margin:12px 0 8px}
.energy-analysis-v53 p{margin:8px 0}
.energy-analysis-v53 section{min-width:0;margin-block:12px}
.energy-analysis-v53 .analysis-switch,.energy-analysis-v53 .analysis-section-title,.energy-analysis-v53 .analysis-period-controls{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.energy-analysis-v53 .analysis-period-controls{justify-content:space-between}
.energy-analysis-v53 .analysis-period{font-size:12px;color:var(--hat-text-2, var(--_hat-text-2));margin:4px 0}
.energy-analysis-v53 .analysis-controls{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,160px),1fr));gap:12px;align-items:end;margin-block:16px}
.energy-analysis-v53 .analysis-section-title{justify-content:space-between}
.energy-analysis-v53 .analysis-calendar-fields{display:grid;gap:12px;padding-block:8px}
.energy-analysis-v53 [data-analysis-calendar-options]{margin:0;min-width:0}
.energy-analysis-v53 [data-analysis-calendar-options] summary{min-height:44px}
.energy-analysis-v53 label{display:flex;flex-direction:column;gap:4px;max-width:100%;min-width:0;font-size:12px}
.energy-analysis-v53 .analysis-controls select,.energy-analysis-v53 .analysis-controls input{width:100%;min-width:0;font-size:14px}
.energy-analysis-v53 button,.energy-analysis-v53 select,.energy-analysis-v53 input{font:inherit;color:var(--hat-text, var(--_hat-text));background:var(--hat-card, var(--_hat-card));border:1px solid var(--hat-border, var(--_hat-border));border-radius:8px;min-height:44px;min-width:44px;padding:8px;max-width:100%}
.energy-analysis-v53 button{cursor:pointer;white-space:normal}
.energy-analysis-v53 button[aria-pressed="true"]{border-color:var(--hat-primary, var(--_hat-primary));box-shadow:inset 0 0 0 1px var(--hat-primary, var(--_hat-primary))}
.energy-analysis-v53 button:focus-visible,.energy-analysis-v53 select:focus-visible,.energy-analysis-v53 input:focus-visible,.energy-analysis-v53 summary:focus-visible{outline:2px solid var(--hat-primary, var(--_hat-primary));outline-offset:2px}
.energy-analysis-v53 summary{min-height:44px;padding:12px 0;cursor:pointer}
.energy-analysis-v53 .analysis-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0}
.energy-analysis-v53 .analysis-tile{min-width:0;border:1px solid var(--hat-border, var(--_hat-border));border-radius:var(--hat-radius, var(--_hat-radius));padding:12px 16px;background:var(--hat-card, var(--_hat-card));box-shadow:none}
.energy-analysis-v53 .analysis-tile span,.energy-analysis-v53 .analysis-tile strong{display:block}
.energy-analysis-v53 .analysis-tile span{font-size:12px;color:var(--hat-text-2, var(--_hat-text-2))}
.energy-analysis-v53 .analysis-tile strong{font-size:1.35em;margin-top:4px;font-variant-numeric:tabular-nums}
.energy-analysis-v53 .analysis-period-zones{list-style:none;margin:8px 0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:8px}
.energy-analysis-v53 .analysis-period-zones li{min-width:0;display:grid;gap:4px;padding:8px 10px;border:1px solid var(--hat-border, var(--_hat-border));border-radius:8px}
.energy-analysis-v53 .analysis-period-zones li>span:last-child{font-size:12px;color:var(--hat-text-2, var(--_hat-text-2))}
.energy-analysis-v53 [data-analysis-period-summary-details]{border-top:1px solid var(--hat-border, var(--_hat-border));margin-top:8px}
.energy-analysis-v53 .analysis-note{color:var(--hat-text-2, var(--_hat-text-2))}
.energy-analysis-v53 .analysis-table-wrap{overflow:auto;max-width:100%}
.energy-analysis-v53 table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;text-align:start}
.energy-analysis-v53 caption{text-align:start;font-weight:600;padding:8px 0}
.energy-analysis-v53 th,.energy-analysis-v53 td{padding:12px 8px;border-bottom:1px solid var(--hat-border, var(--_hat-border));vertical-align:top;text-align:start}
.energy-analysis-v53 th{font-weight:600}
.energy-analysis-v53 .analysis-chart-scroll{min-width:0;max-width:100%;width:100%;overflow:visible;padding:4px 2px}
.energy-analysis-v53 .analysis-chart{display:grid;grid-template-columns:repeat(var(--analysis-point-count),minmax(0,1fr));align-items:stretch;height:212px;min-width:0;max-width:100%;width:100%;gap:2px}
.energy-analysis-v53 .analysis-point{position:relative;display:flex;align-items:flex-end;justify-content:center;min-width:0;max-width:100%;width:100%;height:212px;padding:0 0 40px;border:0;border-radius:0;background:transparent;touch-action:manipulation}
.energy-analysis-v53 .analysis-point:focus-visible{outline-offset:0;z-index:1}
.energy-analysis-v53 .analysis-point[aria-pressed="true"]{box-shadow:inset 0 0 0 1px var(--hat-primary, var(--_hat-primary))}
.energy-analysis-v53 .analysis-column{display:block;width:100%;max-height:168px;background:var(--energy-grid-consumption-color,var(--hat-s1, var(--_hat-s1)));border-radius:3px 3px 0 0;min-height:1px}
.energy-analysis-v53 .analysis-baseline-line{display:block;position:absolute;inset-inline:0;height:0;border-top:3px dashed var(--hat-d2, var(--_hat-d2));pointer-events:none}\n.energy-analysis-v53 [data-analysis-series-legend] .analysis-series-current:before{content:"● ";color:var(--secondary-text-color,var(--hat-unmeasured, var(--_hat-unmeasured)))}\n.energy-analysis-v53 [data-analysis-series-legend] .analysis-series-baseline:before{content:"━ ";color:var(--hat-d2, var(--_hat-d2))}\n.energy-analysis-v53 [data-analysis-baseline-range]{display:inline-block}\n.energy-analysis-v53 .analysis-point-label{position:absolute;bottom:6px;left:50%;transform:translateX(-50%);width:max-content;font-size:12px;line-height:16px}
.energy-analysis-v53 .analysis-point:first-child .analysis-point-label{left:0;transform:none}
.energy-analysis-v53 .analysis-point:last-child .analysis-point-label{left:auto;right:0;transform:none}
.energy-analysis-v53 .analysis-known-partial{background-image:repeating-linear-gradient(135deg,transparent 0 4px,var(--card-background-color,#fff) 4px 6px)!important}
.energy-analysis-v53 .analysis-missing{background:repeating-linear-gradient(135deg,transparent,transparent 5px,var(--hat-border, var(--_hat-border)) 5px,var(--hat-border, var(--_hat-border)) 6px)}
.energy-analysis-v53 .analysis-flow{display:grid;grid-template-columns:minmax(120px,.3fr) minmax(0,1fr);gap:16px;align-items:start}
.energy-analysis-v53 .analysis-flow-source{display:flex;flex-direction:column;gap:4px;padding:12px;border-inline-start:4px solid var(--energy-grid-consumption-color,var(--hat-s1, var(--_hat-s1)));background:var(--hat-chip, var(--_hat-chip));border-radius:8px;min-width:0}
.energy-analysis-v53 .analysis-flow-source>span:first-child{font-size:12px;color:var(--hat-text-2, var(--_hat-text-2))}
.energy-analysis-v53 .analysis-flow-destination{min-width:0}
.energy-analysis-v53 .analysis-flow-destination h4{margin-top:0}
.energy-analysis-v53 [data-analysis-group-details],.energy-analysis-v53 [data-analysis-rate-history],.energy-analysis-v53 [data-analysis-fee-details],.energy-analysis-v53 [data-analysis-source-details]{border-top:1px solid var(--hat-border, var(--_hat-border));margin-top:12px}
.energy-analysis-v53 .analysis-ranking,.energy-analysis-v53 .analysis-deltas{list-style:none;margin:0;padding:0}
.energy-analysis-v53 .analysis-ranking li,.energy-analysis-v53 .analysis-deltas li{padding:8px 0;border-bottom:1px solid var(--hat-border, var(--_hat-border))}
.energy-analysis-v53 .analysis-ranking li>div:first-child,.energy-analysis-v53 .analysis-deltas li>div:first-child{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px}
.energy-analysis-v53 .analysis-track,.energy-analysis-v53 .analysis-delta-track{height:8px;background:var(--hat-chip, var(--_hat-chip));border-radius:999px;margin-top:8px;position:relative}
.energy-analysis-v53 .analysis-rank{display:block;height:100%;background:var(--energy-device-consumption-color,var(--hat-d1, var(--_hat-d1)))}
.energy-analysis-v53 .rank-0{background:var(--analysis-rank-0,var(--hat-d1, var(--_hat-d1)))}.energy-analysis-v53 .rank-1{background:var(--analysis-rank-1,var(--hat-d2, var(--_hat-d2)))}.energy-analysis-v53 .rank-2{background:var(--analysis-rank-2,var(--hat-d3, var(--_hat-d3)))}.energy-analysis-v53 .rank-3{background:var(--analysis-rank-3,var(--hat-d4, var(--_hat-d4)))}.energy-analysis-v53 .rank-4{background:var(--analysis-rank-4,var(--hat-unmeasured, var(--_hat-unmeasured)))}
.energy-analysis-v53 .analysis-unmeasured .analysis-rank{background:repeating-linear-gradient(135deg,transparent,transparent 3px,var(--hat-unmeasured, var(--_hat-unmeasured)) 3px,var(--hat-unmeasured, var(--_hat-unmeasured)) 4px);border:1px solid var(--hat-unmeasured, var(--_hat-unmeasured))}
.energy-analysis-v53 .analysis-delta-track:before{content:'';position:absolute;left:50%;height:100%;border-left:1px solid var(--hat-text-2, var(--_hat-text-2))}
.energy-analysis-v53 .analysis-decrease{position:absolute;right:50%;height:100%;background:var(--hat-s1, var(--_hat-s1))}
.energy-analysis-v53 .analysis-increase{position:absolute;left:50%;height:100%;background:var(--hat-crit, var(--_hat-crit))}

.energy-analysis-v53{--analysis-zone-cheap:var(--hat-zone-cheap, var(--_hat-zone-cheap));--analysis-zone-expensive:var(--hat-zone-exp, var(--_hat-zone-exp));--analysis-rank-0:var(--hat-d1, var(--_hat-d1));--analysis-rank-1:var(--hat-d2, var(--_hat-d2));--analysis-rank-2:var(--hat-d3, var(--_hat-d3));--analysis-rank-3:var(--hat-d4, var(--_hat-d4));--analysis-rank-4:var(--hat-unmeasured, var(--_hat-unmeasured))}
.energy-analysis-v53 .analysis-group-summary{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:24px;align-items:start}
.energy-analysis-v53 .analysis-group-summary>div{min-width:0}
.energy-analysis-v53 .analysis-sankey-wrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr) minmax(0,1fr);align-items:center;gap:12px}
.energy-analysis-v53 .analysis-sankey{display:block;width:100%;height:250px;color:var(--hat-text, var(--_hat-text))}
.energy-analysis-v53 [data-analysis-flow-side]>path{stroke:var(--hat-text, var(--_hat-text));stroke-width:.3}
.energy-analysis-v53 .analysis-household{text-align:center;font-weight:600}
.energy-analysis-v53 .analysis-flow-labels{list-style:none;padding:0;margin:0;min-width:0;display:grid;gap:12px}
.energy-analysis-v53 .analysis-flow-labels li{min-width:0;display:flex;align-items:baseline;gap:6px}
.energy-analysis-v53 .analysis-flow-swatch{display:inline-block;flex:none;width:12px;height:12px;margin-inline-end:5px;border:1px solid var(--hat-text, var(--_hat-text));border-radius:2px;vertical-align:baseline}
.energy-analysis-v53 .analysis-composition{display:flex;height:16px;max-width:100%;border:1px solid var(--hat-text, var(--_hat-text));border-radius:4px;overflow:hidden}
.energy-analysis-v53 .analysis-composition>span{height:100%;min-width:0;border-inline-end:1px solid var(--hat-text, var(--_hat-text))}
.energy-analysis-v53 .analysis-hatched{background:repeating-linear-gradient(135deg,transparent,transparent 3px,var(--hat-text, var(--_hat-text)) 3px,var(--hat-text, var(--_hat-text)) 4px)}
.energy-analysis-v53 .analysis-zone-legend{display:flex;flex-wrap:wrap;gap:6px 12px;font-size:12px}
.energy-analysis-v53 .analysis-mobile-composition{display:none}
@container energy-analysis (max-width:600px){.energy-analysis-v53 .analysis-group-summary{grid-template-columns:minmax(0,1fr);gap:8px}.energy-analysis-v53 .analysis-sankey{display:none}.energy-analysis-v53 .analysis-sankey-wrap{display:none}.energy-analysis-v53 .analysis-mobile-composition{display:block}.energy-analysis-v53 .analysis-flow-labels{display:flex;flex-wrap:wrap;gap:6px 12px;margin-block:8px}}
@container energy-analysis (max-width:480px){.energy-analysis-v53 [data-analysis-axis-minor]{visibility:hidden}.energy-analysis-v53 .analysis-flow{grid-template-columns:minmax(0,1fr);gap:12px}.energy-analysis-v53 .analysis-flow-source{flex-direction:row;flex-wrap:wrap;align-items:baseline;gap:6px 12px}.energy-analysis-v53 .analysis-period-controls{align-items:flex-start}.energy-analysis-v53 th,.energy-analysis-v53 td{padding:8px 4px}.energy-analysis-v53 .analysis-switch{gap:4px}}
@container energy-analysis (max-width:360px){.energy-analysis-v53 .analysis-controls{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.energy-analysis-v53 .analysis-controls>label:last-child{grid-column:1/-1}.energy-analysis-v53 .analysis-chart{gap:1px}.energy-analysis-v53 .analysis-tile{padding:12px}.energy-analysis-v53 .analysis-ranking li>div:first-child{display:grid;gap:2px}.energy-analysis-v53 .analysis-tile strong{font-size:1.2em}}
/* Mobile keeps two primary readings and a compact secondary pair. No values are hidden. */
@container energy-analysis (max-width:480px){.energy-analysis-v53 .analysis-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}.energy-analysis-v53 .analysis-tile-secondary{padding:6px 10px;border:0;border-radius:0;background:transparent}.energy-analysis-v53 .analysis-tile-secondary strong{font-size:14px;margin-top:2px}.energy-analysis-v53 .analysis-tile-secondary span{font-size:12px}}

.energy-analysis-v53 :is(button,select,input){font:14px/20px var(--hat-font, var(--_hat-font))}
.energy-analysis-v53 :is(label,.analysis-period,.analysis-rate76-meta,.analysis-zone-legend,.analysis-point-label){font-size:12px;line-height:16px}
`;
  return {markup,styles};
}


// Pure projection of the dedicated Patterns DTO. Only geometry uses Number.
function createEnergyPatternsViewV53({card,width=356}={}) {
  const ui=createFormatUi.forHass(card?._hass),pl=String(ui.language).startsWith('pl');
  const t=(en,polish)=>pl?polish:en;
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const valid=value=>typeof value==='string'?/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value)&&Number.isFinite(Number(value)):typeof value==='number'&&Number.isFinite(value);
  const number=value=>valid(value)?ui.number(value):t('No data','Brak danych');
  const quantity=(value,unit='kWh')=>valid(value)?number(value)+' '+unit:number(value);
  const currency=row=>typeof row?.currency==='string'&&/^[A-Z]{3}$/.test(row.currency)?row.currency:t('currency unavailable','waluta niedostępna');
  const money=(value,row)=>quantity(value,currency(row));
  const label=row=>ui.pointLabel(row?.start)||t('No date','Brak daty');
  const rows=(dto,state)=>!dto?[]:state.resolution==='hour'?dto.patterns.hours.filter(row=>row.local_date===state.day):dto.patterns.days;
  function normalize(dto,state={}){
    const next={days:7,resolution:'day',day:null,metric:'kwh',type:'line',view:'chart',selected:null,weekdaysOpen:false,initialized:false,...state};
    if(!dto)return next;
    next.days=dto.window.days;
    if(!['day','hour'].includes(next.resolution))next.resolution='day';
    if(!['kwh','energy_cost','variable_cost'].includes(next.metric))next.metric='kwh';
    if(!['line','bar'].includes(next.type))next.type='line';
    if(!['chart','data'].includes(next.view))next.view='chart';
    if(!dto.patterns.days.some(row=>row.local_date===next.day))next.day=dto.patterns.days.at(-1)?.local_date??null;
    if(!next.initialized&&dto.patterns.complete_days===0&&dto.patterns.hours.some(row=>row.kwh!==null)){
      next.resolution='hour';next.day=dto.patterns.hours.filter(row=>row.kwh!==null).at(-1)?.local_date??next.day;
    }
    const current=rows(dto,next);if(!current.some(row=>row.id===next.selected))next.selected=current.at(-1)?.id??null;
    next.initialized=true;return next;
  }
  const option=(value,current,text)=>`<option value="${esc(value)}"${String(value)===String(current)?' selected':''}>${esc(text)}</option>`;
  const select=(control,title,values,current,disabled=false)=>`<label>${esc(title)}<select data-pattern-control="${control}" data-analysis-action="pattern-${control}"${disabled?' disabled':''}>${values.map(([value,text])=>option(value,current,text)).join('')}</select></label>`;
  const button=(control,title,action,value,disabled=false,pressed)=>`<button type="button" data-pattern-control="${control}" data-analysis-action="pattern-${action}" data-analysis-value="${esc(value)}"${disabled?' disabled':''}${pressed===undefined?'':` aria-pressed="${pressed}"`}>${esc(title)}</button>`;
  const period=state=>select('period',t('Period','Okres'),[[7,t('7 days','7 dni')],[30,t('30 days','30 dni')]],state.days);
  const priceBasis=row=>row.price_basis==='gross'?t('gross','brutto'):row.price_basis==='net'?t('net','netto'):t('price basis unavailable','podstawa ceny niedostępna');
  const pricingNote=row=>row.pricing_reason?(row.pricing_reason==='currency_or_basis_mismatch'?t('Costs cannot be combined across different currencies or tax bases. Energy remains available.','Nie można łączyć kosztów z różnych walut lub podstaw ceny. Energia pozostaje dostępna.'):t('Some tariff costs are unavailable for this interval. Known components remain separate.','Niektóre koszty taryfy są niedostępne dla tego przedziału. Znane składniki pozostają osobno.')):'';
  function detail(row,dto,state){
    if(!row)return `<p>${esc(t('No completed intervals.','Brak zakończonych przedziałów.'))}</p>`;
    const partial=state.resolution==='day'&&!row.complete;
    const known=partial?`<p data-pattern-known-subtotal>${esc(t('Partial date — recorded energy and known subtotals, not a full-day total.','Niepełna data — zarejestrowana energia i znane sumy częściowe, bez sumy całej doby.'))}</p><dl><dt>${esc(t('Recorded energy','Zarejestrowana energia'))}</dt><dd>${esc(quantity(row.recorded_kwh))}</dd>${[['energy_cost',t('Known energy cost','Znany koszt energii')],['variable_cost',t('Known variable cost','Znany koszt zmienny')],['legacy_combined_cost',t('Known usage cost (earlier tariff)','Znany koszt zużycia (wcześniejsza taryfa)')]].map(([key,title])=>`<dt>${esc(title)}</dt><dd>${esc(money(row.known_costs[key],row))}</dd>`).join('')}</dl>`:'';
    return `<p>${esc(label(row))} · ${esc(row.complete?t('Measured interval','Zmierzony przedział'):t('Partial / missing','Niepełne / brak'))}</p><dl><dt>kWh</dt><dd>${esc(quantity(row.kwh))}</dd><dt>${esc(t('Energy cost','Koszt energii'))}</dt><dd>${esc(money(row.energy_cost,row))}</dd><dt>${esc(t('Variable fees','Opłaty zmienne'))}</dt><dd>${esc(money(row.variable_cost,row))}</dd><dt>${esc(t('Usage cost without household fixed fees','Koszt zużycia bez stałych opłat gospodarstwa'))}</dt><dd>${esc(money(row.usage_cost,row))}</dd><dt>${esc(t('Usage cost (earlier tariff, one rate)','Koszt zużycia (wcześniejsza taryfa, jedna stawka)'))}</dt><dd>${esc(money(row.legacy_combined_cost,row))}</dd></dl>${known}${pricingNote(row)?`<p>${esc(pricingNote(row))}</p>`:''}<p>${esc(currency(row))} · ${esc(priceBasis(row))}</p>
      <details data-pattern-exact><summary>${esc(t('Full values and time details','Pełne wartości i szczegóły czasu'))}</summary><p>UTC: ${esc(row.start)} — ${esc(row.end)}</p><p>${esc(t('Local interval and offsets','Przedział lokalny i przesunięcia'))}: ${esc(row.local_start)} — ${esc(row.local_end)}</p><p>${esc(row.timezone)} · ${esc(t('Repeated hour, occurrence','Wystąpienie powtórzonej godziny'))}: ${esc(ui.number(row.fold))}</p><p>${esc(t('Measured / expected seconds','Zmierzone / oczekiwane sekundy'))}: ${esc(ui.number(row.measured_seconds))} / ${esc(ui.number(row.expected_seconds))}</p>${row.crosses_local_date?`<p>${esc(t('This measurement crosses a local midnight and has not been split.','Ten pomiar przecina lokalną północ i nie został podzielony.'))}</p>`:''}${row.raw_costs?`<dl>${Object.entries(row.raw_costs).map(([key,value])=>`<dt>${esc(key==='energy_cost'?t('Unrounded source energy cost','Niezaokrąglony źródłowy koszt energii'):key==='variable_cost'?t('Unrounded source variable cost','Niezaokrąglony źródłowy koszt zmienny'):t('Unrounded source cost (earlier tariff)','Niezaokrąglony źródłowy koszt (wcześniejsza taryfa)'))}</dt><dd>${esc(money(value,row))}</dd>`).join('')}</dl>`:''}</details>`;
  }
  // HA Tools Email leaves a day's total empty when one source lacks readings; the recorded
  // energy and known costs of that day are still drawn, marked as partial.
  const partialValue=(row,state)=>!valid(row?.[state.metric])&&row?.complete!==true&&valid(state.metric==='kwh'?row?.recorded_kwh:row?.known_costs?.[state.metric]);
  const plotted=(row,state)=>valid(row?.[state.metric])?row[state.metric]:partialValue(row,state)?(state.metric==='kwh'?row.recorded_kwh:row.known_costs[state.metric]):null;
  const coverageNote=(dto,current,state)=>{
    const c=dto?.coverage,measured=c?.measured_sources,expected=c?.expected_sources;
    const sources=c?.complete===false&&Number.isInteger(measured)&&Number.isInteger(expected)&&expected>0&&measured<expected;
    const any=current.some(row=>valid(plotted(row,state)));
    if(!sources&&any)return '';
    if(!sources&&!current.some(row=>row?.complete!==true))return '';
    const head=sources?t(`Partial data: ${ui.number(measured)} of ${ui.number(expected)} sources.`,`Dane częściowe: ${ui.number(measured)} z ${ui.number(expected)} źródeł.`):t('Partial data.','Dane częściowe.');
    const tail=any?t(' Intervals without every source are drawn hollow and show only the recorded part.',' Przedziały bez wszystkich źródeł są narysowane pustymi punktami i pokazują tylko zarejestrowaną część.')
      :t(' No data: HA Tools Email gave no values for these intervals.',' Brak danych: HA Tools Email nie podał wartości dla tych przedziałów.');
    return `<p role="status" data-pattern-coverage>${esc(head+tail)}</p>`;
  };
  function plot(current,state){
    const monetary=state.metric!=='kwh';
    const units=new Set(current.filter(row=>valid(row[state.metric])).map(row=>JSON.stringify([row.currency,row.price_basis])));
    const mixed=monetary&&units.size>1;
    const values=current.map(row=>mixed||monetary&&(!/^[A-Z]{3}$/.test(row.currency||'')||!['gross','net'].includes(row.price_basis))?null:plotted(row,state));
    const numeric=values.filter(valid).map(Number),low=Math.min(0,...numeric),high=Math.max(0,...numeric),upper=high===low?low+1:high;
    const w=Math.max(180,Number.isFinite(width)?width:356),h=250,left=54,right=w-10,top=25,bottom=195;
    const x=i=>left+(i+.5)*(right-left)/Math.max(1,current.length),y=v=>bottom-(v-low)/(upper-low)*(bottom-top);
    const unit=monetary?currency(current.find(row=>valid(row[state.metric]))):'kWh';
    let marks='',path='';
    const flush=()=>{if(path)marks+=`<path data-pattern-segment d="${path}" fill="none" stroke="var(--primary-color,#287fd1)" stroke-width="2"/>`;path='';};
    values.forEach((value,index)=>{
      const row=current[index],identity=`data-pattern-id="${esc(row.id)}" data-pattern-value="${esc(value===null?'null':value)}"`;
      if(!valid(value)){flush();marks+=`<g ${identity}></g>`;return;}
      if(index&&row.from>current[index-1].to)flush();
      const part=partialValue(row,state),numericValue=Number(value),title=`${label(row)} · ${quantity(value,unit)}${part?` · ${t('partial','częściowe')}`:''}`,action=`data-analysis-action="pattern-point" data-analysis-value="${esc(row.id)}" role="button" tabindex="-1" aria-label="${esc(title)}"`;
      if(state.type==='bar'){
        const zero=y(0),point=y(numericValue),size=(right-left)/Math.max(1,current.length)*.6;
        marks+=`<rect ${identity} ${action} x="${x(index)-size/2}" y="${Math.min(zero,point)}" width="${Math.max(1,size)}" height="${Math.max(1,Math.abs(zero-point))}" fill="var(--primary-color,#287fd1)"${part?' fill-opacity=".45" data-pattern-partial':''}><title>${esc(title)}</title></rect>`;
      }else{
        path+=`${path?' L':'M'}${x(index)},${y(numericValue)}`;
        marks+=`<circle ${identity} ${action} cx="${x(index)}" cy="${y(numericValue)}" r="${row.id===state.selected?5:3}" ${part?'fill="var(--card-background-color,#fff)" stroke="var(--primary-color,#287fd1)" stroke-width="2" data-pattern-partial':'fill="var(--primary-color,#287fd1)"'}><title>${esc(title)}</title></circle>`;
      }
    });flush();
    const ticks=[low,(low+upper)/2,upper];
    const grid=ticks.map(value=>`<line x1="${left}" x2="${right}" y1="${y(value)}" y2="${y(value)}" stroke="var(--divider-color)"/><text x="${left-6}" y="${y(value)+5}" text-anchor="end">${esc(ui.number(value,{maximumFractionDigits:3}))}</text>`).join('');
    const candidates=ui.chartTicks(current.map(row=>row.start),state.resolution),axes=[...new Set([0,Math.floor((candidates.length-1)/2),candidates.length-1])].map(i=>candidates[i]).filter(Boolean);
    const axis=axes.map(tick=>`<text x="${x(tick.index)}" y="220" text-anchor="middle">${esc(tick.label)}</text>`).join('');
    return `${mixed?`<p role="status">${esc(t('Different currencies or tax bases cannot share a cost chart. Read each interval in Data.','Różne waluty lub podstawy ceny nie mogą mieć wspólnego wykresu kosztu. Odczytaj przedziały w Danych.'))}</p>`:''}<svg data-pattern-chart data-pattern-control="plot" data-analysis-action="pattern-keyboard" data-unit="${esc(unit)}" viewBox="0 0 ${w} ${h}" width="100%" height="250" tabindex="0" role="img" aria-label="${esc(t('Measured series; use arrows, Home, End or the full-size point selector below.','Seria pomiarów; użyj strzałek, Home, End lub pełnowymiarowego wyboru punktu poniżej.'))}"><text x="${left}" y="17">${esc(unit)}</text>${grid}<line data-pattern-zero x1="${left}" x2="${right}" y1="${y(0)}" y2="${y(0)}" stroke="var(--secondary-text-color)"/>${marks}${axis}${!numeric.length?`<text x="${(left+right)/2}" y="110" text-anchor="middle">${esc(t('No data','Brak danych'))}</text>`:''}</svg>`;
  }
  function dataTable(current,state){
    const partial=row=>state.resolution==='day'&&!row.complete;
    return `<div class="patterns-table" data-pattern-control="table" data-analysis-action="pattern-keyboard" tabindex="0" role="region" aria-label="${esc(t('Measured data table','Tabela zmierzonych danych'))}"><table><caption>${esc(t('Exact measured values · fixed fees remain at household level','Dokładne wartości zmierzone · opłaty stałe pozostają na poziomie gospodarstwa'))}</caption><thead><tr>${[t('Date / hour','Data / godzina'),'kWh',t('Energy cost','Koszt energii'),t('Variable fees','Opłaty zmienne'),t('Usage cost','Koszt zużycia'),t('Usage cost (earlier tariff, one rate)','Koszt zużycia (wcześniejsza taryfa, jedna stawka)'),t('Price basis','Podstawa ceny'),t('Coverage / known subtotal','Pokrycie / znana suma częściowa')].map(value=>`<th scope="col">${esc(value)}</th>`).join('')}</tr></thead><tbody>${current.map(row=>`<tr data-pattern-row="${esc(row.id)}" data-kwh="${esc(row.kwh===null?'null':row.kwh)}" data-energy-cost="${esc(row.energy_cost===null?'null':row.energy_cost)}" data-variable-cost="${esc(row.variable_cost===null?'null':row.variable_cost)}" data-timezone="${esc(row.timezone)}"><th scope="row">${esc(label(row))}</th><td>${esc(quantity(row.kwh))}</td><td>${esc(money(row.energy_cost,row))}</td><td>${esc(money(row.variable_cost,row))}</td><td>${esc(money(row.usage_cost,row))}</td><td>${esc(money(row.legacy_combined_cost,row))}</td><td>${esc(priceBasis(row))}</td><td>${esc(row.complete?t('Measured','Zmierzone'):t('Partial / missing','Niepełne / brak'))}${partial(row)?`<br>${esc(t('Recorded energy','Zarejestrowana energia'))}: ${esc(quantity(row.recorded_kwh))}<br>${esc(t('Known energy cost','Znany koszt energii'))}: ${esc(money(row.known_costs.energy_cost,row))}<br>${esc(t('Known variable cost','Znany koszt zmienny'))}: ${esc(money(row.known_costs.variable_cost,row))}`:''}</td></tr>`).join('')}</tbody></table></div>`;
  }
  function markup(dto,state={},transport={}){
    state=normalize(dto,state);
    const opening=`<section class="patterns-measured energy-patterns-v53" data-pattern-root><h3>${esc(t('Your measured consumption','Twoje zmierzone zużycie'))}</h3><div class="patterns-controls">${period(state)}</div>`;
    if(!dto){const upgrade=['unknown_command','patterns_backend_upgrade_required'].includes(transport.error);return opening+`<p role="status">${esc(upgrade?t('Update HA Tools Email to read 7/30-day Patterns.','Zaktualizuj HA Tools Email, aby odczytać Wzorce z 7/30 dni.'):transport.status==='loading'?t('Loading Patterns…','Wczytywanie Wzorców…'):transport.status==='error'?t('Patterns unavailable. Check access and try again.','Wzorce są niedostępne. Sprawdź dostęp i ponów.'):t('No Patterns data.','Brak danych Wzorców.'))}</p></section>`;}
    const current=rows(dto,state),selected=current.find(row=>row.id===state.selected),index=current.indexOf(selected);
    const weekdays=dto.patterns.weekdays.map(row=>{
      // Contract: Sunday=0. Calendar anchor is only for localized weekday names.
      const day=new Intl.DateTimeFormat(ui.language,{weekday:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2026,0,4+row.weekday,12)));
      return `<li data-pattern-weekday="${row.weekday}">${esc(day)}: ${esc(quantity(row.kwh))} · ${esc(ui.number(row.count))} ${esc(t('complete days','pełnych dni'))}</li>`;
    }).join('');
    return opening+`<p data-pattern-range>${esc(ui.range(dto.window.start,dto.window.end)||t('No date','Brak daty'))} · ${esc(ui.timeZone)}</p><div class="patterns-controls">
      ${select('resolution',t('Resolution','Przedziały'),[['day',t('Daily trend','Trend dzienny')],['hour',t('Hours of selected date','Godziny wybranej daty')]],state.resolution)}
      ${state.resolution==='hour'?select('day',t('Local date in measurement calendar','Data lokalna w kalendarzu pomiarów'),dto.patterns.days.map(row=>[row.local_date,ui.calendarDate(row.local_date)||row.local_date]),state.day):''}
      ${select('metric',t('Measure','Miara'),[['kwh',t('Consumption · kWh','Zużycie · kWh')],['energy_cost',t('Energy cost','Koszt energii')],['variable_cost',t('Variable fees','Opłaty zmienne')]],state.metric)}
      ${select('type',t('Chart type','Typ wykresu'),[['line',t('Line','Linia')],['bar',t('Bars','Słupki')]],state.type)}</div>
      <div class="patterns-switch" role="group" aria-label="${esc(t('Presentation','Prezentacja'))}">${button('chart',t('Chart','Wykres'),'view','chart',false,state.view==='chart')}${button('data',t('Data','Dane'),'view','data',false,state.view==='data')}</div>
      ${coverageNote(dto,current,state)}${state.view==='data'?dataTable(current,state):`<div data-pattern-plot>${plot(current,state)}</div>`}
      <div class="patterns-controls patterns-point-controls">${button('previous',t('Previous row','Poprzedni wiersz'),'step','previous',index<=0)}${select('point',t('Point details (arrows, Home / End)','Szczegóły punktu (strzałki, Home / End)'),current.map(row=>[row.id,label(row)]),state.selected,current.length===0)}${button('next',t('Next row','Następny wiersz'),'step','next',index<0||index>=current.length-1)}</div>
      <div data-pattern-detail role="status" aria-live="polite">${detail(selected,dto,state)}</div>
      <details data-pattern-weekdays${state.weekdaysOpen?' open':''}><summary data-pattern-control="weekdays" data-analysis-action="pattern-weekdays">${esc(t('Weekday averages · complete days only','Średnie według dnia tygodnia · tylko pełne dni'))}</summary><ul>${weekdays}</ul></details>
      <details data-pattern-source><summary>${esc(t('Source and time details','Źródło i szczegóły czasu'))}</summary><p>${esc(t('Measurement calendar','Kalendarz pomiarów'))}: ${esc(dto.window.timezone)} · ${esc(ui.number(dto.patterns.represented_days))}/${esc(ui.number(dto.window.days))} ${esc(t('days with readings','dni z odczytami'))}</p><p>UTC: ${esc(dto.window.start)} — ${esc(dto.window.end)}</p><p>${esc(t('Only complete days have a day total. Measured hours stay available on incomplete days. When the clock changes, a skipped hour is left out and a repeated hour is shown twice.','Tylko pełne dni mają sumę doby. Zmierzone godziny niepełnych dni pozostają dostępne. Przy zmianie czasu pominięta godzina nie jest pokazana, a powtórzona jest pokazana dwa razy.'))}</p></details>
      <details data-pattern-fees><summary>${esc(t('Household fixed fees · separate from these intervals','Stałe opłaty gospodarstwa · osobno od tych przedziałów'))}</summary><p>${esc(money(dto.totals.fixed_cost,dto.totals))}</p>${dto.fees.details?`<dl>${Object.entries(dto.fees.details.components||{}).map(([key,value])=>`<dt>${esc(({subscription:t('Subscription','Abonament'),capacity:t('Capacity','Opłata mocowa'),distribution:t('Fixed distribution','Dystrybucja stała'),other:t('Other','Pozostałe')})[key]||t('Fixed fee (earlier tariff)','Opłata stała (wcześniejsza taryfa)'))}</dt><dd>${esc(money(value,dto.totals))}</dd>`).join('')}</dl>`:''}${dto.rates.map(rate=>`<section><h4>${esc(t('Monthly rates effective from','Stawki miesięczne obowiązujące od'))} ${esc(ui.calendarDate(rate.valid_from)||rate.valid_from)}${rate.valid_to?' – '+esc(ui.calendarDate(rate.valid_to)||rate.valid_to):''}</h4><p>${esc(currency(rate))} · ${esc(priceBasis(rate))}</p><dl>${Object.entries(rate.fixed_monthly||{}).map(([key,value])=>`<dt>${esc(({subscription:t('Subscription','Abonament'),capacity:t('Capacity','Opłata mocowa'),distribution:t('Fixed distribution','Dystrybucja stała'),other:t('Other','Pozostałe')})[key]||t('Fixed fee','Opłata stała'))}</dt><dd>${esc(money(value,rate))}</dd>`).join('')}${rate.legacy_combined_monthly!==null&&rate.legacy_combined_monthly!==undefined?`<dt>${esc(t('Monthly fee (earlier tariff, one amount)','Opłata miesięczna (wcześniejsza taryfa, jedna kwota)'))}</dt><dd>${esc(money(rate.legacy_combined_monthly,rate))}</dd>`:''}</dl></section>`).join('')}</details></section>`;
  }
  const styles=()=>`.energy-patterns-v53{display:block;container-type:inline-size;container-name:energy-patterns;min-width:0;max-width:100%;width:100%;font-size:14px;line-height:1.5;color:var(--primary-text-color);overflow-wrap:break-word}.energy-patterns-v53 *{box-sizing:border-box}.energy-patterns-v53 h3{font-size:1em;margin:8px 0}.energy-patterns-v53 .patterns-controls{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,160px),1fr));gap:10px;align-items:end;margin:12px 0}.energy-patterns-v53 label{display:grid;gap:4px;min-width:0;font-size:12px}.energy-patterns-v53 select,.energy-patterns-v53 button{min-height:44px;min-width:44px;max-width:100%;padding:8px;font:inherit;font-size:14px;color:var(--primary-text-color);background:var(--card-background-color);border:1px solid var(--divider-color);border-radius:8px}.energy-patterns-v53 select{width:100%;min-width:0}.energy-patterns-v53 button{cursor:pointer}.energy-patterns-v53 button:disabled{opacity:.6}.energy-patterns-v53 button[aria-pressed="true"]{border:2px solid var(--primary-color)}.energy-patterns-v53 :is(button,select,summary,svg,[tabindex]):focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}.energy-patterns-v53 .patterns-switch{display:flex;gap:8px;flex-wrap:wrap}.energy-patterns-v53 [data-pattern-plot]{min-width:0;max-width:100%;width:100%}.energy-patterns-v53 svg{display:block;width:100%;max-width:100%;height:250px}.energy-patterns-v53 svg text{fill:var(--primary-text-color);font:14px system-ui,sans-serif}.energy-patterns-v53 .patterns-table{max-width:100%;overflow:auto}.energy-patterns-v53 table{width:100%;border-collapse:collapse;font-size:14px}.energy-patterns-v53 th,.energy-patterns-v53 td{padding:8px;text-align:start;vertical-align:top;border-bottom:1px solid var(--divider-color)}.energy-patterns-v53 caption{text-align:start;font-weight:600;padding:8px 0}.energy-patterns-v53 [data-pattern-detail]{padding:12px;border:1px solid var(--divider-color);border-radius:8px}.energy-patterns-v53 dl{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px 12px}.energy-patterns-v53 dd{margin:0;overflow-wrap:break-word;font-variant-numeric:tabular-nums}.energy-patterns-v53 summary{min-height:44px;padding:10px 0;cursor:pointer}.energy-patterns-v53 details{border-top:1px solid var(--divider-color);margin-top:12px}.energy-patterns-v53 [data-pattern-range]{font-size:12px;color:var(--secondary-text-color)}@container energy-patterns (max-width:390px){.energy-patterns-v53 .patterns-controls{grid-template-columns:minmax(0,1fr)}.energy-patterns-v53 .patterns-point-controls{grid-template-columns:1fr 1fr}.energy-patterns-v53 .patterns-point-controls label{grid-row:1;grid-column:1/-1}}`;
  return {markup,styles,normalize,rows};
}


// Owns only the currently mounted schema2 view. Card methods own legacy compatibility.
function createEnergyAnalysisHostV53({card}) {
  let root=null, section='overview', route=null, identity=null, mode='schema2', started=false, ticket=0;
  let selection={period:'day',comparison:'previous'}, options={level:'areas',view:'chart',selected:null};
  let calendarSelection={...selection}, patterns={days:7}, resizeObserver=null, patternWidth=0;
  let calendarOpen=false, painted={};
  const captureCalendar=()=>{const node=root?.querySelector('[data-analysis-calendar-options]');if(node)calendarOpen=node.open;};
  const patternsView=()=>createEnergyPatternsViewV53({card,width:root?.clientWidth||patternWidth||356});
  const context=()=>[card._hass?.connection,card._hass?.user?.id,card._hass?.user?.is_active,card._hass?.user?.is_admin,card._hass?.connected,
    card._hass?.config?.time_zone,card._hass?.connection?.connected];
  const same=(a,b)=>a && b && a.every((v,i)=>v===b[i]);
  const pl=()=>String(card._hass?.locale?.language || card._hass?.language || 'en').startsWith('pl');
  const text=(en,polish)=>pl()?polish:en;
  const active=()=>card.isConnected && root?.isConnected;
  const controller=createEnergyAnalysisV53({card,onChange:()=>paint()});
  const binding=createEnergyAnalysisBindingV53({card,controller,onInvalidate:()=>{
    mode='schema2';started=false;ticket++;card._clearAnalysisLegacyV53();
    if(active()) {root.replaceChildren();card._render();if(active() && !started)void read();}
  }});
  function observe() {
    const next=context();
    if(!same(identity,next)) {
      calendarOpen=false;
      // Clear legacy rows before any newly authorized response can arrive.
      if(root){root.removeEventListener('click',action);root.removeEventListener('change',action);root.removeEventListener('keydown',keydown);root.replaceChildren();}root=null;
      resizeObserver?.disconnect();resizeObserver=null;patterns={days:7};patternWidth=0;
      if(section==='patterns')selection={kind:'patterns',days:7};started=false;mode='schema2';ticket++;
      binding.stop();card._clearAnalysisLegacyV53();identity=next;
    }
    return binding.observe();
  }
  function paint() {
    if(!active() || mode==='legacy')return;
    const state=binding.observe(), view=section==='patterns'?patternsView():createEnergyAnalysisViewV53({card});
    if(section==='patterns'&&state.status==='ready'&&state.snapshot?.kind==='patterns')patterns=view.normalize(state.snapshot,patterns);
    captureCalendar();
    const focus=root.getRootNode().activeElement;
    const saved=root.contains(focus)?{action:focus.dataset.analysisAction,value:focus.dataset.analysisValue}:null;
    const html=`<style>${view.styles()}</style>` +
      (section==='patterns'?view.markup(state.status==='ready'&&state.snapshot?.kind==='patterns'?state.snapshot:null,patterns,state):state.status==='ready' ? view.markup(state.snapshot,{...selection,...options,section}) :
        `<p role="status">${state.status==='loading'?text('Loading energy analysis…','Ładowanie analizy energii…'):
          state.status==='error'&&state.error==='not_loaded'?energyNotLoadedTextV53(pl(),card._hass?.user?.is_admin===true):state.status==='error'?text('Energy analysis is unavailable. Check your access and try again.','Analiza energii jest niedostępna. Sprawdź dostęp i spróbuj ponownie.'):text('Energy analysis','Analiza energii')}</p>`) +
      `<button type="button" data-analysis-action="retry">${text('Retry','Ponów')}</button>`;
    // Live updates repeat the same view; unchanged markup keeps open details, scroll and focus.
    if(html===painted.html && painted.root===root && painted.first===root.firstChild && painted.first)return;
    root.innerHTML=html;painted={html,root,first:root.firstChild};
    const calendar=root.querySelector('[data-analysis-calendar-options]');if(calendar)calendar.open=calendarOpen;
    if(saved) [...root.querySelectorAll('[data-analysis-action]')].find(el=>el.dataset.analysisAction===saved.action && el.dataset.analysisValue===saved.value)?.focus({preventScroll:true});
  }
  async function read() {
    if(!active() || mode==='legacy')return;
    const token=++ticket;started=true;
    const state=await binding.read(selection);
    if(token!==ticket || !active())return;
    if(selection.kind!=='patterns' && state.status==='error' && state.error==='unknown_command') {
      // Controller exposes this only for a structured error.code from the wire.
      mode='legacy';root.replaceChildren();
      card._loadAnalysisLegacyV53();
    } else paint();
  }
  function action(event) {
    const control=event.target.closest('[data-analysis-action]');
    if(!control || !root?.contains(control))return;
    const name=control.dataset.analysisAction;
    if(event.type==='click' && control.matches('select,input') || event.type==='change' && !control.matches('select,input'))return;
    const value=control.matches('select,input')?control.value:control.dataset.analysisValue;
    if(name==='retry') {binding.invalidate();return;}
    if(name.startsWith('pattern-')){patternAction(event,name.slice(8),value);return;}
    if(name==='period') {
      if(!['day','week','month','year'].includes(value))return;
      selection.period=value;
      if(value!=='day' && ['same_weekday','mean7'].includes(selection.comparison))selection.comparison='previous';
    } else if(name==='anchor') {if(value)selection.anchor=value;else delete selection.anchor;}
    else if(name==='comparison')selection.comparison=value;
    else if(name==='level')options.level=value;
    else if(name==='view')options.view=value;
    else if(name==='point')options.selected=value;
    else return;
    if(['period','anchor','comparison'].includes(name)) {options.selected=null;void read();}else paint();
  }
  function patternAction(event,name,value){
    if(section!=='patterns')return;
    if(name==='period'){
      if(!['7','30'].includes(String(value)))return;
      patterns.days=Number(value);selection={kind:'patterns',days:patterns.days};void read();return;
    }
    const state=binding.observe();if(state.status!=='ready'||state.snapshot?.kind!=='patterns')return;
    const view=patternsView(),snapshot=state.snapshot;patterns=view.normalize(snapshot,patterns);
    if(name==='resolution'&&['day','hour'].includes(value)){patterns.resolution=value;patterns.selected=null;}
    else if(name==='day'&&snapshot.patterns.days.some(row=>row.local_date===value)){patterns.day=value;patterns.selected=null;}
    else if(name==='metric'&&['kwh','energy_cost','variable_cost'].includes(value))patterns.metric=value;
    else if(name==='type'&&['line','bar'].includes(value))patterns.type=value;
    else if(name==='view'&&['chart','data'].includes(value))patterns.view=value;
    else if(name==='point'&&view.rows(snapshot,patterns).some(row=>row.id===value))patterns.selected=value;
    else if(name==='step'&&['previous','next'].includes(value)){
      const rows=view.rows(snapshot,patterns),index=rows.findIndex(row=>row.id===patterns.selected);
      patterns.selected=rows[Math.max(0,Math.min(rows.length-1,index+(value==='previous'?-1:1)))]?.id??null;
    }else if(name==='weekdays'){event.preventDefault();patterns.weekdaysOpen=!patterns.weekdaysOpen;}
    else return;
    paint();
  }
  function keydown(event){
    if(section!=='patterns'||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','Enter'].includes(event.key))return;
    const node=event.target.closest('[data-analysis-action]');
    if(!node||!['pattern-point','pattern-keyboard'].includes(node.dataset.analysisAction))return;
    const state=binding.observe();if(state.status!=='ready'||state.snapshot?.kind!=='patterns')return;
    event.preventDefault();const view=patternsView();patterns=view.normalize(state.snapshot,patterns);
    const rows=view.rows(state.snapshot,patterns),index=rows.findIndex(row=>row.id===patterns.selected);
    const move={ArrowLeft:index-1,ArrowUp:index-1,ArrowRight:index+1,ArrowDown:index+1,Home:0,End:rows.length-1,Enter:index}[event.key];
    patterns.selected=rows[Math.max(0,Math.min(rows.length-1,move))]?.id??null;paint();
  }
  function mount(next, nextSection='overview', period=null) {
    observe();
    if(!next || !card.isConnected || !next.isConnected) {stop();return;}
    const previousSection=section;section=nextSection;
    if(previousSection!==section && (previousSection==='patterns'||section==='patterns')){
      if(section==='patterns'){calendarSelection={...selection};selection={kind:'patterns',days:patterns.days||7};}
      else selection={...calendarSelection};
      ticket++;started=false;controller.invalidate();
    }
    if(section!=='patterns' && ['day','week','month','year'].includes(period) && period!==route) {
      route=period;selection.period=period;options.selected=null;started=false;
      if(period!=='day' && ['same_weekday','mean7'].includes(selection.comparison))selection.comparison='previous';
    }
    if(root!==next) {
      captureCalendar();
      if(root){root.removeEventListener('click',action);root.removeEventListener('change',action);root.removeEventListener('keydown',keydown);if(!root.contains(next))root.replaceChildren();}
      root=next;root.addEventListener('click',action);root.addEventListener('change',action);root.addEventListener('keydown',keydown);
      resizeObserver?.disconnect();resizeObserver=null;
      if(section==='patterns' && typeof ResizeObserver==='function'){resizeObserver=new ResizeObserver(entries=>{
        const width=entries[0]?.contentRect?.width;if(active()&&section==='patterns'&&width>0&&width!==patternWidth){patternWidth=width;paint();}
      });resizeObserver.observe(root);}
    }
    if(mode==='legacy' && !root.querySelector('[data-analysis-upgrade-v53]')) {
      const hint=root.ownerDocument.createElement('p');hint.dataset.analysisUpgradeV53='';hint.setAttribute('role','status');
      // The analysis command is missing either because the integration is not installed or because it is an older version.
      const installed=(card._hass?.config?.components||[]).includes('ha_tools_email');
      hint.dataset.analysisBackend=installed?'outdated':'missing';
      // A household member cannot install or update integrations; they are pointed at the administrator.
      hint.textContent=card._hass?.user?.is_admin!==true
        ?(installed
          ?text('HA Tools Email needs an update for the full energy analysis. Ask your administrator to update HA Tools Email. Showing the measurements this card can read on its own.','HA Tools Email wymaga aktualizacji do pełnej analizy energii. Poproś administratora o aktualizację HA Tools Email. Pokazano pomiary, które karta odczytuje sama.')
          :text('HA Tools Email is not set up. Ask your administrator to configure HA Tools Email for the full energy analysis and e-mail reports. Showing the measurements this card can read on its own.','HA Tools Email nie jest skonfigurowane. Poproś administratora o konfigurację HA Tools Email, aby zobaczyć pełną analizę energii i raporty e-mail. Pokazano pomiary, które karta odczytuje sama.'))
        :installed
        ?text('Update the HA Tools Email integration in HACS to see the full energy analysis. Showing the measurements this card can read on its own.','Zaktualizuj integrację HA Tools Email w HACS, aby zobaczyć pełną analizę energii. Pokazano pomiary, które karta odczytuje sama.')
        :text('The HA Tools Email integration is not installed. It adds the full energy analysis (periods, areas and devices) and e-mail reports. To install it, download HA Tools Email in HACS, restart Home Assistant and add it under Settings → Devices & services → Add integration. Showing the measurements this card can read on its own.','Integracja HA Tools Email nie jest zainstalowana. Dodaje pełną analizę energii (okresy, obszary i urządzenia) oraz raporty e-mail. Aby ją zainstalować, pobierz HA Tools Email w HACS, uruchom ponownie Home Assistant i dodaj ją w Ustawienia → Urządzenia oraz usługi → Dodaj integrację. Pokazano pomiary, które karta odczytuje sama.');
      root.prepend(hint);
    }
    paint();if(!started && mode!=='legacy')void read();
  }
  function stop() {
    calendarOpen=false;
    ticket++;started=false;mode='schema2';binding.stop();resizeObserver?.disconnect();resizeObserver=null;
    if(root){root.removeEventListener('click',action);root.removeEventListener('change',action);root.removeEventListener('keydown',keydown);root.replaceChildren();root=null;}
  }
  const legacyAllowed=()=>{observe();return mode==='legacy' && card.isConnected && card._analysisIsActiveV53() && card._hass?.user?.is_active!==false;};
  return {mount,stop,observe,legacyAllowed,invalidate:binding.invalidate,state:binding.observe};
}
this._tariffHostController = createTariffHostV3({ card: this, kind: 'email', createModel: createEnergyTariffV3, legacyProfile: energyTariffProfileV3, createSettings: createTariffSettingsV3, createUi: createUiV3, ...this._createTariffConsumerV3(createTariffGuardV3) });
this._installTariffConsumerV3();
// HA_TARIFF_V3_END
      return this._tariffHostController;
    }
    _tariffCurrency() { return this._sharedTariffNeedsConfirmationV3() ? '' : this._getTariffHostV3().currency(); }
    async _loadSharedTariffProfile() {
      const confirmed = await this._getTariffHostV3().load();
      if (confirmed) this._sharedTariffExpectedV3 = true;
      return confirmed;
    }
    _tariffDetailsMarkup() { return this._getTariffHostV3().markup(); }
    _bindTariffSettings() {
      if (this._tariffWriteUnconfirmedV3) {
        this._tariffEditorState ||= { profile: null, revision: null, status: 'not_checked', busy: false };
        this._tariffEditorState.writeUnconfirmed = true;
      }
      this._getTariffHostV3().bind();
      // Email owns its named navigation and stable IDs; discard the host's generic duplicate.
      this.shadowRoot.querySelector('.energy-tab-picker')?.remove();
    }
    _resetTariffContext(nextHass) { this._getTariffHostV3().reset(nextHass); }

    // Owned by this card. No shared global state and no polling/retry path.
    _createTariffConsumerV3(createGuard) {
      const guard = createGuard({ getHass: () => this._hass, getContext: () => this._tariffContextV3() });
      const call = guard.call;
      guard.call = (token, request, admin = false, owner = null) => {
        const dispatched = request.type === 'ha_tools_email/set_tariff' && !guard.occupied() && guard.current(token, admin);
        const result = call(token, request, admin, owner);
        if (dispatched && guard.occupied()) {
          // Persists across mount/authority purges. An ACK cannot clear this fence.
          this._tariffWriteUnconfirmedV3 = true;
        }
        return result;
      };
      return { guard, onRefresh: () => {
        // Only explicit editor Load or independently confirmed Save reaches here.
        this._tariffWriteUnconfirmedV3 = false;
        this._repriceTariffV3();
      } };

    }
    _installTariffConsumerV3() {
      const guard = this._tariffHostController.guard;
      let active = true;
      const unsubscribe = guard.subscribe(() => queueMicrotask(() => {
        // Setters assign the prospective hass before this pure render executes.
        if (active && this.ownerDocument?.defaultView?.document) this._repriceTariffV3();
      }));
      this._tariffConsumerUnsubscribeV3 = () => { active = false; unsubscribe(); };
    }
    _tariffContextV3() {
      return { config: this._config, tab: this._activeTab, range: [this._overviewPeriod, this._reportPeriod],
        sources: this._tariffSourceIds || [], windowEnd: this._tariffWindowEnd ?? null };
    }
    _observeTariffContextV3() { this._getTariffHostV3().guard.observe(); }
    _observeTariffNavigationV3() {
      // Context purge and editor/write fences remain in force for tabs and periods.
      this._sharedTariffExpectedV3 ||= this._sharedTariffProfile != null;
      this._observeTariffContextV3();
      if (['preview','config'].includes(this._activeTab) || !this._sharedTariffExpectedV3 || Object.hasOwn(this._config, 'tariff_profile')) return;
      const guard = this._getTariffHostV3().guard, token = guard.snapshot();
      void this._loadSharedTariffProfile().then(confirmed => {
        if (confirmed && guard.current(token) && this.isConnected) this._repriceTariffV3();
      });
    }
    _createEnergyReadV3() {
      const host = this._getTariffHostV3(), source = this._hass;
      this._tariffWindowEnd = Math.floor(Date.now() / ENERGY_HOUR) * ENERGY_HOUR;
      let token = host.guard.observe();
      const current = () => host.guard.current(token);
      const assertCurrent = () => { if (!current() || !this._analysisLegacyAllowedV53()) throw { code: 'energy_context_changed' }; };
      // The facade preserves readEnergyHours' complete source/unit/window behavior.
      const hass = { ...source, callWS: async request => {
        assertCurrent();
        const result = await source.callWS.call(source, request);
        assertCurrent();
        if (request.type === 'energy/get_prefs') {
          this._tariffSourceIds = energyImportIds(result);
          token = host.guard.observe();
        }
        return result;
      } };
      return { hass, current };
    }

    _repriceTariffV3() {
      if (!this._hass) return;
      if (this._sharedTariffProfile != null) this._sharedTariffExpectedV3 = true;
      for (const period of ['day', 'week', 'month']) {
        if (!['ready', 'partial', 'unsupported'].includes(this[`_periodStatus_${period}`])) continue;
        const measured = this[`_periodRaw_${period}`];
        if (!measured) continue;
        const rows = new Map(measured.map(row => [row.id, row]));
        this[`_periodCache_${period}`] = this[`_periodCache_${period}`].map(row => {
          const source = rows.get(row.entity_id);
          return source ? { ...row, cost: row.complete === false ? null : this._bucketCost(source.buckets, source.unit) } : row;
        });
      }
      this._render();
    }


    _tariffRateForHour(stamp) {
      return this._getTariffV3().priceBuckets([{ from: stamp, to: stamp + ENERGY_HOUR, kwh: 1 }]).energyCost;
    }

    _getRate(hour, dayOfWeek) {
      const c = this._config;
      const mode = c.energy_tariff_mode || 'flat';
      const dayStart = c.energy_day_hour_start ?? 6;
      const nightStart = c.energy_night_hour_start ?? 22;
      const isDay = (dayStart < nightStart) ? (hour >= dayStart && hour < nightStart) : (hour >= dayStart || hour < nightStart);
      const isWeekend = (dayOfWeek === 0 || dayOfWeek === 6);
      let value;
      switch (mode) {
        case 'day_night':
          value = isDay ? c.energy_price_day : c.energy_price_night; break;
        case 'weekday_weekend':
          value = isWeekend ? c.energy_price_weekend : c.energy_price_weekday; break;
        case 'mixed':
          value = isWeekend ? (isDay ? c.energy_price_we_day : c.energy_price_we_night) : (isDay ? c.energy_price_wd_day : c.energy_price_wd_night); break;
        default:
          value = c.energy_price;
      }
      return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
    }

    _getAvgRate() {
      const mode = this._config.energy_tariff_mode || 'flat';
      if (mode === 'flat') return this._getRate(12, 1);
      let sum = 0;
      for (let dow = 0; dow < 7; dow++) {
        for (let h = 0; h < 24; h++) {
          const rate = this._getRate(h, dow);
          if (rate === null) return null;
          sum += rate;
        }
      }
      return sum / 168;
    }

    _cost(kwh) {
      // A monthly aggregate cannot be priced as timestamped measured buckets.
      return null;
    }

    _bucketCost(buckets, unit) {
      const factor = energyFactor(unit);
      if (!factor) return null;
      const rows = [...buckets].map(([stamp, change]) => ({ from: stamp, to: stamp + ENERGY_HOUR, kwh: change * factor }));
      return this._getTariffV3().priceBuckets(rows).energyCost;
    }

    _formatCost(value) {
      return typeof value === 'number' && Number.isFinite(value) ? createFormatUi(this._hass?.locale?.language || this._hass?.language || this._lang || 'en').number(value, {minimumFractionDigits:2, maximumFractionDigits:2}) : this._lang === 'pl' ? 'Brak danych' : 'No data';
    }

    _sharedTariffNeedsConfirmationV3() {
      return this._sharedTariffExpectedV3 && !Object.hasOwn(this._config, 'tariff_profile') && this._sharedTariffReadStatus !== 'success';
    }

    // 4.1.2: a missing or unconfirmed tariff is a status, shown without the currency
    // ("Taryfa nieskonfigurowana", not "PLN Taryfa nieskonfigurowana").
    _tariffHeaderTextV412() {
      const label = this._getTariffLabel(), currency = this._tariffHeaderCurrencyV3();
      const status = ['Shared tariff not confirmed','Wspólna taryfa niepotwierdzona','Tariff unavailable','Taryfa niedostępna','Tariff not configured','Taryfa nieskonfigurowana'].includes(label);
      return status || !currency ? label : `${currency} ${label}`;
    }

    _tariffHeaderCurrencyV3() {
      return this._sharedTariffNeedsConfirmationV3() ? '' : this._tariffCurrency();
    }

    _getTariffLabel() {
      if (this._sharedTariffNeedsConfirmationV3()) return this._lang === 'pl' ? 'Wspólna taryfa niepotwierdzona' : 'Shared tariff not confirmed';
      const custom = Object.hasOwn(this._config, 'tariff_profile') ? this._config.tariff_profile : this._sharedTariffProfile;
      if (Object.hasOwn(this._config, 'tariff_profile') || custom != null) return this._getTariffV3().valid
        ? `${custom.name || custom.type || 'Custom'} · ${custom.priceBasis === 'net' ? (this._lang === 'pl' ? 'netto' : 'net') : (this._lang === 'pl' ? 'brutto' : 'gross')} · ${custom.timezone}`
        : (this._lang === 'pl' ? 'Taryfa niedostępna' : 'Tariff unavailable');
      const c = this._config;
      const mode = c.energy_tariff_mode || 'flat';
      const cur = c.currency || this._hass?.config?.currency || '';
      if (this._getAvgRate() === null) return this._lang === 'pl' ? 'Taryfa nieskonfigurowana' : 'Tariff not configured';
      const suffix = this._lang === 'pl' ?
        { 'day_night': '/kWh (dzień/noc)', 'weekday_weekend': '/kWh (roboczy/weekend)' } :
        { 'day_night': '/kWh (day/night)', 'weekday_weekend': '/kWh (weekday/weekend)' };
      switch (mode) {
        case 'day_night': return c.energy_price_day + '/' + c.energy_price_night + ' ' + cur + (suffix['day_night'] || '');
        case 'weekday_weekend': return c.energy_price_weekday + '/' + c.energy_price_weekend + ' ' + cur + (suffix['weekday_weekend'] || '');
        case 'mixed': return 'mix: ' + c.energy_price_wd_day + '/' + c.energy_price_wd_night + '/' + c.energy_price_we_day + '/' + c.energy_price_we_night + ' ' + cur;
        default: return c.energy_price + ' ' + cur + '/kWh';
      }
    }


    static getStubConfig() {
      return {
        type: 'custom:ha-energy-email',
        title: 'Energy Email Reports'
      };
    }

    _state(entity_id, fallback = '0') {
      if (!this._hass) return fallback;
      const s = this._hass.states[entity_id];
      return s ? s.state : fallback;
    }

    _attr(entity_id, attr, fallback = null) {
      if (!this._hass) return fallback;
      const s = this._hass.states[entity_id];
      return s && s.attributes[attr] !== undefined ? s.attributes[attr] : fallback;
    }

    _float(v, fallback = 0) {
      const n = parseFloat(v);
      return isNaN(n) ? fallback : n;
    }

    _fmt(v, decimals = 2) {
      return createFormatUi(this._hass?.locale?.language || this._hass?.language || this._lang || 'en').number(this._float(v), {minimumFractionDigits:decimals, maximumFractionDigits:decimals});
    }

    // --- auto-discovery ---

    _ensureInitialDiscovery() {
      if (['preview','config'].includes(this._activeTab) || this._discoveryDone || this._initialDiscoveryPromise || !this.isConnected ||
        !this._hass?.callWS || !this._emailIdentity(this._hass).online) return;
      // Preserve occupancy until the old discovery settles. A normal hass
      // update or mount can then resume discovery with a fresh context token.
      const token = this._emailContextToken();
      const operation = this._discoverAll();
      this._initialDiscoveryPromise = operation;
      operation.catch(e => { if (this.isConnected) this._renderError(e); }).finally(() => {
        if (this._initialDiscoveryPromise === operation) this._initialDiscoveryPromise = null;
        if (!this._emailContextMatches(token)) this._ensureInitialDiscovery();
      });
    }

    async _discoverAll() {
      const token = this._emailContextToken();
      await this._loadEmailBackendConfig();
      if (!this._emailContextMatches(token)) return;
      await this._ensureHelpers();
      if (!this._emailContextMatches(token)) return;
      this._discoverRecipient();
      this._discoveryDone = true;
      this._render();
      // Fetch recorder stats in background (for period views)
      this._fetchAllPeriodStats().then(() => {
        // Incomplete, absent and failed reads have no totals cache, but their
        // settled status must still replace the initial empty state on quiet HA.
        if (this._emailContextMatches(token)) this._render();
      }).catch(() => {});
    }

    // --- HA-native persistent storage via input_text helpers ---

    // Helper config: 'key' is our logical name, 'name' generates entity_id (HA slugifies name → entity_id)
    // e.g. name "Energy Email Recipient" → input_text.energy_email_recipient
    static get HELPERS() {
      return [
        { key: 'recipient', name: 'Energy Email Recipient', max: 255 },
        { key: 'service', name: 'Energy Email Service', max: 100 },
        { key: 'daily_time', name: 'Energy Email Daily Time', max: 5 },
        { key: 'weekly_time', name: 'Energy Email Weekly Time', max: 5 },
        { key: 'weekly_day', name: 'Energy Email Weekly Day', max: 3 },
        { key: 'monthly_time', name: 'Energy Email Monthly Time', max: 5 },
        { key: 'price', name: 'Energy Email Price', max: 10 },
        { key: 'excluded', name: 'Energy Email Excluded', max: 255 },
      ];
    }

    // Resolve helper key → entity_id by scanning hass.states for matching friendly_name
    _helperEntity(key) {
      const cfg = HAEnergyEmail.HELPERS.find(h => h.key === key);
      if (!cfg) return null;
      // First try exact slug match (name lowercased, spaces→underscores)
      const slug = cfg.name.toLowerCase().replace(/\s+/g, '_');
      const directEid = `input_text.${slug}`;
      if (this._hass?.states?.[directEid]) return directEid;
      // Fallback: scan all input_text entities for matching friendly_name
      if (this._hass?.states) {
        for (const [eid, state] of Object.entries(this._hass.states)) {
          if (eid.startsWith('input_text.energy_email') && state.attributes?.friendly_name === cfg.name) return eid;
        }
      }
      return directEid; // return expected eid even if not found yet
    }

    async _ensureHelpers() {
      if (this._helpersChecked) return;
      this._helpersChecked = true;
      // Opening a card must not create entities or change the household configuration.
      this._helpersReady = HAEnergyEmail.HELPERS.every(helper =>
        !!this._hass?.states?.[this._helperEntity(helper.key)]);
      this._loadFromHelpers();
    }

    _loadFromHelpers() {
      const s = this._hass?.states;
      if (!s) return;
      const read = (key) => {
        const eid = this._helperEntity(key);
        return this._readHelper(key);
      };
      const recipient = read('recipient');
      const service = read('service');
      const dailyTime = read('daily_time');
      const weeklyTime = read('weekly_time');
      const weeklyDay = read('weekly_day');
      const monthlyTime = read('monthly_time');
      const price = read('price');
      if (this._hass?.user?.is_admin === true && recipient && recipient.includes('@')) this._detectedRecipient = recipient;
      if (this._hass?.user?.is_admin === true && service && service.length > 0) this._detectedService = service;
      if (/^\d{2}:\d{2}$/.test(dailyTime)) this._scheduleDefaults.daily = dailyTime;
      if (/^\d{2}:\d{2}$/.test(weeklyTime)) this._scheduleDefaults.weekly_time = weeklyTime;
      if (weeklyDay && weeklyDay.length >= 3) this._scheduleDefaults.weekly_day = weeklyDay;
      if (/^\d{2}:\d{2}$/.test(monthlyTime)) this._scheduleDefaults.monthly_time = monthlyTime;
      if (price && !isNaN(parseFloat(price)) && parseFloat(price) >= 0) this._config.energy_price = parseFloat(price);
      const excluded = read('excluded');
      if (excluded) this._excludedDevices = new Set(excluded.split(',').map(s => s.trim()).filter(Boolean));
    }

    _requireAdmin() {
      if (this._hass?.user?.is_admin === true && this._hass.connected !== false && this._hass.connection?.connected !== false && (!this._emailContextIdentity || this._serverSchedules.online())) return true;
      this._showToast(this._lang === 'pl' ? 'Tylko administrator może zmieniać ustawienia i wysyłać raporty.' : 'Only administrators can change settings and send reports.');
      return false;
    }

    async _saveToHelper(key, value) {
      const token = this._emailContextToken(), source = this._hass;
      if (!this._requireAdmin()) return false;
      const eid = this._helperEntity(key);
      const helper = this._hass?.states?.[eid];
      const text = String(value ?? '');
      try {
        if (helper) {
          // input_text can acknowledge an invalid length without updating its state.
          const { min, max } = helper.attributes || {};
          if ((Number.isFinite(min) && text.length < min) ||
              (Number.isFinite(max) && text.length > max)) throw new Error('Invalid helper value length');
          await source.callService('input_text', 'set_value', { entity_id: eid, value: text });
        } else {
          localStorage.setItem(`ha-energy-email-${key}`, text);
        }
        return this._emailContextCurrent(token);
      } catch (e) {
        if (!this._emailContextCurrent(token)) return false;
        this._showToast(this._lang === 'pl'
          ? 'Nie udało się zapisać ustawienia. Poprzednia wartość pozostaje bez zmian.'
          : 'Could not save this setting. The previous value is unchanged.');
        return false;
      }
    }

    _readHelper(key) {
      const eid = this._helperEntity(key);
      const s = this._hass?.states?.[eid];
      if (s && s.state && s.state !== 'unknown' && s.state !== '') return s.state;
      // Fallback to localStorage
      try { return localStorage.getItem(`ha-energy-email-${key}`) || ''; } catch(e) { return ''; }
    }

    _emailIdentity(hass) {
      return { user: hass?.user?.id ?? hass?.user ?? null, admin: hass?.user?.is_admin === true,
        connection: hass?.connection ?? null, online: !!hass && hass.connected !== false && hass.connection?.connected !== false };
    }

    _clearEmailContext() {
      this._clearActionFocus();
      this._mailPreview?.clearPreview();
      this._mailPresentation?.clear();
      this._emailContextVersion++;
      this.shadowRoot?.replaceChildren();
      this._backendConfigRead = null;
      this._emailBackendChecked = true;
      this._emailBackendAvailable = false;
      this._emailBackendConfig = null;
      this._emailBackendError = null;
      this._emailBackendMissing = false;
      this._emailBackendNotLoaded = false;
      this._emailBackendReportsUnsupported = false;
      this._backendReportPreviews = {};
      this._emailSchedules = [];
      this._scheduleBusy = {};
      this._detectedRecipient = null;
      this._detectedService = null;
      this._configEntriesChecked = false;
      this._helpersChecked = false;
      this._smtpStatus = null;
      this._sendResult = null;
      this._legacyActionResult = null;
      this._smtpTesting = !!this._smtpRequest;
      this._sending = !!this._emailSendRequest;
      this._scheduleSaveFocus = null;
      this._scheduleShown = ENERGY_SCHEDULE_PAGE; this._schedulePinned = null;
      this._lastSent = {};
      this._lastSentOutcome = {};
    }

    _resetEmailContext(hass) {
      const next = this._emailIdentity(hass), prior = this._emailContextIdentity;
      const changed = !!prior && Object.keys(next).some(key => next[key] !== prior[key]);
      if (changed) this._clearEmailContext();
      this._emailContextIdentity = next;
      return changed;
    }

    _emailContextToken() {
      return { version: this._emailContextVersion, ...this._emailIdentity(this._hass) };
    }

    _emailContextMatches(token) {
      const next = this._emailIdentity(this._hass);
      return token.version === this._emailContextVersion &&
        ['user', 'admin', 'connection', 'online'].every(key => token[key] === next[key]);
    }

    // 4.1.2: the "last sent" time follows the HA profile (12/24 h, zone) like the rest of the card.
    _lastSentTimeV412() {
      const now = new Date().toISOString();
      try { return createFormatUi.forHass(this._hass).dateTime(now) || now; } catch (_) { return now; }
    }

    _emailContextCurrent(token) {
      const next = this._emailIdentity(this._hass);
      return token.version === this._emailContextVersion && next.admin && next.online &&
        (!this._emailContextIdentity || this._serverSchedules.online()) &&
        ['user', 'admin', 'connection', 'online'].every(key => token[key] === next[key]);
    }

    _projectCalendarPreview(raw, message) {
      const numeric = value => typeof value === 'number' && Number.isFinite(value) ? value : null;
      const stamp = value => typeof value === 'string' && value.length <= 64 &&
        /^\d{4}-\d{2}-\d{2}T[\d:.]+(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value));
      if (!raw || raw.cadence !== message.cadence || raw.period?.cadence !== message.cadence ||
        raw.period?.semantics !== 'previous_completed_calendar_period' || !stamp(raw.period.start) || !stamp(raw.period.end) ||
        Date.parse(raw.period.end) <= Date.parse(raw.period.start) || !['ready', 'partial', 'no_data', 'unsupported'].includes(raw.status) ||
        !Array.isArray(raw.source_ids) || raw.source_ids.length > 500 ||
        raw.source_ids.some(id => typeof id !== 'string' || !/^[\w.:-]{1,255}$/.test(id)) ||
        !(raw.total_kwh === null || numeric(raw.total_kwh) !== null)) throw { code: 'invalid_response' };
      try { if (typeof raw.effective_timezone !== 'string' || raw.effective_timezone.length > 128) throw 0;
        const actualZone = new Intl.DateTimeFormat('en', { timeZone: raw.effective_timezone }).resolvedOptions().timeZone;
        if (message.timezone && actualZone !== new Intl.DateTimeFormat('en', { timeZone: message.timezone }).resolvedOptions().timeZone) throw 0;
      } catch (_) { throw { code: 'invalid_response' }; }
      const value = { cadence: raw.cadence, effective_timezone: raw.effective_timezone, status: raw.status,
        period: { start: raw.period.start, end: raw.period.end, cadence: raw.period.cadence, semantics: raw.period.semantics },
        source_count: raw.source_ids.length,
        total_kwh: raw.status === 'ready' ? numeric(raw.total_kwh) : null,
        total_cost: numeric(raw.total_cost), energyCost: numeric(raw.energyCost), variableCost: numeric(raw.variableCost),
        usageCost: numeric(raw.usageCost), fixedMonthly: numeric(raw.fixedMonthly),
        currency: typeof raw.currency === 'string' && /^[A-Z]{3}$/.test(raw.currency) ? raw.currency : null,
        priceBasis: ['gross', 'net'].includes(raw.priceBasis) ? raw.priceBasis : null,
        tariff_complete: typeof raw.tariff_complete === 'boolean' ? raw.tariff_complete : null };
      return { state: value.status === 'partial' || (value.status === 'ready' && value.total_kwh === null) ? 'partial' :
        ['no_data','unsupported'].includes(value.status) ? 'no_data' : 'success', value };
    }


    async _emailReadonlyWs(hass, message) {
      const delay = Number.isFinite(this._emailReadonlyTimeoutMs) && this._emailReadonlyTimeoutMs > 0 ? this._emailReadonlyTimeoutMs : 15000;
      let timer;
      try {
        return await Promise.race([hass.callWS(message), new Promise((_, reject) => {
          timer = setTimeout(() => reject({code:'readonly_timeout'}), delay);
        })]);
      } finally { clearTimeout(timer); }
    }

    async _loadEmailBackendConfig(options = {}) {
      const hass = this._hass;
      if (hass?.user?.is_admin !== true || hass.connected === false || hass.connection?.connected === false ||
        (this._emailContextIdentity && !this._serverSchedules.online())) return null;
      if (this._backendConfigRead) return this._backendConfigRead;
      if (!hass?.callWS) { this._emailBackendChecked = true; this._emailBackendAvailable = false; return null; }
      const token = this._emailContextToken();
      const operation = (async () => {
        try {
          const resp = await this._emailReadonlyWs(hass, { type: 'ha_tools_email/get_config' });
          if (!this._emailContextCurrent(token)) return null;
          this._emailBackendChecked = true;
          this._emailBackendMissing = this._emailBackendNotLoaded = false;
          this._emailBackendConfig = resp || {};
          this._emailSchedules = Array.isArray(resp?.schedules) ? resp.schedules : [];
          this._emailBackendError = null;
          if (resp?.default_recipient && !this._config.recipient && !this._detectedRecipient) this._detectedRecipient = resp.default_recipient;
          let reportsUnsupported = false;
          const previews = {};
          await Promise.all(['daily', 'weekly', 'monthly'].map(async cadence => {
            try { previews[cadence] = await this._emailReadonlyWs(hass, { type: 'ha_tools_email/preview_energy_report', cadence }); }
            catch (e) { previews[cadence] = null; if (e?.code === 'unknown_command') reportsUnsupported = true; }
          }));
          if (!this._emailContextCurrent(token)) return null;
          this._backendReportPreviews = previews;
          this._emailBackendReportsUnsupported = reportsUnsupported;
          this._emailBackendAvailable = true;
          this._render();
          return resp;
        } catch (e) {
          if (!this._emailContextCurrent(token)) return null;
          this._emailBackendChecked = true; this._emailBackendAvailable = false;
          this._emailBackendConfig = null; this._emailSchedules = [];
          this._emailBackendMissing = e?.code === 'unknown_command';
          this._emailBackendNotLoaded = energyNotLoadedV53(e);
          this._emailBackendError = 'Email configuration read unavailable';
          if (options.showErrors) this._showToast(this._emailBackendNotLoaded ? this._notLoadedText() : this._lang === 'pl' ? 'Nie udało się odczytać konfiguracji email.' : 'Email configuration could not be read.');
          this._render(); return null;
        }
      })();
      this._backendConfigRead = operation;
      try { return await operation; } finally { if (this._backendConfigRead === operation) this._backendConfigRead = null; }
    }


    _notLoadedText() { return energyNotLoadedTextV53(this._lang === 'pl', this._hass?.user?.is_admin === true); }

    // Before a send: the integration may have been started since the card last asked.
    async _stillNotLoaded() {
      if (!this._sending && !this._smtpTesting) await this._loadEmailBackendConfig();
      return this._emailBackendNotLoaded;
    }

    _getEnergySchedule(cadence) {
      return this._serverSchedules.model().rows.find(s => s.kind === 'energy_report' && s.cadence === cadence) || (this._emailSchedules || []).find(s => s && s.kind === 'energy_report' && s.cadence === cadence) || null;
    }

    _defaultScheduleTime(cadence) {
      if (cadence === 'weekly') return this._scheduleDefaults.weekly_time || '08:00';
      if (cadence === 'monthly') return this._scheduleDefaults.monthly_time || '08:00';
      return this._scheduleDefaults.daily || '07:30';
    }

    _splitRecipients(value) {
      return String(value || '').split(',').map(v => v.trim()).filter(Boolean);
    }

    _scheduleRecipients(cadence) {
      const input = this.shadowRoot?.getElementById('schedule-recipients-' + cadence);
      if (input) return this._splitRecipients(input.value);
      const schedule = this._getEnergySchedule(cadence) || this._legacySchedules?.[cadence];
      const recipients = this._serverSchedules.recipientsFor(schedule?.id) ?? (Array.isArray(schedule?.recipients) ? schedule.recipients : []);
      if (recipients.length) return recipients;
      const recipient = this._getRecipient();
      return recipient ? [recipient] : [];
    }

    _discoverRecipient() {
      if (this._hass?.user?.is_admin !== true) return;
      if (!this._config.recipient && !this._detectedRecipient && this._emailBackendConfig?.default_recipient) {
        this._detectedRecipient = this._emailBackendConfig.default_recipient;
        return;
      }
      // Try to get SMTP recipient from HA helper first
      if (!this._config.recipient && !this._detectedRecipient) {
        const savedRecipient = this._readHelper('recipient');
        if (savedRecipient && savedRecipient.includes('@')) { this._detectedRecipient = savedRecipient; return; }
        // Try config_entries API to get ha_tools_email default recipient
        if (!this._detectedRecipient && !this._configEntriesChecked) {
          this._configEntriesChecked = true;
          const token = this._emailContextToken(), source = this._hass;
          source.callWS({ type: 'config/config_entries' }).then(entries => {
            if (!this._emailContextCurrent(token)) return;
            const haToolsEntry = entries.find(e => e.domain === 'ha_tools_email');
            if (haToolsEntry && haToolsEntry.data) {
              const r = haToolsEntry.data.default_recipient;
              if (r) { this._detectedRecipient = r; this._render(); }
            }
          }).catch(() => {});
        }
      }
    }

    _getRecipient() {
      if (this._hass?.user?.is_admin !== true) return '';
      if (this._config.recipient) return this._config.recipient;
      if (this._detectedRecipient) return this._detectedRecipient;
      return '';
    }

    async _saveRecipient(email) {
      const token = this._emailContextToken();
      if (!await this._saveToHelper('recipient', email)) return false;
      if (!this._emailContextCurrent(token)) return false;
      this._detectedRecipient = email;
      this._render();
      return true;
    }

    _devices() {
      const manual = this._attr('sensor.energy_report_devices', 'devices');
      if (manual && Array.isArray(manual) && manual.length > 0) {
        return manual;
      }
      return [];
    }

    _getOverviewDataForPeriod(period) {
      return this._getAutoDataForPeriod(period === 'total' ? 'month' : period);
    }

    _getAutoDataForPeriod(period) {
      if (['error', 'no_data', 'no_sources'].includes(this[`_periodStatus_${period}`])) return [];
      const cached = this[`_periodCache_${period}`];
      return Array.isArray(cached) ? [...cached].sort((a, b) => b.month - a.month) : [];
    }

    async _fetchRecorderStats(period) {
      if(!this._analysisLegacyAllowedV53())return;
      const hours = { day: 24, week: 168, month: 720 }[period];
      if (!hours || !this._hass?.callWS) return;
      const cacheKey = `_periodCache_${period}`;
      const statusKey = `_periodStatus_${period}`;
      const read = this._createEnergyReadV3();
      this[statusKey] = 'no_data';
      const end = new Date(Math.floor(Date.now() / 3600000) * 3600000);
      const start = new Date(end.getTime() - hours * 3600000);
      this[`_periodWindow_${period}`] = { start: start.toISOString(), end: end.toISOString() };
      try {
        const prefs = await read.hass.callWS({ type: 'energy/get_prefs' });
        const ids = energyImportIds(prefs);
        if (!ids.length) { this[statusKey] = 'no_sources'; return; }
        const rawMetadata = await read.hass.callWS({ type: 'recorder/get_statistics_metadata', statistic_ids: ids });
        const metadata = Array.isArray(rawMetadata) ? Object.fromEntries(rawMetadata.map(row => [row.statistic_id, row])) : (rawMetadata || {});
        const stats = await read.hass.callWS({ type: 'recorder/statistics_during_period',
          start_time: start.toISOString(), end_time: end.toISOString(), statistic_ids: ids,
          period: 'hour', types: ['change'] });
        await this._loadSharedTariffProfile();
        if (!read.current()) return false;
        const result = [], measured = [], coverage = [];
        let unsupported = false;
        const hasSamples = ids.some(id => stats?.[id]?.length);
        for (const id of ids) {
          const meta = metadata[id];
          const unit = meta?.statistics_unit_of_measurement || meta?.unit_of_measurement;
          if (meta?.has_sum !== true || !energyFactor(unit) || (meta.unit_class && meta.unit_class !== 'energy')) {
            unsupported = true;
            coverage.push({ id, measuredHours: 0, expectedHours: hours, complete: false, status: 'unsupported' });
            continue;
          }
          const buckets = new Map(), rejected = new Set();
          let invalid = false;
          for (const point of stats?.[id] || []) {
            const stamp = energyTimestamp(point.start);
            const change = typeof point.change === 'number' ? point.change : NaN;
            if (!Number.isFinite(stamp) || stamp < start.getTime() || stamp >= end.getTime() ||
                (stamp - start.getTime()) % 3600000 !== 0 || buckets.has(stamp) || rejected.has(stamp) || !Number.isFinite(change) || change < 0) {
              invalid = true;
              if (Number.isFinite(stamp)) { buckets.delete(stamp); rejected.add(stamp); }
              continue;
            }
            buckets.set(stamp, change);
          }
          const complete = buckets.size === hours && !invalid;
          coverage.push({ id, measuredHours: buckets.size, expectedHours: hours, complete, status: complete ? 'ready' : 'partial' });
          if (!buckets.size) continue;
          const kwh = [...buckets.values()].reduce((sum, value) => sum + value * energyFactor(unit), 0);
          measured.push({ id, unit, buckets });
          result.push({ name: read.hass.states?.[id]?.attributes?.friendly_name || meta.name || id,
            key: id, entity_id: id, month: kwh, lastMonth: null, complete,
            measuredHours: buckets.size, expectedHours: hours,
            cost: complete ? this._bucketCost(buckets, unit) : null, source: 'recorder' });
        }
        if (!read.current()) return false;
        this[`_periodRaw_${period}`] = measured;
        this[cacheKey] = result;
        this[`_periodCoverage_${period}`] = { measuredHours: coverage.reduce((sum, row) => sum + row.measuredHours, 0), expectedHours: ids.length * hours, sources: coverage };
        this[statusKey] = coverage.every(row => row.complete) ? 'ready' : unsupported ? 'unsupported' : hasSamples ? 'partial' : 'no_data';
        this[`_periodCacheTime_${period}`] = Date.now();
      } catch (e) {
        if (!read.current()) return false;
        // Home Assistant answers energy/get_prefs with not_found until Energy is set up.
        this[statusKey] = ['not_found', 'unknown_command', 'energy_not_configured'].includes(e?.code) ? 'not_configured' : 'error';
        console.warn('Energy Email: complete Recorder period data unavailable');
      } finally {
        if (read.current()) this._initialMeasurementsSettledV3 = true;
      }
    }

    // Coalesce refreshes and retry unavailable data without polling every HA update.
    async _fetchAllPeriodStats() {
      if(!this._analysisLegacyAllowedV53())return;
      if (this._periodRefreshPromise) return this._periodRefreshPromise;
      let interrupted = false;
      this._lastPeriodRefresh = Date.now();
      // One accepted source/window epoch for each complete period; no cross-period race.
      this._periodRefreshPromise = (async () => {
        for (const period of ['day', 'week', 'month']) {
          if (await this._fetchRecorderStats(period) === false) {
            // A stale tab/mount read supplied no current data. Keep the next
            // normal hass update eligible. Only an unfinished first load
            // resumes after this complete refresh releases its occupancy.
            this._lastPeriodRefresh = 0;
            interrupted = true;
            break;
          }
        }
      })();
      try { await this._periodRefreshPromise; }
      finally {
        this._periodRefreshPromise = null;
        if (interrupted && !this._initialMeasurementsSettledV3 && this._activeTab === 'overview') queueMicrotask(() => {
          const guard = this._getTariffHostV3().guard;
          if (this.isConnected && guard.available(guard.observe())) {
            this._fetchAllPeriodStats().then(() => { if (this.isConnected) this._render(); }).catch(() => {});
          }
        });
      }
    }





    // --- main render ---

    _renderPreservingDrafts() {
      const root = this.shadowRoot;
      const focused = root.activeElement;
      const focusId = focused?.id;
      const focusTab = focused?.dataset?.tab;
      const selection = focused?.selectionStart != null ? [focused.selectionStart, focused.selectionEnd, focused.selectionDirection] : null;
      const fields = [...root.querySelectorAll('input[id], select[id], textarea[id]')].map(field => ({ id: field.id, value: field.value, checked: field.checked }));
      const tabsScroll = root.querySelector('.tabs')?.scrollLeft || 0;
      this._render();
      // Reopen an unsaved inline tariff editor without committing the draft.
      if (fields.some(field => field.id === 'price-input')) root.getElementById('price-display')?.click();
      for (const saved of fields) {
        const field = root.getElementById(saved.id);
        if (!field) continue;
        field.value = saved.value;
        if (typeof saved.checked === 'boolean') field.checked = saved.checked;
      }
      const target = focusId ? root.getElementById(focusId) : [...root.querySelectorAll('[data-tab]')].find(el => el.dataset.tab === focusTab);
      target?.focus({ preventScroll: true });
      if (selection && target?.setSelectionRange) target.setSelectionRange(...selection);
      const tabs = root.querySelector('.tabs');
      if (tabs) tabs.scrollLeft = tabsScroll;
    }

    _clearActionFocus() {
      const pending = this._actionFocus;
      if (!pending) return;
      this.ownerDocument.removeEventListener('focusin', pending.onFocus, true);
      this.ownerDocument.defaultView.removeEventListener('blur', pending.onBlur);
      this.ownerDocument.defaultView.removeEventListener('offline', pending.onBlur);
      pending.context.connection?.removeEventListener?.('disconnected', pending.onBlur);
      pending.context.connection?.removeEventListener?.('ready', pending.onBlur);
      this._actionFocus = null;
    }

    _rememberActionFocus(id) {
      const origin = this.shadowRoot.activeElement;
      if (!this.isConnected || origin?.id !== id) return;
      this._clearActionFocus();
      const pending = { id, anchor: origin, tab: this._activeTab, context: this._emailContextToken() };
      // A late response must not undo the user's move away, even a brief one.
      pending.onFocus = event => { if (!event.composedPath().includes(pending.anchor)) this._clearActionFocus(); };
      pending.onBlur = () => this._clearActionFocus();
      this._actionFocus = pending;
      this.ownerDocument.addEventListener('focusin', pending.onFocus, true);
      this.ownerDocument.defaultView.addEventListener('blur', pending.onBlur);
      this.ownerDocument.defaultView.addEventListener('offline', pending.onBlur);
      pending.context.connection?.addEventListener?.('disconnected', pending.onBlur);
      pending.context.connection?.addEventListener?.('ready', pending.onBlur);
    }

    _checkActionFocus() {
      const pending = this._actionFocus;
      if (pending && (!this.isConnected || pending.tab !== this._activeTab ||
          !this._emailContextCurrent(pending.context) || this.shadowRoot.activeElement !== pending.anchor)) this._clearActionFocus();
    }

    _restoreActionFocus() {
      const pending = this._actionFocus;
      if (!pending) return;
      const root = this.shadowRoot;
      const visible = el => el && !el.disabled && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
      const legacy = /^(enable|disable)-(daily|weekly|monthly)$/.test(pending.id);
      const busy = legacy ? !!this._automationRequest : pending.id === 'btn-smtp-test' ? this._smtpTesting : this._sending;
      const alternate = legacy ? root.getElementById(pending.id.replace(/^(enable|disable)/, value => value === 'enable' ? 'disable' : 'enable')) : null;
      const anchor = root.getElementById('tab-content');
      const target = busy ? anchor : [root.getElementById(pending.id), alternate, root.getElementById('email-tab-' + pending.tab), root.getElementById('email-tab-select'), anchor].find(visible);
      if (visible(target)) { pending.anchor = target; target.focus({ preventScroll: true }); }
      if (!busy || root.activeElement !== pending.anchor) this._clearActionFocus();
    }

    _render() {
      if (!this._hass) return;
      const periodFormat = createFormatUi();
      const periodContext = this._getTariffHostV3().guard.snapshot();
      const periodUi = periodFormat.capturePeriods(this.shadowRoot, this._periodUiContextV4, periodContext);
      this._periodUiContextV4 = periodContext;
      this._checkActionFocus();
      const renderToken = this._emailContextVersion;
      const focus = this.shadowRoot.activeElement;
      const focusId = focus?.id;
      const selection = typeof focus?.selectionStart === 'number' ? [focus.selectionStart, focus.selectionEnd, focus.selectionDirection] : null;
      const formFields = [...this.shadowRoot.querySelectorAll('input[id], select[id], textarea[id]')]
        .filter(field => !field.id.startsWith('schedule-') && field.id !== 'email-tab-select')
        .map(field => ({ id: field.id, value: field.value, checked: field.checked }));
      const L = this._lang === 'pl';
      const recipient = this._getRecipient();
      const analysisOverview = this._activeTab === 'overview' && !this._analysisHostV53?.legacyAllowed();
      const recipientDisplay = analysisOverview ? (L ? 'Analiza energii' : 'Energy analysis') : this._activeTab==='preview' ? (L ? 'Raport energii w Home Assistant' : 'Energy report in Home Assistant') : recipient
        ? `${L ? 'Do' : 'To'}: ${_esc(recipient)}`
        : (L ? 'Nie ustawiono odbiorcy' : 'No recipient set');
      this.shadowRoot.innerHTML = `
        <style>${LOCAL_BENTO_CSS}

  /* ===== BENTO DESIGN SYSTEM (local fallback) ===== */

  :host {
            font-family: var(--hat-font, var(--_hat-font));
          }

          .card { container-type: inline-size; container-name: energy-card; background: var(--bento-card); border: 1px solid var(--bento-border); border-radius: var(--bento-radius-md); padding: 24px; box-shadow: var(--bento-shadow-sm); box-sizing: border-box; max-width: 100%; overflow: hidden; }
          .header { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
          .header-icon { font-size: 24px; }
          .header-title { font-size: 17px; font-weight: 700; color: var(--bento-text); }
          .header-sub { font-size: 12px; color: var(--bento-text-secondary); margin-top: 1px; }
          .tabs { display: flex; gap: 4px; border-bottom: 2px solid var(--bento-border); margin-bottom: 16px; overflow-x: auto; overflow-y: hidden; scrollbar-width: thin; scrollbar-color: var(--bento-border) transparent; -webkit-overflow-scrolling: touch; }
          .tabs::-webkit-scrollbar { height: 4px; }
          .tabs::-webkit-scrollbar-track { background: transparent; }
          .tabs::-webkit-scrollbar-thumb { background: var(--bento-border); border-radius: 4px; }
          .tab-btn { padding: 8px 16px; border: none; background: transparent; cursor: pointer; font-size: 14px; font-weight: 500; color: var(--bento-text-secondary); border-bottom: 2px solid transparent; margin-bottom: -2px; transition: all .2s; white-space: nowrap; font-family: var(--hat-font, var(--_hat-font)); border-radius: 0; }
          .tab-btn:hover { color: var(--bento-primary); background: var(--bento-primary-light); }
          .tab-btn.active { color: var(--bento-primary); border-bottom-color: var(--bento-primary); font-weight: 600; }
          .grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 12px; margin-bottom: 16px; }
          .grid3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(100px, 1fr)); gap: 12px; margin-bottom: 16px; }
          @media (max-width: 768px) { .grid3 { grid-template-columns: repeat(2, 1fr); } }
          @media (max-width: 480px) { .grid3 { grid-template-columns: 1fr; } .grid2 { grid-template-columns: repeat(2, 1fr); } }
          .stat { background: var(--bento-bg); border: 1px solid var(--bento-border); border-radius: var(--bento-radius-sm); padding: 16px; text-align: center; min-width: 0; overflow: hidden; box-sizing: border-box; }
          .stat-value { font-size: 24px; font-weight: 700; color: var(--bento-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          .stat-label { font-size:12px; font-weight: 500; color: var(--bento-text-secondary); text-transform: uppercase; letter-spacing: .4px; margin-top: 2px; }
          .stat-sub { font-size:12px; color: var(--bento-text-secondary); margin-top: 3px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          .stat-sub.source-coverage { white-space: normal; overflow-wrap: break-word; }
          .section-title { font-size: 14px; font-weight: 600; color: var(--bento-text-secondary); text-transform: uppercase; letter-spacing: .5px; margin: 16px 0 8px; }
          .device-row { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: var(--bento-radius-xs); transition: background .15s; box-sizing: border-box; max-width: 100%; overflow: hidden; }
          .device-row:hover { background: var(--bento-primary-light); }
          .device-name { flex: 1; font-size: 14px; color: var(--bento-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
          .device-val { font-size: 12px; font-weight: 600; color: var(--bento-primary); min-width: 70px; text-align: right; white-space: nowrap; flex-shrink: 0; }
          .device-bar-wrap { flex: 1; background: var(--bento-border); border-radius: 4px; height: 6px; overflow: hidden; }
          .device-bar { height: 100%; background: var(--bento-primary); border-radius: 4px; transition: width .4s; }
          .schedule-card { border: 1px solid var(--bento-border); border-radius: var(--bento-radius-sm); padding: 16px; margin-bottom: 12px; box-sizing: border-box; max-width: 100%; overflow: hidden; }
          .schedule-card .config-input { box-sizing: border-box; min-width: 0; max-width: 100%; }
          .schedule-card input:not([type="checkbox"]), .schedule-card select { min-height: 44px; min-width: 44px; box-sizing: border-box; }
          .schedule-toggle { display: inline-flex; align-items: center; min-height: 44px; min-width: 44px; gap: 8px; cursor: pointer; }
          .schedule-toggle input[type="checkbox"] { width: 24px; height: 24px; flex: 0 0 24px; margin: 0; }
          .schedule-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; overflow: hidden; }
          .schedule-name { font-size: 14px; font-weight: 600; color: var(--bento-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
          .badge { display: inline-flex; align-items: center; gap: 4px; padding: 3px 12px; border-radius: 20px; font-size:12px; font-weight: 600; text-transform: uppercase; letter-spacing: .4px; }
          .badge-ok { background: var(--bento-success-light); color: var(--energy-value-green,#166534); }
          .badge-er { background: var(--bento-error-light); color: var(--energy-value-red,#b91c1c); }
          .badge-wa { background: var(--bento-warning-light); color: var(--energy-value-amber,#92400e); }
          .badge-pr { background: var(--bento-primary-light); color: var(--bento-text); }
          .badge-auto { background: rgba(139,92,246,.1); color: var(--energy-value-purple,#6d28d9); }
          .schedule-meta { font-size: 12px; color: var(--bento-text-secondary); }
          .schedule-meta span { margin-right: 12px; }
          .btn-row { display: flex; gap: 8px; margin-top: 12px; flex-wrap: wrap; }
          .btn { padding: 8px 16px; border-radius: var(--bento-radius-xs); border: 1.5px solid var(--bento-border); background: var(--bento-card); color: var(--bento-text); font-size: 14px; font-weight: 500; cursor: pointer; font-family: var(--hat-font, var(--_hat-font)); transition: all .2s; }
          .btn:hover { background: var(--bento-bg); }
          .btn:disabled { opacity: .45; cursor: not-allowed; }
          .btn-primary { background: var(--bento-primary); color: var(--bento-on-primary,#fff); border-color: var(--bento-primary); box-shadow: 0 2px 8px rgba(59,130,246,.3); }
          .btn-primary:hover { background: var(--bento-primary-hover); }
          .btn-ok { background: var(--energy-success-button,#166534); color: #fff; border-color: var(--energy-success-button,#166534); }
          .smtp-section { background: var(--bento-bg); border: 1px solid var(--bento-border); border-radius: 12px; padding: 16px; margin-bottom: 16px; }
          .smtp-missing { border-color: #f59e0b40; background: #fef3c720; }
          .smtp-header { display: flex; align-items: center; gap: 12px; }
          .smtp-icon { font-size: 24px; }
          .smtp-title { font-weight: 700; font-size: 14px; color: var(--bento-text); }
          .smtp-detail { font-size: 12px; color: var(--bento-text-secondary); margin-top: 2px; }
          .smtp-detail code { background: var(--bento-border); padding: 1px 8px; border-radius: 4px; font-size:12px; }
          .smtp-actions { display: flex; align-items: center; gap: 12px; margin-top: 12px; flex-wrap: wrap; }
          .smtp-guide { margin-top: 16px; }
          .guide-title { font-weight: 700; font-size: 14px; margin-bottom: 12px; color: var(--bento-text); }
          .guide-steps { display: flex; flex-direction: column; gap: 16px; }
          .guide-step { display: flex; gap: 12px; }
          .step-num { flex-shrink: 0; width: 28px; height: 28px; background: var(--bento-primary); color: var(--bento-on-primary,#fff); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 14px; }
          .guide-step p { margin: 4px 0; font-size: 14px; color: var(--bento-text-secondary); line-height: 1.5; }
          .guide-step pre { background: #1e293b; color: #e2e8f0; padding: 12px; border-radius: 8px; font-size: 12px; overflow-x: auto; line-height: 1.6; white-space: pre; margin: 8px 0; max-width: 100%; box-sizing: border-box; }
          .guide-step a { color: var(--bento-primary); text-decoration: none; }
          .guide-step a:hover { text-decoration: underline; }
          .guide-alt { margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--bento-border); }
          .smtp-table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 8px; }
          .smtp-table th { background: var(--bento-border); padding: 8px 12px; text-align: left; font-weight: 600; }
          .smtp-table td { padding: 8px 12px; border-bottom: 1px solid var(--bento-border); }
          .smtp-table tr:hover td { background: var(--bento-border); }
          .toast { display: none; position: fixed; bottom: 24px; right: 24px; z-index: 9999; background: #1e293b; color: #e2e8f0; padding: 12px 24px; border-radius: var(--bento-radius-sm); font-size: 14px; box-shadow: 0 8px 24px rgba(0,0,0,.3); box-sizing: border-box; max-width: min(368px, calc(100vw - 48px)); }
          .toast.show { display: block; animation: slideUp .3s ease-out; }
          @keyframes slideUp { from { opacity:0; transform: translateY(12px); } to { opacity:1; transform: translateY(0); } }
          .preview-box { background: var(--bento-bg); border: 1px solid var(--bento-border); border-radius: var(--bento-radius-sm); padding: 16px; font-size: 14px; color: var(--bento-text); max-height: 320px; overflow-y: auto; }
          .preview-box h3 { font-size: 15px; margin: 0 0 12px; }
          .preview-box h4 { font-size: 14px; margin: 16px 0 8px; color: var(--bento-text-secondary); }
          .preview-table { width: 100%; border-collapse: collapse; font-size: 12px; }
          .preview-table th { background: var(--bento-border); padding: 5px 8px; text-align: left; font-weight: 600; font-size:12px; }
          .preview-table td { padding: 5px 8px; border-bottom: 1px solid var(--bento-border); }
          .preview-table tr:last-child td { border-bottom: none; }
          .trend-up { color: var(--energy-value-red,#b91c1c); }
          .trend-down { color: var(--energy-value-green,#166534); }
          .pagination-row { display: flex; align-items: center; justify-content: center; gap: 12px; padding: 12px 0 4px; }
          .pagination-btn { padding: 8px 16px; border: 1px solid var(--bento-border); border-radius: var(--bento-radius-xs); background: var(--bento-bg); color: var(--bento-text); font-size: 12px; cursor: pointer; transition: all .15s; }
          .pagination-btn:hover:not([disabled]) { background: var(--bento-primary-light); border-color: var(--bento-primary); color: var(--bento-primary); }
          .pagination-btn[disabled] { opacity: 0.4; cursor: not-allowed; }
          .pagination-info { font-size: 12px; color: var(--bento-text-secondary); }
          .info-row { display: flex; gap: 8px; align-items: flex-start; padding: 12px; background: var(--bento-primary-light); border-radius: var(--bento-radius-xs); margin-bottom: 12px; font-size: 12px; color: var(--bento-text); }
          .info-warn { background: var(--bento-warning-light); }
          .auto-on { color: var(--energy-value-green,#166534); }
          .auto-off { color: var(--energy-value-red,#b91c1c); }
          .auto-unknown { color: var(--energy-value-amber,#92400e); }
          .spinner { display: inline-block; width: 14px; height: 14px; border: 2px solid rgba(255,255,255,.3); border-top-color: #fff; border-radius: 50%; animation: spin .6s linear infinite; margin-right: 8px; vertical-align: middle; }
          @keyframes spin { to { transform: rotate(360deg); } }
          .last-sent { font-size:12px; color: var(--bento-text); margin-top: 4px; }
          .empty-state { text-align: center; padding: 32px 24px; }
          .empty-state .big { font-size: 40px; margin-bottom: 12px; }
          .empty-state .title { font-size: 15px; font-weight: 600; color: var(--bento-text); margin-bottom: 8px; }
          .empty-state .desc { font-size: 14px; color: var(--bento-text-secondary); line-height: 1.6; max-width: 400px; margin: 0 auto; }
          .source-badge { display: inline-flex; align-items: center; gap: 3px; padding: 1px 8px; border-radius: 10px; font-size:12px; font-weight: 600; margin-left: 8px; }
          .source-auto { background: rgba(139,92,246,.1); color: var(--energy-value-purple,#6d28d9); }
          .email-setup { background: var(--bento-warning-light); border: 1px solid rgba(245,158,11,.3); border-radius: var(--bento-radius-sm); padding: 16px; margin-bottom: 16px; }
          .email-setup-title { font-size: 14px; font-weight: 600; color: var(--bento-text); margin-bottom: 8px; }
          .email-input-row { display: flex; gap: 8px; align-items: center; }
          .email-input { flex: 1; padding: 8px 12px; border: 1.5px solid var(--bento-border); border-radius: var(--bento-radius-xs); font-size: 14px; font-family: var(--hat-font, var(--_hat-font)); background: var(--bento-card); color: var(--bento-text); outline: none; }
          .email-input:focus { border-color: var(--bento-primary); box-shadow: 0 0 0 3px var(--bento-primary-light); }
          .email-bar { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; padding: 8px 12px; background: var(--bento-success-light); border-radius: var(--bento-radius-xs); font-size: 12px; color: var(--bento-text); }
          .email-edit-btn { background: none; border: none; color: var(--bento-primary); cursor: pointer; font-size:12px; padding: 2px 8px; font-family: var(--hat-font, var(--_hat-font)); }
          .email-edit-btn:hover { text-decoration: underline; }
          .source-manual { background: var(--bento-success-light); color: var(--energy-value-green,#166534); }
          .config-section { margin-bottom: 24px; }
          .config-section-title { font-size: 14px; font-weight: 700; color: var(--bento-text); margin-bottom: 12px; display: flex; align-items: center; gap: 8px; }
          .device-toggle { display: flex; align-items: center; gap: 12px; padding: 8px 12px; border-radius: var(--bento-radius-xs); transition: background .15s; }
          .device-toggle:hover { background: var(--bento-primary-light); }
          .device-toggle label { flex: 1; font-size: 14px; color: var(--bento-text); cursor: pointer; display: flex; align-items: center; gap: 8px; }
          .device-toggle .dt-val { font-size:12px; color: var(--bento-text-secondary); min-width: 60px; text-align: right; }
          .toggle-switch { position: relative; width: 36px; height: 20px; flex-shrink: 0; }
          .toggle-switch input { opacity: 0; width: 0; height: 0; }
          .toggle-slider { position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background: var(--bento-border); border-radius: 20px; transition: .2s; }
          .toggle-slider::before { content: ''; position: absolute; height: 16px; width: 16px; left: 2px; bottom: 2px; background: #fff; border-radius: 50%; transition: .2s; }
          .toggle-switch input:checked + .toggle-slider { background: var(--bento-primary); }
          .toggle-switch input:checked + .toggle-slider::before { transform: translateX(16px); }
          .config-input-row { display: flex; gap: 8px; align-items: center; margin-bottom: 8px; }
          .config-input-row label { font-size: 12px; color: var(--bento-text-secondary); flex: 0 0 72px; min-width: 0; font-weight: 500; }
          .config-input-row .config-input { box-sizing: border-box; min-width: 0; flex: 1 1 80px; }
          .config-input-row button, .config-input-row span { flex-shrink: 0; }
          .config-input { padding: 8px 12px; border: 1.5px solid var(--bento-border); border-radius: var(--bento-radius-xs); font-size: 14px; background: var(--bento-card); color: var(--bento-text); font-family: var(--hat-font, var(--_hat-font)); }
          .config-input:focus { border-color: var(--bento-primary); outline: none; box-shadow: 0 0 0 3px var(--bento-primary-light); }
          .device-count { font-size:12px; color: var(--bento-text-muted); font-weight: 400; }
          @media (max-width: 768px) {
            .tabs { flex-wrap: nowrap; overflow-x: auto; -webkit-overflow-scrolling: touch; gap: 2px; }
            .tab-btn { padding: 8px 12px; font-size: 12px; white-space: nowrap; }
            .card { padding: 16px; }
            .grid3 { grid-template-columns: repeat(2, 1fr); gap: 8px; }
            .grid2 { grid-template-columns: repeat(2, 1fr); gap: 8px; }
            .stat-value { font-size: 18px; }
            .stat-label { font-size:12px; }
          }
          @media (max-width: 480px) {
            .tabs { gap: 1px; }
            .tab-btn { padding: 5px 8px; font-size:12px; }
            .grid3 { grid-template-columns: 1fr; gap: 8px; }
            .grid2 { grid-template-columns: 1fr; gap: 8px; }
            .stat-value { font-size: 16px; }
          }

          ${this._getTariffHostV3().ui().css}
          .email-action-result{padding:12px;border:1px solid var(--bento-border);border-radius:10px;margin:12px 0;overflow-wrap:break-word}
          .email-action-result p{margin:8px 0 0;line-height:1.5}
          .card a{color:var(--hat-primary, var(--_hat-primary));text-underline-offset:2px}

          :host .ht-result-state--not_checked,:host .ht-result-state--no_data{color:var(--bento-text-secondary,#64748b)}
          .card button,.card select{min-height:44px;min-width:44px;box-sizing:border-box}
          .card :is(button,input,select,[tabindex]):focus-visible{outline:3px solid var(--bento-primary);outline-offset:2px}
          .header>div:last-child{min-width:0}.header-sub{overflow-wrap:break-word}
          #price-display:is(button){font:inherit;white-space:normal;overflow-wrap:break-word;max-width:100%;padding:8px;border:1px dashed var(--bento-primary);border-radius:8px;background:var(--bento-card);color:var(--bento-primary);cursor:pointer}
          .price-inline{display:inline-flex;align-items:center;flex-wrap:wrap;gap:4px;max-width:100%}
          .price-inline input{min-height:44px;box-sizing:border-box}
          .card .tabs{display:flex;flex-wrap:wrap;overflow:visible;max-width:100%;padding-inline:0;row-gap:4px;mask-image:none;-webkit-mask-image:none}
          .card .tab-btn{white-space:nowrap;overflow-wrap:normal;flex:0 1 auto;max-width:100%;min-height:44px;min-width:44px;overflow:hidden;text-overflow:ellipsis}
          .email-tab-picker{display:none}
          .history-actions{display:flex;flex-wrap:wrap;gap:8px}
          .history-actions button{padding:12px 16px;border:1px solid var(--bento-border);border-radius:10px;background:var(--bento-card);color:var(--bento-text);font:inherit;cursor:pointer}
          .history-actions button:focus-visible{outline:3px solid var(--bento-primary);outline-offset:2px}
          .attempt-history p{line-height:1.55}.history-records{font-size:14px}
          .attempt-history{overflow-wrap:break-word;color:var(--bento-text)}
          .history-records{width:100%;border-collapse:collapse}.history-records caption{text-align:left;font-weight:600;padding-block:12px}
          .history-records th,.history-records td{padding:12px;text-align:left;border-bottom:1px solid var(--bento-border);overflow-wrap:break-word}
          @container energy-card (max-width:499px){
            .history-records thead{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
            .history-records,.history-records caption,.history-records tbody{display:block}
            .history-records tbody tr{display:block;border:1px solid var(--bento-border);border-radius:10px;margin-block:12px;padding:8px}
            .history-records tbody td{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr);gap:12px;border:0;padding:8px}
            .history-records tbody td::before{content:attr(data-label);font-weight:600}
          }
          @container energy-card (max-width:279px){.card .tabs{display:none !important}.email-tab-picker{display:block}.email-tab-picker select{width:100%}}


/* Spec 5.3 full-view bridge; shared UI supplies defaults after vendoring. */
:host {
  --bento-primary: var(--hat-primary, var(--_hat-primary));
  --bento-on-primary: var(--hat-on-primary, var(--_hat-on-primary));
  --bento-primary-hover: color-mix(in srgb, var(--hat-primary-fill, var(--_hat-primary-fill)) 90%, var(--hat-text, var(--_hat-text)));
  --bento-primary-light: color-mix(in srgb, var(--hat-primary, var(--_hat-primary)) 8%, transparent);
  --bento-success: var(--hat-good, var(--_hat-good));
  --bento-error: var(--hat-crit, var(--_hat-crit));
  --bento-warning: var(--hat-warn, var(--_hat-warn));
  --bento-bg: var(--hat-bg, var(--_hat-bg));
  --bento-card: var(--hat-card, var(--_hat-card));
  --bento-border: var(--hat-border, var(--_hat-border));
  --bento-text: var(--hat-text, var(--_hat-text));
  --bento-text-secondary: var(--hat-text-2, var(--_hat-text-2));
  --bento-text-muted: var(--hat-text-2, var(--_hat-text-2));
  --bento-radius-xs: var(--hat-radius, var(--_hat-radius));
  --bento-radius-sm: var(--hat-radius, var(--_hat-radius));
  --bento-radius-md: var(--hat-radius, var(--_hat-radius));
  --bento-radius: var(--hat-radius, var(--_hat-radius));
  --bento-shadow-sm: var(--ha-card-box-shadow, none);
  --bento-shadow-md: var(--ha-card-box-shadow, none);
  --bento-shadow-lg: var(--ha-card-box-shadow, none);
  --bento-transition: var(--hat-motion,150ms ease);
  --bento-success-light: color-mix(in srgb, var(--hat-good, var(--_hat-good)) 8%, transparent);
  --bento-error-light: color-mix(in srgb, var(--hat-crit, var(--_hat-crit)) 8%, transparent);
  --bento-warning-light: color-mix(in srgb, var(--hat-warn, var(--_hat-warn)) 8%, transparent);
  --energy-value-blue: var(--hat-primary, var(--_hat-primary));
  --energy-value-amber: var(--hat-warn-text, var(--_hat-warn-text));
  --energy-value-green: var(--hat-good-text, var(--_hat-good-text));
  --energy-value-red: var(--hat-crit-text, var(--_hat-crit-text));
  --energy-value-neutral: var(--hat-text-2, var(--_hat-text-2));
  --energy-value-purple: var(--hat-d2, var(--_hat-d2));
  --energy-success-button: var(--hat-primary-fill, var(--_hat-primary-fill));
  font-family:var(--hat-font, var(--_hat-font));font-size:14px;line-height:20px;color:var(--hat-text, var(--_hat-text));
}

:is(.card,.card-container,.panel-root,ha-card,.stat,.stat-card) { border-radius:var(--hat-radius, var(--_hat-radius));box-shadow:var(--ha-card-box-shadow,none); }
:is(button,.btn,.tab,.tab-btn,.tab-button,input,select,textarea) { font-family:var(--hat-font, var(--_hat-font));font-size:14px;line-height:20px; }
:is(.btn-primary,button.active,.btn.active,.action-btn.active) { background:var(--hat-primary-fill, var(--_hat-primary-fill));color:var(--hat-on-primary, var(--_hat-on-primary));border-color:var(--hat-primary-fill, var(--_hat-primary-fill));box-shadow:none; }
:is(.btn-primary,button.active,.btn.active,.action-btn.active):hover { background:var(--hat-primary-fill, var(--_hat-primary-fill));color:var(--hat-on-primary, var(--_hat-on-primary));filter:brightness(.96); }
.btn-ok { background:var(--hat-primary-fill, var(--_hat-primary-fill));color:var(--hat-on-primary, var(--_hat-on-primary));border-color:var(--hat-primary-fill, var(--_hat-primary-fill)); }
:is(.badge,.status-badge,.tag,.chip,.trend-badge) { min-height:24px;box-sizing:border-box;border:1px solid currentColor;border-radius:999px;background:transparent;font-size:12px;line-height:16px;text-transform:none;letter-spacing:normal; }
:is(.badge-success,.badge-ok,.status-ok,.status-good,.trend-down) { color:var(--hat-good-text, var(--_hat-good-text)); }
:is(.badge-error,.badge-er,.status-error,.status-critical,.trend-up) { color:var(--hat-crit-text, var(--_hat-crit-text)); }
:is(.badge-warning,.badge-wa,.status-warning) { color:var(--hat-warn-text, var(--_hat-warn-text)); }
:is(.stat-value,.metric-value,.stat-number) { font-weight:600;line-height:34px;font-variant-numeric:tabular-nums; }
:is(.stat-label,.stat-sub,.header-sub,.panel-subtitle,.pagination-info,.pag-info) { font-size:12px;line-height:16px;color:var(--hat-text-2, var(--_hat-text-2)); }
:is(.card,.card-container,.panel-root) a { color:var(--hat-primary, var(--_hat-primary));text-underline-offset:2px; }
:is(.insights-measured,.patterns-measured) svg text { font-family:var(--hat-font, var(--_hat-font)); }
:is(.insights-measured,.patterns-measured) { line-height:20px; }
:is(.card,.card-container,.panel-root) :is(button,input,select,summary,a):focus-visible { outline:2px solid var(--hat-primary, var(--_hat-primary));outline-offset:2px; }
@media (prefers-reduced-motion:reduce) { *,*::before,*::after { animation:none;transition:none; } }

:is(.header-title,.panel-title){font-size:16px;line-height:22px;font-weight:600}

:is(.card,.card-container,.panel-root) td{font-size:14px;line-height:20px}

.step-num{background:var(--hat-primary-fill, var(--_hat-primary-fill));color:var(--hat-on-primary, var(--_hat-on-primary))}
</style>

        <div class="card">
          <div class="header">
            <div class="header-icon">\u{1F4E7}</div>
            <div>
              <div class="header-title">${_esc(this._config.title === 'Energy Email Reports' && L ? 'Raporty e-mail o energii' : this._config.title)}</div>
              <div class="header-sub">${recipientDisplay} ${analysisOverview || ['preview','config'].includes(this._activeTab) ? '' : `\u00A0\u2022\u00A0 ${this._hass?.user?.is_admin === true ? `<button type="button" id="price-display" aria-label="${L ? 'Edytuj taryfę energii' : 'Edit energy tariff'}">${_esc(this._tariffHeaderTextV412())} \u270E</button>` : `<span id="price-display">${_esc(this._tariffHeaderTextV412())}</span>`}`}</div>
            </div>
          </div>
          <label class="email-tab-picker">${L ? 'Widok' : 'View'}<select id="email-tab-select" aria-label="${L ? 'Widok' : 'View'}">${['overview','schedule','preview','send','config','history'].map((tab,i)=>({tab,i})).filter(({tab})=>this._hass?.user?.is_admin===true||['overview','preview'].includes(tab)).map(({tab,i})=>`<option value="${tab}" ${this._activeTab===tab?'selected':''}>${(L?['Przegląd','Harmonogram','Podgląd','Wyślij teraz','Ustawienia','Historia']:['Overview','Schedule','Preview','Send Now','Config','History'])[i]}</option>`).join('')}</select></label>
          <div class="tabs" role="tablist" aria-label="${L ? 'Widoki Energy Email' : 'Energy Email views'}">
            <button class="tab-btn ${this._activeTab === 'overview' ? 'active' : ''}" id="email-tab-overview" data-tab="overview">\u{1F4CA} ${L ? "Przegląd" : "Overview"}</button>
            ${this._hass?.user?.is_admin===true ? `<button class="tab-btn ${this._activeTab === 'schedule' ? 'active' : ''}" id="email-tab-schedule" data-tab="schedule">\u{1F4C5} ${L ? "Harmonogram" : "Schedule"}</button>` : ''}
            <button class="tab-btn ${this._activeTab === 'preview' ? 'active' : ''}" id="email-tab-preview" data-tab="preview">\u{1F4CB} ${L ? "Podgląd" : "Preview"}</button>
            ${this._hass?.user?.is_admin===true ? `<button class="tab-btn ${this._activeTab === 'send' ? 'active' : ''}" id="email-tab-send" data-tab="send">\u{1F4E4} ${L ? "Wyślij teraz" : "Send Now"}</button>` : ''}
            ${this._hass?.user?.is_admin===true ? `<button class="tab-btn ${this._activeTab === 'config' ? 'active' : ''}" id="email-tab-config" data-tab="config">\u2699\uFE0F ${L ? "Ustawienia" : "Config"}</button>` : ''}
            ${this._hass?.user?.is_admin===true ? `<button class="tab-btn ${this._activeTab === 'history' ? 'active' : ''}" id="email-tab-history" data-tab="history">${L ? 'Historia' : 'History'}</button>` : ''}
          </div>
          <div id="tab-content" tabindex="-1" role="region" aria-label="${(L ? {overview:'Przegląd',schedule:'Harmonogram',preview:'Podgląd',send:'Wyślij teraz',config:'Ustawienia',history:'Historia'} : {overview:'Overview',schedule:'Schedule',preview:'Preview',send:'Send Now',config:'Config',history:'History'})[this._activeTab] || 'Energy Email'}"></div>
          ${['preview','config'].includes(this._activeTab) ? '' : this._tariffDetailsMarkup()}
          ${this._hass?.user?.is_admin && this._config?.show_support !== false && !energySupportDismissed('ha-energy-email') ? OWN_SUPPORT_FOOTER : ''}
        </div>
        <div class="toast" id="toast"></div>
      `
      bindEnergySupport(this.shadowRoot, 'ha-energy-email', this._hass?.locale?.language || this._hass?.language);
      this.shadowRoot.querySelectorAll('.tab-btn').forEach(t => {
        t.addEventListener('click', () => {
          this.setActiveTab(t.dataset.tab);
          history.replaceState(null, '', location.pathname + '#' + this._toolId + '/' + this._activeTab);
        });
      });
      this.shadowRoot.getElementById('email-tab-select')?.addEventListener('change', event => this.setActiveTab(event.target.value));
      this._renderTab(true);
      if(!['preview','config'].includes(this._activeTab))this._bindTariffSettings();
      this._bindEmailEvents();
      this._bindPriceEdit();
      if (renderToken === this._emailContextVersion && (this._hass?.user?.is_admin === true || this._activeTab==='preview')) {
        for (const saved of formFields) { const field = this.shadowRoot.getElementById(saved.id); if (!field) continue;
          field.value = saved.value; if (typeof saved.checked === 'boolean') field.checked = saved.checked; }
        const target = focusId && this.shadowRoot.getElementById(focusId);
        if (!this._actionFocus && target && !target.disabled) { target.focus({ preventScroll: true }); if (selection && target.setSelectionRange) try { target.setSelectionRange(...selection); } catch (_) {} }
      }
      this._restoreActionFocus();
      periodFormat.restorePeriods(this.shadowRoot, periodUi);
      if (this._hass?.user?.is_admin !== true) {
        const price = this.shadowRoot.getElementById('price-display');
        if (price) { price.style.cursor = 'default'; price.style.borderBottom = 'none'; price.removeAttribute('title'); }
      }
    }

    _bindEmailEvents() {
      if (this._hass?.user?.is_admin !== true) return;
      const root = this.shadowRoot;
      const saveBtn = root.getElementById('email-save');
      const editBtn = root.getElementById('email-edit');
      if (saveBtn) {
        saveBtn.addEventListener('click', () => {
          const input = root.getElementById('email-input');
          if (input && input.value && input.value.includes('@')) {
            this._saveRecipient(input.value.trim());
          }
        });
        const input = root.getElementById('email-input');
        if (input) {
          input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && input.value && input.value.includes('@')) {
              this._saveRecipient(input.value.trim());
            }
          });
        }
      }
      if (editBtn) {
        editBtn.addEventListener('click', async () => {
          const token = this._emailContextToken();
          if (!await this._saveToHelper('recipient', '')) return;
          if (!this._emailContextCurrent(token)) return;
          this._detectedRecipient = null;
          this._render();
        });
      }
    }

    _bindPriceEdit() {
      if (this._hass?.user?.is_admin !== true) return;
      const root = this.shadowRoot;
      const priceEl = root.getElementById('price-display');
      if (!priceEl) return;
      if (Object.hasOwn(this._config, 'tariff_profile') || this._sharedTariffProfile != null || this._sharedTariffNeedsConfirmationV3()) {
        priceEl.addEventListener('click', () => {
          const details = root.querySelector('[data-tariff-details]');
          if (details) { details.open = true; this._bindTariffSettings(); (details.querySelector('input:not(:disabled),select:not(:disabled)') || details.querySelector('summary'))?.focus({ preventScroll: true }); }
        });
        return;
      }
      priceEl.addEventListener('click', (e) => {
        e.preventDefault();
        const L = this._lang === 'pl';
        const cur = this._getAvgRate();
        // Replace the price display with an inline input
        const token = this._emailContextToken(), tab = this._activeTab;
        const inputHtml = `<span class="price-inline">
          <span>${_esc(this._tariffCurrency())}</span>
          <input type="number" id="price-input" aria-label="${L ? 'Cena energii za kWh' : 'Energy price per kWh'}" value="${cur ?? ''}" step="0.01" min="0" style="width:70px;padding:3px 6px;border:1.5px solid var(--bento-primary);border-radius:4px;font-size:12px;background:var(--bento-card);color:var(--bento-text);font-family:var(--hat-font, var(--_hat-font));text-align:center">
          <span>/kWh</span>
          <button id="price-save" class="btn btn-primary" style="padding:3px 10px;font-size:12px;margin:0" aria-label="${L ? 'Zapisz' : 'Save'}">\u2714</button>
          <button id="price-cancel" class="btn" style="padding:3px 8px;font-size:12px;margin:0" aria-label="${L ? 'Anuluj' : 'Cancel'}">\u2716</button>
        </span>`;
        // Find just the price part and replace
        const priceSpan = root.getElementById('price-display');
        priceSpan.outerHTML = inputHtml;
        const input = root.getElementById('price-input');
        const saveBtn = root.getElementById('price-save');
        const cancelBtn = root.getElementById('price-cancel');
        if (input) input.focus();
        const ownsPriceFocus = () => tab === this._activeTab && /^price-(input|save|cancel)$/.test(root.activeElement?.id || '');
        const close = (returnFocus = ownsPriceFocus()) => {
          if (!this._emailContextCurrent(token)) return;
          this._render();
          if (returnFocus) root.getElementById('price-display')?.focus({ preventScroll: true });
        };
        const save = async () => {
          const val = parseFloat(input.value);
          if (Number.isFinite(val) && val >= 0) {
            if (!await this._saveToHelper('price', String(val)) || !this._emailContextCurrent(token)) return;
            const returnFocus = ownsPriceFocus();
            this._config.energy_price = val;
            this._observeTariffContextV3();
            this._repriceTariffV3();
            close(returnFocus);
          }
        };
        if (saveBtn) saveBtn.addEventListener('click', save);
        if (cancelBtn) cancelBtn.addEventListener('click', () => close());
        if (input) input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') { e.preventDefault(); save(); }
          if (e.key === 'Escape') { e.preventDefault(); close(); }
        });
      });
    }

    _clearAnalysisLegacyV53() {
      for(const period of ['day','week','month']) {
        for(const key of ['Cache','Raw','Window','Coverage'])this[`_period${key}_${period}`]=null;
        this[`_periodStatus_${period}`]='no_data';this[`_periodCacheTime_${period}`]=0;
      }
      this._lastPeriodRefresh=0;
    }
    _loadAnalysisLegacyV53() {
      this._render();void this._fetchAllPeriodStats().then(()=>{if(this.isConnected)this._renderTab();});
    }
    _renderTab(fullRender = false) {
      if (!fullRender) this._checkActionFocus();
      const el = this.shadowRoot.getElementById('tab-content');
      if (!el) return;
      if(this._activeTab!=='preview')this._reportHostV53?.stop();
      if(this._activeTab!=='config')this._featureAccessV53?.stop();
      if(this._activeTab==='preview') {
        this._analysisHostV53?.stop();
        this._reportHostV53 ||= createEnergyReportV53({card:this,format:createFormatUi});
        // Reuse this root: report redraws preserve controls and focused selection.
        this._reportHostV53.mount(el);return;
      }
      if(this._activeTab==='overview' && !this._analysisLegacyAllowedV53()) {
        // Keep the mounted analysis root; the host skips unchanged repaints.
        if(!(el.childElementCount===1 && el.firstElementChild.matches('[data-analysis-mount-v53]')))el.innerHTML='<div data-analysis-mount-v53></div>';
        this._overviewHtmlV408=null;this._syncAnalysisV53();return;
      }
      if(this._activeTab!=='overview')this._analysisHostV53?.stop();
      const periodFormat = createFormatUi();
      const periodContext = this._getTariffHostV3().guard.snapshot();
      const periodUi = periodFormat.capturePeriods(this.shadowRoot, this._periodUiContextV4, periodContext);
      this._periodUiContextV4 = periodContext;
      const focused = this.shadowRoot.activeElement, focusId = focused?.id;
      const selection = typeof focused?.selectionStart === 'number' ? [focused.selectionStart,focused.selectionEnd,focused.selectionDirection] : null;
      const legacyFields = this._activeTab === 'schedule' ? [...el.querySelectorAll('input[id],select[id]')]
        .filter(field => /^(schedule-(?:time|recipients|enabled)-(?:daily|weekly|monthly)|time-(?:daily|weekly|monthly)|day-weekly)$/.test(field.id))
        .map(field => ({ id: field.id, value: field.value, checked: field.checked })) : [];
      if (this._hass?.user?.is_admin !== true && ['schedule', 'send', 'config', 'history'].includes(this._activeTab)) {
        el.innerHTML = `<div class="empty-state" role="status">${this._lang === 'pl' ? 'Tylko administrator może zmieniać ustawienia i wysyłać raporty. Podgląd energii jest dostępny w zakładce Przegląd.' : 'Only administrators can change settings and send reports. Energy data remains available in Overview.'}</div>`;
        return;
      }
      switch (this._activeTab) {
        case 'overview': {
          // Live updates repeat the same overview; an unchanged page keeps its DOM.
          const html = this._tabOverview();
          if (!fullRender && html === this._overviewHtmlV408 && el.firstElementChild && el.firstElementChild === this._overviewFirstV408) break;
          el.innerHTML = html; this._overviewHtmlV408 = html;
          this._attachOverviewEvents(); this._getAnalysisHostV53().mount(el);
          // The legacy analysis hint may be prepended by mount(); remember the settled first node.
          this._overviewFirstV408 = el.firstElementChild; break;
        }
        case 'schedule': el.innerHTML = this._tabSchedule(); this._attachScheduleEvents(); break;
        case 'preview':  el.innerHTML = this._tabPreview(); this._bindMailControls(); this._bindMailFrame('manual-mail-frame', this._mailPreview.model().preview); break;
        case 'send':     el.innerHTML = this._tabSend(); this._attachSendEvents(); break;
        case 'config':   el.innerHTML = this._tabConfig(); this._attachConfigEvents(); break;
        case 'history': {
          const focusId = this.shadowRoot.activeElement?.id;
          el.innerHTML = this._attemptHistory.render(this._lang);
          el.querySelector('#history-refresh')?.addEventListener('click', () => this._refreshAttemptHistory());
          el.querySelector('#history-discard')?.addEventListener('click', () => this._discardAttemptHistory());
          if (focusId) this.shadowRoot.getElementById(focusId)?.focus({preventScroll:true});
          break;
        }
      }
      this.shadowRoot.getElementById('btn-smtp-test')?.addEventListener('click', () => this._testSmtp());
      for (const saved of legacyFields) { const field = this.shadowRoot.getElementById(saved.id); if (!field) continue;
        field.value = saved.value; if (typeof saved.checked === 'boolean') field.checked = saved.checked; }
      if (focusId && !this._actionFocus) {
        let target = this.shadowRoot.getElementById(focusId);
        if ((!target || target.disabled) && focusId.startsWith('overview-page-')) target = this.shadowRoot.getElementById('overview-period-' + this._overviewPeriod);
        if (target && !target.disabled) { target.focus({ preventScroll: true }); if (selection && target.setSelectionRange) try { target.setSelectionRange(...selection); } catch (_) {} }
      }
      if (!fullRender) this._restoreActionFocus();
      const m = this._serverSchedules.model();
      if (this._scheduleSaveFocus && !m.writing && !m.reading) {
        const index = m.rows.filter(row => row.kind === 'energy_report').findIndex(row => row.id === this._scheduleSaveFocus);
        const target = m.status.reason === 'saved' && index >= 0 ? this.shadowRoot.getElementById('schedule-edit-' + index) : this.shadowRoot.getElementById('schedule-save');
        const outerActive = this.getRootNode().activeElement;
        if (target && !target.disabled && (!outerActive || outerActive === this || outerActive === this.ownerDocument.body)) target.focus({ preventScroll: true });
        this._scheduleSaveFocus = null;
      }
      periodFormat.restorePeriods(this.shadowRoot, periodUi);
    }

    _updateLiveData() {
      // Preserve forms while the user edits settings or schedules.
      if (this._activeTab !== 'overview') return;
      if (this._discoveryDone && Date.now() - (this._lastPeriodRefresh || 0) > 300000) {
        this._fetchAllPeriodStats().then(() => { if (this.isConnected) this._renderTab(); }).catch(() => {});
        if (this._emailBackendAvailable) this._loadEmailBackendConfig();
      }
      this._renderTab();
    }

    _attachOverviewEvents() {
      this.shadowRoot.querySelectorAll('.overview-period-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const p = btn.dataset.period;
          this._overviewPeriod = p;
          this._observeTariffNavigationV3();
          this._devicePage = 0;
          // Refresh recorder stats if cache is older than 60s
          const cacheTime = this[`_periodCacheTime_${p}`] || 0;
          if (p !== 'total' && Date.now() - cacheTime > 60000) {
            this._fetchRecorderStats(p).then(() => this._renderTab()).catch(() => {});
          }
          this._renderTab();
        });
      });
      const prevBtn = this.shadowRoot.querySelector('[data-page-prev]');
      if (prevBtn) prevBtn.addEventListener('click', () => { this._devicePage = Math.max(0, (this._devicePage || 0) - 1); this._renderTab(); });
      const nextBtn = this.shadowRoot.querySelector('[data-page-next]');
      if (nextBtn) nextBtn.addEventListener('click', () => { this._devicePage = (this._devicePage || 0) + 1; this._renderTab(); });
    }


    // --- tabs ---

    _tabOverview() {
      const L = this._lang === 'pl';
      const period = ['day', 'week', 'month'].includes(this._overviewPeriod) ? this._overviewPeriod : 'day';
      const periodLabels = {
        total: { lbl: 'Total', lblPl: '\u0141\u0105cznie', sub: '', subPl: '' },
        day:   { lbl: 'Last 24h', lblPl: 'Ostatnie 24h', sub: 'Last 24h', subPl: 'Ostatnie 24h' },
        week:  { lbl: 'Last 7 days', lblPl: 'Ostatnie 7 dni', sub: 'Last 7 days', subPl: 'Ostatnie 7 dni' },
        month: { lbl: 'Last 30 days', lblPl: 'Ostatnie 30 dni', sub: 'Last 30 days', subPl: 'Ostatnie 30 dni' },
      };
      const pl = periodLabels[period];
      const periodLabel = L ? pl.lblPl : pl.lbl;
      const displayData = this._getOverviewDataForPeriod(period);
      const window = this[`_periodWindow_${period}`];
      const periodNote = window ? `${window.start} — ${window.end}` : '';
      const complete = this[`_periodStatus_${period}`] === 'ready';
      const recordedEnergy = displayData.length ? displayData.reduce((sum, d) => sum + d.month, 0) : null;
      const totalEnergy = complete ? recordedEnergy : null;
      const coverage = this[`_periodCoverage_${period}`];
      const coverageNote = coverage ? `${coverage.measuredHours}/${coverage.expectedHours} ${L ? 'godzin z odczytem' : 'hours with readings'}` : '';
      const format = createFormatUi.forHass(this._hass);
      const periodMarkup = window ? format.periodMarkup({ ...window, sourceTimeZone:this._hass?.config?.time_zone, label: periodLabel, source: L ? 'Panel Energia' : 'Energy dashboard',
        measured: coverage?.measuredHours, expected: coverage?.expectedHours, unit: L ? 'godzin z odczytem' : 'hours with readings',
        details: L ? 'Godziny są liczone osobno dla każdego źródła.' : 'Hours are counted separately for each source.' }) : '';

      const totalCost = complete && displayData.length && displayData.every(d => typeof d.cost === 'number' && Number.isFinite(d.cost))
        ? displayData.reduce((sum, d) => sum + d.cost, 0) : null;
      const maxVal = Math.max(...displayData.map(x => x.month)) || 1;
      const periodBtns = ['day', 'week', 'month'].map(p => {
        const lb = p === 'total' ? (L ? 'Wszystko' : 'All') : p === 'day' ? '24h' : p === 'week' ? '7d' : '30d';
        return `<button class="overview-period-btn" id="overview-period-${p}" data-period="${p}" style="padding:5px 12px;font-size:12px;border-radius:6px;cursor:pointer;border:1px solid var(--bento-border);background:${period === p ? 'var(--bento-primary)' : 'var(--bento-bg)'};color:${period === p ? 'var(--bento-on-primary)' : 'var(--bento-text)'};font-weight:${period === p ? '600' : '400'};">${lb}</button>`;
      }).join('');
      if (!displayData.length) {
        const status = this[`_periodStatus_${period}`] || 'no_data';
        const messages = L ? {
          no_sources: 'Skonfiguruj źródło importu z sieci w panelu Energia, aby wyświetlić zużycie.',
          no_data: 'Brak odczytów skonfigurowanych źródeł w tym okresie. Sumy będą dostępne, gdy każde źródło dostarczy dane.',
          partial: 'Statystyki okresu są niepełne lub nieprawidłowe. Sprawdź dane każdego źródła w panelu Energia; suma pozostaje niedostępna.',
          unsupported: 'Źródło importu wymaga statystyk energii w Wh, kWh lub MWh. Sprawdź konfigurację źródła w panelu Energia.',
          error: 'Nie udało się odczytać statystyk energii. Sprawdź połączenie z Home Assistant i ponów odczyt.',
          not_configured: this._hass?.user?.is_admin === true ? 'Energia nie jest skonfigurowana. Skonfiguruj ją w Ustawienia → Panele → Energia i dodaj zużycie z sieci.' : 'Energia nie jest skonfigurowana. Poproś administratora o konfigurację Energii.'
        } : {
          no_sources: 'Configure a grid-import source in Energy Dashboard to display usage.',
          no_data: 'No readings for the configured sources in this period. Totals become available when every source has data.',
          partial: 'Period statistics are incomplete or invalid. Check every source in Energy Dashboard; the total remains unavailable.',
          unsupported: 'The import source requires energy statistics in Wh, kWh or MWh. Check its Energy Dashboard configuration.',
          error: 'Energy statistics could not be loaded. Check your Home Assistant connection and retry.',
          not_configured: this._hass?.user?.is_admin === true ? 'Energy is not configured. Set it up in Settings → Dashboards → Energy and add your grid consumption.' : 'Energy is not configured. Ask your administrator to set up Energy.'
        };
        return `<div class="section-title">${periodLabel}</div><div>${periodBtns}</div>
          <div class="empty-state" role="status">${_esc(messages[status] || messages.error)}${status === 'not_configured' ? (this._hass?.user?.is_admin === true ? ` <a href="/config/energy">${L ? 'Skonfiguruj Energię' : 'Set up Energy'}</a>` : '') : ['no_sources', 'partial', 'unsupported'].includes(status) ? ` <a href="/energy">${L ? 'Otwórz panel Energia' : 'Open Energy Dashboard'}</a>` : ''}</div>
          ${periodMarkup}`;
      }
      return `
        ${periodMarkup}
        <div class="info-row">${L ? 'Import z sieci: źródła skonfigurowane w panelu Energia.' : 'Grid import: sources configured in Energy Dashboard.'}</div>
        ${!complete ? `<div class="info-row" role="status">${L ? 'Zarejestrowane zużycie' : 'Recorded usage'}: ${format.number(recordedEnergy, {minimumFractionDigits:1, maximumFractionDigits:1})} kWh. ${L ? 'Niepełne dane — suma całego okresu niedostępna.' : 'Incomplete data — full-period total unavailable.'} ${_esc(coverageNote)} ${coverage?.sources?.some(row => row.status === 'unsupported') ? (L ? 'Co najmniej jedno źródło ma nieobsługiwane dane energii.' : 'At least one source has unsupported energy data.') : ''}</div>` : ''}
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <div class="section-title" style="margin:0;">\u{1F4CA} ${periodLabel}</div>
          <div style="display:flex;gap:4px;">${periodBtns}</div>
        </div>
        <div class="grid3">
          <div class="stat">
            <div class="stat-value" style="color:var(--energy-value-amber)">${format.number(complete ? totalEnergy : recordedEnergy, {minimumFractionDigits:1, maximumFractionDigits:1})}</div>
            <div class="stat-label">${!complete ? (L ? 'Zarejestrowane zużycie · ' : 'Recorded usage · ') : ''}kWh ${periodLabel}</div>
            <div class="stat-sub source-coverage">${displayData.length}/${coverage?.sources?.length ?? displayData.length} ${L ? 'źródeł z pomiarami' : 'sources with measurements'}</div>
          </div>
          <div class="stat">
            <div class="stat-value" style="color:var(--energy-value-blue)">${this._formatCost(totalCost)}</div>
            <div class="stat-label">${_esc(this._tariffCurrency())} ${L ? 'Koszt' : 'Cost'}</div>
            <div class="stat-sub">@ ${_esc(this._getTariffLabel())}</div>
          </div>
          <div class="stat">
            <div class="stat-value" data-email-largest-import style="color:var(--energy-value-green,#166534)">${displayData.length > 0 ? _esc(displayData[0].name.split(' ').slice(0,2).join(' ')) : '-'}</div>
            <div class="stat-label">${L ? 'Największy import' : 'Largest Import'}</div>
            <div class="stat-sub">${displayData.length > 0 ? this._fmt(displayData[0].month, 1) + ' kWh' : ''}</div>
          </div>
        </div>
        <div class="section-title">\u26A1 ${L ? 'Import według źródła' : 'Import by Source'}</div>
        ${(() => {
          const perPage = this._devicesPerPage || 20;
          const totalPages = Math.ceil(displayData.length / perPage);
          const page = this._devicePage = Math.max(0, Math.min(this._devicePage || 0, totalPages - 1));
          const pageData = displayData.slice(page * perPage, (page + 1) * perPage);
          const rows = pageData.map(d => {
            const pct = maxVal > 0 ? (d.month / maxVal * 100) : 0;
            const diff = d.month - d.lastMonth;
            const diffStr = d.lastMonth > 0 && diff !== 0 ? `<span class="${diff > 0 ? 'trend-up' : 'trend-down'}">${diff > 0 ? '+' : ''}${this._fmt(diff, 1)} kWh</span>` : '';
            return `<div class="device-row" title="${_esc(d.name)}">
              <div class="device-name">${_esc(d.name)} ${Number.isFinite(d.measuredHours) ? `<div class="helper">${d.measuredHours}/${d.expectedHours} ${L ? 'zmierzonych godzin' : 'measured hours'}</div>` : ''}</div>
              <div class="device-bar-wrap"><div class="device-bar" style="width:${pct}%"></div></div>
              <div class="device-val">${this._fmt(d.month, 1)} kWh</div>
              <div style="font-size:12px;color:var(--bento-text-secondary);min-width:60px;text-align:right">${diffStr}</div>
            </div>`;
          }).join('');
          const pagination = totalPages > 1 ? `
            <div class="pagination-row">
              <button class="pagination-btn" id="overview-page-prev" data-page-prev ${page === 0 ? 'disabled' : ''}>\u2190 ${L ? 'Poprzednia' : 'Prev'}</button>
              <span class="pagination-info">${L ? 'Strona' : 'Page'} ${page + 1} / ${totalPages}</span>
              <button class="pagination-btn" id="overview-page-next" data-page-next ${page >= totalPages - 1 ? 'disabled' : ''}>${L ? 'Nast\u0119pna' : 'Next'} \u2192</button>
            </div>` : '';
          return rows + pagination;
        })()}`;
    }

    _tabSchedule() {
      return this._renderSmtpSection() + this._emailResultMarkup('send', this._sendResult) + `<button class="btn" id="email-config-refresh" type="button">${this._lang === 'pl' ? 'Odczytaj stan serwera poczty' : 'Read mail server status'}</button>` + this._renderEnergyCalendar() + this._renderLegacyScheduleTab(true);
    }

    _renderEnergyCalendar() {
      const m = this._serverSchedules.model(), pl = this._lang === 'pl', ui = this._getTariffHostV3().ui();
      const tr = (polish, english) => pl ? polish : english;
      const dates = createFormatUi.forHass(this._hass), when = value => dates.dateTime(value) || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? dates.calendarDate(value) : value) || '—';
      const status = value => { const code = value.reason === 'not_loaded' ? 'error' : value.state;
        return `<p role="status" aria-live="polite" data-state="${_esc(code)}">${ui.statusHtml(code)}</p>`; };
      const reasons = { initial: tr('Nie odczytano harmonogramów.', 'Schedules have not been read.'), loading: tr('Odczytywanie…', 'Reading…'),
        loaded: tr('Harmonogramy odczytane.', 'Schedules loaded.'), saving: tr('Zapisywanie…', 'Saving…'),
        saved: tr('Zapisano i sprawdzono.', 'Saved and checked.'),
        deleted: tr('Usunięto i sprawdzono.', 'Deleted and checked.'),
        readback_mismatch: tr('Nie potwierdzono zapisu. Nie zapisuj ponownie; najpierw odśwież.', 'The save was not confirmed. Do not save again; refresh first.'),
        write_unknown: tr('Nie wiadomo, czy zapisano. Odśwież; do tego czasu zapis jest zablokowany.', 'It is not known whether this was saved. Refresh; saving is locked until then.'),
        unavailable: tr('Kalendarz niedostępny. Wymagana integracja HA Tools Email 2.2.0+. Zaktualizuj ją i odśwież.', 'Calendar unavailable. HA Tools Email 2.2.0+ is required. Update it and refresh.'),
        not_loaded: this._notLoadedText(),
        read_timeout: tr('Odczyt trwał zbyt długo. Odśwież.', 'Reading took too long. Refresh.'),
        read_failed: tr('Nie udało się odczytać. Odśwież.', 'Could not be read. Refresh.'),
        save_rejected: tr('Zapis nie został przyjęty.', 'The save was not accepted.'), invalid_fields: tr('Sprawdź godzinę i dzień.', 'Check time and day.'),
        invalid_timezone: tr('Podaj poprawną strefę czasową, na przykład Europe/Warsaw.', 'Enter a valid time zone, for example Europe/Warsaw.'), invalid_recipients: tr('Sprawdź odbiorców.', 'Check recipients.'),
        id_unavailable: tr('Nie udało się utworzyć harmonogramu. Spróbuj ponownie.', 'The schedule could not be created. Try again.') };
      const cadence = value => ({ daily: tr('Codziennie', 'Daily'), weekly: tr('Co tydzień', 'Weekly'), monthly: tr('Co miesiąc', 'Monthly') })[value] || tr('Nieznane', 'Unknown');
      const days = pl ? ['Poniedziałek','Wtorek','Środa','Czwartek','Piątek','Sobota','Niedziela'] : ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
      const busy = m.reading || m.writing || m.locked, editable = this._serverSchedules.online() && !busy && ['success','no_data','error'].includes(m.status.state);
      const rows = m.rows.filter(row => row.kind === 'energy_report'), shown = this._visibleSchedules(rows), d = m.draft;
      const field = (id, label, type, value, extra = '') => `<label for="${id}">${label}<input id="${id}" type="${type}" value="${_esc(value)}" ${extra} ${busy ? 'disabled' : ''}></label>`;
      const select = (id, label, values, selected) => `<label for="${id}">${label}<select id="${id}" ${busy ? 'disabled' : ''}>${values.map(([value,label]) => `<option value="${_esc(value)}" ${String(value) === String(selected) ? 'selected' : ''}>${_esc(label)}</option>`).join('')}</select></label>`;
      const editor = d ? `<fieldset class="schedule-editor"><legend>${tr('Edycja harmonogramu energii','Edit energy schedule')}</legend><div class="server-schedule-fields">
        ${select('schedule-cadence',tr('Częstotliwość','Cadence'),['daily','weekly','monthly'].map(c=>[c,cadence(c)]),d.cadence)}
        ${field('schedule-time',tr('Godzina lokalna (HH:MM)','Local time (HH:MM)'),'time',d.time,'required')}
        ${field('schedule-timezone',tr('Strefa czasowa, na przykład Europe/Warsaw (puste: strefa Home Assistant)','Time zone, for example Europe/Warsaw (blank: Home Assistant time zone)'),'text',d.timezone,'maxlength="128"')}
        ${d.cadence === 'weekly' ? select('schedule-weekday',tr('Dzień tygodnia','Weekday'),days.map((v,i)=>[i,v]),d.weekday) : ''}
        ${d.cadence === 'monthly' ? field('schedule-month-day',tr('Dzień miesiąca (1–31)','Day of month (1–31)'),'number',d.month_day,'min="1" max="31" step="1"') : ''}
        ${field('schedule-recipients',tr('Odbiorcy (po przecinku; puste: odbiorca z HA Tools Email)','Recipients (separated by commas; blank: the HA Tools Email recipient)'),'text',(this._serverSchedules.recipientModel() || []).join(', '))}
        <label class="schedule-checkbox" for="schedule-enabled"><input type="checkbox" id="schedule-enabled" ${d.enabled ? 'checked' : ''} ${busy ? 'disabled' : ''}>${tr('Włączony','Enabled')}</label></div>
        <p>${tr('Nowy harmonogram jest wyłączony. Zapis włączonego harmonogramu uruchamia przyszłe wysyłki.','A new schedule is disabled. Saving an enabled schedule activates future deliveries.')}</p>
        <div class="server-schedule-actions"><button id="schedule-save" type="button" ${editable ? '' : 'disabled'}>${tr('Zapisz','Save')}</button><button id="schedule-cancel" type="button">${tr('Anuluj','Cancel')}</button>
        <button id="schedule-preview" type="button" ${m.previewing || m.writing || !this._serverSchedules.online() ? 'disabled' : ''}>${tr('Podgląd okresu (bez zmian)','Preview period (no changes)')}</button></div></fieldset>` : '';
      const p = m.preview, number = value => value === null ? tr('Brak danych','No data') : this._fmt(value, 2);
      const basis = p?.priceBasis === 'gross' ? tr('brutto','gross') : p?.priceBasis === 'net' ? tr('netto','net') : tr('nieznana','unknown');
      // The period belongs to the report's time zone, not to the one of this browser.
      const zoned = value => { const at = Date.parse(value); if (!Number.isFinite(at) || !p.effective_timezone) return when(value);
        try { return new Intl.DateTimeFormat(dates.dateLanguage, { timeZone: p.effective_timezone, year: 'numeric', month: 'short', day: 'numeric', hour: dates.hourCycle === 'h23' ? '2-digit' : 'numeric', minute: '2-digit', hourCycle: dates.hourCycle }).format(new Date(at)); } catch (_) { return when(value); } };
      const preview = p?.html !== undefined ? status(m.previewStatus) + this._renderMailFrame(p, 'schedule-mail-frame') : p ? `<section class="schedule-preview"><h4>${tr('Podgląd kalendarza energii','Energy calendar preview')}</h4>${status(m.previewStatus)}
        <p>${tr('Poprzedni zakończony okres; dzień końcowy nie jest wliczony.','Previous completed period; the end date is not included.')}</p>
        <dl><dt>${tr('Od / do','From / to')}</dt><dd>${_esc(zoned(p.period.start))} / ${_esc(zoned(p.period.end))}</dd>
        <dt>${tr('Strefa czasowa raportu','Report time zone')}</dt><dd>${_esc(p.effective_timezone)}</dd>
        <dt>${tr('Źródła importu z sieci (panel Energia)','Grid import sources (Energy dashboard)')}</dt><dd>${p.source_count}</dd>
        <dt>${tr('Kompletność odczytów','Completeness of readings')}</dt><dd>${_esc(p.status === 'ready' ? tr('Kompletne','Complete') : p.status === 'partial' ? tr('Częściowe','Partial') : tr('Niedostępne','Unavailable'))}</dd>
        <dt>${tr('Import energii','Energy import')}</dt><dd>${number(p.total_kwh)} kWh</dd>
        <dt>${tr('Koszt energii','Energy cost')}</dt><dd>${number(p.energyCost)} ${_esc(p.currency ?? '')}</dd>
        <dt>${tr('Opłaty zmienne','Variable fees')}</dt><dd>${number(p.variableCost)} ${_esc(p.currency ?? '')}</dd>
        <dt>${tr('Koszt zużycia','Usage cost')}</dt><dd>${number(p.usageCost)} ${_esc(p.currency ?? '')}</dd>
        <dt>${tr('Opłata stała miesięczna (osobno, bez proporcji)','Fixed monthly fee (separate, not prorated)')}</dt><dd>${number(p.fixedMonthly)} ${_esc(p.currency ?? '')}</dd>
        <dt>${tr('Koszt raportu ze źródła','Report cost from source')}</dt><dd>${number(p.total_cost)} ${_esc(p.currency ?? '')}</dd>
        <dt>${tr('Podstawa / kompletność taryfy','Basis / tariff completeness')}</dt><dd>${basis} / ${p.tariff_complete === true ? tr('Kompletna','Complete') : p.tariff_complete === false ? tr('Częściowa','Partial') : tr('Nieznana','Unknown')}</dd></dl>
        <p>${tr('Strefy taryfy są liczone według czasu taryfy, nie strefy czasowej raportu. Podgląd nie wysyła emaila ani nie zapisuje historii.','Tariff zones follow the time of the tariff, not the time zone of the report. Preview does not send email or save history.')}</p></section>` :
        m.previewStatus.reason !== 'initial' ? `<section class="schedule-preview">${status(m.previewStatus)}<p>${_esc(reasons[m.previewStatus.reason] || reasons.read_failed)}</p></section>` : '';
      return `<style>${ui.css}
        .server-schedules{container-type:inline-size;container-name:energy-schedules;min-width:0;max-width:100%;overflow-wrap:break-word}
        .server-schedule-list,.server-schedule-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
        .server-schedules article,.server-schedules fieldset{min-width:0;margin:12px 0;padding:12px;border:1px solid var(--bento-border);border-radius:10px}
        .server-schedules h3,.server-schedules h4{margin:12px 0 8px}
        .legacy-schedule-ids{min-width:0;max-width:100%;overflow-wrap:anywhere}
        .server-schedules button,.server-schedules input:not([type=checkbox]),.server-schedules select{min-height:44px;min-width:44px;box-sizing:border-box;font:inherit;border:1px solid var(--bento-border);border-radius:8px;color:var(--bento-text);background:var(--bento-bg)}
        .server-schedules input:not([type=checkbox]),.server-schedules select{display:block;width:100%;padding:8px}
        .server-schedules button{padding:8px 12px;cursor:pointer;white-space:normal;overflow-wrap:break-word}
        .server-schedules button:disabled{cursor:default;color:var(--bento-text-secondary)}
        .server-schedules button:focus-visible,.server-schedules input:focus-visible,.server-schedules select:focus-visible{outline:3px solid var(--bento-primary);outline-offset:2px}
        .server-schedule-fields label{display:flex;flex-direction:column;gap:6px;min-width:0}
        .server-schedule-fields .schedule-checkbox{flex-direction:row;align-items:center;cursor:pointer}
        .server-schedule-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.server-schedule-more{align-items:center;margin-block:12px}.server-schedule-more p{margin:0}.server-schedules input[type=checkbox]{width:24px;height:24px}.server-schedules label{min-height:44px}
        .server-schedules dl{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:8px}.server-schedules dd{margin:0}
        @container energy-schedules (max-width:499.99px){.server-schedule-list,.server-schedule-fields,.server-schedules dl{grid-template-columns:minmax(0,1fr)}.server-schedule-actions button{flex:1 1 150px}}
      </style><section class="server-schedules"><h3>${tr('Kalendarz raportów energii','Energy report calendar')}</h3>${status(m.status)}<p>${m.status.reason === 'not_loaded' && m.status.state === 'error' ? tr('Nie zapisano zmian. ','No changes were saved. ') : ''}${_esc(reasons[m.status.reason] || reasons.read_failed)}</p>
      <div class="server-schedule-actions"><button id="schedule-refresh" type="button" ${m.reading || m.writing ? 'disabled' : ''}>${tr('Odśwież harmonogramy','Refresh schedules')}</button>
      <button id="schedule-new" type="button" ${editable && ['success','no_data'].includes(m.status.state) ? '' : 'disabled'}>${tr('Nowy harmonogram','New schedule')}</button></div>
      <p>${tr('Dzień 31 oznacza w krótszym miesiącu jego ostatni dzień. Przy zmianie czasu pominięta godzina przesuwa się do przodu, a z powtórzonej używana jest pierwsza.','In a shorter month, day 31 means its last day. When the clock changes, a skipped time moves forward and a repeated time is used once, the first time.')}</p>
      <div class="server-schedule-list">${shown.map(([row,i])=>`<article><h4>${_esc(cadence(row.cadence))}</h4><p>${_esc(row.time)} · ${row.enabled ? tr('Włączony','Enabled') : tr('Wyłączony','Disabled')} · ${_esc(row.effective_timezone ?? tr('Nieznana strefa','Unknown timezone'))}</p>
      <p>${tr('Kolejna wysyłka','Next report')}: ${_esc(row.next_fire ? when(row.next_fire) : tr('Brak','None'))}</p>
      ${row.cadence === 'weekly' ? `<p>${_esc(days[row.weekday] ?? tr('Nieznany dzień','Unknown weekday'))}</p>` : row.cadence === 'monthly' ? `<p>${tr('Dzień miesiąca','Day of month')}: ${_esc(row.month_day ?? '—')}</p>` : ''}
      <div class="server-schedule-actions"><button id="schedule-edit-${i}" type="button" data-calendar-edit="${_esc(row.id)}" ${editable ? '' : 'disabled'}>${tr('Edytuj','Edit')}</button>
      <button id="schedule-send-${i}" type="button" data-calendar-send="${_esc(row.id)}" ${busy || !this._serverSchedules.online() || this._sending || this._smtpRequest ? 'disabled' : ''}>${tr('Wyślij teraz — ','Send now — ')}${_esc(this._mailPeriodLabel(row.cadence, 'rolling'))}</button>
      <button id="schedule-send-calendar-${i}" type="button" data-calendar-period-send="${_esc(row.id)}" ${busy || !this._serverSchedules.online() || this._sending || this._smtpRequest ? 'disabled' : ''}>${tr('Wyślij poprzedni okres kalendarzowy','Send previous calendar period')}</button>
      <button id="schedule-delete-${i}" type="button" data-calendar-delete="${_esc(row.id)}" ${editable ? '' : 'disabled'}>${tr('Usuń','Delete')}</button></div></article>`).join('')}</div>
      ${rows.length > ENERGY_SCHEDULE_PAGE ? `<div class="server-schedule-actions server-schedule-more"><p role="status" data-schedule-count>${tr('Pokazano','Shown')} ${shown.length} ${tr('z','of')} ${rows.length}</p>${shown.length < rows.length ? `<button id="schedule-more" type="button">${tr('Pokaż więcej','Show more')}</button>` : ''}</div>` : ''}${editor}${preview}</section>`;
    }

    // [row, index] pairs on screen: the first pages, plus a schedule just saved further down the list.
    _visibleSchedules(rows) {
      return rows.map((row, i) => [row, i]).filter(([row, i]) => i < this._scheduleShown || row.id === this._schedulePinned);
    }

    _showMoreSchedules() {
      const first = this._scheduleShown, root = this.shadowRoot;
      this._scheduleShown += ENERGY_SCHEDULE_PAGE;
      this._renderTab();
      // The page stays where it is; focus goes to the first new schedule, right below the ones already seen.
      const edit = root.getElementById('schedule-edit-' + first);
      (edit && !edit.disabled ? edit : root.getElementById('schedule-more') || root.getElementById('schedule-refresh'))?.focus({ preventScroll: true });
    }

    // The editor sits below the list, so opening it brings it into view.
    _showScheduleEditor() {
      const field = this.shadowRoot.getElementById('schedule-cadence');
      if (!field) return;
      field.focus({ preventScroll: true });
      field.closest('fieldset')?.scrollIntoView?.({ block: 'nearest' });
    }

    _bindEnergyCalendar() {
      const root = this.shadowRoot, c = this._serverSchedules;
      this._bindMailFrame('schedule-mail-frame', c.model().preview);
      root.querySelectorAll('[data-calendar-period-send]').forEach(button => button.addEventListener('click', () => this._sendCalendarPeriodNow(button.dataset.calendarPeriodSend)));
      root.getElementById('schedule-refresh')?.addEventListener('click', () => c.refresh());
      root.getElementById('schedule-new')?.addEventListener('click', () => { c.create(); this._showScheduleEditor(); });
      root.getElementById('schedule-more')?.addEventListener('click', () => this._showMoreSchedules());
      root.querySelectorAll('[data-calendar-edit]').forEach(button => button.addEventListener('click', () => { c.edit(button.dataset.calendarEdit); this._showScheduleEditor(); }));
      root.querySelectorAll('[data-calendar-delete]').forEach(button => button.addEventListener('click', () => c.remove(button.dataset.calendarDelete)));
      root.querySelectorAll('[data-calendar-send]').forEach(button => button.addEventListener('click', () => this._sendCalendarNow(button.dataset.calendarSend)));
      root.getElementById('schedule-save')?.addEventListener('click', () => { this._scheduleSaveFocus = this._schedulePinned = c.model().draft?.id || null; void c.save(); });
      root.getElementById('schedule-cancel')?.addEventListener('click', () => {
        const id = c.model().draft?.id;
        c.cancel();
        const index = c.model().rows.filter(row => row.kind === 'energy_report').findIndex(row => row.id === id);
        (root.getElementById(index < 0 ? 'schedule-new' : 'schedule-edit-' + index) || root.getElementById('schedule-refresh'))?.focus();
      });
      root.getElementById('schedule-preview')?.addEventListener('click', () => c.preview());
      for (const [id,key] of [['schedule-cadence','cadence'],['schedule-time','time'],['schedule-timezone','timezone'],['schedule-weekday','weekday'],['schedule-month-day','month_day'],['schedule-enabled','enabled']]) {
        const input = root.getElementById(id);
        input?.addEventListener('input', () => { c.update(key,input.type === 'checkbox' ? input.checked : ['weekday','month_day'].includes(key) ? Number(input.value) : input.value); });
        input?.addEventListener('change', () => { c.update(key,input.type === 'checkbox' ? input.checked : ['weekday','month_day'].includes(key) ? Number(input.value) : input.value); if (key === 'cadence') this._renderTab(); });
      }
      root.getElementById('schedule-recipients')?.addEventListener('input', event => c.updateRecipients(this._splitRecipients(event.target.value)));
    }

    async _sendCalendarNow(id) {
      if (!this._requireAdmin() || !this._serverSchedules.online() || this._sending) return;
      const row = this._serverSchedules.model().rows.find(row => row.id === id && row.kind === 'energy_report');
      if (!row) return;
      // Manual send remains explicit and independent from readonly calendar preview.
      return this._sendReportViaBackend(row.cadence, { period_mode: 'rolling', recipients: this._serverSchedules.recipientsFor(id) ?? [] });
    }

    async _sendCalendarPeriodNow(id) {
      if (!this._requireAdmin() || !this._serverSchedules.online()) return;
      const row = this._serverSchedules.model().rows.find(row => row.id === id && row.kind === 'energy_report');
      if (!row) return;
      return this._sendReportViaBackend(row.cadence, { period_mode: 'calendar',
        timezone: row.timezone || row.effective_timezone || this._hass?.config?.time_zone,
        recipients: this._serverSchedules.recipientsFor(id) ?? [] });
    }


    _renderLegacyScheduleCard(cadence) {
      const L = this._lang === 'pl';
      const labels = {
        daily: ['\u2600\uFE0F', L ? 'Raport dzienny' : 'Daily Report'],
        weekly: ['\u{1F4C6}', L ? 'Raport tygodniowy' : 'Weekly Report'],
        monthly: ['\u{1F4C8}', L ? 'Raport miesi\u0119czny' : 'Monthly Report']
      };
      const [icon, title] = labels[cadence] || labels.daily;
      const schedule = this._legacySchedules?.[cadence] || { kind: 'energy_report', cadence, time: this._defaultScheduleTime(cadence), recipients: [], enabled: false };
      const recipients = Array.isArray(schedule.recipients) && schedule.recipients.length ? schedule.recipients.join(', ') : this._getRecipient();
      return `<div class="schedule-card" data-schedule-card="${cadence}">
        <div class="schedule-row"><div class="schedule-name">${icon} ${title}</div><span class="badge ${schedule.enabled ? 'badge-ok' : 'badge-wa'}">${schedule.enabled ? (L ? '\u2705 Włączony' : '\u2705 Enabled') : (L ? '\u26AB Wyłączony' : '\u26AB Disabled')}</span></div>
        <div class="schedule-meta">${L ? 'Zapisany tylko w tej przeglądarce. To nie jest harmonogram Home Assistant.' : 'Saved only in this browser. This is not a Home Assistant schedule.'}</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;align-items:end;margin-top:10px">
          <label style="font-size:12px;color:var(--bento-text-secondary);font-weight:500">${L ? 'Godzina' : 'Time'}<input class="config-input" type="time" id="schedule-time-${cadence}" value="${_esc(schedule.time || this._defaultScheduleTime(cadence))}" style="width:100%;margin-top:4px"></label>
          <label style="font-size:12px;color:var(--bento-text-secondary);font-weight:500">${L ? 'Odbiorcy' : 'Recipients'}<input class="config-input" type="text" id="schedule-recipients-${cadence}" value="${_esc(recipients || '')}" placeholder="name@example.com" style="width:100%;margin-top:4px"></label>
          <label class="schedule-toggle" style="font-size:12px;color:var(--bento-text-secondary);font-weight:600;white-space:nowrap"><input type="checkbox" id="schedule-enabled-${cadence}" ${schedule.enabled ? 'checked' : ''}> ${L ? 'W\u0142\u0105czony lokalnie' : 'Enabled locally'}</label>
        </div>
        <div class="btn-row">
          <button class="btn btn-primary schedule-save" data-cadence="${cadence}">${L ? 'Zapisz lokalnie' : 'Save locally'}</button>
          <button class="btn schedule-send" data-cadence="${cadence}">${L ? 'Wy\u015Blij teraz' : 'Send now'}</button>
          <button class="btn schedule-delete" data-cadence="${cadence}">${L ? 'Wyczy\u015B\u0107' : 'Clear'}</button>
        </div>
      </div>`;
    }

    _renderLegacyScheduleTab(calendarVisible = false) {
      const L = this._lang === 'pl';
      const recipient = this._getRecipient();
      const service = this._detectedService || this._config?.notify_service || '';
      const dailyId = 'automation.send_daily_energy_report';
      const weeklyId = 'automation.send_weekly_energy_report';
      const monthlyId = 'automation.send_monthly_energy_report';
      const dailyState = this._state(dailyId, 'missing');
      const weeklyState = this._state(weeklyId, 'missing');
      const monthlyState = this._state(monthlyId, 'missing');
      const exists = (s) => s === 'on' || s === 'off';
      const stateName = (state) => state === 'on' ? (L ? 'Aktywny' : 'Active') : state === 'off' ? (L ? 'Wyłączony' : 'Disabled')
        : state === 'missing' ? (L ? 'Nie utworzono' : 'Not created') : (L ? 'Nieznany stan' : 'Unknown state');
      const badge = (state) => state === 'on' ? `<span class="badge badge-ok">\u2705 ${stateName(state)}</span>`
        : state === 'off' ? `<span class="badge badge-er">\u274C ${stateName(state)}</span>`
        : `<span class="badge badge-wa">${state === 'missing' ? '' : '? '}${stateName(state)}</span>`;
      const recipientInfo = recipient ? `\u{1F4E7} ${_esc(recipient)}` : `\u{1F4E7} <i>${L ? 'Brak — ustaw email powy\u017Cej' : 'None — set email above'}</i>`;
      const sd = this._scheduleDefaults;
      const dayNames = L
        ? { mon: 'Poniedzia\u0142ek', tue: 'Wtorek', wed: '\u015Aroda', thu: 'Czwartek', fri: 'Pi\u0105tek', sat: 'Sobota', sun: 'Niedziela' }
        : { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
      const dayOptions = Object.entries(dayNames).map(([k, v]) => `<option value="${k}" ${sd.weekly_day === k ? 'selected' : ''}>${v}</option>`).join('');
      const weeklyDayLabel = dayNames[sd.weekly_day] || dayNames.mon;
      const scheduleCard = (icon, nameL, nameE, state, timeLabel, enableId, disableId, createId, timeInputId, timeValue, extraInputHtml) => {
        const name = L ? nameL : nameE;
        const ex = exists(state);
        return `<div class="schedule-card">
          <div class="schedule-row"><div class="schedule-name">${icon} ${name}</div>${badge(state)}</div>
          <div class="schedule-meta"><span>\u{1F552} ${timeLabel}</span><span>${recipientInfo}</span></div>
          <div style="display:flex;gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap">
            <label style="font-size:12px;color:var(--bento-text-secondary);font-weight:500">${L ? 'Godzina' : 'Time'}:</label>
            <input type="time" id="${timeInputId}" value="${timeValue}" style="padding:5px 10px;border:1.5px solid var(--bento-border);border-radius:var(--bento-radius-xs);font-size:13px;background:var(--bento-card);color:var(--bento-text);font-family:var(--hat-font, var(--_hat-font));">
            ${extraInputHtml || ''}
          </div>
          <div class="btn-row">
            ${ex ? (state === 'on'
              ? `<button class="btn btn-ok" id="${disableId}" ${this._automationRequest ? 'disabled' : ''}>${L ? 'Wy\u0142\u0105cz' : 'Disable'}</button><button class="btn" id="update-${createId}">\u{1F504} ${L ? 'Aktualizuj' : 'Update'}</button>`
              : `<button class="btn btn-primary" id="${enableId}" ${this._automationRequest ? 'disabled' : ''}>${L ? 'W\u0142\u0105cz' : 'Enable'}</button><button class="btn" id="update-${createId}">\u{1F504} ${L ? 'Aktualizuj' : 'Update'}</button>`)
              : state === 'missing' ? `<button class="btn btn-primary" id="${createId}">\u2795 ${L ? 'Utw\u00F3rz automatyzacj\u0119' : 'Create Automation'}</button>` : ''}
          </div>
        </div>`;
      };
      return `
        ${calendarVisible ? '' : this._renderSmtpSection()}
        <p>${L ? 'Harmonogramy powyżej i starsze automatyzacje poniżej działają osobno, więc raport może przyjść dwa razy.' : 'The schedules above and the older automations below work separately, so a report can arrive twice.'}</p>
        <p class="legacy-schedule-ids"><code>${dailyId}</code>: ${stateName(dailyState)} · <code>${weeklyId}</code>: ${stateName(weeklyState)} · <code>${monthlyId}</code>: ${stateName(monthlyState)}</p>
        <div class="info-row info-warn">\u26A0\uFE0F\u00A0 ${L
          ? 'Te harmonogramy zapisują się tylko w tej przeglądarce. Starsze automatyzacje Home Assistant są dostępne poniżej.'
          : 'These schedules are saved only in this browser. The older Home Assistant automations remain available below.'}</div>
        ${!recipient && !service ? `<div class="info-row info-warn">\u26A0\uFE0F\u00A0 ${L
          ? '<b>Brak adresu email.</b> Ustaw email w polu powy\u017Cej lub domy\u015Blnego odbiorc\u0119 w <a href="/config/integrations/integration/ha_tools_email">Ustawienia \u2192 Urz\u0105dzenia oraz us\u0142ugi \u2192 HA Tools Email \u2192 Konfiguruj</a>.'
          : '<b>No email recipient.</b> Set an email in the field above or a default recipient in <a href="/config/integrations/integration/ha_tools_email">Settings \u2192 Devices &amp; services \u2192 HA Tools Email \u2192 Configure</a>.'}</div>` : ''}
        ${['daily', 'weekly', 'monthly'].map(c => this._renderLegacyScheduleCard(c)).join('')}
        <div class="section-title">${L ? 'Starsze automatyzacje HA' : 'Older HA automations'}</div>
        ${this._legacyActionMarkup()}
        ${scheduleCard(
          '\u2600\uFE0F', 'Raport dzienny', 'Daily Report', dailyState,
          `${L ? 'Codziennie o' : 'Every day at'} ${sd.daily}`,
          'enable-daily', 'disable-daily', 'create-daily', 'time-daily', sd.daily, ''
        )}
        ${scheduleCard(
          '\u{1F4C6}', 'Raport tygodniowy', 'Weekly Report', weeklyState,
          `${weeklyDayLabel} ${L ? 'o' : 'at'} ${sd.weekly_time}`,
          'enable-weekly', 'disable-weekly', 'create-weekly', 'time-weekly', sd.weekly_time,
          `<label style="font-size:12px;color:var(--bento-text-secondary);font-weight:500;margin-left:8px">${L ? 'Dzie\u0144' : 'Day'}:</label>
           <select id="day-weekly" style="padding:5px 10px;border:1.5px solid var(--bento-border);border-radius:var(--bento-radius-xs);font-size:13px;background:var(--bento-card);color:var(--bento-text);font-family:var(--hat-font, var(--_hat-font))">${dayOptions}</select>`
        )}
        ${scheduleCard(
          '\u{1F4C8}', 'Raport miesi\u0119czny', 'Monthly Report', monthlyState,
          `${L ? '1. dzie\u0144 miesi\u0105ca o' : '1st of month at'} ${sd.monthly_time}`,
          'enable-monthly', 'disable-monthly', 'create-monthly', 'time-monthly', sd.monthly_time, ''
        )}
        <div style="margin-top:12px;padding:12px 16px;background:rgba(59,130,246,0.08);border-left:3px solid var(--bento-primary,#3B82F6);border-radius:6px;font-size:13px;color:var(--bento-text);">
          <strong>\u2139\uFE0F Info:</strong> ${this._helpersReady
            ? (L
              ? 'Poniższe pola starszych automatyzacji HA (email, usługa, godziny) są zapisywane w Home Assistant. Harmonogramy lokalne pozostają tylko w tej przeglądarce.'
              : 'The fields of the older HA automations below (email, service, times) are stored in Home Assistant. Local schedules remain only in this browser.')
            : (L
              ? 'Zapis w Home Assistant jest niedostępny. Ustawienia (email, usługa, godziny) są zapisywane tylko w tej przeglądarce.'
              : 'Saving in Home Assistant is unavailable. Settings (email, service, times) are saved only in this browser.')}
        </div>`;
    }

    _backendPreviewHtml() {
      const L = this._lang === 'pl';
      const none = L ? 'Brak danych' : 'No data', format = createFormatUi.forHass(this._hass);
      const labels = L ? ['Raport dzienny', 'Raport tygodniowy', 'Raport miesięczny'] : ['Daily Report', 'Weekly Report', 'Monthly Report'];
      return `<div class="section-title">${L ? 'Podgląd raportów email' : 'Email Report Previews'}</div>` +
        ['daily', 'weekly', 'monthly'].map((cadence, index) => {
          const data = this._backendReportPreviews?.[cadence];
          if (!data) return `<div class="preview-box"><h3>${labels[index]}</h3><div role="status">${L ? 'Podgląd niedostępny. Zaktualizuj HA Tools Email.' : 'Preview unavailable. Update HA Tools Email.'}</div></div>`;
          const ready = data.status === 'ready' && typeof data.total_kwh === 'number' && Number.isFinite(data.total_kwh);
          const rows = ready && Array.isArray(data.devices) ? data.devices : [];
          const message = data.status === 'partial'
            ? (L ? 'Niepełne dane — suma okresu niedostępna.' : 'Incomplete data — period total unavailable.')
            : (L ? 'Brak danych energii dla tego okresu.' : 'No energy data available for this period.');
          return `<div class="preview-box" style="margin-bottom:14px">
            <h3>${labels[index]}</h3>
            <div>${L ? 'Import z sieci: źródła z panelu Energia' : 'Grid import: sources from the Energy dashboard'}</div>
            <div style="overflow-wrap:anywhere">${_esc(format.range(data.period?.start, data.period?.end) || '—')}</div>
            <div>${L ? 'Tylko pełne godziny; te same dane trafiają do wysyłanych raportów.' : 'Full hours only; the reports you send use the same data.'}</div>
            ${ready ? '' : `<div role="status">${message}</div>`}
            <div>${ready ? this._fmt(data.total_kwh, 1) + ' kWh' : none} · ${this._formatCost(data.total_cost)}${typeof data.total_cost === 'number' && Number.isFinite(data.total_cost) ? ' ' + _esc(this._tariffCurrency()) : ''}</div>
            ${data.total_cost === null ? `<div>${L ? 'Taryfa nieskonfigurowana' : 'Tariff not configured'}</div>` : ''}
            <table class="preview-table"><thead><tr><th>${L ? 'Źródło' : 'Source'}</th><th>kWh</th><th>${L ? 'Koszt' : 'Cost'}</th></tr></thead>
            <tbody>${rows.map(row => `<tr><td>${_esc(row.name)}</td><td>${typeof row.kwh === 'number' && Number.isFinite(row.kwh) ? this._fmt(row.kwh, 2) : none}</td><td>${this._formatCost(row.cost)}</td></tr>`).join('')}</tbody></table>
          </div>`;
        }).join('');
    }

    _mailPeriodLabel(cadence, mode = this._mailPeriodMode) {
      const pl = this._lang === 'pl', index = ['daily', 'weekly', 'monthly'].indexOf(cadence);
      return (mode === 'calendar' ? (pl ? ['Poprzedni pełny dzień', 'Poprzedni pełny tydzień (od poniedziałku)', 'Poprzedni pełny miesiąc'] :
        ['Previous completed day', 'Previous full week (from Monday)', 'Previous completed month']) :
        (pl ? ['Ostatnie 24 pełne godziny', 'Ostatnie 7 dni', 'Ostatnie 30 dni'] :
        ['Last 24 full hours', 'Last 7 days', 'Last 30 days']))[index] || '';
    }

  _renderMailControls(showCadence = true) {
    const pl = this._lang === 'pl';
    const i = Math.max(0, ['daily', 'weekly', 'monthly'].indexOf(this._mailCadence));
    const rolling = showCadence ? (pl ? ['Ostatnie 24 godziny', 'Ostatnie 7 dni', 'Ostatnie 30 dni'] : ['Last 24 hours', 'Last 7 days', 'Last 30 days'])[i] : (pl ? 'Ostatni okres' : 'Rolling period');
    const calendar = showCadence ? (pl ? ['Poprzedni pełny dzień', 'Poprzedni pełny tydzień', 'Poprzedni pełny miesiąc'] : ['Previous completed day', 'Previous full week', 'Previous completed month'])[i] : (pl ? 'Pełny okres kalendarzowy' : 'Completed calendar period');
    const field = 'display:grid;gap:4px;min-width:0', select = 'width:100%;min-width:0;min-height:44px';
    return `<div class="mail-controls" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-bottom:12px">${showCadence ? `<label style="${field}">${pl ? 'Częstotliwość' : 'Cadence'} <select style="${select}" id="mail-cadence">${['daily', 'weekly', 'monthly'].map((value, i) => `<option value="${value}" ${this._mailCadence === value ? 'selected' : ''}>${(pl ? ['Dzienny', 'Tygodniowy', 'Miesięczny'] : ['Daily', 'Weekly', 'Monthly'])[i]}</option>`).join('')}</select></label>` : ''}
      <label style="${field}">${pl ? 'Okres' : 'Period'} <select style="${select}" id="mail-period-mode"><option value="rolling" ${this._mailPeriodMode === 'rolling' ? 'selected' : ''}>${rolling}</option><option value="calendar" ${this._mailPeriodMode === 'calendar' ? 'selected' : ''}>${calendar}</option></select></label></div>`;
  }


    _bindMailControls() {
      for (const [id,key,values] of [['mail-cadence','_mailCadence',['daily','weekly','monthly']],['mail-period-mode','_mailPeriodMode',['rolling','calendar']]]) {
        const field = this.shadowRoot.getElementById(id);
        if (field) field.disabled = !!this._emailSendRequest || !!this._smtpRequest;
        field?.addEventListener('change', event => {
          if (!values.includes(event.target.value)) return;
          this[key] = event.target.value; this._mailPreview.clearPreview(); this._renderTab();
        });
      }
      this.shadowRoot.getElementById('mail-preview')?.addEventListener('click', () =>
        this._mailPreview.previewMail({cadence:this._mailCadence, period_mode:this._mailPeriodMode}));
      this.shadowRoot.getElementById('mail-discard')?.addEventListener('click', () => { this._mailPreview.clearPreview(); this._renderTab(); });
    }

  _renderMailFrame(preview, id) {
    if (!preview || typeof preview.html !== 'string') return '';
    const pl = this._lang === 'pl', format = createFormatUi.forHass(this._hass);
    const zone = preview.effective_timezone || 'UTC';
    const date = value => {
      try { return new Intl.DateTimeFormat(format.dateLanguage, { timeZone: zone, year: 'numeric', month: 'short', day: 'numeric', hour: format.hourCycle === 'h23' ? '2-digit' : 'numeric', minute: '2-digit', hourCycle: format.hourCycle, timeZoneName: 'short' }).format(new Date(value)); }
      catch (_) { return pl ? 'Czas niedostępny' : 'Time unavailable'; }
    };
    const source = preview.source?.name === 'system_log' ? (pl ? 'Zachowane wpisy dziennika HA' : 'Retained HA log entries') : (pl ? 'Statystyki energii Home Assistant' : 'Home Assistant energy statistics');
    return `<section class="schedule-preview" style="min-width:0;max-width:100%"><h4>${_esc(preview.subject)}</h4>
      <dl><dt>${pl ? 'Od (włącznie)' : 'From (inclusive)'}</dt><dd>${_esc(date(preview.period.from))}</dd>
      <dt>${pl ? 'Do (wyłącznie)' : 'To (exclusive)'}</dt><dd>${_esc(date(preview.period.to))}</dd>
      <dt>${pl ? 'Wygenerowano' : 'Generated'}</dt><dd>${_esc(date(preview.generated_at))}</dd>
      <dt>${pl ? 'Źródło' : 'Source'}</dt><dd>${_esc(source)}${preview.source?.complete === false ? (pl ? ' — częściowe dane' : ' — partial data') : ''}</dd></dl>
      ${this._mailPresentation.render(preview.html, id, pl ? 'Podgląd maila energii' : 'Energy mail preview')}</section>`;
  }

    _bindMailFrame(id, preview) {
      if (typeof preview?.html !== 'string') return;
      this._mailPresentation.bind(this.shadowRoot, id, preview.html);
    }

    _tabPreview() {
      const pl = this._lang === 'pl', m = this._mailPreview.model(), ui = this._getTariffHostV3().ui();
      const reasons = {initial: pl ? 'Nie odczytano maila.' : 'Mail has not been read.', loading: pl ? 'Odczytywanie…' : 'Reading…',
        loaded: pl ? 'Podgląd gotowy; nic nie wysłano.' : 'Preview ready; nothing was sent.',
        not_loaded: this._notLoadedText(),
        mail_upgrade_required: pl ? 'Podgląd maila wymaga HA Tools Email 2.3.0+.' : 'Mail preview requires HA Tools Email 2.3.0+.'};
      return `<h3>${pl ? 'Podgląd prawdziwego maila' : 'Preview of the actual email'}</h3>${this._renderMailControls()}
        <p>${_esc(this._mailPeriodLabel(this._mailCadence))}</p><button class="btn" type="button" id="mail-preview" ${m.previewing || !this._mailPreview.online() ? 'disabled' : ''}>${pl ? 'Odczytaj podgląd maila' : 'Read mail preview'}</button>
        <button class="btn" type="button" id="mail-discard">${pl ? 'Odrzuć podgląd' : 'Discard preview'}</button>
        <div role="status">${ui.statusHtml(m.previewStatus.reason === 'not_loaded' ? 'error' : m.previewStatus.state)}<p>${_esc(reasons[m.previewStatus.reason] || (pl ? 'Nie udało się odczytać podglądu. Spróbuj ponownie.' : 'The preview could not be read. Try again.'))}</p></div>
        ${this._renderMailFrame(m.preview, 'manual-mail-frame')}
        <details><summary>${pl ? 'Zestawienie energii (to nie jest podgląd maila)' : 'Energy summary (not an email preview)'}</summary>${this._tabLegacyPreview()}</details>`;
    }

    _tabLegacyPreview() {
      const L = this._lang === 'pl';
      if (!this._discoveryDone) {
        return `<div class="empty-state"><div class="big"><span class="spinner" style="width:32px;height:32px;border-width:3px;border-color:var(--bento-primary);border-top-color:transparent;"></span></div><div class="title">${L ? '\u0141adowanie danych...' : 'Loading data...'}</div></div>`;
      }
      if (this._emailBackendAvailable && !this._emailBackendReportsUnsupported) return this._backendPreviewHtml();
      const devices = this._devices();
      const autoDevices = this._discoveredDevices || [];
      const format = createFormatUi.forHass(this._hass);
      const today = format.date(Date.now());
      const recipient = this._getRecipient();
      const recipientLine = recipient || '—';
      const periods = [
        { key: 'day', icon: '\u2600\uFE0F', titleL: 'Raport dzienny', titleE: 'Daily Report', rangeL: 'Ostatnie 24h', rangeE: 'Last 24h' },
        { key: 'week', icon: '\u{1F4C6}', titleL: 'Raport tygodniowy', titleE: 'Weekly Report', rangeL: 'Ostatnie 7 dni', rangeE: 'Last 7 days' },
        { key: 'month', icon: '\u{1F4C8}', titleL: 'Raport miesi\u0119czny', titleE: 'Monthly Report', rangeL: 'Ostatnie 30 dni', rangeE: 'Last 30 days' },
      ];
      const getDevData = period => this._getAutoDataForPeriod(period).map(d => ({
        name: d.name, current: d.month, previous: null, cost: d.cost, hasPeriod: true
      }));
      const renderReport = (p) => {
        const title = L ? p.titleL : p.titleE;
        const window = this[`_periodWindow_${p.key}`];
        const range = window ? _esc(format.range(window.start, window.end) || (L ? p.rangeL : p.rangeE)) : (L ? p.rangeL : p.rangeE);
        const devData = getDevData(p.key);
        const hasData = this[`_periodStatus_${p.key}`] === 'ready' && devData.length > 0 && devData.every(d => typeof d.current === 'number' && Number.isFinite(d.current));
        const totalEnergy = hasData ? devData.reduce((s, d) => s + d.current, 0) : null;
        const totalCost = hasData && devData.every(d => typeof d.cost === 'number' && Number.isFinite(d.cost)) ? devData.reduce((s, d) => s + d.cost, 0) : null;
        const top5 = devData.slice(0, 5);
        const periodNote = !hasData ? `<div role="status">${L ? 'Niepełne dane — suma okresu niedostępna. Wiersze pokazują tylko zarejestrowane pomiary.' : 'Incomplete data — period total unavailable. Rows show recorded measurements only.'}</div>` : '';
        return `<div class="preview-box" style="margin-bottom:14px">
          <h3 style="margin:0 0 8px">${p.icon} ${title} \u2013 ${today}</h3>
          ${periodNote}
          <div style="font-size:12px;color:var(--bento-text-secondary);margin-bottom:10px">\u{1F4E7} ${_esc(recipientLine)} \u00A0\u2022\u00A0 ${range} \u00A0\u2022\u00A0 ${format.count(devData.length, {one: L ? 'źródło' : 'source', few: 'źródła', many: 'źródeł', other: L ? 'źródła' : 'sources'})}</div>
          <div style="display:flex;gap:16px;margin-bottom:10px;flex-wrap:wrap">
            <div><span style="font-size:18px;font-weight:700;color:var(--energy-value-amber)">${totalEnergy === null ? (L ? 'Brak danych' : 'No data') : this._fmt(totalEnergy, 1)}</span> <span style="font-size:12px;color:var(--bento-text-secondary)">${totalEnergy === null ? '' : 'kWh'}</span></div>
            <div><span style="font-size:18px;font-weight:700;color:var(--energy-value-blue)">${this._formatCost(totalCost)}</span> <span style="font-size:12px;color:var(--bento-text-secondary)">${totalCost === null ? '' : _esc(this._tariffCurrency())}</span></div>
          </div>
          <table class="preview-table">
            <thead><tr><th>${L ? 'Źródło importu' : 'Import source'}</th><th>kWh</th><th>${L ? 'Koszt' : 'Cost'} (${_esc(this._tariffCurrency())})</th></tr></thead>
            <tbody>${top5.map(d => `<tr><td>${_esc(d.name)}</td><td>${d.current === null ? (L ? 'Brak danych' : 'No data') : this._fmt(d.current, 2)}</td><td>${this._formatCost(d.cost)}</td></tr>`).join('')}
            ${devData.length > 5 ? `<tr><td colspan="3" style="text-align:center;color:var(--bento-text-secondary);font-size:12px">${L ? 'i jeszcze' : 'and'} ${format.count(devData.length - 5, {one: L ? 'źródło' : 'more source', few: 'źródła', many: 'źródeł', other: L ? 'źródła' : 'more sources'})}</td></tr>` : ''}</tbody>
          </table>
        </div>`;
      };
      return `

        <div class="section-title" style="margin-top:0">\u{1F4CB} ${L ? 'Podgl\u0105d raport\u00F3w email' : 'Email Report Previews'}</div>
        ${periods.map(p => renderReport(p)).join('')}
        <div style="font-size:12px;color:var(--bento-text-secondary);margin-top:4px">${L ? 'Źródła z panelu Energia; tylko pełne godziny.' : 'Sources from the Energy dashboard; full hours only.'}</div>`;
    }

    _tabSend() {
      const L = this._lang === 'pl';
      const manualLabel = L ? 'Ręcznie' : 'Manual';
      const sendingLabel = L ? 'Wysyłam...' : 'Sending...';
      const lastSentLabel = cadence => this._lastSentOutcome[cadence] === 'accepted_by_smtp' ? (L ? 'Ostatnio przyjęte przez serwer poczty: ' : 'Last accepted by the mail server: ') : (L ? 'Ostatnie żądanie wysyłki: ' : 'Last send request: ');
      const smtpConfig = this._renderSmtpSection();
      const canSend = this._hasHaToolsEmail() && !this._smtpRequest;
      const backendReports = this._emailBackendAvailable && !this._emailBackendReportsUnsupported;
      const quickDisabled = this._sending || (backendReports ? true : !canSend);
      const modeText = backendReports
        ? (L ? 'Wyślij raport energii przez HA Tools Email.' : 'Send an energy report with HA Tools Email.')
        : (L ? 'Wyślij raport energii teraz przez HA Tools Email.' : 'Send an energy report now with HA Tools Email.');
      return `
        ${this._emailResultMarkup('send', this._sendResult)}
        <div class="info-row">\u{1F4E4}\u00A0 ${modeText}</div>
        ${smtpConfig}
        ${this._renderMailControls(false)}
        ${(this._emailBackendAvailable || this._hasLegacyHaToolsEmail()) ? `<div style="font-size:12px;color:var(--bento-text-secondary);margin:16px 0 12px;padding:10px;background:var(--bento-primary-light);border-radius:var(--bento-radius-xs)">${L ? '💡 Serwer poczty: <a href="/config/integrations/integration/ha_tools_email">Ustawienia \u2192 Urz\u0105dzenia oraz us\u0142ugi \u2192 HA Tools Email \u2192 Konfiguruj</a>' : '💡 Mail server: <a href="/config/integrations/integration/ha_tools_email">Settings \u2192 Devices &amp; services \u2192 HA Tools Email \u2192 Configure</a>'}</div>` : ''}
        <div class="schedule-card">
          <div class="schedule-row"><div class="schedule-name">\u2600\uFE0F ${L ? 'Wy\u015Blij raport dzienny' : 'Send Daily Report Now'}</div><span class="badge badge-pr">${manualLabel}</span></div>
          <p>${_esc(this._mailPeriodLabel('daily'))}</p>
          <div id="last-daily" class="last-sent">${this._lastSent.daily ? lastSentLabel('daily') + this._lastSent.daily : ''}</div>
          <div class="btn-row"><button class="btn btn-primary" id="send-daily" ${this._sending || !canSend ? 'disabled' : ''}>${this._sending ? `<span class="spinner"></span>${sendingLabel}` : (L ? '\u2600\uFE0F Wyślij raport dzienny' : '\u2600\uFE0F Send Daily')}</button></div>
        </div>
        <div class="schedule-card">
          <div class="schedule-row"><div class="schedule-name">\u{1F4C6} ${L ? 'Wy\u015Blij raport tygodniowy' : 'Send Weekly Report Now'}</div><span class="badge badge-pr">${manualLabel}</span></div>
          <p>${_esc(this._mailPeriodLabel('weekly'))}</p>
          <div id="last-weekly" class="last-sent">${this._lastSent.weekly ? lastSentLabel('weekly') + this._lastSent.weekly : ''}</div>
          <div class="btn-row"><button class="btn btn-primary" id="send-weekly" ${this._sending || !canSend ? 'disabled' : ''}>${this._sending ? `<span class="spinner"></span>${sendingLabel}` : (L ? '\u{1F4E4} Wyślij raport tygodniowy' : '\u{1F4E4} Send Weekly')}</button></div>
        </div>
        <div class="schedule-card">
          <div class="schedule-row"><div class="schedule-name">\u{1F4C8} ${L ? 'Wy\u015Blij raport miesi\u0119czny' : 'Send Monthly Report Now'}</div><span class="badge badge-pr">${manualLabel}</span></div>
          <p>${_esc(this._mailPeriodLabel('monthly'))}</p>
          <div id="last-monthly" class="last-sent">${this._lastSent.monthly ? lastSentLabel('monthly') + this._lastSent.monthly : ''}</div>
          <div class="btn-row"><button class="btn btn-primary" id="send-monthly" ${this._sending || !canSend ? 'disabled' : ''}>${this._sending ? `<span class="spinner"></span>${sendingLabel}` : (L ? '\u{1F4C8} Wyślij raport miesięczny' : '\u{1F4C8} Send Monthly')}</button></div>
        </div>
        <div class="schedule-card">
          <div class="schedule-row"><div class="schedule-name">\u{1F4E7} ${L ? 'Szybkie podsumowanie' : 'Quick Summary'}</div><span class="badge badge-ok">${L ? 'Natychmiast' : 'Instant'}</span></div>
          <div class="schedule-meta">${backendReports
            ? (L ? 'Szybkie podsumowanie jest niedostępne z tą wersją HA Tools Email. Użyj raportu dziennego, tygodniowego lub miesięcznego powyżej.' : 'The quick summary is not available with this version of HA Tools Email. Use the daily, weekly or monthly report above.')
            : (L ? 'Tekstowe podsumowanie aktualnych danych energii.' : 'Plain-text summary of current energy stats.')}</div>
          <div id="last-quick" class="last-sent">${this._lastSent.quick ? lastSentLabel('quick') + this._lastSent.quick : ''}</div>
          <div class="btn-row"><button class="btn btn-ok" id="send-quick" ${quickDisabled ? 'disabled' : ''}>\u26A1 ${L ? 'Wy\u015Blij' : 'Send Quick Summary'}</button></div>
        </div>`;
    }

    _attachSendEvents() {
      this._bindMailControls();
      const root = this.shadowRoot;
      const sendDaily = root.getElementById('send-daily');
      const sendWeekly = root.getElementById('send-weekly');
      const sendMonthly = root.getElementById('send-monthly');
      const sendQuick = root.getElementById('send-quick');
      if (sendDaily) sendDaily.addEventListener('click', () => this._sendReport('daily'));
      if (sendWeekly) sendWeekly.addEventListener('click', () => this._sendReport('weekly'));
      if (sendMonthly) sendMonthly.addEventListener('click', () => this._sendReport('monthly'));
      if (sendQuick) sendQuick.addEventListener('click', () => this._sendReport('quick'));
    }

    _tabConfig() {
      const L = this._lang === 'pl';
      const recipient = this._getRecipient();
      const price = this._getAvgRate();
      const currency = this._tariffCurrency();

      return `
        <details data-feature-access-v53 class="config-section"><summary style="min-height:44px;cursor:pointer;font-weight:600">${L ? 'Dostęp domowników' : 'Household access'}</summary><div data-feature-access-body></div></details>
        <div class="config-section">
          <div class="config-section-title">\u{1F4E7} ${L ? 'Ustawienia email' : 'Email Settings'}</div>
          <div class="config-input-row">
            <label>${L ? 'Odbiorca' : 'Recipient'}:</label>
            <input type="email" id="cfg-email" class="config-input" value="${_esc(recipient)}" placeholder="your@email.com" style="flex:1">
            <button class="btn btn-primary" id="cfg-email-save" style="padding:6px 14px;font-size:12px">${L ? 'Zapisz' : 'Save'}</button>
          </div>
          <div class="config-input-row">
            <label>${L ? 'Stawka' : 'Price'}:</label>
            <input type="number" id="cfg-price" class="config-input" value="${_esc(price ?? '')}" step="0.01" min="0" style="width:80px">
            <span style="font-size:12px;color:var(--bento-text-secondary)">${_esc(currency)}/kWh</span>
            <button class="btn btn-primary" id="cfg-price-save" style="padding:6px 14px;font-size:12px">${L ? 'Zapisz' : 'Save'}</button>
          </div>
        </div>

        <div class="config-section">
          <div class="config-section-title">${L ? 'Źródła raportu' : 'Report sources'}</div>
          <p>${L ? 'Raport obejmuje wszystkie źródła importu z sieci skonfigurowane w panelu Energia. Liczniki urządzeń i eksport nie są dodawane do sumy.' : 'Reports include every grid-import source configured in Energy Dashboard. Appliance counters and exports are excluded from the total.'}</p>
          <a href="/energy">${L ? 'Otwórz panel Energia' : 'Open Energy Dashboard'}</a>
        </div>

        <div class="config-section">
          <div class="config-section-title">\u{1F4BE} ${L ? 'Zapis ustawie\u0144' : 'Storage Info'}</div>
          <div style="font-size:12px;color:var(--bento-text-secondary);line-height:1.8">
            ${this._helpersReady
              ? `\u2705 ${L ? 'Ustawienia zapisują się w Home Assistant i działają na każdym urządzeniu.' : 'Settings are saved in Home Assistant and work on every device.'}`
              : `\u26A0\uFE0F ${L ? 'Zapis w Home Assistant jest niedostępny. Ustawienia zapisują się tylko w tej przeglądarce.' : 'Saving in Home Assistant is unavailable. Settings are saved only in this browser.'}`}
          </div>
        </div>`;
    }

    _attachConfigEvents() {
      if (this._hass?.user?.is_admin !== true) return;
      const root = this.shadowRoot;
      this._featureAccessV53 ||= createFeatureAccessV53({card:this,guard:this._getTariffHostV3().guard});
      this._featureAccessV53.mount(root.querySelector('[data-feature-access-v53]'));
      // Email save
      const emailSave = root.getElementById('cfg-email-save');
      if (emailSave) emailSave.addEventListener('click', async () => {
        const input = root.getElementById('cfg-email');
        if (input && input.value && input.value.includes('@')) {
          if (!await this._saveRecipient(input.value.trim())) return;
          this._showToast('\u2705 ' + (this._lang === 'pl' ? 'Email zapisany' : 'Email saved'));
        }
      });
      // Price save
      const priceSave = root.getElementById('cfg-price-save');
      if (priceSave) priceSave.addEventListener('click', async () => {
        const input = root.getElementById('cfg-price');
        const val = parseFloat(input?.value);
        if (Number.isFinite(val) && val >= 0) {
          if (!await this._saveToHelper('price', String(val))) return;
          this._config.energy_price = val;
          this._observeTariffContextV3();
          this._repriceTariffV3();
          this._showToast('\u2705 ' + (this._lang === 'pl' ? 'Stawka zapisana' : 'Price saved'));
          this._render();
        }
      });
    }

    _attachScheduleEvents() {
      if (this._hass?.user?.is_admin !== true) return;
      const root = this.shadowRoot;
      root.getElementById('email-config-refresh')?.addEventListener('click', () => this._loadEmailBackendConfig({ showErrors: true }));
      this._bindEnergyCalendar();
      root.querySelectorAll('.schedule-save').forEach(btn => btn.addEventListener('click', () => this._saveLegacySchedule(btn.dataset.cadence)));
      root.querySelectorAll('.schedule-delete').forEach(btn => btn.addEventListener('click', () => this._deleteLegacySchedule(btn.dataset.cadence)));
      root.querySelectorAll('.schedule-send').forEach(btn => btn.addEventListener('click', () => this._sendScheduleNow(btn.dataset.cadence)));
      // Time inputs — save on change
      const timeInputs = [
        ['time-daily', 'daily_time', 'daily'],
        ['time-weekly', 'weekly_time', 'weekly_time'],
        ['time-monthly', 'monthly_time', 'monthly_time'],
      ];
      timeInputs.forEach(([id, helperKey, schedKey]) => {
        const input = root.getElementById(id);
        if (input) input.addEventListener('change', async () => {
          if (!await this._saveToHelper(helperKey, input.value)) { input.value = this._scheduleDefaults[schedKey]; return; }
          this._scheduleDefaults[schedKey] = input.value;
          this._showToast('\u2705 ' + (this._lang === 'pl' ? 'Godzina zapisana' : 'Time saved'));
        });
      });
      const daySelect = root.getElementById('day-weekly');
      if (daySelect) daySelect.addEventListener('change', async () => {
        if (!await this._saveToHelper('weekly_day', daySelect.value)) { daySelect.value = this._scheduleDefaults.weekly_day; return; }
        this._scheduleDefaults.weekly_day = daySelect.value;
        this._showToast('\u2705 ' + (this._lang === 'pl' ? 'Dzie\u0144 zapisany' : 'Day saved'));
      });
      // Enable/disable existing automations
      const ids = [['enable-daily','disable-daily','automation.send_daily_energy_report'],['enable-weekly','disable-weekly','automation.send_weekly_energy_report'],['enable-monthly','disable-monthly','automation.send_monthly_energy_report']];
      ids.forEach(([en,dis,eid]) => {
        const eBtn = root.getElementById(en); const dBtn = root.getElementById(dis);
        if (eBtn) eBtn.addEventListener('click', () => this._toggleAuto(eid, true));
        if (dBtn) dBtn.addEventListener('click', () => this._toggleAuto(eid, false));
      });
      // Create automation buttons
      const createBtns = [
        ['create-daily', 'daily'],
        ['create-weekly', 'weekly'],
        ['create-monthly', 'monthly'],
      ];
      createBtns.forEach(([id, type]) => {
        const btn = root.getElementById(id);
        if (btn) btn.addEventListener('click', () => this._createAutomation(type));
      });
      // Update automation buttons
      const updateBtns = [
        ['update-create-daily', 'daily'],
        ['update-create-weekly', 'weekly'],
        ['update-create-monthly', 'monthly'],
      ];
      updateBtns.forEach(([id, type]) => {
        const btn = root.getElementById(id);
        if (btn) btn.addEventListener('click', () => this._createAutomation(type, true));
      });
    }



    async _sendScheduleNow(cadence) {
      if (this._emailBackendAvailable) return this._sendReportViaBackend(cadence);
      return this._sendReport(cadence);
    }

    async _saveBackendSchedule(cadence) {
      if (!this._requireAdmin() || this._emailBackendReportsUnsupported) return;
      const existing = this._getEnergySchedule(cadence);
      if (!existing?.id) return; // New UUIDs are allocated by the explicit New action only.
      this._serverSchedules.edit(existing.id);
      return this._serverSchedules.save();
    }


    _saveLegacySchedule(cadence) {
      if (!this._requireAdmin()) return;
      if (!cadence) return;
      const time = this.shadowRoot?.getElementById('schedule-time-' + cadence)?.value || this._defaultScheduleTime(cadence);
      const recipients = this._scheduleRecipients(cadence);
      const enabled = !!this.shadowRoot?.getElementById('schedule-enabled-' + cadence)?.checked;
      this._legacySchedules = this._legacySchedules || {};
      this._legacySchedules[cadence] = { kind: 'energy_report', cadence, time, recipients, enabled };
      this._saveLegacySchedules();
      this._showToast('\u2705 ' + (this._lang === 'pl' ? 'Harmonogram zapisany lokalnie' : 'Schedule saved locally'));
      this._render();
    }

    _deleteLegacySchedule(cadence) {
      if (!this._requireAdmin()) return;
      if (!cadence) return;
      this._legacySchedules = this._legacySchedules || {};
      this._legacySchedules[cadence] = { kind: 'energy_report', cadence, time: this._defaultScheduleTime(cadence), recipients: [], enabled: false };
      this._saveLegacySchedules();
      this._showToast('\u2705 ' + (this._lang === 'pl' ? 'Harmonogram lokalny wyczyszczony' : 'Local schedule cleared'));
      this._render();
    }

    // --- Automation creation ---

    async _createAutomation(type, update = false) {
      if (!this._requireAdmin()) return;
      if (this._emailBackendAvailable) return this._saveBackendSchedule(type);
      this._showToast(this._lang === 'pl' ? 'Harmonogram raportów wymaga HA Tools Email 2.1.2 lub nowszego.' : 'Report schedules require HA Tools Email 2.1.2 or newer.');
    }

    // --- HA service calls ---

    _legacyActionMarkup() {
      const r = this._legacyActionResult;
      if (!r) return '';
      const pl = this._lang === 'pl', ui = this._getTariffHostV3().ui();
      const action = r.enable ? (pl ? 'Włączenie' : 'Enable') : (pl ? 'Wyłączenie' : 'Disable');
      const explanation = r.state === 'success'
        ? (pl ? 'Żądany stan potwierdzony w Home Assistant.' : 'Requested state confirmed in Home Assistant.')
        : r.state === 'not_checked'
          ? (pl ? 'Żądanie trwa; stan niepotwierdzony.' : 'Request in progress; state unconfirmed.')
          : (pl ? 'Wynik niepotwierdzony. Sprawdź stan w HA przed ponowieniem.' : 'Outcome unconfirmed. Check the state in HA before retrying.');
      return `<div class="email-action-result" data-automation-result role="status" aria-live="polite">${ui.statusHtml(r.state)}<p>${_esc(action)}: <code>${_esc(r.entity)}</code></p><p>${_esc(explanation)}</p></div>`;
    }

    async _toggleAuto(entity_id, enable) {
      if (!this._requireAdmin() || this._automationRequest || typeof enable !== 'boolean') return;
      const cadence = ['daily', 'weekly', 'monthly'].find(value => entity_id === 'automation.send_' + value + '_energy_report');
      const before = this._hass?.states?.[entity_id]?.state, expected = enable ? 'on' : 'off';
      if (!cadence || !['on', 'off'].includes(before) || before === expected) return;
      const token = this._emailContextToken(), source = this._hass;
      const request = this._automationRequest = {};
      this._legacyActionResult = { state: 'not_checked', entity: entity_id, enable };
      this._rememberActionFocus((enable ? 'enable-' : 'disable-') + cadence);
      this._renderTab();
      try {
        await source.callService('automation', enable ? 'turn_on' : 'turn_off', { entity_id }, undefined, false);
        if (!this._emailContextCurrent(token)) return;
        const confirmed = this._hass?.states?.[entity_id]?.state === expected;
        this._legacyActionResult = { state: confirmed ? 'success' : 'unconfirmed', entity: entity_id, enable };
      } catch (_) {
        if (this._emailContextCurrent(token)) this._legacyActionResult = { state: 'unconfirmed', entity: entity_id, enable };
      } finally {
        if (this._automationRequest === request) this._automationRequest = null;
        if (this.isConnected) this._renderTab();
      }
    }

    _emailResultText(result) {
      const pl = this._lang === 'pl';
      const texts = {
        sending: ['Send request in progress; delivery unconfirmed.', 'Żądanie wysyłki trwa; doręczenie niepotwierdzone.'],
        accepted_by_smtp: ['Accepted by the mail server; delivery unconfirmed.', 'Przyjęte przez serwer poczty; doręczenie niepotwierdzone.'],
        request_completed: ['The request finished, but it is not known whether the email was sent. Check History before sending again.', 'Żądanie zakończone, ale nie wiadomo, czy email wysłano. Przed ponowną wysyłką sprawdź Historię.'],
        transport_unknown: ['It is not known whether the email was sent. Check History; the card does not send it again by itself.', 'Nie wiadomo, czy email wysłano. Sprawdź Historię; karta nie wysyła go ponownie sama.'],
        no_data: ['The readings for this period are not complete. No email was sent.', 'Odczyty z tego okresu są niekompletne. Nie wysłano emaila.'],
        smtp_unconfigured: ['Set up the mail server in HA Tools Email before sending.', 'Przed wysyłką skonfiguruj serwer poczty w HA Tools Email.'],
        integration_missing: ['HA Tools Email service is unavailable. No email was sent.', 'Usługa HA Tools Email jest niedostępna. Nie wysłano emaila.'],
        mail_upgrade_required: ['Update HA Tools Email to stable 2.3.0+ for calendar sending. No email was sent.', 'Zaktualizuj HA Tools Email do stabilnego 2.3.0+ dla wysyłki kalendarzowej. Nie wysłano emaila.'],
        upgrade_required: ['Update HA Tools Email to 2.1.2 or newer. No test was sent.', 'Zaktualizuj HA Tools Email do 2.1.2 lub nowszego. Nie wysłano testu.'],
        not_tested: ['The mail server is configured. No test was sent; use Send Now to request a report.', 'Serwer poczty jest skonfigurowany. Nie wysłano testu; użyj Wyślij teraz, aby zamówić raport.'],
        prepare_failed: ['The report could not be prepared. No email was sent. Check HA logs.', 'Nie udało się przygotować raportu. Nie wysłano emaila. Sprawdź logi HA.']
      };
      if (result?.reason === 'not_loaded') return (pl ? 'Nie wysłano emaila. ' : 'No email was sent. ') + this._notLoadedText();
      return (texts[result?.reason] || texts.transport_unknown)[pl ? 1 : 0];
    }

    _emailResultMarkup(kind, result) {
      if (!result) return '';
      const ui = this._getTariffHostV3().ui();
      return `<div class="email-action-result" data-email-result="${kind}" role="status">${ui.statusHtml(result.state)}<p>${_esc(this._emailResultText(result))}</p></div>`;
    }

    _setEmailActionResult(kind, state, reason) {
      const result = { state, reason };
      // A refusal is newer than the last read: the mail server section must not say "configured" next to it.
      if (reason === 'not_loaded') { this._emailBackendNotLoaded = true; this._emailBackendAvailable = false; this._emailBackendConfig = null; }
      if (kind === 'smtp') this._smtpStatus = result; else this._sendResult = result;
      const status = this._getTariffHostV3().ui().status(state);
      this._showToast(status.icon + ' ' + status.label + ': ' + this._emailResultText(result));
    }

    async _sendReportViaBackend(cadence, options = {}) {
      if (!this._requireAdmin()) return;
      const stopped = !this._emailBackendConfig && await this._stillNotLoaded();
      const mode = options.period_mode ?? this._mailPeriodMode;
      if (!['rolling', 'calendar'].includes(mode)) return;
      if (mode === 'rolling' && this._emailBackendReportsUnsupported) return this._sendReport(cadence, {legacy:true});
      if (!this._hass || this._sending || this._emailSendRequest || this._smtpRequest) return;
      if (!['daily', 'weekly', 'monthly'].includes(cadence)) return;
      if (!this._emailBackendConfig?.smtp_configured) {
        this._setEmailActionResult('send', 'error', stopped ? 'not_loaded' : 'smtp_unconfigured'); this._renderTab(); return;
      }
      const recipients = [...(options.recipients ?? this._scheduleRecipients(cadence))];
      const timezone = mode === 'calendar' ? options.timezone : undefined;
      if (recipients.length > 128 || recipients.some(v => typeof v !== 'string' || !v.trim() || v.length > 255 || /[\r\n]/.test(v))) return;
      const token = this._emailContextToken(), source = this._hass;
      const request = this._emailSendRequest = {};
      this._sendResult = { state: 'not_checked', reason: 'sending' };
      this._rememberActionFocus('send-' + cadence);
      this._sending = true;
      this._scheduleBusy[cadence] = true;
      this._renderTab(); this._attachSendEvents();
      let dispatched = false;
      try {
        let manifest;
        try { manifest = await this._emailReadonlyWs(source, { type: 'manifest/get', integration: 'ha_tools_email' }); }
        catch (_) { if (mode === 'calendar') throw {code:'mail_upgrade_required'}; }
        if (!this._emailContextCurrent(token)) return;
        const version = manifest?.version, parts = typeof version === 'string' && /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version) ? version.split('.').map(Number) : [];
        const modern = manifest?.domain === 'ha_tools_email' && parts.length === 3 && parts.every(Number.isSafeInteger) && parts.join('.') === version && (parts[0] > 2 || parts[0] === 2 && parts[1] >= 3);
        if (mode === 'calendar' && !modern) {
          this._setEmailActionResult('send', 'error', 'mail_upgrade_required'); return;
        }
        const selection = modern ? {period_mode:mode, ...(mode === 'calendar' && timezone ? {timezone} : {})} : {};
        dispatched = true;
        const acknowledgement = await source.callWS({ type: 'ha_tools_email/send_now', kind: 'energy_report', cadence, recipients, ...selection });
        if (!this._emailContextCurrent(token)) return;
        const accepted = modern ? acknowledgement?.ok === true && acknowledgement.status === 'accepted_by_smtp' && typeof acknowledgement.attempt_id === 'string' && acknowledgement.attempt_id.trim().length > 0 :
          acknowledgement?.success !== false && (acknowledgement?.status === 'accepted_by_smtp' || (acknowledgement?.status === undefined && acknowledgement?.success === true));
        if (!accepted) { this._setEmailActionResult('send', 'unconfirmed', 'transport_unknown'); return; }
        this._lastSentOutcome[cadence] = 'accepted_by_smtp';
        this._lastSent[cadence] = this._lastSentTimeV412();
        this._setEmailActionResult('send', 'success', 'accepted_by_smtp');
      } catch (error) {
        const refused = energyNotLoadedV53(error);
        if (this._emailContextCurrent(token)) this._setEmailActionResult('send', dispatched && !refused ? 'unconfirmed' : 'error', refused ? 'not_loaded' : dispatched ? 'transport_unknown' : error?.code === 'mail_upgrade_required' ? 'mail_upgrade_required' : 'prepare_failed');
      } finally {
        if (this._emailSendRequest === request) { this._emailSendRequest = null; this._sending = false; }
        if (this._emailContextCurrent(token)) this._scheduleBusy[cadence] = false;
        if (this.isConnected) this._renderTab();
      }
    }

    async _sendReport(type, options = {}) {
      if (!this._requireAdmin()) return;
      const stopped = this._emailBackendNotLoaded && await this._stillNotLoaded();
      if (!this._hass || this._sending || this._emailSendRequest || this._smtpRequest) return;
      if (stopped) { this._setEmailActionResult('send', 'error', 'not_loaded'); this._renderTab(); return; }
      if (!options.legacy && ['daily', 'weekly', 'monthly'].includes(type) && (this._mailPeriodMode === 'calendar' || this._emailBackendAvailable && !this._emailBackendReportsUnsupported)) {
        await this._sendReportViaBackend(type);
        return;
      }
      const token = this._emailContextToken(), request = this._emailSendRequest = {};
      let dispatched = false;
      this._sendResult = { state: 'not_checked', reason: 'sending' };
      this._rememberActionFocus('send-' + type);
      this._sending = true;
      this._renderTab(); this._attachSendEvents();
      const L = this._lang === 'pl';
      const recipient = this._getRecipient();
      const price = this._getAvgRate();
      const currency = this._tariffCurrency();
      const dateStr = new Date().toISOString().split('T')[0];
      const nowStr = this._lastSentTimeV412();
      try {
        if (!this._hasHaToolsEmail()) { this._setEmailActionResult('send', 'error', 'integration_missing'); return; }
        // Get device data — fetch from recorder for period reports
        const periodMap = { daily: 'day', weekly: 'week', monthly: 'month', quick: 'week' };
        const periodKey = periodMap[type] || 'week';
        const periodLabels = {
          daily: L ? 'Ostatnie 24h' : 'Last 24 hours',
          weekly: L ? 'Ostatnie 7 dni' : 'Last 7 days',
          monthly: L ? 'Ostatnie 30 dni' : 'Last 30 days',
          quick: L ? 'Podsumowanie' : 'Summary'
        };
        // Fetch fresh recorder stats
        await this._fetchRecorderStats(periodKey);
        if (!this._emailContextCurrent(token)) return;
        const cached = this[`_periodCache_${periodKey}`];
        if (this[`_periodStatus_${periodKey}`] !== 'ready' || !cached?.length) {
          this._setEmailActionResult('send', 'no_data', 'no_data'); return;
        }
        const devices = [...cached].sort((a, b) => b.month - a.month);
        const window = this[`_periodWindow_${periodKey}`];
        const windowText = `${window.start} → ${window.end}`;

        const totalKwh = devices.reduce((s, d) => s + (d.month || 0), 0);
        const rowCosts = devices.map(d => d.cost ?? this._cost(d.month));
        const totalCost = rowCosts.every(cost => typeof cost === 'number' && Number.isFinite(cost)) ? rowCosts.reduce((sum, cost) => sum + cost, 0) : null;
        const topDevice = devices[0];
        // Build HTML email
        const typeName = { daily: L ? 'Dzienny' : 'Daily', weekly: L ? 'Tygodniowy' : 'Weekly', monthly: L ? 'Miesi\u0119czny' : 'Monthly', quick: L ? 'Podsumowanie' : 'Summary' }[type] || type;
        const deviceRows = devices.map((d, i) => {
          const kwh = this._fmt(d.month || 0, 2);
          const cost = this._formatCost(d.cost ?? this._cost(d.month));
          const pct = totalKwh > 0 ? this._fmt((d.month / totalKwh) * 100, 0) : 0;
          const bg = i % 2 === 0 ? '#f8fafc' : '#ffffff';
          return `<tr style="background:${bg}"><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-size:14px">${_esc(d.name)}</td><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600">${kwh}</td><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;text-align:right">${cost}</td><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;text-align:right;color:#64748b">${pct}%</td></tr>`;
        }).join('');
        const html = `<div style="font-family:'Segoe UI',Arial,sans-serif;max-width:600px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0">
          <div style="background:linear-gradient(135deg,#1e40af,#3b82f6);padding:24px 28px;color:#fff">
            <h1 style="margin:0;font-size:22px;font-weight:700">\u26A1 ${L ? 'Raport energii' : 'Energy Report'} \u2014 ${typeName}</h1>
            <p style="margin:6px 0 0;opacity:.85;font-size:14px">${dateStr} \u2022 ${_esc(windowText)} \u2022 ${devices.length} ${L ? 'źródeł' : 'sources'}</p>
          </div>
          <div style="padding:20px 28px">
            <div style="display:flex;gap:16px;margin-bottom:20px">
              <div style="flex:1;background:#fef3c7;border-radius:10px;padding:16px;text-align:center">
                <div style="font-size:28px;font-weight:700;color:#d97706">${this._fmt(totalKwh, 1)}</div>
                <div style="font-size:12px;color:#92400e;margin-top:2px">kWh</div>
              </div>
              <div style="flex:1;background:#dbeafe;border-radius:10px;padding:16px;text-align:center">
                <div style="font-size:28px;font-weight:700;color:#1d4ed8">${this._formatCost(totalCost)}</div>
                <div style="font-size:12px;color:#1e40af;margin-top:2px">${_esc(currency)}</div>
              </div>
              <div style="flex:1;background:#d1fae5;border-radius:10px;padding:16px;text-align:center">
                <div style="font-size:16px;font-weight:700;color:#047857">${topDevice ? _esc(topDevice.name.split(' ').slice(0,2).join(' ')) : '-'}</div>
                <div style="font-size:12px;color:#065f46;margin-top:2px">${L ? 'Top' : 'Top'}: ${topDevice ? this._fmt(topDevice.month, 1) : 0} kWh</div>
              </div>
            </div>
            <table style="width:100%;border-collapse:collapse;border-radius:8px;overflow:hidden;border:1px solid #e2e8f0">
              <thead><tr style="background:#f1f5f9">
                <th style="padding:10px 14px;text-align:left;font-size:12px;text-transform:uppercase;color:#64748b;letter-spacing:.5px">${L ? 'Źródło importu' : 'Import source'}</th>
                <th style="padding:10px 14px;text-align:right;font-size:12px;text-transform:uppercase;color:#64748b;letter-spacing:.5px">kWh</th>
                <th style="padding:10px 14px;text-align:right;font-size:12px;text-transform:uppercase;color:#64748b;letter-spacing:.5px">${_esc(currency)}</th>
                <th style="padding:10px 14px;text-align:right;font-size:12px;text-transform:uppercase;color:#64748b;letter-spacing:.5px">%</th>
              </tr></thead>
              <tbody>${deviceRows}
              <tr style="background:#f1f5f9;font-weight:700">
                <td style="padding:12px 14px;font-size:14px">${L ? '\u0141\u0105cznie' : 'Total'}</td>
                <td style="padding:12px 14px;text-align:right">${this._fmt(totalKwh, 2)}</td>
                <td style="padding:12px 14px;text-align:right">${this._formatCost(totalCost)}</td>
                <td style="padding:12px 14px;text-align:right">100%</td>
              </tr></tbody>
            </table>
            <p style="margin:16px 0 0;font-size:12px;color:#94a3b8;text-align:center">${_esc(this._getTariffLabel())} \u2022 HA Energy Email Card</p>
          </div>
        </div>`;
        const title = `\u26A1 ${typeName} ${L ? 'raport energii' : 'Energy Report'} \u2013 ${dateStr}`;
        const plainText = `${typeName} ${L ? 'raport energii' : 'Energy Report'} - ${dateStr}\n${windowText}\n${L ? '\u0141\u0105cznie' : 'Total'}: ${this._fmt(totalKwh, 2)} kWh / ${this._formatCost(totalCost)} ${currency}\n${devices.map(d => `${d.name}: ${this._fmt(d.month || 0, 2)} kWh`).join('\n')}`;
        // Built-in SMTP via ha_tools_email
        if (!this._emailContextCurrent(token)) return;
        dispatched = true;
        await this._sendViaHaToolsEmail(recipient || '', title, plainText, html);
        if (!this._emailContextCurrent(token)) return;
        this._lastSentOutcome[type] = 'request_completed';
        this._lastSent[type] = nowStr;
        this._setEmailActionResult('send', 'unconfirmed', 'request_completed');
      } catch (error) {
        const refused = energyNotLoadedV53(error);
        if (this._emailContextCurrent(token)) this._setEmailActionResult('send', dispatched && !refused ? 'unconfirmed' : 'error', refused ? 'not_loaded' : dispatched ? 'transport_unknown' : 'prepare_failed');
      } finally {
        if (this._emailSendRequest === request) { this._emailSendRequest = null; this._sending = false; }
        if (this.isConnected) this._renderTab();
      }
    }

    // --- HA Tools Email (built-in SMTP) ---

    _hasLegacyHaToolsEmail() {
      return !!this._hass?.services?.ha_tools_email?.send;
    }

    _hasHaToolsEmail() {
      if (this._emailBackendAvailable) return !!this._emailBackendConfig?.smtp_configured && (!this._emailBackendReportsUnsupported || this._hasLegacyHaToolsEmail());
      return this._hasLegacyHaToolsEmail();
    }

    async _sendViaHaToolsEmail(to, subject, body, html) {
      if (!this._requireAdmin()) return;
      const hass = this._hass;
      if (!hass) throw new Error('Home Assistant is not ready');
      if (!this._hasLegacyHaToolsEmail()) throw new Error(this._lang === 'pl' ? 'Wysyłka przez HA Tools Email jest niedostępna' : 'Sending with HA Tools Email is unavailable');
      const data = { subject, body };
      if (html) data.html = html;
      if (to) data.to = to;
      await hass.callService('ha_tools_email', 'send', data, undefined, false);
    }

    // --- SMTP Configuration via ha_tools_email ---

    _renderSmtpSection() {
      const L = this._lang === 'pl';
      const statusBadge = this._emailResultMarkup('smtp', this._smtpStatus);
      if (this._emailBackendAvailable) {
        const cfg = this._emailBackendConfig || {};
        const compatibilityNotice = this._emailBackendReportsUnsupported
          ? `<div class="smtp-detail">${L ? 'Zaktualizuj HA Tools Email do 2.1.2+ dla harmonogramów energii. Ręczna wysyłka działa także w tej wersji.' : 'Update HA Tools Email to 2.1.2+ for energy schedules. Sending by hand also works in this version.'}</div>`
          : '';
        const scheduleCount = (this._emailSchedules || []).filter(s => s.kind === 'energy_report').length;
        if (cfg.smtp_configured) {
          const server = cfg.server ? `${_esc(cfg.server)}:${_esc(cfg.port || '')}` : (L ? 'serwer poczty skonfigurowany' : 'mail server configured');
          const sender = cfg.sender ? _esc(cfg.sender) : (L ? 'nadawca z konfiguracji' : 'configured sender');
          const recipient = cfg.default_recipient ? _esc(cfg.default_recipient) : (L ? 'brak domy\u015Blnego odbiorcy' : 'no default recipient');
          return `<div class="smtp-section">
            <div class="smtp-header"><div class="smtp-icon">\u2705</div><div>
              <div class="smtp-title">${L ? 'Serwer poczty skonfigurowany' : 'Mail server configured'}</div>
              ${compatibilityNotice}
              <div class="smtp-detail">${server} \u2022 ${sender} \u2022 ${recipient}</div>
              <div class="smtp-detail">${L ? 'Harmonogramy: ' : 'Schedules: '}${scheduleCount}</div>
              <div class="smtp-detail">${L ? 'Zmie\u0144 w' : 'Change in'} <b>${L ? '<a href="/config/integrations/integration/ha_tools_email">Ustawienia \u2192 Urz\u0105dzenia oraz us\u0142ugi \u2192 HA Tools Email \u2192 Konfiguruj</a>' : '<a href="/config/integrations/integration/ha_tools_email">Settings \u2192 Devices &amp; services \u2192 HA Tools Email \u2192 Configure</a>'}</b></div>
            </div></div>
            <div class="smtp-actions" style="margin-top:12px">
              <button class="btn btn-primary" id="btn-smtp-test" ${this._smtpTesting || this._emailSendRequest ? 'disabled' : ''}>${this._smtpTesting ? (L ? 'Wysy\u0142am...' : 'Sending...') : (L ? L ? 'Test serwera poczty' : 'Test the mail server' : L ? 'Test serwera poczty' : 'Test the mail server')}</button>
              ${statusBadge}
            </div>
          </div>`;
        }
        return `<div class="smtp-section smtp-missing">
          <div class="smtp-header"><div class="smtp-icon">\u26A0\uFE0F</div><div>
            <div class="smtp-title">${L ? 'Serwer poczty nie jest skonfigurowany w HA Tools Email' : 'The mail server is not set up in HA Tools Email'}</div>
            <div class="smtp-detail">${L ? 'Ustaw serwer, login i has\u0142o w' : 'Set the server, login and password in'} <b>${L ? '<a href="/config/integrations/integration/ha_tools_email">Ustawienia \u2192 Urz\u0105dzenia oraz us\u0142ugi \u2192 HA Tools Email \u2192 Konfiguruj</a>' : '<a href="/config/integrations/integration/ha_tools_email">Settings \u2192 Devices &amp; services \u2192 HA Tools Email \u2192 Configure</a>'}</b></div>
          </div></div>
          ${statusBadge}
        </div>`;
      }
      if ((this._emailBackendNotLoaded || this._serverSchedules.model().status.reason === 'not_loaded') && this._hass?.user?.is_admin === true) {
        return `<div class="smtp-section smtp-missing">
          <div class="smtp-header"><div class="smtp-icon">\u26A0\uFE0F</div><div>
            <div class="smtp-title">${L ? 'HA Tools Email nie działa' : 'HA Tools Email is not running'}</div>
            <div class="smtp-detail">${L ? 'Przeładuj ją, włącz lub dodaj ponownie: ' : 'Reload it, turn it on or add it again: '}<b><a href="/config/integrations/integration/ha_tools_email">${L ? 'Ustawienia → Urządzenia oraz usługi → HA Tools Email' : 'Settings → Devices &amp; services → HA Tools Email'}</a></b></div>
          </div></div>
          ${statusBadge}
        </div>`;
      }
      if (this._hasLegacyHaToolsEmail()) {
        return `<div class="smtp-section">
          <div class="smtp-header"><div class="smtp-icon">\u2705</div><div>
            <div class="smtp-title">${L ? 'HA Tools Email jest gotowe do wysyłki' : 'HA Tools Email is ready to send'}</div>
            <div class="smtp-detail">${L ? 'Raporty wysyła integracja HA Tools Email.' : 'Reports are sent by the HA Tools Email integration.'}</div>
          </div></div>
          <div class="smtp-actions" style="margin-top:12px">
            <button class="btn btn-primary" id="btn-smtp-test" ${this._smtpTesting || this._emailSendRequest ? 'disabled' : ''}>${this._smtpTesting ? (L ? 'Wysy\u0142am...' : 'Sending...') : (L ? 'Wy\u015Blij testowy email' : 'Send Test Email')}</button>
            ${statusBadge}
          </div>
        </div>`;
      }
      return `<div class="smtp-section smtp-missing">
        <div class="smtp-header"><div class="smtp-icon">\u26A0\uFE0F</div><div>
          <div class="smtp-title">${this._emailBackendMissing
            ? (L ? 'Integracja HA Tools Email nie jest zainstalowana lub dodana' : 'HA Tools Email integration is not installed or added')
            : (L ? 'Wysyłka e-mail jest niedostępna' : 'Email sending is unavailable')}</div>
          <div class="smtp-detail">${this._hass?.user?.is_admin !== true
            ? (L ? 'Poproś administratora o konfigurację HA Tools Email.' : 'Ask your administrator to configure HA Tools Email.')
            : this._emailBackendMissing
            ? (L ? 'Zainstaluj HA Tools Email z <a href="/hacs">HACS</a>, następnie <a href="/config/integrations">Ustawienia → Urządzenia oraz usługi → Dodaj integrację → HA Tools Email</a>, a dopiero potem ustaw serwer poczty w Konfiguruj.' : 'Install HA Tools Email from <a href="/hacs">HACS</a>, then <a href="/config/integrations">Settings → Devices &amp; services → Add integration → HA Tools Email</a>, then set up the mail server in Configure.')
            : (L ? 'Sprawdź połączenie z Home Assistant i status HA Tools Email w <a href="/config/integrations">Ustawienia → Urządzenia oraz usługi</a>.' : 'Check the Home Assistant connection and HA Tools Email status in <a href="/config/integrations">Settings → Devices &amp; services</a>.')}</div>
        </div></div>
        ${statusBadge}
      </div>`;
    }

    async _testSmtp() {
      if (!this._requireAdmin()) return;
      const stopped = this._emailBackendNotLoaded && await this._stillNotLoaded(), token = this._emailContextToken();
      if (!this._hass || this._smtpTesting || this._smtpRequest || this._emailSendRequest) return;
      if (stopped) { this._setEmailActionResult('smtp', 'error', 'not_loaded'); this._render(); return; }
      if (this._emailBackendReportsUnsupported && !this._hasLegacyHaToolsEmail()) {
        this._setEmailActionResult('smtp', 'error', 'upgrade_required'); this._render(); return;
      }
      if (this._emailBackendAvailable && !this._emailBackendConfig?.smtp_configured) {
        this._setEmailActionResult('smtp', 'error', 'smtp_unconfigured'); this._render(); return;
      }
      if (!this._hass.services?.ha_tools_email?.test) {
        this._setEmailActionResult('smtp', this._emailBackendAvailable ? 'not_checked' : 'error', this._emailBackendAvailable ? 'not_tested' : 'integration_missing');
        this._render(); return;
      }
      const source = this._hass, request = this._smtpRequest = {};
      this._smtpStatus = { state: 'not_checked', reason: 'sending' };
      this._rememberActionFocus('btn-smtp-test');
      this._smtpTesting = true;
      this._render();
      try {
        await source.callService('ha_tools_email', 'test', {}, undefined, false);
        if (this._emailContextCurrent(token)) this._setEmailActionResult('smtp', 'unconfirmed', 'request_completed');
      } catch (error) {
        const refused = energyNotLoadedV53(error);
        if (this._emailContextCurrent(token)) this._setEmailActionResult('smtp', refused ? 'error' : 'unconfirmed', refused ? 'not_loaded' : 'transport_unknown');
      } finally {
        if (this._smtpRequest === request) { this._smtpRequest = null; this._smtpTesting = false; }
        if (this.isConnected) this._render();
      }
    }

    _showToast(msg) {
      const toast = this.shadowRoot.getElementById('toast');
      if (!toast) return;
      toast.textContent = msg;
      toast.classList.add('show');
      this._schedule(() => toast.classList.remove('show'), 3500);
    }


    _analysisIsActiveV53() {return this._activeTab==='overview';}
    _getAnalysisHostV53() { return this._analysisHostV53 ||= this._getTariffHostV3().analysis(); }
    _analysisLegacyAllowedV53() { return this._getAnalysisHostV53().legacyAllowed(); }
    _syncAnalysisV53() {
      const host=this._getAnalysisHostV53();
      const mount=this.shadowRoot?.querySelector('[data-analysis-mount-v53]');
      host.mount(mount, mount?.dataset.analysisSection || 'overview');
    }

    connectedCallback() {
      if (this._hass) this._syncThemeLuminanceV408(this._hass, true);
      if(this._hass) {
      this._analysisHostV53?.observe();
      queueMicrotask(()=>{
        if(!this.isConnected)return;
        if(['preview','config'].includes(this._activeTab)){this._render();return;}
        if(!this._analysisIsActiveV53())return;
        if(this.shadowRoot?.querySelector('[data-analysis-mount-v53]'))this._syncAnalysisV53();
        else this._render();
      });
    }
      if (this._tariffHostController) {
        this._tariffHostController.guard.resume();
        // Reconfirm shared prices for this mount; reuse settled measurements.
        this._observeTariffNavigationV3();
      }
      if (this._initialDiscoveryStartedV3) this._ensureInitialDiscovery();
    }

    disconnectedCallback() {
      this._featureAccessV53?.stop();
      this._reportHostV53?.stop();
      this._analysisHostV53?.stop();
      this._optionsResizeV5?.disconnect();
      this._tariffHostController?.guard.suspend();
      this._clearEmailContext();
      this._serverSchedules.discard();
      this._mailPreview.discard();
      this.shadowRoot.getElementById('tab-content')?.replaceChildren();
      this._attemptHistory.discard();
      this._timers.forEach(timer => clearTimeout(timer));
      this._timers.clear();
      this._renderScheduled = false;
    }

    _schedule(callback, delay) {
      const timer = setTimeout(() => {
        this._timers.delete(timer);
        if (this.isConnected) callback();
      }, delay);
      this._timers.add(timer);
      return timer;
    }

    _refreshAttemptHistory() { return this._attemptHistory.refresh(this._hass); }
    _discardAttemptHistory() { this._attemptHistory.discard(); }

    setActiveTab(tabId) {
      this._activeTab = tabId;
      if(tabId!=='preview' && this._initialDiscoveryStartedV3)this._ensureInitialDiscovery();
      this._observeTariffNavigationV3();
      if (tabId === 'schedule') { this._serverSchedules.setContext(this._hass); this._serverSchedules.ensureRead(); }
      if (tabId === 'history') this._attemptHistory.setContext(this._hass);
      this._render();
    }
  }

  class HaEnergyEmailEditor extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._config = {};
    }
    setConfig(config) {
      this._config = { ...config };
      this._render();
    }
    set hass(hass) {
      // Ordinary state pushes must not redraw the editor: drafts, focus and
      // open native pickers stay intact. Redraw on the first hass, a language
      // change or a new HA currency (the currency field's fallback).
      const language = hass?.locale?.language || hass?.language || '';
      const currency = hass?.config?.currency ?? null;
      const first = !this._editorHassSeenV408;
      this._hass = hass;
      if (!first && language === this._editorLanguageV408 && currency === this._editorCurrencyV408) return;
      this._editorHassSeenV408 = true;
      this._editorLanguageV408 = language;
      this._editorCurrencyV408 = currency;
      this._render();
    }
    _dispatch() {
      this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: this._config }, bubbles: true, composed: true }));
    }
    _syncFields() {
      const pl=String(this._hass?.locale?.language || this._hass?.language || navigator.language || '').startsWith('pl');
      for(const [key,en,label] of [['title','Title','Tytuł'],['currency','Currency','Waluta'],['energy_price','Energy price','Cena energii']]) {
        const node=this.shadowRoot.querySelector('label[for="cf_'+key+'"]');if(node)node.textContent=pl?label:en;
      }
      const values = { title: this._config.title ?? 'Energy Email Reports', currency: this._config.currency ?? this._hass?.config?.currency ?? '', energy_price: this._config.energy_price ?? '' };
      for (const [key, value] of Object.entries(values)) {
        const field = this.shadowRoot.getElementById('cf_' + key);
        const next = String(value);
        if (field.value === next) continue;
        // Keep the node and selection when HA echoes or replaces the configuration.
        const selection = this.shadowRoot.activeElement === field
          ? [field.selectionStart, field.selectionEnd, field.selectionDirection] : null;
        field.value = next;
        if (selection) field.setSelectionRange(...selection);
      }
    }
    _render() {
      if (this.shadowRoot.getElementById('cf_title')) {
        this._syncFields();
        return;
      }
      this.shadowRoot.innerHTML = `
        <style>
              :host { display:block; padding:16px; }
              h3 { margin:0 0 16px; font-size:15px; font-weight:600; color:var(--bento-text, var(--primary-text-color,#1e293b)); }
              input { min-height:44px; box-sizing:border-box; outline:none; transition:border-color .2s; }
              input:focus-visible { outline:3px solid var(--primary-color,#3b82f6); outline-offset:2px; }
              input[type="checkbox"] { flex:0 0 44px; }
              input:focus { border-color:var(--bento-primary, var(--primary-color,#3b82f6)); }
          </style>
        <h3>Energy Email Reports</h3>
              <div style="margin-bottom:12px;">
                <label for="cf_title" style="display:block;font-weight:500;margin-bottom:4px;font-size:13px;">Title</label>
                <input type="text" id="cf_title" value="${_esc(this._config?.title ?? 'Energy Email Reports')}"
                  style="width:100%;padding:8px 12px;border:1px solid var(--divider-color,#e2e8f0);border-radius:8px;background:var(--card-background-color,#fff);color:var(--primary-text-color,#1e293b);font-size:14px;box-sizing:border-box;">
              </div>
              <div style="margin-bottom:12px;">
                <label for="cf_currency" style="display:block;font-weight:500;margin-bottom:4px;font-size:13px;">Currency</label>
                <input type="text" id="cf_currency" value="${_esc(this._config?.currency ?? this._hass?.config?.currency ?? '')}"
                  style="width:100%;padding:8px 12px;border:1px solid var(--divider-color,#e2e8f0);border-radius:8px;background:var(--card-background-color,#fff);color:var(--primary-text-color,#1e293b);font-size:14px;box-sizing:border-box;">
              </div>
              <div style="margin-bottom:12px;">
                <label for="cf_energy_price" style="display:block;font-weight:500;margin-bottom:4px;font-size:13px;">Energy price</label>
                <input type="text" id="cf_energy_price" value="${_esc(this._config?.energy_price ?? '')}"
                  style="width:100%;padding:8px 12px;border:1px solid var(--divider-color,#e2e8f0);border-radius:8px;background:var(--card-background-color,#fff);color:var(--primary-text-color,#1e293b);font-size:14px;box-sizing:border-box;">
              </div>
      `;
          const f_title = this.shadowRoot.querySelector('#cf_title');
          if (f_title) f_title.addEventListener('input', (e) => {
            this._config = { ...this._config, title: e.target.value };
            this._dispatch();
          });
          const f_currency = this.shadowRoot.querySelector('#cf_currency');
          if (f_currency) f_currency.addEventListener('input', (e) => {
            this._config = { ...this._config, currency: e.target.value };
            this._dispatch();
          });
          const f_energy_price = this.shadowRoot.querySelector('#cf_energy_price');
          if (f_energy_price) f_energy_price.addEventListener('input', (e) => {
            this._config = { ...this._config, energy_price: e.target.value };
            this._dispatch();
          });
      this._syncFields();
    }
    connectedCallback() { this._render(); }
  }
  // HA_ENERGY_BUILD1_V53_START
// Pure frontend controller; the existing integration owns scheduling and DST.
// Vendor the exported factory inside consumer IIFEs; no global or second scheduler.
function createHaToolsEmailSchedules({ changed = () => {}, timeoutMs = 8000,
  kind = 'log_digest', recipientEditor = false, projectPreview = null, contextLost = () => {} } = {}) {
  if (!['log_digest', 'energy_report'].includes(kind)) throw new Error('Unsupported schedule kind');
  // Addresses are deliberately separate from controller metadata/history/export.
  recipientEditor = recipientEditor === true && kind === 'energy_report';
  let privateRows = new Map(), privateDraft = null, pendingRecipients = null;
  let connectionOffline = false, browserOffline = globalThis.navigator?.onLine === false, watchedConnection = null;
  let unwatch = () => {};
  const recipients = value => {
    if (!Array.isArray(value) || value.length > 128 || value.some(v => typeof v !== 'string' || !v.trim() || v.length > 255 || /[\r\n]/.test(v)))
      throw { code: 'invalid_recipients' };
    return [...value];
  };
  // Missing channels is the historical email contract. Never infer a target
  // from list position; native defaults/availability belong to the host UI.
  const normalizeChannels = (value, allowEmpty = false) => {
    if (!Array.isArray(value) || value.length > 32 || (!allowEmpty && !value.length)) throw {code:'invalid_channels'};
    const result=[];
    for (let target of value) {
      if (typeof target === 'string' && target.startsWith('notify:')) target='notify.'+target.slice(7);
      if (typeof target !== 'string' || !(['email','persistent_notification'].includes(target) || /^notify\.[a-z0-9_]{1,128}$/.test(target))) throw {code:'invalid_channels'};
      if (!result.includes(target)) result.push(target);
    }
    return result;
  };
  const cloneRow = row => ({...row,...(Array.isArray(row.channels)?{channels:[...row.channels]}:{})});
  const editable = ['id', 'kind', 'cadence', 'time', 'enabled', 'timezone', 'weekday', 'month_day', 'channels'];
  let hass = null, context = null, epoch = 0, checked = false, rows = [], draft = null;
  let calendarCompatible = false, mailCompatible = false;
  let reading = null, writing = false, previewing = null, pendingExpected = null, preview = null;
  let status = { state: 'not_checked', reason: 'initial' }, previewStatus = { state: 'not_checked', reason: 'initial' };
  const cancellations = new Set();
  const capture = value => ({ user: value?.user?.id ?? value?.user ?? null, admin: value?.user?.is_admin === true,
    connection: value?.connection ?? null, online: !!value && !browserOffline && !connectionOffline && value.connected !== false && value.connection?.connected !== false });
  const allowed = () => !!hass && context?.admin && context?.online && !browserOffline && !connectionOffline && hass.user?.is_admin === true && hass.connected !== false && hass.connection?.connected !== false;
  const notify = () => changed();
  const reset = () => {
    epoch++; for (const cancel of [...cancellations]) cancel(); cancellations.clear();
    calendarCompatible = false; mailCompatible = false; checked = false; rows = []; draft = null; privateRows = new Map(); privateDraft = null; pendingRecipients = null; reading = null; writing = false; previewing = null;
    pendingExpected = null; preview = null; status = { state: 'not_checked', reason: 'initial' };
    previewStatus = { state: 'not_checked', reason: 'initial' };
  };
  const request = (source, message, holder = null) => new Promise((resolve, reject) => {
    let done = false;
    const finish = (fn, value) => { if (done) return; done = true; clearTimeout(timer); cancellations.delete(cancel); fn(value); };
    const cancel = () => finish(reject, { code: 'stale_context' });
    const deadline = message.type === 'ha_tools_email/preview_energy_report' && message.cadence === 'monthly' ? 120000 : timeoutMs;
    const timer = setTimeout(() => finish(reject, { code: 'request_timeout' }), deadline);
    cancellations.add(cancel);
    if (holder) holder.cancel = cancel;
    Promise.resolve().then(() => { if (!done && allowed()) return source.callWS(message); if (!done) throw { code: 'stale_context' }; }).then(value => finish(resolve, value), error => finish(reject, error));
  });
  const same = (expected, actual) => expected.deleted ? !actual : !!actual && editable.every(key =>
    key === 'channels' ? JSON.stringify(expected.channels || ['email']) === JSON.stringify(actual.channels || ['email']) : Object.prototype.hasOwnProperty.call(expected, key) ? actual[key] === expected[key] : key !== 'timezone' || actual[key] === undefined) &&
    (pendingRecipients === null || JSON.stringify(pendingRecipients) === JSON.stringify(privateRows.get(expected.id)));
  const cleanRows = result => {
    if (!result || !Array.isArray(result.schedules) || result.schedules.length > 5000) throw { code: 'invalid_response' };
    const ids = new Set(), nextPrivate = new Map();
    const cleanList = result.schedules.map(raw => {
      if (!raw || typeof raw.id !== 'string' || !/^[\w.:-]{1,255}$/.test(raw.id) || ids.has(raw.id) || typeof raw.kind !== 'string') throw { code: 'invalid_response' };
      ids.add(raw.id);
      // Only allowlisted calendar metadata is exposed; arbitrary stored fields stay on the server.
      if (recipientEditor && raw.kind === kind) nextPrivate.set(raw.id, recipients(raw.recipients ?? []));
      const clean = { id: raw.id, kind: ['log_digest', 'energy_report'].includes(raw.kind) ? raw.kind : 'unknown' };
      if (raw.kind === kind) {
        if(Object.hasOwn(raw,'channels')&&kind!=='energy_report')throw {code:'invalid_response'};
        for (const key of editable.filter(key => !['id', 'kind'].includes(key))) if (Object.prototype.hasOwnProperty.call(raw, key)) clean[key] = key === 'channels' ? normalizeChannels(raw[key]) : raw[key];
        if (raw.timezone !== undefined && typeof raw.timezone !== 'string') throw { code: 'invalid_response' };
        if (raw.weekday !== undefined && (!Number.isInteger(raw.weekday) || raw.weekday < 0 || raw.weekday > 6)) throw { code: 'invalid_response' };
        if (raw.month_day !== undefined && (!Number.isInteger(raw.month_day) || raw.month_day < 1 || raw.month_day > 31)) throw { code: 'invalid_response' };
        if (raw.timezone) try { new Intl.DateTimeFormat('en', { timeZone: raw.timezone }); } catch (_) { throw { code: 'invalid_response' }; }
        clean.next_fire = typeof raw.next_fire === 'string' && /^\d{4}-\d{2}-\d{2}T[\d:.]+(?:Z|[+-]\d{2}:\d{2})$/.test(raw.next_fire) && Number.isFinite(Date.parse(raw.next_fire)) ? raw.next_fire : null;
        clean.effective_timezone = null;
        if (typeof raw.effective_timezone === 'string' && raw.effective_timezone.length <= 128)
          try { new Intl.DateTimeFormat('en', { timeZone: raw.effective_timezone }); clean.effective_timezone = raw.effective_timezone; } catch (_) {}
      }
      if (raw.kind === kind && (!['daily', 'weekly', 'monthly'].includes(raw.cadence) ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(raw.time) || typeof raw.enabled !== 'boolean')) throw { code: 'invalid_response' };
      return clean;
    });
    privateRows = nextPrivate;
    return cleanList;
  };
  // list_schedules also exists in 2.1.2, which silently drops calendar fields.
  // Confirm the loaded integration through HA's manifest API before any mutation.
  const supportsCalendar = (manifest, minimumMinor = 2) => {
    if (manifest?.domain !== 'ha_tools_email' || typeof manifest.version !== 'string' ||
      !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(manifest.version)) return false;
    const version = manifest.version.split('.').map(Number);
    return version.every(Number.isSafeInteger) && version.join('.') === manifest.version && (version[0] > 2 || version[0] === 2 && version[1] >= minimumMinor);
  };
  const unavailable = error => ['unknown_command', 'not_found'].includes(error?.code);
  // HA Tools Email 2.5.1+ answers with this code while it is installed but not running.
  const notLoaded = error => error?.code === 'not_loaded' ||
    (error?.translation_domain === 'ha_tools_email' && error?.translation_key === 'not_loaded');
  const read = () => {
    if (!allowed()) return Promise.resolve();
    if (typeof hass.callWS !== 'function') { checked = true; status = { state: 'not_checked', reason: 'unavailable' }; notify(); return Promise.resolve(); }
    if (reading) return reading.promise;
    const token = { epoch, promise: null }, source = hass;
    reading = token; calendarCompatible = false; mailCompatible = false; checked = true; status = { state: pendingExpected ? 'unconfirmed' : 'not_checked', reason: 'loading' };
    token.promise = (async () => {
      try {
        const manifest = await request(source, { type: 'manifest/get', integration: 'ha_tools_email' }, token);
        if (epoch !== token.epoch || reading !== token || !allowed()) return;
        mailCompatible = supportsCalendar(manifest, 3);
        if (!supportsCalendar(manifest)) throw { code: 'not_found' };
        // The whole list, without offset and limit: every version answers it the same way (before 2.5.1 the extra
        // keys are refused as invalid_format), and a page would also count schedules of the other report type.
        const response = await request(source, { type: 'ha_tools_email/list_schedules' }, token);
        if (epoch !== token.epoch || reading !== token || !allowed()) return;
        rows = cleanRows(response); calendarCompatible = true;
        if (pendingExpected) {
          if (same(pendingExpected, rows.find(row => row.id === pendingExpected.id))) {
            const deleted = pendingExpected.deleted;
            pendingExpected = null; pendingRecipients = null; privateDraft = null; draft = null; status = { state: 'success', reason: deleted ? 'deleted' : 'saved' };
          } else status = { state: 'unconfirmed', reason: 'readback_mismatch' };
        } else status = { state: rows.some(row => row.kind === kind) ? 'success' : 'no_data', reason: 'loaded' };
      } catch (error) {
        if (epoch !== token.epoch || reading !== token || !allowed()) return;
        rows = []; privateRows.clear();
        status = { state: pendingExpected ? 'unconfirmed' : 'not_checked',
          reason: notLoaded(error) ? 'not_loaded' : unavailable(error) ? 'unavailable' : error?.code === 'request_timeout' ? 'read_timeout' : 'read_failed' };
      } finally { if (epoch === token.epoch && reading === token) { reading = null; notify(); } }
    })();
    notify(); return token.promise;
  };
  const validate = value => {
    if (Object.hasOwn(value,'channels')) { if(kind !== 'energy_report')throw {code:'invalid_channels'}; normalizeChannels(value.channels); }
    if (!['daily', 'weekly', 'monthly'].includes(value.cadence) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.time)) throw { code: 'invalid_fields' };
    if (value.timezone) {
      if (value.timezone.length > 128 || /^(posix\/|right\/)|^(localtime|posixrules)$/.test(value.timezone)) throw { code: 'invalid_timezone' };
      try { new Intl.DateTimeFormat('en', { timeZone: value.timezone }); } catch (_) { throw { code: 'invalid_timezone' }; }
    }
    if (value.cadence === 'weekly' && (!Number.isInteger(value.weekday) || value.weekday < 0 || value.weekday > 6)) throw { code: 'invalid_fields' };
    if (value.cadence === 'monthly' && (!Number.isInteger(value.month_day) || value.month_day < 1 || value.month_day > 31)) throw { code: 'invalid_fields' };
  };
  const save = async () => {
    if (!allowed() || !calendarCompatible || !draft || writing || reading || pendingExpected || !['success', 'no_data', 'error'].includes(status.state)) return;
    let expected;
    try {
      validate(draft);
      expected = { id: draft.id, kind, cadence: draft.cadence, time: draft.time, enabled: draft.enabled === true };
      if (Object.hasOwn(draft,'channels')) expected.channels=normalizeChannels(draft.channels);
      if (draft.timezone) expected.timezone = draft.timezone;
      if (draft.cadence === 'weekly') expected.weekday = draft.weekday;
      if (draft.cadence === 'monthly') expected.month_day = draft.month_day;
      if (recipientEditor && privateDraft !== null) expected.recipients = recipients(privateDraft);
    } catch (error) { status = { state: 'error', reason: error.code || 'invalid_fields' }; notify(); return; }
    const useHaTimezone = !!rows.find(row => row.id === draft.id)?.timezone && !draft.timezone;
    const requestEpoch = epoch, source = hass;
    pendingRecipients = expected.recipients ? [...expected.recipients] : null;
    pendingExpected = Object.fromEntries(Object.entries(expected).filter(([key]) => key !== 'recipients')); writing = true; status = { state: 'not_checked', reason: 'saving' }; notify();
    try {
      await request(source, { type: 'ha_tools_email/set_schedule', action: 'upsert', schedule: useHaTimezone ? { ...expected, use_ha_timezone: true } : expected });
      if (requestEpoch !== epoch || !allowed()) return;
      // The acknowledgement (and its embedded schedules) cannot confirm storage: use a separate read.
      await read();
    } catch (error) {
      if (requestEpoch !== epoch || !allowed()) return;
      const rejected = notLoaded(error) || ['invalid_payload', 'unauthorized', 'unknown_command', 'not_found'].includes(error?.code);
      if (rejected) { pendingExpected = null; pendingRecipients = null; }
      status = { state: rejected ? 'error' : 'unconfirmed', reason: notLoaded(error) ? 'not_loaded' : rejected ? 'save_rejected' : 'write_unknown' };
    } finally { if (requestEpoch === epoch) { writing = false; notify(); } }
  };
  const previewRead = (manual = null) => {
    if (!allowed() || (!manual && !calendarCompatible) || reading || previewing || writing || pendingExpected) return previewing?.promise || Promise.resolve();
    const selection = manual || draft || rows.find(row => row.kind === kind);
    if (!selection) return Promise.resolve();
    try { if (manual) {
      if (!['daily', 'weekly', 'monthly'].includes(selection.cadence) || !['rolling', 'calendar'].includes(selection.period_mode)) throw { code: 'invalid_fields' };
    } else validate(selection); } catch (error) { previewStatus = { state: 'error', reason: error.code }; notify(); return Promise.resolve(); }
    const token = { epoch, promise: null }, source = hass;
    const message = { type: 'ha_tools_email/' + (kind === 'energy_report' ? 'preview_energy_report' : 'preview_log_digest'), cadence: selection.cadence };
    if (kind === 'energy_report') message.calendar_period = true;
    if (selection.timezone) message.timezone = selection.timezone;
    previewing = token; preview = null; previewStatus = { state: 'not_checked', reason: 'loading' };
    token.promise = (async () => {
      try {
        if (manual) {
          const manifest = await request(source, { type: 'manifest/get', integration: 'ha_tools_email' }, token);
          if (epoch !== token.epoch || previewing !== token || !allowed()) return;
          if (!supportsCalendar(manifest, 3)) throw { code: 'mail_upgrade_required' };
        }
        if (manual || mailCompatible) {
          delete message.calendar_period;
          message.format = 'mail'; message.period_mode = manual?.period_mode || 'calendar';
          if (kind === 'log_digest' && manual?.max_entries !== undefined) message.max_entries = manual.max_entries;
        }
        const response = await request(source, message, token);
        if (epoch !== token.epoch || previewing !== token || !allowed()) return;
        if (message.format === 'mail') {
          const rawPeriod = response?.period;
          const from = rawPeriod?.from ?? (kind === 'energy_report' ? rawPeriod?.start : undefined);
          const to = rawPeriod?.to ?? (kind === 'energy_report' ? rawPeriod?.end : undefined);
          if (!response || response.cadence !== message.cadence || typeof response.subject !== 'string' ||
            typeof response.body !== 'string' || typeof response.html !== 'string' || response.html.length > 2000000 ||
            typeof from !== 'string' || typeof to !== 'string' ||
            !Number.isFinite(Date.parse(from)) || !Number.isFinite(Date.parse(to)) ||
            Date.parse(from) >= Date.parse(to) ||
            (rawPeriod.from != null && rawPeriod.start != null && Date.parse(rawPeriod.from) !== Date.parse(rawPeriod.start)) ||
            (rawPeriod.to != null && rawPeriod.end != null && Date.parse(rawPeriod.to) !== Date.parse(rawPeriod.end)) ||
            response.period.semantics !== (message.period_mode === 'calendar' ? 'previous_completed_calendar_period' :
              kind === 'log_digest' ? 'rolling_retained_last_observed' : 'rolling_completed_hours') ||
            typeof response.source !== 'object' || response.source === null ||
            response.source.name !== (kind === 'log_digest' ? 'system_log' : 'recorder') ||
            typeof response.source.complete !== 'boolean' ||
            typeof response.generated_at !== 'string' || !Number.isFinite(Date.parse(response.generated_at))) throw { code: 'invalid_response' };
          preview = { cadence: response.cadence, subject: response.subject, body: response.body, html: response.html,
            period: { ...response.period, from, to }, source: { ...response.source }, generated_at: response.generated_at,
            effective_timezone: response.effective_timezone };
          previewStatus = { state: response.source.status === 'no_data' ? 'no_data' : response.source.complete === false ? 'partial' : 'success', reason: 'loaded' }; return;
        }
        if (kind === 'energy_report') {
          if (typeof projectPreview !== 'function') throw { code: 'invalid_response' };
          const projected = projectPreview(response, message);
          if (!projected || !['success', 'partial', 'no_data'].includes(projected.state)) throw { code: 'invalid_response' };
          preview = projected.value; previewStatus = { state: projected.state, reason: 'loaded' };
          return;
        }
        if (!response || response.cadence !== message.cadence || !(response.total === null || (Number.isInteger(response.total) && response.total >= 0)) ||
          typeof response.period?.from !== 'string' || typeof response.period?.to !== 'string' ||
          response.period.semantics !== 'previous_completed_calendar_period' || typeof response.effective_timezone !== 'string' ||
          response.source?.name !== 'system_log' || response.source.count_semantics !== 'retained_aggregates' ||
          typeof response.source.complete !== 'boolean' || !Number.isInteger(response.source.retained_entries) ||
          response.source.retained_entries < 0) throw { code: 'invalid_response' };
        const c = response.source.coverage;
        const storedCoverage = c && typeof c === 'object' && !Array.isArray(c) &&
          typeof c.complete === 'boolean' && c.complete === response.source.complete &&
          Number.isFinite(c.covered_seconds) && c.covered_seconds >= 0 &&
          Number.isFinite(c.requested_seconds) && c.requested_seconds > 0 && c.covered_seconds <= c.requested_seconds
          ? { complete: c.complete, covered_seconds: c.covered_seconds, requested_seconds: c.requested_seconds } : null;
        preview = { cadence: response.cadence, total: response.total,
          unique_problems: Number.isInteger(response.unique_problems) && response.unique_problems >= 0 ? response.unique_problems : null,
          counts_complete: response.counts_complete === true,
          period: { from: response.period.from, to: response.period.to, semantics: response.period.semantics },
          effective_timezone: response.effective_timezone,
          source: { name: response.source.name, complete: response.source.complete, count_semantics: response.source.count_semantics, retained_entries: response.source.retained_entries, coverage: storedCoverage } };
        previewStatus = { state: response.source.complete ? (storedCoverage || response.source.retained_entries ? 'success' : 'no_data') : 'partial', reason: 'loaded' };
      } catch (error) {
        if (epoch !== token.epoch || previewing !== token || !allowed()) return;
        preview = null; previewStatus = { state: 'not_checked', reason: notLoaded(error) ? 'not_loaded' : error?.code === 'mail_upgrade_required' ? 'mail_upgrade_required' : unavailable(error) ? 'unavailable' : error?.code === 'request_timeout' ? 'read_timeout' : 'read_failed' };
      } finally { if (epoch === token.epoch && previewing === token) { previewing = null; notify(); } }
    })();
    notify(); return token.promise;
  };
  return {
    setContext(value) {
      if (watchedConnection !== (value?.connection ?? null)) {
        unwatch(); connectionOffline = false; watchedConnection = value?.connection ?? null;
        const source = watchedConnection;
        const disconnect = () => { if (watchedConnection !== source) return; connectionOffline = true; reset(); if (context) context.online = false; contextLost(); notify(); };
        const ready = () => { if (watchedConnection !== source) return; connectionOffline = false; reset(); if (context) context.online = !browserOffline && hass?.connected !== false; contextLost(); notify(); };
        const offline = () => { browserOffline = true; reset(); if (context) context.online = false; contextLost(); notify(); };
        const online = () => { browserOffline = false; reset(); if (context) context.online = !connectionOffline && hass?.connected !== false && source?.connected !== false; contextLost(); notify(); };
        source?.addEventListener?.('disconnected', disconnect); source?.addEventListener?.('ready', ready);
        globalThis.addEventListener?.('offline', offline); globalThis.addEventListener?.('online', online);
        unwatch = () => { source?.removeEventListener?.('disconnected', disconnect); source?.removeEventListener?.('ready', ready);
          globalThis.removeEventListener?.('offline', offline); globalThis.removeEventListener?.('online', online); };
      }
      const next = capture(value);
      if (!context || Object.keys(next).some(key => next[key] !== context[key]) || !next.admin || !next.online) reset();
      hass = value; context = next;
    },
    discard() { unwatch(); watchedConnection = null; reset(); hass = null; context = null; },
    online() { return allowed(); },
    recipientsFor(id) { return allowed() && recipientEditor && privateRows.has(id) ? [...privateRows.get(id)] : null; },
    recipientModel() { return allowed() && recipientEditor && draft && privateDraft !== null ? [...privateDraft] : null; },
    updateRecipients(value) {
      if (!allowed() || !recipientEditor || !draft || writing || pendingExpected) return;
      privateDraft = [...value];
    },
    ensureRead() { if (!checked && allowed()) return read(); },
    refresh() { if (!writing) return read(); },
    edit(id) {
      if (!allowed() || !calendarCompatible || writing || pendingExpected || reading || !['success', 'no_data', 'error'].includes(status.state)) return;
      const row = rows.find(value => value.id === id && value.kind === kind);
      if (!row) return;
      previewing?.cancel?.(); previewing = null;
      privateDraft = recipientEditor ? [...(privateRows.get(id) || [])] : null;
      draft = { ...cloneRow(row), timezone: row.timezone || '', weekday: row.weekday ?? 0, month_day: row.month_day ?? 1 };
      preview = null; previewStatus = { state: 'not_checked', reason: 'initial' }; notify();
    },
    create(options = {}) {
      if (!allowed() || !calendarCompatible || reading || writing || pendingExpected || !['success', 'no_data'].includes(status.state)) return;
      let newChannels;
      if(Object.hasOwn(options,'channels')) {try {if(kind!=='energy_report')throw {code:'invalid_channels'};newChannels=normalizeChannels(options.channels,true);}catch(error){status={state:'error',reason:error.code};notify();return;}}
      // New IDs are allocated only after the explicit New action, never on open.
      let id;
      try {
        if (globalThis.crypto?.randomUUID) id = globalThis.crypto.randomUUID();
        else {
          const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
          bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
          const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
          id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
        }
      } catch (_) { status = { state: 'error', reason: 'id_unavailable' }; notify(); return; }
      previewing?.cancel?.(); previewing = null;
      privateDraft = recipientEditor ? [] : null;
      draft = { id, kind, cadence: 'daily', time: '08:00', enabled: false,
        timezone: '', weekday: 0, month_day: 1, ...(newChannels?{channels:newChannels}:{}) };
      preview = null; previewStatus = { state: 'not_checked', reason: 'initial' }; notify();
    },
    update(key, value) {
      if (!allowed() || !draft || writing || pendingExpected || !editable.includes(key) || ['id', 'kind'].includes(key)) return;
      if(key==='channels') {try {if(kind!=='energy_report')throw {code:'invalid_channels'};value=normalizeChannels(value,true);}catch(error){status={state:'error',reason:error.code};notify();return;}}
      draft = { ...draft, [key]: value };
      // A preview belongs to its exact selection; invalidate callbacks after an edit.
      if (previewing) { previewing.cancel?.(); previewing = null; }
      preview = null; previewStatus = { state: 'not_checked', reason: 'initial' };
    },
    cancel() { draft = null; privateDraft = null; preview = null; previewing?.cancel?.(); previewing = null; previewStatus = { state: 'not_checked', reason: 'initial' }; notify(); },
    save, preview: () => previewRead(), previewMail: selection => previewRead({ ...selection }),
    clearPreview() { previewing?.cancel?.(); previewing = null; preview = null; previewStatus = { state: 'not_checked', reason: 'initial' }; },
    async remove(id) {
      if (!allowed() || !calendarCompatible || reading || writing || pendingExpected || !rows.some(row => row.id === id && row.kind === kind) || !['success', 'no_data', 'error'].includes(status.state)) return;
      const requestEpoch = epoch, source = hass;
      pendingExpected = { id, deleted: true }; pendingRecipients = null; writing = true;
      status = { state: 'not_checked', reason: 'saving' }; notify();
      try {
        await request(source, { type: 'ha_tools_email/set_schedule', action: 'delete', schedule_id: id });
        if (requestEpoch === epoch && allowed()) await read();
      } catch (error) {
        if (requestEpoch !== epoch || !allowed()) return;
        const rejected = notLoaded(error) || ['invalid_payload', 'unauthorized', 'unknown_command', 'not_found'].includes(error?.code);
        if (rejected) pendingExpected = null;
        status = { state: rejected ? 'error' : 'unconfirmed', reason: notLoaded(error) ? 'not_loaded' : rejected ? 'save_rejected' : 'write_unknown' };
      } finally { if (requestEpoch === epoch) { writing = false; notify(); } }
    },
    model() { return { rows: rows.map(cloneRow), draft: draft ? cloneRow(draft) : null, status: { ...status },
      reading: !!reading, writing, locked: !!pendingExpected, previewing: !!previewing,
      preview: preview ? { ...preview } : null, previewStatus: { ...previewStatus } }; }
  };
}


// Local presentation only: consumers supply the existing immutable backend HTML.
// Reuse this factory for Log manual/schedule frames without sharing card/user state.
function createHaToolsMailPresentation({ escape = value => String(value), language = () => 'en' } = {}) {
  let states = new Map();
  const stateFor = id => {
    if (!states.has(id)) states.set(id, { device: 'phone', theme: 'light' });
    return states.get(id);
  };
  const supportsTheme = html => /<meta\b(?=[^>]*\sname\s*=\s*["']ha-tools-mail-presentation["'])(?=[^>]*\scontent\s*=\s*["']1["'])[^>]*>/i.test(html.replace(/<!--[\s\S]*?-->/g, ''));
  const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src 'none'; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'">`;
  const text = (pl, en) => language() === 'pl' ? pl : en;
  return {
    clear() { states = new Map(); },
    render(html, id, title) {
      const state = stateFor(id), themed = supportsTheme(html);
      if (!themed) state.theme = 'light';
      const button = (group, value, label, disabled = false) => `<button type="button" data-mail-preview-${group}="${value}" aria-pressed="${state[group] === value}" ${disabled ? 'disabled' : ''} style="min-height:44px;min-width:44px;padding:8px 12px;font:inherit;border:1px solid var(--divider-color,#888);border-radius:8px;background:var(--card-background-color,#fff);color:var(--primary-text-color,#222);${disabled ? 'opacity:.5;cursor:not-allowed' : 'cursor:pointer'}">${label}</button>`;
      return `<div data-mail-presentation="${escape(id)}" style="min-width:0;max-width:100%">
        <div role="group" aria-label="${text('Rozmiar podglądu', 'Preview size')}" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0"><span>${text('Rozmiar:', 'Size:')}</span>${button('device', 'phone', text('Telefon', 'Phone'))}${button('device', 'desktop', text('Komputer', 'Computer'))}</div>
        <div role="group" aria-label="${text('Motyw podglądu', 'Preview theme')}" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0"><span>${text('Motyw:', 'Theme:')}</span>${button('theme', 'light', text('Jasny', 'Light'))}${button('theme', 'dark', text('Ciemny', 'Dark'), !themed)}</div>
        ${!themed ? `<p role="status">${text('Ciemny podgląd wymaga HA Tools Email 2.4+.', 'Dark preview requires HA Tools Email 2.4+.')}</p>` : ''}
        <div data-mail-preview-scroll style="max-width:100%;min-width:0;overflow-x:auto"><iframe id="${escape(id)}" title="${escape(title)}" sandbox="" referrerpolicy="no-referrer" style="display:block;box-sizing:border-box;width:${state.device === 'phone' ? 390 : 680}px;max-width:none;height:600px;border:1px solid var(--divider-color,#ddd);background:white"></iframe></div></div>`;
    },
    bind(root, id, html) {
      const frame = root.getElementById(id), state = stateFor(id), themed = supportsTheme(html);
      const controls = frame?.closest('[data-mail-presentation]');
      if (!controls) return;
      if (!themed) state.theme = 'light';
      const paint = () => {
        frame.style.width = `${state.device === 'phone' ? 390 : 680}px`;
        // Prefix before CSP and the untouched payload: explicit light also beats OS dark.
        const srcdoc = `<html data-mail-preview-theme="${state.theme}">` + csp + html;
        if (frame.srcdoc !== srcdoc) frame.srcdoc = srcdoc;
        for (const button of controls.querySelectorAll('button')) {
          const selected = button.dataset.mailPreviewDevice ? state.device === button.dataset.mailPreviewDevice : state.theme === button.dataset.mailPreviewTheme;
          button.setAttribute('aria-pressed', String(selected));
          button.style.fontWeight = selected ? '700' : '400';
          button.style.boxShadow = selected ? 'inset 0 0 0 2px var(--primary-color,#395fd1)' : '';
        }
      };
      for (const button of controls.querySelectorAll('button')) button.onclick = () => {
        if (button.disabled) return;
        const device = button.dataset.mailPreviewDevice, theme = button.dataset.mailPreviewTheme;
        if (device === 'phone' || device === 'desktop') state.device = device;
        if (themed && (theme === 'light' || theme === 'dark')) state.theme = theme;
        paint();
      };
      paint();
    }
  };
}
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

// Existing server stores and send_now dispatcher; no scheduler, SMTP setup or auto retry.
function createEnergyReportsActionsV53({card,guard,getCapabilities,isActive=()=>false,isModelBusy=()=>false,onChange=()=>{},format=null,createSchedules=typeof createHaToolsEmailSchedules==='function'?createHaToolsEmailSchedules:null}){
 const copy=v=>v==null?v:JSON.parse(JSON.stringify(v)),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const pl=()=>String(card._hass?.locale?.language||card._hass?.language||'en').startsWith('pl'),t=(en,polish)=>pl()?polish:en;
 const channelLabels=()=>({email:t('Email','E-mail'),persistent_notification:t('HA notification','Powiadomienie HA'),'notify.persistent_notification':t('HA notification','Powiadomienie HA'),'notify.send_message':t('HA message','Wiadomość HA')});
 const channelLabel=(id,name)=>{
  const supplied=name??state.targets.find(target=>target.id===id)?.name;
  if(supplied&&supplied!==id)return supplied;
  const labels=channelLabels();return Object.hasOwn(labels,id)?labels[id]:supplied||id;
 };
 const cadenceLabel=c=>({daily:t('Daily','Dzienny'),weekly:t('Weekly','Tygodniowy'),monthly:t('Monthly','Miesięczny')}[c]||String(c||''));
 const weekdays=()=>[t('Monday','Poniedziałek'),t('Tuesday','Wtorek'),t('Wednesday','Środa'),t('Thursday','Czwartek'),t('Friday','Piątek'),t('Saturday','Sobota'),t('Sunday','Niedziela')];
 const grants=()=>getCapabilities()?.energy_reports,readable=()=>grants()?.visible===true&&grants()?.read===true;
 const executable=()=>readable()&&grants()?.execute===true&&card._hass?.user?.is_admin===true;
 let knownGrants=null;
 const context=()=>{const h=card._hass,token=guard.observe(),g=getCapabilities()?.energy_reports||knownGrants;return [h?.connection,h?.callWS,h?.user?.id,h?.user?.is_admin,h?.user?.is_active,h?.connected,h?.connection?.connected,token.epoch,isActive(),g?.visible===true&&g?.read===true,g?.execute];};
 const same=(a,b)=>a&&a.length===b.length&&a.every((v,i)=>v===b[i]);
 const available=()=>isActive()&&readable()&&card.isConnected&&card.preview!==true&&card._hass?.user?.is_active!==false&&guard.available(guard.snapshot());
 let scheduleReview=null;
 // The Reports list shows this many schedules at a time, plus one just saved further down the list.
 const schedulePage=25;let schedulesShown=schedulePage,schedulePinned=null;
 let identity=null,epoch=0,raw=null,pending=false,loaded=false,refreshSchedules=false,scheduleDirty=false,scheduleVersion=0,root=null,store=null,proxy=null,unwire=null,unauthority=null,form=null,serial=0;
 let state={status:'idle',schedules:[],deliveries:[],targets:[],reportStatus:null,outcome:null,message:null};
 const failed=new Set(['preparation_failed','authentication_failed','recipients_refused','tls_failed','send_failed']);
 function emit(){paint();onChange();}
 function clear(){epoch++;pending=false;loaded=false;scheduleDirty=false;scheduleVersion++;form=null;scheduleReview=null;schedulesShown=schedulePage;schedulePinned=null;state={status:'idle',schedules:[],deliveries:[],targets:[],reportStatus:null,outcome:null,message:null};store?.discard?.();store=null;proxy=null;if(root){root.replaceChildren();root._reportMarkup=null;}}
 const current=(e,token)=>e===epoch&&available()&&same(identity,context())&&guard.current(token);
 function observe(){if(getCapabilities()?.energy_reports)knownGrants=copy(getCapabilities().energy_reports);const next=context();if(!same(identity,next)){identity=next;clear();}return available();}
 function stop(){identity=null;knownGrants=null;clear();unwire?.();unauthority?.();unwire=unauthority=null;root=null;}
 function storeChanged(){if(!store||!available())return;if(!store.model().draft)scheduleReview=null;state.schedules=store.model().rows.filter(r=>r.kind==='energy_report').map(r=>({...r,channel:(r.channels||['email']).join(', '),editable:true}));emit();queueMicrotask(refreshDirtySchedules);}
 // An ACK is not readback. Keep an accepted write associated while a secured
 // update refreshes model grants; subsequent reads wait and require fresh grants.
 const associated=(e,token)=>e===epoch&&isActive()&&card.isConnected&&card.preview!==true&&same(identity,context())&&guard.current(token);
 function acquireScheduleRead(e,token){
  return new Promise(resolve=>{
   let finished=false,unwire=()=>{},unauthority=()=>{};
   const finish=owner=>{if(finished)return;finished=true;unwire();unauthority();resolve(owner);};
   const check=()=>{
    if(finished)return;
    if(!associated(e,token)){finish(null);return;}
    if(isModelBusy()||guard.occupied())return;
    if(!current(e,token)){finish(null);return;}
    try{finish(guard.reserve?.(token)||{release:()=>{}});}catch(_){finish(null);}
   };
   unwire=guard.subscribeWire(check);unauthority=guard.subscribe(check);check();
  });
 }
 // A tagged secured event invalidates rows, never a write or a local draft.
 function scheduleChanged(){
  if(!isActive()||!card.isConnected||card.preview===true||!guard.available(guard.snapshot()))return;
  observe();scheduleDirty=true;scheduleVersion++;queueMicrotask(refreshDirtySchedules);
 }
 function refreshDirtySchedules(){
  if(!scheduleDirty||!available()||card._hass?.user?.is_admin!==true||raw||isModelBusy()||guard.occupied()||!store)return;
  const sm=store.model();
  if(sm.draft||sm.reading||sm.writing||sm.locked)return;
  // Consume once before IO. Failure needs explicit Refresh, never a read loop.
  scheduleDirty=false;void store.refresh();
 }
 async function protectedCall(request){
  const e=epoch,token=guard.snapshot(),admin=card._hass?.user?.is_admin===true,version=scheduleVersion;
  let owner=null;
  const readback=['manifest/get','ha_tools_email/list_schedules'].includes(request.type);
  if(readback&&(isModelBusy()||guard.occupied()))owner=await acquireScheduleRead(e,token);
  if(!current(e,token)||!admin||(!owner&&guard.occupied())){owner?.release();throw {code:'stale_context'};}
  if(request.type==='ha_tools_email/set_schedule'){
   if(!executable())throw {code:'unauthorized'};
   const caps=await guard.call(token,{type:'ha_tools_email/feature_capabilities'});
   if(!current(e,token)||caps?.status!=='ready'||caps?.capabilities?.energy_reports?.read!==true||caps?.capabilities?.energy_reports?.execute!==true||caps?.capabilities?.energy_reports?.visible!==true)throw {code:'unauthorized'};
   if(request.action!=='delete'){
    const wanted=request.schedule?.channels||['email'];
    const targets=await guard.call(token,{type:'ha_tools_email/list_delivery_targets'});
    if(!current(e,token))throw {code:'stale_context'};
    if(!Array.isArray(targets)||!wanted.length||wanted.some(id=>!targets.some(t=>t&&t.id===id))){
      if(Array.isArray(targets))state.targets=targets.filter(t=>t&&typeof t.id==='string'&&(t.id==='email'||t.id==='persistent_notification'||/^notify\.[a-z0-9_]{1,128}$/.test(t.id))).map(t=>({id:t.id,name:String(t.name||t.id),default:t.default===true}));
      state.message=t('A selected recipient is no longer available. Choose another one and review again.','Wybrany odbiorca nie jest już dostępny. Wybierz innego i sprawdź ponownie.');emit();
      throw {code:'invalid_payload'};
    }
   }

  }
  try{
   const result=await guard.call(token,request,true,owner);
   if(!(request.type==='ha_tools_email/set_schedule'?associated(e,token):current(e,token)))throw {code:'stale_context'};
   if(request.type==='ha_tools_email/list_schedules'&&version===scheduleVersion)scheduleDirty=false;
   return result;
  }finally{owner?.release();}
 }
 function schedules(){
  if(store||!createSchedules||card._hass?.user?.is_admin!==true)return store;
  // An existing controller instance keeps the exact same backend store/protocol.
  // Proxy every raw request through this card's shared wire fence.
  proxy={...card._hass,callWS:protectedCall};
  store=createSchedules({kind:'energy_report',recipientEditor:true,changed:storeChanged,contextLost:()=>{form=null;}});store.setContext(proxy);return store;
 }
 async function load(){
  if(!observe()||loaded||raw||isModelBusy()||guard.occupied())return;
  pending=false;const e=epoch,token=guard.snapshot(),lane={};raw=lane;state.status='loading';state.notLoaded=false;emit();
  try{
   // Safe bounded household facts; never get_config or get_attempt_history here.
   try{state.reportStatus=await guard.call(token,{type:'ha_tools_email/get_report_status',purpose:'energy_report'});}catch(error){state.reportStatus=null;throw error;}
   if(!current(e,token))return;
   if(executable()){
    try{const targets=await guard.call(token,{type:'ha_tools_email/list_delivery_targets'});if(!current(e,token))return;
     state.targets=Array.isArray(targets)?targets.filter(r=>r&&typeof r.id==='string'&&(r.id==='email'||r.id==='persistent_notification'||/^notify\.[a-z0-9_]{1,128}$/.test(r.id))).map(r=>({id:r.id,name:String(r.name||r.id),default:r.default===true})):[];
    }catch(error){state.targets=[];throw error;}
   }
   if(card._hass?.user?.is_admin===true){
    try{const history=await guard.call(token,{type:'ha_tools_email/get_attempt_history'},true);if(!current(e,token))return;
     state.deliveries=(history?.schema===1&&Array.isArray(history.attempts)?history.attempts:[]).filter(r=>r.kind==='energy_report'&&typeof r.id==='string'&&typeof r.timestamp==='string'&&Number.isFinite(Date.parse(r.timestamp))).slice(0,5).map(r=>({id:r.id,at:r.timestamp,name:cadenceLabel(r.cadence),cadence:r.cadence,channel:r.channel||(['accepted_by_smtp'].includes(r.outcome)?'email':null),status:failed.has(r.outcome)?'failed':r.outcome,retryable:failed.has(r.outcome)}));
    }catch(error){state.deliveries=[];throw error;}
   }
   if(!current(e,token))return;loaded=true;state.status='ready';
  }catch(error){if(current(e,token)){if(error?.code==='wire_occupied'){pending=true;state.status='loading';}else{loaded=true;state.status='error';state.notLoaded=energyNotLoadedV53(error);}}}finally{if(raw===lane)raw=null;if(current(e,token)){emit();if(state.status==='ready'&&card._hass?.user?.is_admin===true){const c=schedules();if(refreshSchedules){refreshSchedules=false;await c?.refresh?.();}else await c?.ensureRead?.();}}}
 }
 function update(){
  if(!unwire)unwire=guard.subscribeWire(()=>queueMicrotask(()=>{if(pending)void load();else emit();refreshDirtySchedules();}));
  if(!unauthority)unauthority=guard.subscribe(()=>{clear();identity=null;emit();});
  if(!observe())return;
  if(!loaded){pending=true;void load();}
  queueMicrotask(refreshDirtySchedules);
 }
 function defaultChannel(){return state.targets.find(r=>r.default&&r.id.startsWith('notify.mobile_app_'))?.id||state.targets.find(r=>r.id==='persistent_notification')?.id||'';}
 function openSend({email=false,retryId=null}={}){
  observe();if(!executable()||raw||guard.occupied())return false;
  const row=retryId?state.deliveries.find(r=>r.id===retryId&&r.retryable):null;if(retryId&&!row)return false;
  form={id:++serial,phase:'draft',channel:email?(state.targets.some(r=>r.id==='email')?'email':''):defaultChannel(),recipients:'',cadence:['daily','weekly','monthly'].includes(row?.cadence)?row.cadence:'daily',retryId:row?.id||null,consumed:false};state.outcome=null;state.message=email&&!form.channel?t('Configure email in HA Tools Email to enable email delivery.','Skonfiguruj e-mail w HA Tools Email, aby włączyć ten kanał.'):null;emit();root?.querySelector('[data-report-field="channel"]')?.focus();return true;
 }
 const recipients=text=>String(text).split(',').map(v=>v.trim()).filter(Boolean);
 function review(){
  observe();if(!executable()||!form||form.consumed||raw||guard.occupied())return false;
  if(!state.targets.some(r=>r.id===form.channel)){state.message=t('Choose an available channel.','Wybierz dostępny kanał.');emit();return false;}
  const to=recipients(form.recipients);if(form.channel==='email'&&(!to.length||to.length>128||to.some(v=>v.length>255||/[\r\n]/.test(v)||!v.includes('@')))){state.message=t('Enter the email recipients before confirming.','Wpisz odbiorców e-mail przed potwierdzeniem.');emit();return false;}
  form.phase='review';state.message=null;emit();root?.querySelector('[data-report-action="confirm"]')?.focus();return true;
 }
 async function confirm(){
  observe();if(!executable()||!form||form.phase!=='review'||form.consumed||raw||guard.occupied())return false;
  const plan=copy(form),e=epoch,token=guard.snapshot(),lane={};form.consumed=true;raw=lane;state.outcome='pending';emit();let dispatched=false;
  try{
   const caps=await guard.call(token,{type:'ha_tools_email/feature_capabilities'});
   if(!current(e,token)||caps?.status!=='ready'||caps?.capabilities?.energy_reports?.visible!==true||caps?.capabilities?.energy_reports?.execute!==true)throw {code:'unauthorized'};
   const targets=await guard.call(token,{type:'ha_tools_email/list_delivery_targets'});
   if(!current(e,token)||!Array.isArray(targets)||!targets.some(r=>r.id===plan.channel))throw {code:'target_unavailable'};
   const request={type:'ha_tools_email/send_now',kind:'energy_report',cadence:plan.cadence,period_mode:'calendar',channels:[plan.channel]};
   if(plan.channel==='email')request.recipients=recipients(plan.recipients);
   dispatched=true;
   const result=await guard.call(token,request,true);
   // A secured update may clear model grants after the server accepted this send.
   // Bind the ACK to its unchanged authority; paint still requires current grants.
   if(!associated(e,token)){if(e===epoch&&same(identity,context())){state.outcome='outcome_unknown';form=null;emit();}return false;}
   const parts=Array.isArray(result?.channels)?result.channels:Array.isArray(result?.results)?result.results:[result];
   const statuses=parts.map(r=>r?.status);
   const accepted=result?.ok===true&&parts.length>0&&parts.every(r=>r?.ok===true&&['accepted_by_notify','accepted_by_smtp'].includes(r.status)&&typeof r.attempt_id==='string'&&r.attempt_id.length>0);
   state.outcome=accepted?(statuses.every(s=>s==='accepted_by_notify')?'accepted_by_notify':'accepted_by_smtp'):'outcome_unknown';
   form=null;emit();return accepted;
  }catch(error){if(associated(e,token)){state.outcome=energyNotLoadedV53(error)?'not_loaded':dispatched?'outcome_unknown':'not_sent';state.message=null;form=null;emit();}return false;}
  finally{if(raw===lane)raw=null;emit();}
 }
 function reviewSchedule(){
  observe();const sm=store?.model(),d=sm?.draft;
  if(!executable()||raw||guard.occupied()||!d||sm.reading||sm.writing||sm.locked)return false;
  if(!['daily','weekly','monthly'].includes(d.cadence)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.time)){state.message=t('Check how often and at what time the report is sent.','Sprawdź częstotliwość i godzinę harmonogramu.');emit();return false;}
  if(d.cadence==='weekly'&&(!Number.isInteger(d.weekday)||d.weekday<0||d.weekday>6)||d.cadence==='monthly'&&(!Number.isInteger(d.month_day)||d.month_day<1||d.month_day>31)){state.message=t('Check the selected day.','Sprawdź wybrany dzień.');emit();return false;}
  const selected=d.channels||['email'],to=store.recipientModel()||[];
  if(!selected.length||selected.some(id=>!state.targets.some(t=>t.id===id))){state.message=t('Choose available delivery channels before reviewing.','Wybierz dostępne kanały przed sprawdzeniem.');emit();return false;}
  if(selected.includes('email')&&(!to.length||to.some(v=>!v.includes('@')||/[\r\n]/.test(v)))){state.message=t('Enter email recipients before reviewing this schedule.','Wpisz odbiorców e-mail przed sprawdzeniem harmonogramu.');emit();return false;}
  scheduleReview={signature:JSON.stringify({draft:d,recipients:to}),draft:copy(d),recipients:[...to],consumed:false};state.message=null;emit();root?.querySelector('[data-report-action="confirm-schedule"]')?.focus();return true;
 }
 async function confirmSchedule(){
  observe();const sm=store?.model();
  if(!executable()||raw||guard.occupied()||!scheduleReview||scheduleReview.consumed||!sm?.draft||sm.reading||sm.writing||sm.locked)return false;
  if(scheduleReview.signature!==JSON.stringify({draft:sm.draft,recipients:store.recipientModel()||[]})){scheduleReview=null;emit();return false;}
  const scheduleStore=store;
  scheduleReview.consumed=true;schedulePinned=sm.draft.id;emit();await scheduleStore.save();
  return store===scheduleStore&&executable()&&scheduleStore.model().status.state==='success';
 }
 function moreSchedules(){
  const first=state.schedules.find((row,i)=>i>=schedulesShown&&row.id!==schedulePinned)?.id;
  schedulesShown+=schedulePage;emit();return first;
 }
 function scheduleAction(action,id){
  observe();if(!executable()||raw||guard.occupied())return false;
  const c=schedules();if(!c)return false;const m=c.model();if(m.reading||m.writing||m.locked)return false;scheduleReview=null;state.message=null;
  if(action==='add'){c.create({channels:defaultChannel()?[defaultChannel()]:[]});}
  else if(action==='edit')c.edit(id);
  else if(action==='toggle'){c.edit(id);const d=c.model().draft;if(d){c.update('enabled',!d.enabled);reviewSchedule();}}
  emit();return !!c.model().draft;
 }
 function mount(next){if(root!==next){root=next;if(root){root.addEventListener('input',input);root.addEventListener('change',input);root.addEventListener('click',click);}}update();paint();}
 function input(event){
  if(!available())return;const node=event.target;
  if(node.dataset.reportField&&form&&!form.consumed){form[node.dataset.reportField]=node.value;form.phase='draft';const reviewButton=root.querySelector('[data-report-action="review"]');if(reviewButton)reviewButton.disabled=!form.channel;}
  if(node.dataset.scheduleField&&executable()){scheduleReview=null;const key=node.dataset.scheduleField;store?.update(key,node.type==='checkbox'?node.checked:['weekday','month_day'].includes(key)?Number(node.value):node.value);}
  if(node.dataset.scheduleRecipients!==undefined&&executable()){scheduleReview=null;store?.updateRecipients(recipients(node.value));}
  if(node.dataset.scheduleChannels!==undefined&&executable()){scheduleReview=null;store?.update('channels',[...node.selectedOptions].map(o=>o.value));paint();}
 }
 function click(event){const button=event.target.closest?.('[data-report-action]');if(!button||button.disabled||!root?.contains(button))return;const a=button.dataset.reportAction;
  if(a==='review')review();else if(a==='confirm')void confirm();else if(a==='cancel'){form=null;emit();}else if(a==='edit-send'){if(form&&!form.consumed)form.phase='draft';emit();}else if(a==='save-schedule')reviewSchedule();else if(a==='confirm-schedule')void confirmSchedule();else if(a==='edit-schedule'){scheduleReview=null;emit();}else if(a==='cancel-schedule'){scheduleReview=null;store?.cancel();emit();}else if(a==='new')openSend();else if(a==='reload'){refreshSchedules=true;loaded=false;pending=true;void load();}
 }
 function paint(){
  if(!root||!available())return;
  const stoppedText=()=>energyNotLoadedTextV53(pl(),card._hass?.user?.is_admin===true),stopped=()=>esc(stoppedText());
  const status={accepted_by_notify:t('Accepted by Home Assistant; phone delivery is not confirmed.','Przyjęte przez Home Assistant; doręczenie na telefon nie jest potwierdzone.'),accepted_by_smtp:t('Accepted by the mail server; arrival in the inbox is not confirmed.','Przyjęte przez serwer poczty; dotarcie do skrzynki nie jest potwierdzone.'),outcome_unknown:t('Outcome unknown. Check history before creating a new report. No automatic retry.','Wynik nieznany. Sprawdź historię przed utworzeniem nowego raportu. Brak automatycznej ponownej wysyłki.'),pending:t('Sending…','Wysyłanie…'),not_loaded:t('Not sent.','Nie wysłano.')+' '+stoppedText(),not_sent:t('Not sent. Check access and available channels.','Nie wysłano. Sprawdź dostęp i kanały.')};
  const button=(action,label,disabled=false)=>`<button type="button" data-report-action="${action}" ${disabled?'disabled':''}>${label}</button>`;
  const field=(key,label,type='text',value='')=>`<label>${label}<input type="${type}" data-report-field="${key}" value="${esc(value)}"></label>`;
  let html='<style>[data-build1-reports-host]{padding:0 16px}[data-build1-reports-host] label{display:grid;gap:4px;margin:8px 0}[data-build1-reports-host] input,[data-build1-reports-host] select,[data-build1-reports-host] button{min-height:44px;font:inherit;max-width:100%}[data-build1-reports-host] fieldset{min-width:0;margin:12px 0}[data-build1-reports-host] button{color:var(--primary-text-color,#111827);border:1px solid var(--divider-color,#e5e7eb);background:var(--secondary-background-color,#f3f4f6);border-radius:999px;padding:6px 16px;margin:4px 8px 4px 0;cursor:pointer;white-space:normal;overflow-wrap:break-word}[data-build1-reports-host] button:disabled{opacity:.5;cursor:not-allowed}[data-build1-reports-host] button:focus-visible{outline:2px solid var(--primary-color,#03a9f4);outline-offset:2px}</style>';
  if(state.status==='error')html+=`<p role="status">${state.notLoaded?stopped():t('Report status could not be loaded. Refresh to retry.','Nie udało się wczytać stanu raportów. Odśwież, aby ponowić.')}</p>`;
  if(state.outcome)html+=`<p role="status">${esc(status[state.outcome]||state.outcome)}</p>`;
  const next=state.reportStatus?.schema===1&&state.reportStatus?.purpose==='energy_report'&&state.reportStatus?.schedule_state==='enabled'?state.reportStatus.next_report_at:null;
  if(typeof next==='string'&&Number.isFinite(Date.parse(next)))html+=`<p>${t('Next report','Następny raport')}: ${esc(format?.forHass?.(card._hass)?.dateTime(next)||next)}</p>`;
  if(state.message)html+=`<p role="status">${esc(state.message)}</p>`;
  if(form){
   const locked=form.consumed||raw!==null;
   html+=`<fieldset><legend>${t('Send a new energy report','Wyślij nowy raport energii')}</legend><p>${t('Previous completed calendar period. This does not send the selected historical preview.','Poprzedni zakończony okres kalendarzowy. Nie wysyła wybranego podglądu historycznego.')}</p>`;
   if(form.phase==='review')html+=`<p>${esc(cadenceLabel(form.cadence))} · ${esc(channelLabel(form.channel))}${form.channel==='email'?' · '+esc(form.recipients):''}</p>${button('confirm',t('Confirm send once','Potwierdź jedną wysyłkę'),locked)}${button('edit-send',t('Edit','Edytuj'),locked)}`;
   else html+=`<label>${t('Channel','Kanał')}<select data-report-field="channel"><option value="">${t('Choose a channel','Wybierz kanał')}</option>${state.targets.map(r=>`<option value="${esc(r.id)}" ${r.id===form.channel?'selected':''}>${esc(channelLabel(r.id,r.name))}</option>`).join('')}</select></label><label>${t('Period','Okres')}<select data-report-field="cadence">${['daily','weekly','monthly'].map(c=>`<option value="${c}" ${form.cadence===c?'selected':''}>${esc(cadenceLabel(c))}</option>`).join('')}</select></label>${field('recipients',t('Email recipients (used only for email)','Odbiorcy e-mail (tylko dla kanału e-mail)'),'text',form.recipients)}${button('review',t('Review delivery','Sprawdź wysyłkę'),locked||!form.channel)}`;
   html+=button('cancel',t('Cancel','Anuluj'),locked)+'</fieldset>';
  }
  const sm=store?.model(),d=sm?.draft;
  if(d&&executable()){
   const entry=(key,label,type='text')=>`<label>${label}<input type="${type}" data-schedule-field="${key}" value="${esc(d[key]??'')}"></label>`;
   const selected=d.channels||['email'],missing=selected.filter(id=>!state.targets.some(target=>target.id===id));
   if(scheduleReview){
    const plan=scheduleReview,channels=plan.draft.channels||['email'];
    html+=`<fieldset><legend>${t('Review recurring report','Sprawdź raport cykliczny')}</legend><p>${esc(cadenceLabel(plan.draft.cadence))} · ${esc(plan.draft.time)} · ${esc(plan.draft.timezone||card._hass?.config?.time_zone||'HA')} · ${plan.draft.enabled?t('Enabled','Włączony'):t('Disabled','Wyłączony')}</p>${plan.draft.cadence==='weekly'?`<p>${t('Weekday','Dzień tygodnia')}: ${esc(weekdays()[plan.draft.weekday])}</p>`:plan.draft.cadence==='monthly'?`<p>${t('Day of month','Dzień miesiąca')}: ${esc(plan.draft.month_day)}</p>`:''}<p>${esc(channels.map(id=>channelLabel(id)).join(', '))}</p>${channels.includes('email')?`<p>${esc(plan.recipients.join(', '))}</p>`:''}${button('confirm-schedule',t('Confirm schedule save','Potwierdź zapis harmonogramu'),plan.consumed||sm.writing||sm.reading||sm.locked)}${button('edit-schedule',t('Edit','Edytuj'),sm.writing||sm.locked)}${button('cancel-schedule',t('Cancel','Anuluj'),sm.writing)}</fieldset>`;
   }else{
    html+=`<fieldset><legend>${t('Recurring energy report','Cykliczny raport energii')}</legend><label>${t('Channels (select one or more)','Kanały (wybierz co najmniej jeden)')}<select multiple data-schedule-channels>${state.targets.map(target=>`<option value="${esc(target.id)}" ${selected.includes(target.id)?'selected':''}>${esc(channelLabel(target.id,target.name))}</option>`).join('')}</select></label>${missing.length?`<p role="status">${t('Some selected recipients are no longer available; choose others: ','Niektórzy wybrani odbiorcy nie są już dostępni; wybierz innych: ')}${esc(missing.map(id=>channelLabel(id)).join(', '))}</p>`:''}<label>${t('Cadence','Częstotliwość')}<select data-schedule-field="cadence">${['daily','weekly','monthly'].map(c=>`<option value="${c}" ${d.cadence===c?'selected':''}>${esc(cadenceLabel(c))}</option>`).join('')}</select></label>${entry('time',t('Time','Godzina'),'time')}${entry('timezone',t('Time zone (empty: HA)','Strefa czasu (pusta: HA)'))}${d.cadence==='weekly'?`<label>${t('Weekday','Dzień tygodnia')}<select data-schedule-field="weekday">${weekdays().map((label,index)=>`<option value="${index}" ${d.weekday===index?'selected':''}>${esc(label)}</option>`).join('')}</select></label>`:d.cadence==='monthly'?entry('month_day',t('Day of month 1–31','Dzień miesiąca 1–31'),'number'):''}<label><input type="checkbox" data-schedule-field="enabled" ${d.enabled?'checked':''}>${t('Enabled','Włączony')}</label>${selected.includes('email')?`<label>${t('Email recipients','Odbiorcy e-mail')}<input data-schedule-recipients value="${esc((store.recipientModel()||[]).join(', '))}"></label>`:''}${button('save-schedule',t('Review schedule','Sprawdź harmonogram'),sm.writing||sm.reading||sm.locked)}${button('cancel-schedule',t('Cancel','Anuluj'),sm.writing)}</fieldset>`;
   }

  }
  const scheduleStopped=sm?.status?.reason==='not_loaded';
  if(scheduleStopped&&sm.status.state!=='error'&&!state.notLoaded)html+=`<p role="status">${stopped()}</p>`;
  if(sm?.status?.state==='error')html+=`<p role="status">${scheduleStopped?t('The schedule was not saved.','Harmonogram nie został zapisany.')+' '+stopped():t('The schedule was not saved. Check the fields, your access and the recipients.','Harmonogram nie został zapisany. Sprawdź pola, dostęp i odbiorców.')}</p>`;
  if(sm?.status?.state==='unconfirmed')html+=`<p role="status">${t('Schedule save is unconfirmed. Reload before another change.','Zapis harmonogramu niepotwierdzony. Wczytaj przed kolejną zmianą.')}</p>`;
  html+=button('reload',t('Refresh report status and history','Odśwież stan raportów i historię'),!!raw||guard.occupied());
  if(state.outcome==='outcome_unknown'||state.outcome==='accepted_by_notify'||state.outcome==='accepted_by_smtp')html+=button('new',t('New report','Nowy raport'),!!raw||!executable());
  if(root._reportMarkup===html)return;
  const focus=root.getRootNode().activeElement,selector=focus?.dataset?.reportField?['reportField',focus.dataset.reportField]:focus?.dataset?.scheduleField?['scheduleField',focus.dataset.scheduleField]:focus?.dataset?.scheduleRecipients!==undefined?['scheduleRecipients','']:focus?.dataset?.scheduleChannels!==undefined?['scheduleChannels','']:null;
  const selection=focus&&typeof focus.selectionStart==='number'?[focus.selectionStart,focus.selectionEnd,focus.selectionDirection]:null;
  root.innerHTML=html;root._reportMarkup=html;
  if(selector){const next=[...root.querySelectorAll('input,select')].find(n=>n.dataset[selector[0]]===selector[1]);next?.focus({preventScroll:true});if(next&&selection)next.setSelectionRange(...selection);}
 }
 function snapshot(){observe();const sm=store?.model(),read=sm?.status?.state;return copy({...state,schedulesShown,schedulePinned,schedulesStatus:state.status!=='ready'?state.status:card._hass?.user?.is_admin!==true?'administrators':!sm||sm.reading||read==='loading'||read==='not_checked'&&['initial','loading'].includes(sm.status.reason)?'loading':['error','not_checked'].includes(read)?'error':'ready',busy:!!raw||guard.occupied(),canExecute:executable(),canManageSchedules:executable()&&!!store&&!sm.reading&&!sm.writing&&!sm.locked,formOpen:!!form});}
 return {mount,update,stop,scheduleChanged,state:snapshot,openSend,review,confirm,scheduleAction,moreSchedules,reviewSchedule,confirmSchedule,refresh:()=>{refreshSchedules=true;loaded=false;pending=true;void load();}};
}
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
// HA_ENERGY_BUILD1_V53_END
// Provenance: ha-tools-shared shared/ha-tools-card-layout.js 1.0.4 SHA256 d20f816edec8c73720bcc5c4726f1997be417d1387d1d00f165248f4156010bd
// HA_CARD_LAYOUT_START
// HA Tools card layout DB1 1.0.4 (ha-tools-shared shared/ha-tools-card-layout.js):
// variants, sections grid, appearance, tap/hold/double actions, small-card
// summary rendering, full-card dialog, ha-form editor schema and guarded
// registration. Vendored inside each consumer's closure, never a window API.
//
// Contract for consumers (one card):
//   const L = createCardLayoutV1();
//   setConfig(raw)      { this._raw = raw; this._layout = L.normalizeCardLayoutConfig(raw, SPEC); }
//   getGridOptions()    { return L.cardGridOptions(this._layout, SPEC); }
//   getCardSize()       { return L.cardSize(this._layout, SPEC); }
//   render small        root.innerHTML = `<style>${L.layoutCss}</style>` +
//                         L.renderSummary(this._layout, SPEC.summary(hass, this._layout), esc);
//                       L.bindCardActions(root.querySelector('[data-hat-open]'), {
//                         tap: () => L.fireTapAction(this, L.tapAction(this._layout), {tagName, config: L.fullConfigFor(this._raw), hass}),
//                         hold: ..., doubleTap: ... });
//   full card         reads showTitle(config): false inside the full-card dialog, where
//                       only the card's own title text is hidden (actions, status stay).
//   `variant` absent (normalized.variant === null) means the tool's own legacy
//   rendering and SPEC.fullGrid: existing YAML must render exactly as before.
//   Persist the raw config; the normalized object is runtime-only.
//
// State colours (1.0.4, one rule for the portfolio): ok and idle colour only
// the icon. warn and error also tint the card background with the theme's
// --warning-color / --error-color at STATE_TINT % over the card background
// (a translucent layer, so `flat` tints whatever is behind it the same way);
// text on a tinted card keeps >= 4.5:1 in HA's light and dark themes.
// accent: theme opts out (theme colour instead of state colour). Themes and
// card-mod override the layer with --ha-tools-warn-tint / --ha-tools-error-tint.
// Tools must not add their own state background on top of it.
// Compact (1.0.4): its height does not depend on width or the user's role.
// Every line is one line with an ellipsis and its full text in `title`;
// action buttons never wrap; when quick actions are configured but none is
// offered to this user (e.g. administrator-only actions for a household
// member) the empty action row keeps its height. The one exception is a
// notice (summary.notice, e.g. a missing entity): it wraps below the lines,
// because a warning cut by an ellipsis hides what to do.
// Missing entities (1.0.4): entityRefs / missingEntities / missingEntityNotice
// name an entity of the card's own YAML that no longer exists, with the
// editor's label of its field (never the raw key such as `tap_entity`).
function createCardLayoutV1() {
  // Not named VERSION: frontend publish checks take a plugin's own version from
  // a version constant of that name in the asset, and this module is vendored into plugins.
  const LAYOUT_VERSION = '1.0.4';
  const VARIANTS = ['button', 'tile', 'compact', 'full'];
  const TAP_KINDS = ['full', 'more-info', 'navigate'];
  const GESTURE_KINDS = ['none', 'full', 'more-info', 'navigate'];
  const APPEARANCES = ['card', 'flat', 'pill'];
  const ACCENTS = ['state', 'theme'];
  const STATES = ['ok', 'warn', 'error', 'idle'];
  const BOOLEANS = ['show_header', 'show_help', 'show_support', 'show_icon', 'show_name', 'show_state'];
  const MAX_QUICK_ACTIONS = 3;
  const BASE_DEFAULTS = {show_header:true, show_help:true, show_support:true, show_icon:true, show_name:true,
    show_state:true, appearance:'card', accent:'state', tap_target:'full', hold_action:'none', double_tap_action:'none'};
  const GRID = {
    button: {columns:6, rows:1, min_columns:3, min_rows:1, max_rows:1},
    tile: {columns:6, rows:1, min_columns:3, min_rows:1, max_rows:2},
    compact: {columns:12, rows:'auto', min_rows:2, min_columns:6},
  };
  const DEFAULT_FULL_GRID = {columns:12, min_rows:3, min_columns:6};
  // Shared by layoutCss and estimateRows: every text line is nowrap+ellipsis
  // and actions never wrap, so heights do not depend on the card width.
  const METRICS = {row:56, gap:8, pad:8, icon:36, line:20, small:16, action:36, lineGap:4};
  // Button and tile wider than 140 px follow Bubble Card's button (measured on
  // a live dashboard): 42 px icon circle, 24 px glyph, 10 px to the text, 13/18
  // name, 12/18 state at 70 % opacity, 16 px after the text.
  const BUTTON = {icon:42, glyph:24, textGap:10, name:13, state:12, line:18, end:16, stateOpacity:0.7};
  // Background tint of warn and error cards, in % of the state colour.
  const STATE_TINT = 16;
  const ENTITY_ID = /^[a-z0-9_]+\.[a-z0-9_]+$/;
  const ICON = /^[a-z0-9-]+:[a-z0-9-]+$/;
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const copy = value => Array.isArray(value) ? value.map(copy) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, copy(v)])) : value;
  const label = (value, language) => {
    if (value && typeof value === 'object') return String(String(language).startsWith('pl') ? value.pl ?? value.en ?? '' : value.en ?? value.pl ?? '');
    return value == null ? '' : String(value);
  };
  const validPath = value => typeof value === 'string' && value.length <= 512 && /^\/(?!\/)[^\s\\\u0000-\u001f\u007f]*$/.test(value);

  // ---- spec ---------------------------------------------------------------
  function checkSpec(spec = {}) {
    if (!spec || typeof spec !== 'object') throw new TypeError('card layout spec must be an object');
    const tabs = spec.tabs || [];
    if (!Array.isArray(tabs) || new Set(tabs).size !== tabs.length || tabs.some(id => typeof id !== 'string' || !id)) throw new TypeError('spec.tabs must be unique tab ids');
    if (spec.defaultTab !== undefined && !tabs.includes(spec.defaultTab)) throw new TypeError('spec.defaultTab must be one of spec.tabs');
    const variants = spec.variants || VARIANTS;
    if (!Array.isArray(variants) || !variants.length || variants.some(v => !VARIANTS.includes(v))) throw new TypeError('spec.variants must be a subset of ' + VARIANTS.join(', '));
    const quick = spec.quickActions || [];
    if (!Array.isArray(quick) || new Set(quick.map(a => a?.id)).size !== quick.length || quick.some(a => typeof a?.id !== 'string' || !a.id)) throw new TypeError('spec.quickActions must have unique ids');
    for (const [key, scope] of Object.entries(spec.scope || {})) {
      if (!['entity', 'area', 'select', 'text'].includes(scope?.selector)) throw new TypeError(`spec.scope.${key}.selector must be entity / area / select / text`);
      if (scope.selector === 'select' && !Array.isArray(scope.options)) throw new TypeError(`spec.scope.${key}.options must be a list`);
    }
    return {tabs, variants, quick, defaults:{...BASE_DEFAULTS, ...(spec.defaults || {})}, lenient:new Set(spec.lenientKeys || [])};
  }
  const defaultQuickActions = s => s.quick.filter(a => a.default === true).map(a => a.id).slice(0, MAX_QUICK_ACTIONS);
  const defaultTabFor = (spec, visible) => spec.defaultTab !== undefined && visible.includes(spec.defaultTab) ? spec.defaultTab : visible[0];

  // ---- normalization ------------------------------------------------------
  // Throws only for keys this module introduces. Keys listed in
  // spec.lenientKeys existed in the tool before DB1: an invalid value falls
  // back to the default exactly as the tool tolerated it. `title` never throws.
  function normalizeCardLayoutConfig(config, spec = {}) {
    if (config === undefined) config = {};
    if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('Invalid configuration: expected an object');
    const s = checkSpec(spec);
    const out = {...config};
    const fail = (key, message) => { if (!s.lenient.has(key)) throw new Error(`${key}: ${message}`); return undefined; };
    const given = key => own(config, key) && config[key] !== undefined;

    // Variant. compact:true is the legacy flag; spec.legacyCompact keeps the
    // tool's old compact rendering (variant stays null, config.compact passes through).
    let variant = null;
    if (given('variant')) {
      variant = s.variants.includes(config.variant) ? config.variant : fail('variant', `expected one of ${s.variants.join(' / ')}`) ?? null;
    } else if (config.compact === true && !spec.legacyCompact && s.variants.includes('compact')) variant = 'compact';
    out.variant = variant;

    for (const key of BOOLEANS) out[key] = given(key) ? (typeof config[key] === 'boolean' ? config[key] : fail(key, 'expected true or false') ?? s.defaults[key]) : s.defaults[key];
    out.appearance = given('appearance') ? (APPEARANCES.includes(config.appearance) ? config.appearance : fail('appearance', 'expected card / flat / pill') ?? s.defaults.appearance) : s.defaults.appearance;
    out.accent = given('accent') ? (ACCENTS.includes(config.accent) ? config.accent : fail('accent', 'expected state / theme') ?? s.defaults.accent) : s.defaults.accent;
    if (given('icon') && !(typeof config.icon === 'string' && ICON.test(config.icon))) { fail('icon', 'expected an icon such as mdi:shield'); delete out.icon; }
    if (given('name') && typeof config.name !== 'string') { fail('name', 'expected text'); delete out.name; }
    if (given('title') && typeof config.title !== 'string' && typeof config.title !== 'number') delete out.title;

    // Entity and path used by tap/hold/double. spec.entityKey names a legacy
    // key (EO: `entity`) read when tap_entity is absent.
    const entity = given('tap_entity') ? config.tap_entity : spec.entityKey && given(spec.entityKey) ? config[spec.entityKey] : undefined;
    out.tap_entity = null;
    if (entity !== undefined) {
      if (typeof entity === 'string' && ENTITY_ID.test(entity)) out.tap_entity = entity;
      else if (given('tap_entity')) fail('tap_entity', 'expected an entity id such as sensor.example');
    }
    out.navigation_path = null;
    if (given('navigation_path')) {
      if (validPath(config.navigation_path)) out.navigation_path = config.navigation_path;
      else fail('navigation_path', 'expected a Home Assistant path starting with a single /');
    }
    const gesture = (key, kinds) => {
      if (!given(key)) return s.defaults[key];
      let value = config[key];
      if (typeof value === 'string' && value.startsWith('/') && kinds === TAP_KINDS) {
        // DH/Baby shipped `tap_target: /panel` before DB1.
        return validPath(value) ? {action:'navigate', navigation_path:value} : fail(key, 'path must start with a single /') ?? s.defaults[key];
      }
      if (typeof value === 'string' && spec.tapAliases && own(spec.tapAliases, value)) value = spec.tapAliases[value];
      if (typeof value === 'string') return kinds.includes(value) ? value : fail(key, `expected one of ${kinds.join(' / ')}`) ?? s.defaults[key];
      if (value && typeof value === 'object' && !Array.isArray(value) && kinds.includes(value.action)) {
        if (value.entity !== undefined && !(typeof value.entity === 'string' && ENTITY_ID.test(value.entity))) return fail(key, 'entity must be an entity id') ?? s.defaults[key];
        if (value.navigation_path !== undefined && !validPath(value.navigation_path)) return fail(key, 'navigation_path must start with a single /') ?? s.defaults[key];
        return {...value};
      }
      return fail(key, `expected one of ${kinds.join(' / ')}`) ?? s.defaults[key];
    };
    out.tap_target = gesture('tap_target', TAP_KINDS);
    out.hold_action = gesture('hold_action', GESTURE_KINDS);
    out.double_tap_action = gesture('double_tap_action', GESTURE_KINDS);
    for (const key of ['tap_target', 'hold_action', 'double_tap_action']) {
      const kind = typeof out[key] === 'string' ? out[key] : out[key].action;
      if (kind === 'more-info' && !(out[key].entity || out.tap_entity)) fail(key, 'more-info needs tap_entity');
      if (kind === 'navigate' && !(out[key].navigation_path || out.navigation_path)) fail(key, 'navigate needs navigation_path');
    }

    // Tabs exist only for tools that declare them; otherwise the keys pass through.
    if (s.tabs.length) {
      let visible = s.tabs;
      if (given('tabs')) {
        const tabs = config.tabs;
        if (Array.isArray(tabs) && tabs.length && new Set(tabs).size === tabs.length && tabs.every(id => s.tabs.includes(id))) visible = [...tabs];
        else fail('tabs', `expected a non-empty list of unique tabs from ${s.tabs.join(', ')}`);
      }
      out.tabs = visible;
      out.default_tab = defaultTabFor(spec, visible);
      if (given('default_tab')) {
        if (visible.includes(config.default_tab)) out.default_tab = config.default_tab;
        else fail('default_tab', `must be one of the visible tabs (${visible.join(', ')})`);
      }
    }

    if (s.quick.length) {
      out.quick_actions = defaultQuickActions(s);
      if (given('quick_actions')) {
        const ids = config.quick_actions, known = s.quick.map(a => a.id);
        if (Array.isArray(ids) && ids.length <= MAX_QUICK_ACTIONS && new Set(ids).size === ids.length && ids.every(id => known.includes(id))) out.quick_actions = [...ids];
        else fail('quick_actions', `expected up to ${MAX_QUICK_ACTIONS} unique actions from ${known.join(', ')}`);
      }
    }

    for (const [key, scope] of Object.entries(spec.scope || {})) {
      if (!given(key)) continue;
      const value = config[key], list = Array.isArray(value) ? value : [value];
      const ok = (scope.multiple ? Array.isArray(value) : !Array.isArray(value)) && list.every(item =>
        scope.selector === 'entity' ? typeof item === 'string' && ENTITY_ID.test(item) && (!scope.domain || item.startsWith(scope.domain + '.'))
          : scope.selector === 'select' ? scope.options.some(option => (option?.value ?? option) === item)
            : typeof item === 'string' && item.length > 0);
      // A lenient (pre-DB1) scope key keeps the tool's own handling of its value.
      if (!ok) fail(key, `invalid ${scope.selector}${scope.multiple ? ' list' : ''}`);
    }
    return out;
  }

  // ---- grid ---------------------------------------------------------------
  function cardGridOptions(normalized, spec = {}, state = {}) {
    const variant = normalized?.variant ?? null;
    if (state.expanded !== true && GRID[variant]) return {...GRID[variant]};
    if (variant === null && normalized?.compact === true && spec.legacyCompact?.grid) return {...spec.legacyCompact.grid};
    return {...(spec.fullGrid || DEFAULT_FULL_GRID)};
  }
  function cardSize(normalized, spec = {}, state = {}) {
    const variant = normalized?.variant ?? null;
    if (state.expanded !== true && (variant === 'button' || variant === 'tile')) return 1;
    if (state.expanded !== true && variant === 'compact') return spec.compactCardSize ?? 3;
    if (variant === null && normalized?.compact === true && spec.legacyCompact?.cardSize) return spec.legacyCompact.cardSize;
    return spec.fullCardSize ?? 6;
  }
  // Rows the small variant needs in a sections grid (56 px rows, 8 px gaps).
  function estimateRows(variant, shape = {}) {
    const m = METRICS;
    let height;
    if (variant === 'button' || variant === 'tile') height = m.row;
    else if (variant === 'compact') {
      height = m.pad * 2 + m.icon;
      if (shape.secondary) height += m.lineGap + m.line;
      if (Math.min(shape.actions || 0, MAX_QUICK_ACTIONS) > 0) height += m.lineGap + m.action;
    } else return null;
    return Math.max(1, Math.ceil((height + m.gap) / (m.row + m.gap)));
  }

  // ---- actions ------------------------------------------------------------
  // Descriptor: {kind:'open-full'|'more-info'|'navigate'|'none', entityId?, path?}
  function tapAction(normalized, which = 'tap') {
    const key = which === 'hold' ? 'hold_action' : which === 'double_tap' ? 'double_tap_action' : 'tap_target';
    const value = normalized?.[key] ?? (key === 'tap_target' ? 'full' : 'none');
    const kind = typeof value === 'string' ? value : value?.action;
    if (kind === 'more-info') {
      const entityId = value?.entity || normalized.tap_entity;
      return entityId ? {kind:'more-info', entityId} : {kind:'none'};
    }
    if (kind === 'navigate') {
      const path = value?.navigation_path || normalized.navigation_path;
      return validPath(path) ? {kind:'navigate', path} : {kind:'none'};
    }
    if (kind === 'full') return {kind:'open-full'};
    return {kind:'none'};
  }
  // Dispatches HA's own frontend events; never calls services. Returns true
  // when handled. 'open-full' needs fullCard = {tagName, config, hass?, title?, language?};
  // the dialog title is the small card's name, title or tool name (displayNameFor).
  function fireTapAction(host, descriptor, fullCard) {
    const win = host?.ownerDocument?.defaultView || (typeof window !== 'undefined' ? window : null);
    if (!win || !descriptor) return false;
    const Custom = win.CustomEvent || (typeof CustomEvent !== 'undefined' ? CustomEvent : null);
    if (descriptor.kind === 'more-info' && typeof descriptor.entityId === 'string' && ENTITY_ID.test(descriptor.entityId)) {
      host.dispatchEvent(new Custom('hass-more-info', {detail:{entityId:descriptor.entityId}, bubbles:true, composed:true}));
      return true;
    }
    if (descriptor.kind === 'navigate' && validPath(descriptor.path)) {
      win.history.pushState(null, '', descriptor.path);
      win.dispatchEvent(new Custom('location-changed', {detail:{replace:false}}));
      return true;
    }
    if (descriptor.kind === 'open-full' && fullCard?.tagName) return !!openFullCardDialog(host, fullCard.tagName, fullCard.config, fullCard);
    return false;
  }
  // Pointer, click and keyboard (Enter/Space) on the [data-hat-open] element.
  // Without a doubleTap handler a tap fires immediately.
  function bindCardActions(element, handlers = {}, options = {}) {
    const holdMs = options.holdMs ?? 500, doubleMs = options.doubleMs ?? 250;
    let holdTimer = null, tapTimer = null, held = false;
    const clearHold = () => { if (holdTimer !== null) clearTimeout(holdTimer); holdTimer = null; };
    const tap = () => {
      if (!handlers.doubleTap) { handlers.tap?.(); return; }
      if (tapTimer !== null) { clearTimeout(tapTimer); tapTimer = null; handlers.doubleTap(); return; }
      tapTimer = setTimeout(() => { tapTimer = null; handlers.tap?.(); }, doubleMs);
    };
    const down = event => {
      if (!handlers.hold || (event.button !== undefined && event.button !== 0)) return;
      held = false; clearHold();
      holdTimer = setTimeout(() => { holdTimer = null; held = true; handlers.hold(); }, holdMs);
    };
    const click = event => { clearHold(); if (held) { held = false; event.preventDefault?.(); return; } tap(); };
    const key = event => {
      if (event.repeat || (event.key !== 'Enter' && event.key !== ' ')) return;
      event.preventDefault?.(); handlers.tap?.();
    };
    const menu = event => { if (handlers.hold) event.preventDefault?.(); };
    const listeners = [['pointerdown', down], ['pointerup', clearHold], ['pointercancel', clearHold], ['pointerleave', clearHold], ['click', click], ['keydown', key], ['contextmenu', menu]];
    for (const [type, fn] of listeners) element.addEventListener(type, fn);
    return () => { clearHold(); if (tapTimer !== null) clearTimeout(tapTimer); tapTimer = null; for (const [type, fn] of listeners) element.removeEventListener(type, fn); };
  }
  // The config given to the full card inside the dialog: same tool settings,
  // full layout, no small-card keys (prevents a dialog opening a dialog).
  // The dialog header already shows the title, so show_title: false asks the
  // card to hide only its own title text; its header actions and status stay.
  // show_header is never set here: an explicit value in the YAML passes through.
  // A card that ignores show_title shows the title twice, which is harmless.
  function fullConfigFor(config = {}) {
    const out = copy(config);
    for (const key of ['compact', 'tap_target', 'tap_entity', 'navigation_path', 'hold_action', 'double_tap_action', 'appearance', 'accent', 'show_icon', 'show_name', 'show_state', 'icon', 'name', 'quick_actions']) delete out[key];
    out.variant = 'full';
    out.show_title = config?.show_title === true;
    return out;
  }
  // Whether a card shows its own title text (false only for show_title: false).
  const showTitle = config => config?.show_title !== false;
  // The full-card dialog title of a small card: its `name`, then its `title`,
  // then the tool's name, as renderSummary writes it on the [data-hat-open]
  // element; '' when absent.
  function displayNameFor(host) {
    const el = host?.shadowRoot?.querySelector?.('[data-hat-open][data-hat-name]');
    return el ? el.getAttribute('data-hat-name') || '' : '';
  }

  // ---- full card dialog ---------------------------------------------------
  const DIALOG_TAG = 'ha-tools-full-card-dialog-v1';
  // Behaviour revision of the dialog element. A window defines the element
  // once; when an older bundle defined it first, this copy uses its own tag
  // (DIALOG_TAG-r<revision>) instead of the older behaviour.
  const DIALOG_REVISION = 2;
  const DIALOG_CSS = `:host{position:fixed;inset:0;z-index:8;pointer-events:none}
dialog{pointer-events:auto;box-sizing:border-box;inline-size:min(calc(100vw - 32px),960px);max-inline-size:none;max-block-size:calc(100dvh - 32px);padding:0;border:var(--ha-card-border-width,1px) solid var(--ha-card-border-color,var(--divider-color,#e0e0e0));border-radius:var(--ha-dialog-border-radius,var(--ha-card-border-radius,12px));background:var(--ha-dialog-surface-background,var(--card-background-color,#fff));color:var(--primary-text-color,#212121);overflow:hidden;display:flex;flex-direction:column}
dialog:not([open]){display:none}
dialog::backdrop{background:var(--ha-dialog-scrim-color,var(--dialog-backdrop-color,rgba(0,0,0,.32)))}
header{display:flex;align-items:center;gap:8px;padding:8px 8px 8px 16px;border-block-end:1px solid var(--divider-color,#e0e0e0)}
h2{flex:1;min-inline-size:0;margin:0;font-size:18px;line-height:24px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
button{display:grid;place-items:center;inline-size:44px;block-size:44px;padding:0;border:0;border-radius:50%;background:transparent;color:inherit;font:inherit;cursor:pointer}
button:focus-visible{outline:2px solid var(--primary-color,#03a9f4);outline-offset:2px}
.body{overflow:auto;overscroll-behavior:contain;padding:8px;min-block-size:0}
[data-hat-guard]{position:absolute;inline-size:1px;block-size:1px;overflow:hidden;opacity:0}
@media (max-width:599px){dialog{inline-size:100vw;block-size:100dvh;max-block-size:100dvh;margin:0;border:0;border-radius:0}}`;
  // Sequential focus order of a subtree, across open shadow roots and slots
  // (flat tree order). Hidden, disabled and inert elements are skipped.
  function tabbableElements(root) {
    const out = [];
    const visible = el => typeof el.checkVisibility === 'function' ? el.checkVisibility({visibilityProperty:true, checkVisibilityCSS:true}) : el.getClientRects?.().length > 0;
    const tabbable = el => el.tabIndex >= 0 && el.disabled !== true && !el.matches?.(':disabled') && !el.inert && !el.hasAttribute?.('data-hat-guard') && visible(el);
    const children = node => {
      if (node.shadowRoot) return [...node.shadowRoot.children];
      if (node.localName === 'slot' && typeof node.assignedElements === 'function') {
        const assigned = node.assignedElements({flatten:true});
        if (assigned.length) return assigned;
      }
      return [...(node.children || [])];
    };
    const visit = node => { for (const el of children(node)) { if (el.inert) continue; if (tabbable(el)) out.push(el); visit(el); } };
    visit(root);
    return out;
  }
  // Where Tab / Shift+Tab must move focus so it never leaves the modal dialog;
  // null lets the browser move it. `inside` = focus is in the dialog,
  // `active` = the deepest focused element, `list` = tabbableElements(dialog).
  function tabTrapTarget({shift = false, inside = true, active = null, list = []} = {}) {
    if (!list.length) return null;
    const first = list[0], last = list[list.length - 1];
    if (!inside) return shift ? last : first;
    if (!shift && active === last) return first;
    if (shift && active === first) return last;
    return null;
  }
  // Where focus goes when the dialog closes: the opener while it is still in
  // the page; after the small card re-rendered (opener replaced), the
  // [data-hat-open] element of the same card, then the card itself.
  function returnTarget(opener, host) {
    if (opener?.isConnected) return opener;
    if (!host?.isConnected) return null;
    const open = host.shadowRoot?.querySelector?.('[data-hat-open]');
    return open?.isConnected ? open : host;
  }
  // Focused elements from the document down through open shadow roots.
  function activeChain(doc) {
    const chain = [];
    for (let a = doc.activeElement; a; a = a.shadowRoot?.activeElement) chain.push(a);
    return chain;
  }
  // True when `el` sits inside an open modal <dialog> other than `own`.
  function inOtherModal(el, own) {
    for (let n = el; n; n = n.parentNode || n.host) if (n !== own && n.localName === 'dialog' && n.matches?.(':modal')) return true;
    return false;
  }
  // Defined once per window, whichever bundle loads first.
  function defineFullCardDialog(win) {
    const existing = win.customElements.get(DIALOG_TAG);
    if (existing && (existing.haToolsRevision || 0) >= DIALOG_REVISION) return DIALOG_TAG;
    const tag = existing ? `${DIALOG_TAG}-r${DIALOG_REVISION}` : DIALOG_TAG;
    if (win.customElements.get(tag)) return tag;
    win.customElements.define(tag, class extends win.HTMLElement {
      static get haToolsRevision() { return DIALOG_REVISION; }
      open({tagName, config, hass, title, language, opener, host}) {
        const doc = this.ownerDocument, view = doc.defaultView, pl = String(language || '').startsWith('pl');
        const root = this.shadowRoot || this.attachShadow({mode:'open'});
        root.innerHTML = `<style>${DIALOG_CSS}</style><dialog aria-labelledby="t" aria-modal="true"><header><h2 id="t"></h2><button type="button" data-close autofocus><ha-icon icon="mdi:close" aria-hidden="true"></ha-icon></button></header><div class="body"></div><span data-hat-guard tabindex="0" aria-hidden="true"></span></dialog>`;
        root.querySelector('h2').textContent = title ? String(title) : '';
        const close = root.querySelector('[data-close]');
        close.setAttribute('aria-label', pl ? 'Zamknij' : 'Close');
        const card = doc.createElement(tagName);
        card.setConfig(copy(config || {}));
        if (hass) card.hass = hass;
        root.querySelector('.body').append(card);
        this._card = card; this._opener = opener || null; this._host = host || null;
        this._id = Math.random().toString(36).slice(2);
        this._popstate = () => { if (view.history.state?.haToolsFullCard !== this._id) this.close(true); };
        const dialog = root.querySelector('dialog');
        dialog.addEventListener('cancel', event => { event.preventDefault(); this.close(); });
        close.addEventListener('click', () => this.close());
        // Focus trap: Tab after the last control and Shift+Tab before the close
        // button wrap around, so focus never reaches the page or browser chrome.
        // A dialog Home Assistant opens on top (more-info from a row in the
        // full card) keeps its own focus; ours resumes when it closes.
        this._keydown = event => {
          if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
          const chain = activeChain(doc), active = chain[chain.length - 1] || null, inside = chain.includes(this);
          if (!inside && inOtherModal(active, dialog)) return;
          const target = tabTrapTarget({shift:event.shiftKey, inside, active, list:tabbableElements(dialog)});
          if (target) { event.preventDefault(); target.focus(); }
        };
        this._lastFocus = null;
        dialog.addEventListener('focusin', event => { this._lastFocus = event.composedPath()[0] || null; });
        this._dialogClosed = () => setTimeout(() => {
          if (!this._id) return;
          const chain = activeChain(doc), active = chain[chain.length - 1] || null;
          if (chain.includes(this) || inOtherModal(active, dialog)) return;
          (this._lastFocus?.isConnected ? this._lastFocus : close).focus({preventScroll:true});
        }, 0);
        // Navigation from inside the full card leaves the dialog behind.
        this._href = view.location.href;
        this._location = () => { if (view.location.href !== this._href) this.close(true); };
        root.querySelector('[data-hat-guard]').addEventListener('focus', () => close.focus());
        doc.addEventListener('keydown', this._keydown, true);
        view.history.pushState({...(view.history.state || {}), haToolsFullCard:this._id}, '', view.location.href);
        view.addEventListener('popstate', this._popstate);
        view.addEventListener('location-changed', this._location);
        view.addEventListener('dialog-closed', this._dialogClosed);
        dialog.showModal();
        this._setBackground(true);
        if (root.activeElement !== close) close.focus();
        return this;
      }
      // The page behind the modal is inert and hidden from assistive technology
      // while it is open; only what this dialog changed is restored. Mounted in
      // Home Assistant's root, that is the branch holding the page and the
      // opener plus the other body children; HA's own dialogs mounted beside
      // it stay usable, so more-info opened from the full card works.
      _backgroundTargets() {
        const doc = this.ownerDocument, mount = this.parentNode;
        const skip = el => el === this || el.inert || ['script', 'style', 'link', 'template', 'meta'].includes(el.localName);
        if (!mount || mount === doc.body) return [...doc.body.children].filter(el => !skip(el));
        let branch = null;
        for (let n = this._opener; n; n = n.parentNode || n.host) if (n.parentNode === mount) { branch = n; break; }
        return [...[...mount.children].filter(el => !skip(el) && (el === branch || el.localName === 'home-assistant-main')),
          ...[...doc.body.children].filter(el => el !== mount.host && !skip(el))];
      }
      _setBackground(hidden) {
        if (hidden) {
          this._background = [];
          for (const el of this._backgroundTargets()) {
            this._background.push([el, el.getAttribute('aria-hidden')]);
            el.inert = true; el.setAttribute('aria-hidden', 'true');
          }
          return;
        }
        for (const [el, aria] of this._background || []) {
          el.inert = false;
          if (aria === null) el.removeAttribute('aria-hidden'); else el.setAttribute('aria-hidden', aria);
        }
        this._background = [];
      }
      set hass(value) { if (this._card) this._card.hass = value; }
      get card() { return this._card || null; }
      disconnectedCallback() { if (this._id) this.close(true); }
      close(fromHistory = false) {
        if (!this._id) return;
        const doc = this.ownerDocument, view = doc.defaultView, id = this._id;
        this._id = null;
        view.removeEventListener('popstate', this._popstate);
        view.removeEventListener('location-changed', this._location);
        view.removeEventListener('dialog-closed', this._dialogClosed);
        doc.removeEventListener('keydown', this._keydown, true);
        this._setBackground(false);
        this.shadowRoot?.querySelector('dialog')?.close();
        if (!fromHistory && view.history.state?.haToolsFullCard === id) view.history.back();
        this.remove();
        returnTarget(this._opener, this._host)?.focus({preventScroll:true});
        this.dispatchEvent(new view.CustomEvent('closed'));
      }
    });
    return tag;
  }
  const openDialogs = new WeakMap();
  // Native <dialog>.showModal() plus a focus trap and an inert page behind it:
  // Tab wraps inside, Esc and browser back close it, focus returns to the
  // opener, full-screen sheet below 600 px. Forward hass with handle.hass = hass.
  // Mounted where Home Assistant mounts its own dialogs (the home-assistant
  // shadow root; document.body elsewhere), so the frontend events of the full
  // card (hass-more-info, hass-action, show-dialog, hass-notification,
  // context-request ...) reach HA's root listeners on their normal path.
  // The title is the small card's name, then its title, then the tool's name
  // (displayNameFor), then options.title, then the config's title.
  function openFullCardDialog(host, tagName, fullConfig, options = {}) {
    const doc = host.ownerDocument, win = doc.defaultView;
    const current = openDialogs.get(host);
    if (current?.isConnected) return current;
    const element = doc.createElement(defineFullCardDialog(win));
    const ha = doc.querySelector('home-assistant');
    (ha?.shadowRoot || doc.body).append(element);
    const opener = options.opener || host.shadowRoot?.activeElement || host;
    try {
      element.open({tagName, config:fullConfig, hass:options.hass ?? host.hass ?? host._hass,
        title:displayNameFor(host) || options.title || fullConfig?.title, language:options.language ?? (host.hass ?? host._hass)?.language, opener, host});
    } catch (error) { element.remove(); throw error; }
    openDialogs.set(host, element);
    element.addEventListener('closed', () => { if (openDialogs.get(host) === element) openDialogs.delete(host); });
    return element;
  }

  // ---- appearance and small-card rendering --------------------------------
  // Inline custom properties for the .hat-l root. Theme and card-mod users
  // override --ha-tools-* on the card host; defaults produce no overrides.
  function appearanceVars(normalized = {}) {
    const vars = {};
    if (normalized.appearance === 'pill') vars['--hat-l-radius'] = 'var(--ha-tools-card-radius,999px)';
    if (normalized.appearance === 'flat') {
      vars['--hat-l-bg'] = 'var(--ha-tools-card-background,transparent)';
      vars['--hat-l-border'] = 'var(--ha-tools-card-border,none)';
      vars['--hat-l-shadow'] = 'var(--ha-tools-card-box-shadow,none)';
    }
    if (normalized.accent === 'theme') {
      vars['--hat-l-accent'] = 'var(--ha-tools-accent,var(--primary-color,#03a9f4))';
      vars['--hat-l-glyph'] = 'var(--hat-l-accent)';
      vars['--hat-l-tint'] = 'transparent';
    }
    return vars;
  }
  const styleAttr = vars => Object.entries(vars).map(([k, v]) => `${k}:${v}`).join(';');
  const m = METRICS, b = BUTTON;
  const layoutCss = `.hat-l{container-type:inline-size;box-sizing:border-box;min-inline-size:0;block-size:100%;overflow:hidden;font:inherit;color:var(--primary-text-color,#212121);
--hat-l-state:var(--secondary-text-color,#727272);
--hat-l-bg:var(--ha-tools-card-background,var(--ha-card-background,var(--card-background-color,#fff)));
--hat-l-border:var(--ha-tools-card-border,var(--ha-card-border-width,1px) solid var(--ha-card-border-color,var(--divider-color,#e0e0e0)));
--hat-l-radius:var(--ha-tools-card-radius,var(--ha-card-border-radius,12px));
--hat-l-shadow:var(--ha-tools-card-box-shadow,var(--bubble-button-box-shadow,var(--bubble-box-shadow,var(--ha-card-box-shadow,none))));
--hat-l-pill-h:var(--ha-tools-pill-height,${m.row}px);
--hat-l-accent:var(--ha-tools-accent,var(--hat-l-state));
--hat-l-icon-bg:var(--ha-tools-icon-background,var(--bubble-button-icon-background-color,var(--bubble-icon-background-color,var(--secondary-background-color,#e5e5e5))));
--hat-l-glyph:var(--ha-tools-icon-color,var(--bubble-icon-color,var(--primary-text-color,#212121)));
background:var(--hat-l-bg);border:var(--hat-l-border);border-radius:var(--hat-l-radius);box-shadow:var(--hat-l-shadow);display:flex;align-items:center;gap:8px;padding:0 ${m.pad}px}
.hat-l[data-state=ok]{--hat-l-state:var(--success-color,#43a047)}
.hat-l[data-state=warn]{--hat-l-state:var(--warning-color,#ffa600)}
.hat-l[data-state=error]{--hat-l-state:var(--error-color,#db4437)}
.hat-l[data-state=idle]{--hat-l-state:var(--disabled-text-color,var(--secondary-text-color,#727272))}
.hat-l[data-state=warn],.hat-l[data-state=error]{--hat-l-glyph:var(--hat-l-accent)}
.hat-l[data-state=warn]{--hat-l-tint:var(--ha-tools-warn-tint,color-mix(in srgb,var(--hat-l-state) ${STATE_TINT}%,transparent))}
.hat-l[data-state=error]{--hat-l-tint:var(--ha-tools-error-tint,color-mix(in srgb,var(--hat-l-state) ${STATE_TINT}%,transparent))}
.hat-l[data-state=warn],.hat-l[data-state=error]{background:linear-gradient(var(--hat-l-tint),var(--hat-l-tint)),var(--hat-l-bg)}
.hat-l[data-variant=compact][data-state=warn] .hat-l-line,.hat-l[data-variant=compact][data-state=error] .hat-l-line,.hat-l[data-state=warn] .hat-l-summary,.hat-l[data-state=error] .hat-l-summary{color:color-mix(in srgb,var(--primary-text-color,#212121) 80%,transparent)}
.hat-l[data-variant=button]{block-size:var(--hat-l-pill-h)}
.hat-l-main{flex:1 1 auto;min-inline-size:0;display:flex;align-items:center;gap:${b.textGap}px;align-self:stretch;cursor:pointer;border-radius:inherit;outline:none;-webkit-tap-highlight-color:transparent;user-select:none}
.hat-l-main:focus-visible,.hat-l button:focus-visible{outline:2px solid var(--primary-color,#03a9f4);outline-offset:-2px}
.hat-l-icon{flex:none;display:grid;place-items:center;inline-size:${m.icon}px;block-size:${m.icon}px;border-radius:50%;color:var(--hat-l-accent);background:color-mix(in srgb,var(--hat-l-accent) 18%,transparent);--mdc-icon-size:22px}
.hat-l-text{flex:1 1 auto;min-inline-size:0;display:grid}
.hat-l-name,.hat-l-line,.hat-l-secondary{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-inline-size:0}
.hat-l-name{font-size:14px;line-height:${m.line}px;font-weight:500}
.hat-l-line{font-size:12px;line-height:${m.small}px;color:var(--secondary-text-color,#727272)}
.hat-l-value{font-weight:600;color:var(--primary-text-color,#212121)}
.hat-l[data-variant=button] .hat-l-icon,.hat-l[data-variant=tile] .hat-l-icon{inline-size:${b.icon}px;block-size:${b.icon}px;--mdc-icon-size:${b.glyph}px;color:var(--hat-l-glyph);background:var(--hat-l-icon-bg)}
.hat-l[data-variant=button] .hat-l-text,.hat-l[data-variant=tile] .hat-l-text{padding-inline-end:${b.end - m.pad}px}
.hat-l[data-variant=button] .hat-l-name,.hat-l[data-variant=tile] .hat-l-name{font-size:${b.name}px;line-height:${b.line}px;font-weight:600}
.hat-l[data-variant=button] .hat-l-line,.hat-l[data-variant=tile] .hat-l-line{font-size:${b.state}px;line-height:${b.line}px;color:var(--primary-text-color,#212121);opacity:${b.stateOpacity}}
.hat-l[data-variant=button] .hat-l-value,.hat-l[data-variant=tile] .hat-l-value{font-weight:400;color:inherit}
.hat-l-line .hat-l-secondary::before{content:" · "}
.hat-l-actions{flex:none;display:flex;flex-wrap:nowrap;gap:4px;min-inline-size:0}
.hat-l-actions button{display:inline-flex;align-items:center;justify-content:center;gap:6px;block-size:${m.action}px;min-inline-size:${m.action}px;padding:0 8px;border:0;border-radius:var(--ha-tools-action-radius,999px);background:color-mix(in srgb,var(--hat-l-accent) 14%,transparent);color:var(--primary-text-color,#212121);font:inherit;font-size:13px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;--mdc-icon-size:20px}
.hat-l-actions button:disabled{opacity:.5;cursor:default}
.hat-l[data-variant=button] .hat-l-actions button{padding:0;inline-size:${m.action}px;border-radius:50%}
.hat-l[data-variant=button] .hat-l-action-label{display:none}
.hat-l[data-variant=compact]{display:grid;grid-template-columns:minmax(0,1fr);align-content:start;gap:${m.lineGap}px;padding:${m.pad}px}
.hat-l[data-variant=compact] .hat-l-main{align-self:auto;block-size:${m.icon}px}
.hat-l[data-variant=compact] .hat-l-text{grid-template-columns:minmax(0,1fr) auto;column-gap:8px;align-items:baseline}
.hat-l[data-variant=compact] .hat-l-line{font-size:14px;line-height:${m.line}px;text-align:end}
.hat-l-summary{font-size:13px;line-height:${m.line}px;color:var(--secondary-text-color,#727272);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hat-l-notice{margin:0;font-size:13px;line-height:${m.line}px;color:var(--primary-text-color,#212121);white-space:normal;overflow-wrap:anywhere;min-inline-size:0}
.hat-l[data-variant=compact] .hat-l-actions button{flex:1 1 0;min-inline-size:0}
.hat-l[data-variant=compact] .hat-l-actions[data-hat-reserved]{block-size:${m.action}px}
@container (max-width:239px){.hat-l[data-variant=button] .hat-l-actions,.hat-l[data-variant=tile] .hat-l-actions,.hat-l[data-variant=button] .hat-l-line .hat-l-secondary,.hat-l[data-variant=tile] .hat-l-line .hat-l-secondary{display:none}.hat-l-action-label{display:none}}
@container (max-width:140px){.hat-l-name,.hat-l-line .hat-l-secondary,.hat-l[data-variant=button] .hat-l-actions,.hat-l[data-variant=tile] .hat-l-actions{display:none}.hat-l-main{gap:6px}.hat-l[data-variant=button] .hat-l-icon,.hat-l[data-variant=tile] .hat-l-icon{inline-size:${m.icon}px;block-size:${m.icon}px;--mdc-icon-size:22px}.hat-l[data-variant=button] .hat-l-text,.hat-l[data-variant=tile] .hat-l-text{padding-inline-end:0}.hat-l[data-variant=button] .hat-l-line,.hat-l[data-variant=tile] .hat-l-line{line-height:${m.small}px}}
@container (max-width:90px){.hat-l-icon{display:none}}`;

  function sanitizeSummary(summary = {}) {
    const text = value => value == null ? '' : typeof value === 'string' ? value : typeof value === 'number' && Number.isFinite(value) ? String(value) : '';
    return {
      icon: typeof summary.icon === 'string' && ICON.test(summary.icon) ? summary.icon : 'mdi:information-outline',
      name: text(summary.name), value: text(summary.value), secondary: text(summary.secondary), notice: text(summary.notice),
      state: STATES.includes(summary.state) ? summary.state : 'idle',
      actions: (Array.isArray(summary.actions) ? summary.actions : []).filter(a => a && typeof a.id === 'string' && a.id)
        .map(a => ({id:a.id, label:text(a.label) || a.id, icon:typeof a.icon === 'string' && ICON.test(a.icon) ? a.icon : '', disabled:a.disabled === true})),
    };
  }
  // Renders the button / tile / compact surface from one tool summary.
  // `esc` must escape & < > " ' (the tool's own HTML escaper). The
  // [data-hat-open] element is role=button tabindex=0: the consumer binds
  // bindCardActions() (click, hold, double tap, Enter and Space) to it, and
  // delegated clicks on [data-hat-action] buttons run quick actions.
  function renderSummary(normalized, summary, esc) {
    if (typeof esc !== 'function') throw new TypeError('renderSummary needs an HTML escape function');
    const n = normalized || {}, s = sanitizeSummary(summary);
    const variant = ['button', 'tile', 'compact'].includes(n.variant) ? n.variant : 'tile';
    const icon = typeof n.icon === 'string' && ICON.test(n.icon) ? n.icon : s.icon;
    const name = typeof n.name === 'string' && n.name ? n.name : s.name;
    // Dialog title: the card's name, then its title, then the tool's name.
    const title = (typeof n.title === 'string' || typeof n.title === 'number') ? String(n.title) : '';
    const dialogName = typeof n.name === 'string' && n.name ? n.name : title || s.name;
    const showIcon = n.show_icon !== false, showName = n.show_name !== false, showState = n.show_state !== false;
    const limit = variant === 'tile' ? 1 : MAX_QUICK_ACTIONS;
    const allowed = Array.isArray(n.quick_actions) ? n.quick_actions : null;
    const actions = (allowed ? allowed.map(id => s.actions.find(a => a.id === id)).filter(Boolean) : s.actions).slice(0, limit);
    const spoken = [name, s.value, s.secondary].filter(Boolean).join(', ');
    const style = styleAttr(appearanceVars(n));
    const compact = variant === 'compact', tip = text => compact && text ? ` title="${esc(text)}"` : '';
    const line = showState && (s.value || s.secondary) ? `<span class="hat-l-line"${tip(s.value)}>${s.value ? `<span class="hat-l-value">${esc(s.value)}</span>` : ''}${s.secondary && variant !== 'compact' ? `<span class="hat-l-secondary">${esc(s.secondary)}</span>` : ''}</span>` : '';
    const main = `<div class="hat-l-main" role="button" tabindex="0" data-hat-open data-hat-name="${esc(dialogName)}" aria-label="${esc(spoken || name || icon)}">`
      + (showIcon ? `<span class="hat-l-icon" aria-hidden="true"><ha-icon icon="${esc(icon)}"></ha-icon></span>` : '')
      + `<span class="hat-l-text">${showName && name ? `<span class="hat-l-name" title="${esc(name)}">${esc(name)}</span>` : ''}${line}</span></div>`;
    const summaryRow = variant === 'compact' && showState && s.secondary ? `<div class="hat-l-summary"${tip(s.secondary)}>${esc(s.secondary)}</div>` : '';
    // Compact only: the notice wraps (whole text visible); button and tile keep it in the tool's tooltip.
    const noticeRow = compact && s.notice ? `<p class="hat-l-notice" role="status">${esc(s.notice)}</p>` : '';
    const buttons = actions.length ? `<div class="hat-l-actions">${actions.map(a => `<button type="button" data-hat-action="${esc(a.id)}" aria-label="${esc(a.label)}"${variant === 'button' || compact ? ` title="${esc(a.label)}"` : ''}${a.disabled ? ' disabled' : ''}>${a.icon ? `<ha-icon icon="${esc(a.icon)}" aria-hidden="true"></ha-icon>` : ''}<span class="hat-l-action-label">${esc(a.label)}</span></button>`).join('')}</div>`
      : compact && Array.isArray(n.quick_actions) && n.quick_actions.length ? '<div class="hat-l-actions" data-hat-reserved aria-hidden="true"></div>' : '';
    return `<div class="hat-l" data-variant="${variant}" data-appearance="${esc(APPEARANCES.includes(n.appearance) ? n.appearance : 'card')}" data-state="${s.state}"${style ? ` style="${esc(style)}"` : ''}>${main}${summaryRow}${noticeRow}${buttons}</div>`;
  }
  // The original DB1 tile API: one value, one secondary line, one action.
  function tileMarkup({icon, name, value, secondary, state, actionLabel} = {}, esc) {
    return renderSummary({variant:'tile'}, {icon, name, value, secondary, state, actions:actionLabel ? [{id:'primary', label:actionLabel}] : []}, esc);
  }
  // Calls spec.summary(hass, normalized) and renders it; a throwing summary
  // renders an idle surface instead of breaking the dashboard.
  function renderCardSummary(spec, hass, normalized, esc) {
    let summary;
    try { summary = typeof spec?.summary === 'function' ? spec.summary(hass, normalized) : null; } catch (_) { summary = null; }
    return renderSummary(normalized, summary || {state:'idle'}, esc);
  }

  // ---- editor ---------------------------------------------------------------
  const LABELS = {
    title:['Title', 'Tytuł'], variant:['Card size', 'Rozmiar karty'], appearance_group:['Appearance', 'Wygląd'],
    interactions_group:['Interactions', 'Interakcje'], content_group:['Content', 'Zawartość'],
    appearance:['Style', 'Styl'], accent:['Colour', 'Kolor'], icon:['Icon', 'Ikona'], name:['Name', 'Nazwa'],
    show_icon:['Show icon', 'Pokaż ikonę'], show_name:['Show name', 'Pokaż nazwę'], show_state:['Show state', 'Pokaż stan'],
    show_header:['Show header', 'Pokaż nagłówek'], show_help:['Show help', 'Pokaż pomoc'], show_support:['Show support (administrator)', 'Pokaż wsparcie (administrator)'],
    tap_target:['Tap action', 'Akcja dotknięcia'], hold_action:['Hold action', 'Akcja przytrzymania'], double_tap_action:['Double tap action', 'Akcja podwójnego dotknięcia'],
    tap_entity:['Entity for details', 'Encja do szczegółów'], navigation_path:['Navigation path', 'Ścieżka widoku'],
    tabs:['Visible tabs', 'Widoczne zakładki'], default_tab:['First tab', 'Pierwsza zakładka'], quick_actions:['Quick actions (max 3)', 'Szybkie akcje (maks. 3)'],
  };
  const OPTION_LABELS = {
    button:['Button', 'Przycisk'], tile:['Tile', 'Kafelek'], compact:['Compact', 'Kompaktowa'], full:['Full', 'Pełna'],
    card:['Card', 'Karta'], flat:['Flat (no background)', 'Płaska (bez tła)'], pill:['Pill', 'Pigułka'],
    state:['By state', 'Według stanu'], theme:['Theme colour', 'Kolor motywu'],
    none:['Nothing', 'Nic'], 'more-info':['Entity details', 'Szczegóły encji'], navigate:['Open view', 'Otwórz widok'],
  };
  const OPTION_LABEL_FULL_ACTION = ['Open full card', 'Otwórz pełną kartę'];
  function editorLabels(language = 'en') {
    const i = String(language).startsWith('pl') ? 1 : 0;
    return Object.fromEntries(Object.entries(LABELS).map(([k, v]) => [k, v[i]]));
  }
  // ha-form schema. Pass {config} to hide fields that do not apply (entity
  // only for more-info, path only for navigate); omit it for the full list.
  function editorSchema(spec = {}, options = {}) {
    const s = checkSpec(spec), language = options.language || 'en', i = String(language).startsWith('pl') ? 1 : 0;
    const config = options.config, opt = id => ({value:id, label:OPTION_LABELS[id][i]});
    const action = id => id === 'full' ? {value:'full', label:OPTION_LABEL_FULL_ACTION[i]} : opt(id);
    const select = (ids, make = opt, extra = {}) => ({select:{mode:'dropdown', options:ids.map(make), ...extra}});
    const kinds = config ? ['tap_target', 'hold_action', 'double_tap_action'].map(k => typeof config[k] === 'string' ? config[k] : config[k]?.action) : null;
    const content = [{name:'title', selector:{text:{}}}];
    if (s.tabs.length) {
      const tabOptions = s.tabs.map(id => ({value:id, label:label(spec.tabLabels?.[id] ?? id, language)}));
      const visible = config && Array.isArray(config.tabs) && config.tabs.length ? tabOptions.filter(o => config.tabs.includes(o.value)) : tabOptions;
      content.push({name:'tabs', selector:{select:{multiple:true, mode:'list', options:tabOptions}}}, {name:'default_tab', selector:{select:{mode:'dropdown', options:visible}}});
    }
    for (const [key, scope] of Object.entries(spec.scope || {})) {
      const selector = scope.selector === 'entity' ? {entity:{multiple:!!scope.multiple, ...(scope.domain ? {filter:{domain:scope.domain}} : {})}}
        : scope.selector === 'area' ? {area:{multiple:!!scope.multiple}}
          : scope.selector === 'select' ? {select:{multiple:!!scope.multiple, mode:'dropdown', options:scope.options.map(o => typeof o === 'object' ? {value:o.value, label:label(o.label ?? o.value, language)} : {value:o, label:String(o)})}}
            : {text:{}};
      content.push({name:key, selector});
    }
    if (s.quick.length) content.push({name:'quick_actions', selector:{select:{multiple:true, mode:'list', options:s.quick.map(a => ({value:a.id, label:label(a.label ?? a.id, language)}))}}});
    content.push({name:'show_header', selector:{boolean:{}}}, {name:'show_help', selector:{boolean:{}}}, {name:'show_support', selector:{boolean:{}}});
    const appearance = [
      {name:'appearance', selector:select(APPEARANCES)}, {name:'accent', selector:select(ACCENTS)},
      {name:'icon', selector:{icon:{}}}, {name:'name', selector:{text:{}}},
      {name:'show_icon', selector:{boolean:{}}}, {name:'show_name', selector:{boolean:{}}}, {name:'show_state', selector:{boolean:{}}},
    ];
    const interactions = [
      {name:'tap_target', selector:select(TAP_KINDS, action)},
      {name:'hold_action', selector:select(GESTURE_KINDS, action)},
      {name:'double_tap_action', selector:select(GESTURE_KINDS, action)},
    ];
    if (!kinds || kinds.includes('more-info')) interactions.push({name:'tap_entity', selector:{entity:{}}});
    if (!kinds || kinds.includes('navigate')) interactions.push({name:'navigation_path', selector:{navigation:{}}});
    return [
      {name:'variant', selector:select(s.variants)},
      {name:'content_group', type:'expandable', flatten:true, schema:content},
      {name:'appearance_group', type:'expandable', flatten:true, schema:appearance},
      {name:'interactions_group', type:'expandable', flatten:true, schema:interactions},
    ];
  }
  const fieldNames = schema => schema.flatMap(item => item.type === 'expandable' ? fieldNames(item.schema) : [item.name]);
  // HA getConfigForm() result (HA 2025.2+): {schema, computeLabel, assertConfig}.
  function configForm(spec = {}, options = {}) {
    const labels = editorLabels(options.language);
    return {schema:editorSchema(spec, options), computeLabel:item => labels[item.name] ?? item.name,
      assertConfig:config => { normalizeCardLayoutConfig(config, spec); }};
  }
  // Applies an ha-form value-changed value to the stored config and removes
  // every DB1 key that equals its default, so YAML stays minimal. Keys the
  // form does not own (type, tool options, unknown legacy keys) are kept.
  function mergeEditorValue(config = {}, value = {}, spec = {}) {
    const s = checkSpec(spec), out = {...config}, owned = fieldNames(editorSchema(spec));
    for (const key of owned) {
      if (own(value, key) && value[key] !== undefined && value[key] !== null && value[key] !== '') out[key] = copy(value[key]);
      else delete out[key];
    }
    for (const [key, item] of Object.entries(value)) if (!owned.includes(key) && item !== undefined) out[key] = copy(item);
    // A chosen size wins over legacy compact:true at render time, so compact is kept:
    // clearing the size brings the card back to its earlier layout. Only a pure
    // alias (variant compact on a tool without legacy compact rendering) is dropped.
    if (out.variant === 'compact' && !spec.legacyCompact) delete out.compact;
    for (const key of [...BOOLEANS, 'appearance', 'accent', 'tap_target', 'hold_action', 'double_tap_action']) if (own(out, key) && out[key] === s.defaults[key]) delete out[key];
    const kinds = ['tap_target', 'hold_action', 'double_tap_action'].map(k => typeof out[k] === 'string' ? out[k] : out[k]?.action ?? (k === 'tap_target' ? 'full' : 'none'));
    if (!kinds.includes('more-info')) delete out.tap_entity;
    if (!kinds.includes('navigate')) delete out.navigation_path;
    if (s.tabs.length) {
      const visible = Array.isArray(out.tabs) && out.tabs.length ? out.tabs : s.tabs;
      if (Array.isArray(out.tabs) && (!out.tabs.length || (out.tabs.length === s.tabs.length && out.tabs.every((id, n) => id === s.tabs[n])))) delete out.tabs;
      if (own(out, 'default_tab') && (out.default_tab === defaultTabFor(spec, visible) || !visible.includes(out.default_tab))) delete out.default_tab;
    }
    if (Array.isArray(out.quick_actions)) {
      const fallback = defaultQuickActions(s);
      if (out.quick_actions.length === fallback.length && out.quick_actions.every((id, n) => id === fallback[n])) delete out.quick_actions;
    }
    for (const key of Object.keys(spec.scope || {})) if (Array.isArray(out[key]) && !out[key].length) delete out[key];
    return out;
  }

  // ---- missing entities -----------------------------------------------------
  // Entities named in the card's own YAML: tap_entity and the entity of a
  // more-info tap, hold or double tap. Statistic ids and tool options are the
  // tool's business. Keys are config paths ('tap_entity', 'hold_action.entity').
  const ENTITY_REF_LABEL = {tap_entity:'tap_entity', 'tap_target.entity':'tap_target', 'hold_action.entity':'hold_action', 'double_tap_action.entity':'double_tap_action'};
  function entityRefs(raw) {
    const out = [], c = raw && typeof raw === 'object' ? raw : {};
    const add = (key, id) => { id = typeof id === 'string' ? id.trim() : ''; if (ENTITY_ID.test(id) && !out.some(ref => ref.id === id)) out.push({key, id}); };
    add('tap_entity', c.tap_entity);
    for (const key of ['tap_target', 'hold_action', 'double_tap_action']) if (c[key] && typeof c[key] === 'object' && !Array.isArray(c[key])) add(`${key}.entity`, c[key].entity);
    return out;
  }
  // Nothing is reported before Home Assistant has sent its states.
  function missingEntities(raw, hass) {
    const states = hass?.states;
    if (!states || typeof states !== 'object') return [];
    let loaded = false; for (const _ in states) { loaded = true; break; }
    return loaded ? entityRefs(raw).filter(ref => !own(states, ref.id)) : [];
  }
  // {short, line, long}: short heading, line for a button or tile, long text for
  // the tooltip, the spoken label, Compact's notice and the full card. Each id is
  // followed by the editor's label of its field in the user's language.
  function missingEntityNotice(missing, options = {}) {
    const list = Array.isArray(missing) ? missing.filter(ref => ref && typeof ref.id === 'string') : [];
    const i = String(options.language || 'en').startsWith('pl') ? 1 : 0, t = (en, pl) => i ? pl : en;
    const many = list.length > 1;
    const short = many ? t('Entities not found', 'Nie znaleziono encji') : t('Entity not found', 'Nie znaleziono encji');
    const line = many ? t('Missing entities', 'Brak encji') : t('Missing entity', 'Brak encji');
    const field = key => { const text = LABELS[ENTITY_REF_LABEL[key]]?.[i]; return text ? text.charAt(0).toLocaleLowerCase(i ? 'pl' : 'en') + text.slice(1) : ''; };
    const names = list.map(ref => field(ref.key) ? `${ref.id} (${field(ref.key)})` : ref.id).join(', ');
    const help = options.admin === true
      ? t('Edit this card and choose an existing entity in the visual editor, or correct the entity id in YAML.', 'Edytuj tę kartę i wybierz istniejącą encję w edytorze wizualnym albo popraw identyfikator encji w YAML.')
      : t('Ask an administrator to update this card.', 'Poproś administratora o aktualizację tej karty.');
    return {short, line, long:`${short}: ${names}. ${many ? t('They may have been renamed or removed.', 'Mogły zostać przemianowane lub usunięte.') : t('It may have been renamed or removed.', 'Mogła zostać przemianowana lub usunięta.')} ${help}`};
  }

  // ---- registration -------------------------------------------------------
  // A resource loaded twice (HACS + manual, two dashboards) must not throw.
  function registerCardOnce(win, tag, ctor, customCardEntry) {
    let defined = false, listed = false;
    if (!win.customElements.get(tag)) { win.customElements.define(tag, ctor); defined = true; }
    if (customCardEntry) {
      if (!Array.isArray(win.customCards)) win.customCards = [];
      if (!win.customCards.some(card => card && card.type === customCardEntry.type)) { win.customCards.push({...customCardEntry}); listed = true; }
    }
    return {defined, listed};
  }

  return {
    VERSION:LAYOUT_VERSION, VARIANTS, METRICS, BUTTON_METRICS:copy(BUTTON), GRID:copy(GRID), DIALOG_TAG, DIALOG_REVISION, layoutCss, tileCss:layoutCss,
    normalizeCardLayoutConfig, cardGridOptions, cardSize, estimateRows,
    tapAction, fireTapAction, bindCardActions, fullConfigFor, showTitle, displayNameFor, defineFullCardDialog, openFullCardDialog, tabbableElements, tabTrapTarget, returnTarget,
    appearanceVars, renderSummary, renderCardSummary, tileMarkup,
    editorSchema, editorLabels, configForm, mergeEditorValue, registerCardOnce,
    entityRefs, missingEntities, missingEntityNotice,
  };
}
// HA_CARD_LAYOUT_END
// HA_DASHBOARD_PLACEMENT_V53_START
// Native HA dialog-manager (frontend 20260826.7) owns this transient session.
// Its provideHass subscription supplies current identity after Lovelace replaces
// the initiating card. Neither an old card nor a cached hass authorizes Undo.
function createNativeDashboardPlacementV53(options) {
  const {host, getHass, getCardConfig, getSourceKey, createGuard} = options;
  let ancestor = host;
  while (ancestor && ancestor.localName !== 'home-assistant')
    ancestor = ancestor.parentElement || ancestor.getRootNode?.().host;
  if (!ancestor || typeof ancestor.provideHass !== 'function') return null;
  const doc = host.ownerDocument, win = doc.defaultView;
  const tag = 'ha-tools-dashboard-placement-dialog-v53';
  const copy = value => JSON.parse(JSON.stringify(value));
  const route = () => win.location.pathname + win.location.search + win.location.hash;
  if (!win.customElements.get(tag)) {
    win.customElements.define(tag, class extends win.HTMLElement {
      set hass(value) {
        this._hass = value;
        this._guard?.observe(value);
        if (this._request && !this._sourceCurrent()) this.closeDialog();
        this._controller?.update();
      }
      get hass() { return this._hass; }
      _sourceCurrent() {
        const request = this._request;
        if (!request || request.cancelled || route() !== request.route) return false;
        return request.transferred || request.sourceCurrent();
      }
      showDialog(request) {
        this.closeDialog();
        if (request.cancelled) return;
        this._request = request; request.owner = this;
        // HA calls showDialog before appending the native element.
        win.queueMicrotask(() => this._start());
      }
      connectedCallback() { this._start(); }
      disconnectedCallback() { this.closeDialog(); }
      _start() {
        const request = this._request;
        if (!request || this._guard || !this.isConnected) return;
        if (!this._sourceCurrent() || this._hass?.connection !== request.connection ||
            this._hass?.user?.id !== request.user) { this.closeDialog(); return; }
        const guard = createGuard({getHass:() => this._hass,
          getContext:() => ({card:request.card,route:route()}),browser:win});
        this._guard = guard; this._token = guard.snapshot();
        if (!guard.current(this._token,true)) { this.closeDialog(); return; }
        this._unsubscribe = guard.subscribe(() => this.closeDialog());
        this._routeChanged = () => { if (!this._sourceCurrent()) this.closeDialog(); };
        for (const event of ['location-changed','popstate','hashchange']) win.addEventListener(event,this._routeChanged);
        this._controller ||= createDashboardPlacementV53({host:this,nativeOwned:true,
          getHass:() => this._sourceCurrent() && this._guard?.current(this._token,true) ? this._hass : null,
          getCardConfig:() => this._request?.card,
          getSourceKey:() => this._token?.epoch,
          onClose:() => { if (this._request) this.closeDialog(); }});
        if (!this._controller.open()) this.closeDialog();
      }
      transfer(request) {
        // Only a transaction already sent by the user's Add/Undo may outlive
        // a real source disconnect. A preview or unrelated teardown closes.
        if (this._request !== request || request.cancelled || route() !== request.route ||
            !this.isConnected || !this._guard?.current(this._token,true)) return false;
        // The source is already disconnected when its lifecycle callback runs.
        // Validate the sent transaction using the live native owner, rather
        // than requiring that detached source to remain connected.
        request.transferred = true;
        if (!this._controller?.acceptsOwnRemount()) { request.transferred = false; return false; }
        request.sourceCurrent = null; // Release all references to the old source.
        return true;
      }
      closeDialog() {
        const request = this._request;
        if (!request) return true;
        this._request = null; request.cancelled = true; request.owner = null;
        request.sourceCurrent = null; request.card = null; request.connection = null; request.user = null;
        this._unsubscribe?.(); this._unsubscribe = null;
        for (const event of ['location-changed','popstate','hashchange']) win.removeEventListener(event,this._routeChanged);
        this._routeChanged = null;
        const guard = this._guard; this._guard = null; this._token = null;
        this._controller?.close(); // Retain the raw lane until actual settlement.
        guard?.dispose();
        this.dispatchEvent(new win.CustomEvent('dialog-closed',{detail:{dialog:tag},bubbles:true,composed:true}));
        return true;
      }
    });
  }
  let request = null;
  function close() {
    if (!request) return;
    request.cancelled = true;
    if (request.owner?._request === request) request.owner.closeDialog();
    request.sourceCurrent = null; request.card = null; request = null;
  }
  return {
    open() {
      if (request && !request.cancelled) return true;
      const hass = getHass();
      if (!hass || !host.isConnected) return false;
      const card = copy(getCardConfig());
      const known = ['custom:ha-energy-optimizer','custom:ha-energy-insights','custom:ha-energy-email'];
      if (!known.includes(card?.type) || !options.cardTypes.includes(card.type)) return false;
      const source = JSON.stringify(getSourceKey()), signature = JSON.stringify(card);
      const next = {card,route:route(),connection:hass.connection,user:hass.user.id,cancelled:false,transferred:false,owner:null,
        sourceCurrent:() => {
          const live = getHass();
          return host.isConnected && live?.connection === next.connection && live?.user?.id === next.user &&
            JSON.stringify(getCardConfig()) === signature && JSON.stringify(getSourceKey()) === source;
        }};
      request = next;
      host.dispatchEvent(new win.CustomEvent('show-dialog',{bubbles:true,composed:true,detail:{
        dialogTag:tag,dialogImport:() => Promise.resolve(),dialogParams:next,addHistory:false}}));
      return true;
    },
    close,destroy:close,
    update() {
      if (!request || request.cancelled) return;
      if (!request.transferred && !request.sourceCurrent()) close();
      else request.owner?._controller?.update();
    },
    sourceDisconnected() {
      if (request?.owner?.transfer(request)) return true;
      close(); return false;
    }
  };
}
// Lovelace save has no CAS: compare-before-save reduces, but cannot eliminate,
// the race with another editor between the final read and the native save.
function createDashboardPlacementV53({host, getHass, getCardConfig,
  cardTypes = ['custom:ha-energy-optimizer', 'custom:ha-energy-insights', 'custom:ha-energy-email'],
  getSourceKey = () => null, createGuard, nativeOwned = false, onClose = () => {}}) {
  if (!nativeOwned) {
    const native = createNativeDashboardPlacementV53({host,getHass,getCardConfig,getSourceKey,cardTypes,createGuard});
    if (native) return native;
  }
  const known = ['custom:ha-energy-optimizer', 'custom:ha-energy-insights', 'custom:ha-energy-email'];
  const allowed = known.filter(type => cardTypes.includes(type));
  const clone = value => JSON.parse(JSON.stringify(value));
  const key = value => JSON.stringify(value);
  const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const pathOK = path => path === null || typeof path === 'string' && /^[a-z0-9][a-z0-9_-]*$/.test(path);
  const titleId = 'ha-tools-placement-' + Math.random().toString(36).slice(2);
  let session = null, dialog = null, destroyed = false, running = false, queued = null, returnFocus = null;
  let cancelledWrite = false;
  const text = (en, pl) => String(getHass()?.locale?.language || getHass()?.language || 'en').startsWith('pl') ? pl : en;
  function identity() {
    const hass = getHass();
    if (!host.isConnected || hass?.connected === false || !hass?.connection || hass.connection.connected === false ||
        typeof hass.callWS !== 'function' || typeof hass.user?.id !== 'string' || !hass.user.id ||
        hass.user.is_admin !== true || hass.user.is_active === false) return null;
    const card = clone(getCardConfig());
    if (!object(card) || !allowed.includes(card.type)) return null;
    return {connection:hass.connection, user:hass.user.id, card, signature:key(card), source:key(getSourceKey())};
  }
  function current(s, intent = s?.intent) {
    if (!s || session !== s || destroyed || s.intent !== intent) return false;
    if (!dialog?.isConnected) { close(); return false; }
    let live;
    try { live = identity(); } catch (_) { live = null; }
    if (!live || live.connection !== s.connection || live.user !== s.user || live.signature !== s.signature || live.source !== s.source) {
      close(); // Purge private snapshots and detached previews on identity/source revocation.
      return false;
    }
    return true;
  }
  // Single raw operation lane, including reads. Replacement intent never starts
  // another operation while a previous promise is unsettled, even after close().
  function enqueue(task) { queued = task; pump(); }
  async function pump() {
    if (running || !queued || destroyed) return;
    const task = queued; queued = null; running = true; paint();
    try { await task(); } catch (_) { /* Tasks expose localized states, never raw backend/private errors. */ }
    finally { running = false; paint(); pump(); }
  }
  async function call(s, intent, type, extra = {}) {
    if (!current(s, intent)) throw Error('cancelled');
    const message = {type, ...extra};
    if (type !== 'lovelace/dashboards/list' && s.target !== null) message.url_path = s.target;
    // Native HA performs fresh require_admin authorization independently.
    let value;
    try { value = await getHass().callWS(message); }
    catch (error) {
      if (['unauthorized','not_allowed','forbidden'].includes(error?.code) && session === s) close();
      throw error;
    }
    if (!current(s, intent)) throw Error('cancelled');
    return value;
  }
  function read(s, intent) { return call(s, intent, 'lovelace/config', {force:true}); }
  function validateConfig(config) {
    if (!object(config) || !Array.isArray(config.views) && !object(config.strategy)) throw Error('invalid_config');
    return clone(config);
  }
  function destination(s) {
    const config = s.baseline, view = config?.views?.[s.view];
    if (!object(config) || config.strategy || !object(view) || view.strategy) return null;
    const type = view.type || (view.panel === true ? 'panel' : 'masonry');
    if (type === 'sections') {
      const section = view.sections?.[s.section];
      return object(section) && !section.strategy && section.type === 'grid' &&
        (section.cards === undefined || Array.isArray(section.cards)) ? ['views',s.view,'sections',s.section,'cards'] : null;
    }
    if (type !== 'masonry' && type !== 'panel' || view.cards !== undefined && !Array.isArray(view.cards)) return null;
    if (type === 'panel' && view.cards?.length) return null;
    return ['views',s.view,'cards'];
  }
  function candidate(s) {
    const path = destination(s);
    if (!path) throw Error('readonly');
    const result = clone(s.baseline);
    let parent = result;
    for (const segment of path.slice(0,-1)) parent = parent[segment];
    parent.cards = [...(parent.cards || []), clone(s.card)];
    return result;
  }
  function clearTarget(s) {
    s.baseline = null; s.tx = null; s.previewReady = false; s.blocked = false;
    s.view = 0; s.section = 0; s.status = 'select';
    dialog?.querySelector('[data-preview]')?.replaceChildren();
  }
  function selectDashboard(value) {
    const s = session;
    if (!current(s) || s.writing) return;
    s.intent++; clearTarget(s);
    const choice = s.dashboards[Number(value)];
    if (value === '' || !choice) { s.target = undefined; paint(); return; }
    s.target = choice.url_path;
    if (choice.mode !== 'storage') { s.status = 'readonly'; paint(); return; }
    const intent = s.intent; s.status = 'loading'; paint();
    enqueue(async () => {
      if (!current(s, intent)) return;
      try {
        const config = validateConfig(await read(s, intent));
        if (!current(s, intent)) return;
        s.baseline = config; s.status = 'ready'; chooseView(0);
      } catch (_) { if (current(s, intent)) { s.status = 'error'; paint(); } }
    });
  }
  function chooseView(value) {
    const s = session;
    if (!current(s) || s.writing || !s.baseline) return;
    s.intent++; s.view = Number(value); s.tx = null; s.blocked = false; s.status = 'ready';
    const sections = s.baseline.views?.[s.view]?.sections;
    s.section = Array.isArray(sections) ? sections.findIndex(section => section?.type === 'grid' && !section.strategy) : -1;
    preview(); paint();
  }
  function chooseSection(value) {
    const s = session;
    if (!current(s) || s.writing) return;
    s.intent++; s.section = Number(value); s.tx = null; s.blocked = false; s.status = 'ready'; preview(); paint();
  }
  function preview() {
    const s = session, area = dialog?.querySelector('[data-preview]');
    if (!current(s) || !area) return;
    area.replaceChildren(); s.previewReady = false;
    if (!destination(s)) { s.status = 'readonly'; return; }
    // The allowlist is intersected with our three concrete types. No user HTML,
    // YAML forms, guessed dialog imports, or arbitrary custom-element names.
    const name = s.card.type.slice(7);
    if (!host.ownerDocument.defaultView.customElements.get(name)) { s.status = 'previewerror'; return; }
    try {
      const card = host.ownerDocument.createElement(name);
      // Prevent interactions in the visual preview from invoking card actions.
      card.preview = true; card.inert = true; card.setAttribute('inert',''); card.setConfig(clone(s.card)); card.hass = getHass();
      area.append(card); s.previewReady = true;
    } catch (_) { area.replaceChildren(); s.status = 'previewerror'; }
  }
  async function confirm(s, intent) {
    const value = validateConfig(await read(s, intent));
    if (!current(s, intent)) return;
    const tx = s.tx;
    if (key(value) === key(tx.expected)) {
      s.baseline = clone(value); s.blocked = true;
      if (tx.undoing) { s.tx = null; s.status = 'undone'; }
      else { tx.confirmed = clone(value); s.status = 'confirmed'; }
    } else { s.status = 'unconfirmed'; s.blocked = true; }
  }
  function write(undoing) {
    const s = session;
    if (!current(s) || running || s.writing || !s.baseline || s.target === undefined) return;
    if (undoing ? !s.tx?.confirmed : s.blocked || !s.previewReady || !destination(s)) return;
    const intent = s.intent, expectedCurrent = clone(undoing ? s.tx.confirmed : s.baseline);
    const expected = clone(undoing ? s.tx.before : candidate(s));
    const before = clone(undoing ? s.tx.before : s.baseline);
    s.writing = true; s.status = 'saving'; paint();
    enqueue(async () => {
      try {
        const latest = validateConfig(await read(s, intent));
        if (!current(s, intent)) return;
        if (key(latest) !== key(expectedCurrent)) { s.blocked = true; s.tx = null; s.status = 'conflict'; return; }
        // Private backup is detached and bound to this session's user,
        // connection and target. No persistent storage or exports.
        s.tx = {before, expected, confirmed:null, undoing}; s.blocked = true;
        // Deliberate compare-before-save, NOT atomic compare-and-swap.
        // Call exactly once, even if the response is lost or rejected.
        try { await call(s, intent, 'lovelace/config/save', {config:clone(expected)}); }
        catch (_) { if (!current(s, intent)) return; }
        if (!current(s, intent)) return;
        s.status = 'unconfirmed';
        await confirm(s, intent); // Reconcile an uncertain ACK using a read only.
      } catch (_) { if (current(s, intent)) { s.blocked = true; s.status = s.tx ? 'unconfirmed' : 'error'; } }
      finally { if (current(s, intent)) { s.writing = false; paint(); } }
    });
  }
  function reconcile() {
    const s = session;
    if (!current(s) || running || s.writing || !s.tx || s.tx.confirmed) return;
    const intent = s.intent; s.status = 'loading';
    enqueue(async () => {
      try { await confirm(s, intent); }
      catch (_) { if (current(s, intent)) s.status = 'unconfirmed'; }
    });
  }
  const messages = {
    select: ['Choose an existing dashboard.', 'Wybierz istniejący dashboard.'],
    loading: ['Loading…', 'Wczytywanie…'],
    ready: ['Preview only. Add saves this card to the selected place.', 'To podgląd. Dodaj zapisze kartę w wybranym miejscu.'],
    saving: ['Saving once and checking the result…', 'Jednorazowy zapis i sprawdzanie wyniku…'],
    confirmed: ['Save confirmed. Undo is available while nobody changes this dashboard.', 'Zapis potwierdzony. Cofnij jest dostępne, dopóki nikt nie zmieni tego dashboardu.'],
    undone: ['Original configuration restored and confirmed.', 'Przywrócenie pierwotnej konfiguracji potwierdzone.'],
    conflict: ['Dashboard changed. Nothing was overwritten. Reopen to review the current version.', 'Dashboard zmienił się. Niczego nie nadpisano. Otwórz ponownie, aby sprawdzić bieżącą wersję.'],
    unconfirmed: ['Save unconfirmed. Do not repeat Add. Check the result using read only.', 'Zapis niepotwierdzony. Nie powtarzaj Dodaj. Sprawdź wynik przez sam odczyt.'],
    error: ['Cannot load or compare the dashboard. Reopen to review it.', 'Nie można wczytać lub porównać dashboardu. Otwórz ponownie, aby go sprawdzić.'],
    readonly: ['Read-only here: YAML, strategy, occupied Panel or unsupported layout. Use the native HA editor.', 'Tutaj tylko odczyt: YAML, strategia, zajęty Panel lub nieobsługiwany układ. Użyj natywnego edytora HA.'],
    previewerror: ['Card preview unavailable. Add is disabled.', 'Podgląd karty jest niedostępny. Dodaj jest wyłączone.']
  };
  function options(select, choices, value) {
    // Preserve focused native select nodes and avoid rebuilding their options on busy changes.
    const signature = key(choices);
    if (select._choices !== signature) {
      select.replaceChildren();
      for (const [id, label] of choices) {
        const option = host.ownerDocument.createElement('option'); option.value = id; option.textContent = label; select.append(option);
      }
      select._choices = signature;
    }
    select.value = String(value);
  }
  function paint() {
    const s = session;
    if (!s || !dialog || !current(s)) return;
    const q = selector => dialog.querySelector(selector);
    q('h2').textContent = text('Add to dashboard', 'Dodaj do dashboardu');
    q('[data-label-dashboard]').textContent = text('Dashboard', 'Dashboard');
    q('[data-label-view]').textContent = text('View', 'Widok'); q('[data-label-section]').textContent = text('Section', 'Sekcja');
    q('[data-preview-label]').textContent = text('Card preview (destination layout may resize it)', 'Podgląd karty (układ miejsca docelowego może zmienić rozmiar)');
    q('[data-limit]').textContent = (cancelledWrite ? text('A previous save was cancelled while pending and may have completed. Inspect the dashboard in HA before another Add. ', 'Poprzedni zapis anulowano w trakcie i mógł się zakończyć. Przed kolejnym Dodaj sprawdź dashboard w HA. ') : '') + text('You can undo this addition until this window closes.', 'Możesz cofnąć dodanie karty do zamknięcia tego okna.');
    q('[role=status]').textContent = text(...messages[s.status]);
    const selected = s.dashboards.findIndex(d => d.url_path === s.target);
    options(q('[data-dashboard]'), [['',text('Choose…','Wybierz…')],...s.dashboards.map((d,i)=>[String(i),d.title])], selected < 0 ? '' : selected);
    options(q('[data-view]'), (s.baseline?.views || []).map((v,i)=>[String(i),v.title || v.path || text(`View ${i+1}`,`Widok ${i+1}`)]), s.view);
    const sections = s.baseline?.views?.[s.view]?.sections;
    options(q('[data-section]'), Array.isArray(sections) ? sections.flatMap((v,i)=>v?.type === 'grid' && !v.strategy ? [[String(i),v.title || text(`Section ${i+1}`,`Sekcja ${i+1}`)]] : []) : [], s.section);
    q('[data-section-label]').hidden = !Array.isArray(sections);
    q('[data-dashboard]').disabled = s.writing || !s.dashboards.length;
    q('[data-view]').disabled = s.writing || !s.baseline;
    q('[data-section]').disabled = s.writing || !s.baseline;
    q('[data-add]').textContent = text('Add','Dodaj');
    q('[data-add]').disabled = running || s.writing || s.blocked || !s.previewReady || !destination(s);
    q('[data-undo]').textContent = text('Undo','Cofnij'); q('[data-undo]').disabled = running || s.writing || !s.tx?.confirmed;
    q('[data-reconcile]').textContent = text('Check result (read only)','Sprawdź wynik (tylko odczyt)');
    q('[data-reconcile]').hidden = !s.tx || !!s.tx.confirmed; q('[data-reconcile]').disabled = running || s.writing;
    q('[data-cancel]').textContent = text('Cancel','Anuluj');
    const native = q('[data-native]'); native.textContent = text('Open dashboard in Home Assistant','Otwórz dashboard w Home Assistant');
    native.hidden = s.target === undefined;
    native.setAttribute('href', s.target === undefined ? '/lovelace' : `/${s.target || 'lovelace'}`);
  }
  function mount() {
    dialog = host.ownerDocument.createElement('dialog');
    dialog.setAttribute('data-ha-tools-placement','');
    dialog.setAttribute('aria-labelledby',titleId);
    dialog.setAttribute('aria-describedby',titleId+'-limit');
    dialog.innerHTML = `<style>
dialog[data-ha-tools-placement]{box-sizing:border-box;width:min(640px,calc(100vw - 24px));max-height:calc(100dvh - 32px);overflow:auto;padding:20px;border:1px solid var(--divider-color,#888);border-radius:var(--ha-card-border-radius,12px);background:var(--card-background-color,#fff);color:var(--primary-text-color,#202124);font:14px/1.5 var(--paper-font-body1_-_font-family,system-ui)}dialog[data-ha-tools-placement]::backdrop{background:rgba(0,0,0,.45)}dialog[data-ha-tools-placement] h2{font-size:20px;margin:0 0 16px}dialog[data-ha-tools-placement] label{display:block;margin:12px 0}dialog[data-ha-tools-placement] select,dialog[data-ha-tools-placement] button,dialog[data-ha-tools-placement] a{box-sizing:border-box;min-height:44px;font:inherit}dialog[data-ha-tools-placement] select{width:100%;padding:8px;background:var(--secondary-background-color,#eee);color:inherit;border:1px solid var(--divider-color,#888);border-radius:8px}dialog[data-ha-tools-placement] button{padding:10px 16px;background:var(--secondary-background-color,#eee);color:inherit;border:1px solid var(--divider-color,#888);border-radius:8px;cursor:pointer}dialog[data-ha-tools-placement] button:disabled{opacity:.55;cursor:default}dialog[data-ha-tools-placement] [data-add]{background:var(--primary-color,#1565c0);color:var(--text-primary-color,#fff)}dialog[data-ha-tools-placement] button:focus-visible,dialog[data-ha-tools-placement] select:focus-visible,dialog[data-ha-tools-placement] a:focus-visible{outline:3px solid var(--primary-color,#1565c0);outline-offset:2px}dialog[data-ha-tools-placement] [data-actions]{display:flex;gap:8px;flex-wrap:wrap}dialog[data-ha-tools-placement] [data-preview]{max-width:100%;overflow:hidden}dialog[data-ha-tools-placement] [data-meta]{font-size:12px;color:var(--secondary-text-color,#555)}dialog[data-ha-tools-placement] a{display:inline-flex;align-items:center;color:var(--primary-color,#1565c0)}dialog[data-ha-tools-placement] [hidden]{display:none!important}
      </style><h2 id="${titleId}"></h2>
      <label><span data-label-dashboard></span><select data-dashboard></select></label>
      <label><span data-label-view></span><select data-view></select></label>
      <label data-section-label hidden><span data-label-section></span><select data-section></select></label>
      <p data-preview-label></p><div data-preview></div><p role="status" aria-live="polite"></p>
      <p data-meta data-limit id="${titleId}-limit"></p><a data-native hidden></a>
      <div data-actions><button type="button" data-add></button><button type="button" data-undo></button><button type="button" data-reconcile hidden></button><button type="button" data-cancel></button></div>`;
    dialog.querySelector('[data-dashboard]').addEventListener('change', e => selectDashboard(e.target.value));
    dialog.querySelector('[data-view]').addEventListener('change', e => chooseView(e.target.value));
    dialog.querySelector('[data-section]').addEventListener('change', e => chooseSection(e.target.value));
    dialog.querySelector('[data-add]').addEventListener('click', () => write(false));
    dialog.querySelector('[data-undo]').addEventListener('click', () => write(true));
    dialog.querySelector('[data-reconcile]').addEventListener('click', reconcile);
    dialog.querySelector('[data-cancel]').addEventListener('click', close);
    dialog.addEventListener('cancel', e => {e.preventDefault(); close();});
    dialog.addEventListener('close', () => { if (dialog && !dialog.open) close(); });
    host.append(dialog);
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.open = true;
  }
  function open() {
    if (destroyed) return false;
    if (session && current(session)) { dialog.querySelector('[data-dashboard]').focus(); return true; }
    let token;
    try { token = identity(); } catch (_) { return false; }
    if (!token) return false;
    returnFocus = host.ownerDocument.activeElement;
    while (returnFocus?.shadowRoot?.activeElement) returnFocus = returnFocus.shadowRoot.activeElement;
    const s = {...token,intent:0,dashboards:[],target:undefined,baseline:null,tx:null,view:0,section:0,writing:false,blocked:false,previewReady:false,status:'loading'};
    session = s; mount(); paint();
    dialog.querySelector('[data-cancel]').focus();
    enqueue(async () => {
      if (!current(s)) return;
      const intent = s.intent;
      try {
        const result = await call(s, intent, 'lovelace/dashboards/list');
        if (!current(s, intent)) return;
        if (!Array.isArray(result)) throw Error('invalid_dashboards');
        const mode = getHass()?.panels?.lovelace?.config?.mode;
        const list = mode === 'storage' || mode === 'yaml' ? [{url_path:null,title:text('Default dashboard','Domyślny dashboard'),mode}] : [];
        for (const d of result) if (object(d) && typeof d.url_path === 'string' && pathOK(d.url_path) && !list.some(v=>v.url_path===d.url_path)) {
          list.push({url_path:d.url_path,title:typeof d.title === 'string' ? d.title : d.url_path,mode:d.mode});
        }
        s.dashboards = list; s.status = list.length ? 'select' : 'readonly';
      } catch (_) { if (current(s, intent)) s.status = 'error'; }
    });
    return true;
  }
  function close() {
    const old = session; session = null; queued = null;
    // In-flight promise cannot be cancelled at HA. The lane remains occupied
    // until it settles; its continuation cannot render, read or write again.
    if (old) { if (old.writing && old.tx) cancelledWrite = true; old.intent++; old.baseline = null; old.tx = null; old.card = null; old.dashboards = []; }
    const node = dialog; dialog = null; node?.remove();
    if (returnFocus?.isConnected) returnFocus.focus({preventScroll:true});
    returnFocus = null;
    if (old) onClose();
  }
  function update() {
    if (!session || !current(session)) return;
    const card = dialog.querySelector('[data-preview]')?.firstElementChild;
    if (card) card.hass = getHass();
    paint();
  }
  function destroy() { close(); destroyed = true; }
  return {open,close,destroy,update,acceptsOwnRemount:() => !!session?.tx && current(session)};
}
// HA_DASHBOARD_PLACEMENT_V53_END
// HA_ENERGY_CARD_OPTIONS_V5_START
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
// HA_ENERGY_CARD_OPTIONS_V5_END
createEnergyCardOptionsV5({ Card: HAEnergyEmail, Editor: HaEnergyEmailEditor, name: "ha-energy-email", title: "Energy Email Reports", tabs: ["overview", "schedule", "preview", "send", "config", "history"], labels: [["Overview", "Schedule", "Preview", "Send now", "Config", "History"], ["Przegląd", "Harmonogram", "Podgląd", "Wyślij teraz", "Ustawienia", "Historia"]] });
installEnergyBuild1HostV53({Card:HAEnergyEmail,name:"ha-energy-email",format:createFormatUi});
// Custom elements capture lifecycle callbacks when registered. Install options first.
  // Guarded registration from the shared layout module: a second resource never throws.
  const registry = createCardLayoutV1();
  registry.registerCardOnce(window, 'ha-energy-email', HAEnergyEmail, { type: 'ha-energy-email', name: 'Energy Email Reports', description: 'Energy report previews, schedules and sending through HA Tools Email', preview: true });
  // Energy Optimizer is the canonical owner of ha-energy-email. The alias below is always
  // free, so the HA Tools Email & Reports compatibility shim can delegate to this card
  // whichever bundle Home Assistant happens to load first.
  registry.registerCardOnce(window, 'ha-energy-optimizer-email', class extends HAEnergyEmail {}, null);
  registry.registerCardOnce(window, 'ha-energy-email-editor', HaEnergyEmailEditor, null);
})();

