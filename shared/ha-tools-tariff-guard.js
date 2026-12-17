'use strict';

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
if (typeof module !== 'undefined' && module.exports) module.exports = { createTariffGuardV3 };
