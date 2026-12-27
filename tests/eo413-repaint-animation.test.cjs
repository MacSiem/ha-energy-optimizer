'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {frozenWindow, readyHass} = require('./helpers/no-variant-render.cjs');

test('power refresh keeps the current tab steady while navigation may animate', async () => {
  const {dom,w} = frozenWindow(fs.readFileSync(path.join(__dirname,'../ha-energy-optimizer.js'),'utf8'));
  try {
    const {hass} = readyHass({legacy:true});
    const power = {entity_id:'sensor.synthetic_power',state:'440',attributes:{unit_of_measurement:'W'}};
    hass.states[power.entity_id] = power;
    const card = w.document.createElement('ha-energy-optimizer');
    card.setConfig({type:'custom:ha-energy-optimizer',power_entity:power.entity_id});
    w.document.body.append(card); card.hass=hass;
    await new Promise(resolve=>setTimeout(resolve,100));
    card._updateEnergyData = () => {};
    card._hasRealData = true;
    card._comparisonData = {thisWeek:null,lastWeek:null};
    card._render();
    const before = card.shadowRoot.querySelector('.tab-content.active');
    assert.ok(before, 'active dashboard');
    card._lastRenderTime = 1;
    card.hass={...hass,states:{...hass.states,[power.entity_id]:{...power,state:'1580'}}};
    const after = card.shadowRoot.querySelector('.tab-content.active');
    assert.notEqual(after,before,'power update repaints');
    assert.equal(after.style.animation,'none','repaint must not restart fade-in');
    const button = card.shadowRoot.querySelector('.tab-button[data-tab="patterns"]');
    assert.ok(button); button.click();
    assert.equal(card.shadowRoot.querySelector('.tab-content.active').style.animation,'','user navigation retains animation');
    card._render();
    const during = card.shadowRoot.querySelector('.tab-content.active');
    assert.equal(during.style.animation, '', 'repaint during navigation retains its fade');
    assert.match(during.style.animationDelay, /^-?\d+ms$/, 'fade continues at the elapsed time');
    delete w.matchMedia;
    assert.doesNotThrow(() => card._render(), 'refresh works when matchMedia is unavailable');
    card._tabNavigationAt = w.Date.now() - 301;
    card._render();
    assert.equal(card.shadowRoot.querySelector('.tab-content.active').style.animation, 'none', 'later refresh remains steady');
    card.remove();
  } finally { dom.window.close(); }
});
