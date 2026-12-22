// Pure ES-module factory. Vendor this function inside each consumer's own IIFE.
// Neither the controller nor renderer sends, saves, retries, or reads on open.
export function createHaToolsEmailHistory({ escape = value => String(value == null ? '' : value).replace(/[&<>"']/g,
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
