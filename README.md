# ⚡ Energy Optimizer

![Energy Optimizer — measured energy and tariff costs](banner.png)


<!-- marketing-gallery -->
<p align="center">
  <a href="docs/screenshots/marketing/showcase-01.jpg"><img src="docs/screenshots/marketing/showcase-01-800.jpg" alt="Today, hour by hour" width="400"></a>
  <a href="docs/screenshots/marketing/showcase-02.jpg"><img src="docs/screenshots/marketing/showcase-02-800.jpg" alt="Which device uses what" width="400"></a><br>
  <a href="docs/screenshots/marketing/showcase-03.jpg"><img src="docs/screenshots/marketing/showcase-03-800.jpg" alt="Energy cost components and fixed charges" width="400"></a>
  <a href="docs/screenshots/marketing/showcase-04.jpg"><img src="docs/screenshots/marketing/showcase-04-800.jpg" alt="The month so far" width="400"></a>
</p>
<!-- /marketing-gallery -->

Energy usage analysis for Home Assistant using sources configured in the Energy Dashboard. The cards display available readings, interactive charts with matching data views, and costs supplied by the integration. Device readings remain visible when a grid meter is unavailable.

[![Version](https://img.shields.io/github/v/release/MacSiem/ha-energy-optimizer)](https://github.com/MacSiem/ha-energy-optimizer/releases) [![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

Part of the [HA Tools](https://github.com/MacSiem/ha-tools-panel) collection for Home Assistant.

## Start here

1. Select your grid-import meters in Home Assistant’s **Energy Dashboard**. Install and add **HA Tools Email 2.4+**, then add an Energy card from the dashboard’s **Add card** picker. The default Compact view needs no card YAML; open it to reach the full view. A mail server is optional.
2. The full view has **Overview / Breakdown / Costs / Reports**. Choose **Day / Week / Month / Year** and use the period arrows for history. All three cards read the same server model. **More sections** retains the supported advanced views and configuration.
3. If HA Energy already records grid-import costs, the report keeps that recorded amount and its coverage. To calculate tariff components, an administrator can review a tariff under **Costs**. Missing values stay unknown. **Data** keeps the original precision and measurement bounds.
4. In **Reports**, choose **Load preview** to read the report inside HA. **Phone / Desktop** and **Light / Dark** change the preview locally. No email account or recipient is required to read it.
5. A new report defaults to **HA notification**. Review the target and explicitly confirm a manual action or save a schedule. To send email, first set up your mail server under **Settings → Devices & services → HA Tools Email → Configure**, then choose the email channel. Reading a report never sends it or enables a schedule. Home Assistant acceptance does not prove phone or inbox delivery; an unconfirmed handoff is never automatically repeated.

With **HA Tools Email 2.4.2+**, **Known source readings** also includes valid readings from hours where another configured meter is missing. Hatched bars and the matching Data column identify those incomplete readings. The household balance remains scoped to intervals with readings from every source; missing measurements are never replaced by zero. Older backends scope tariff costs to those complete intervals. A single-price-zone tariff uses the normal consumption color and does not claim a cheap-zone share.

The current views share server-owned calendar measurements, tariff versions and cost calculations. When a source is missing, the main tiles and chart show the known source subtotal, while the notice names missing sources and intervals and reports complete hours. Missing device readings are shown separately when they are not already listed as missing sources, and do not invalidate a complete grid balance. The known-reading cost appears only when the backend can price all available readings; it excludes fixed charges and is not a complete household bill. All-day tariffs are labelled in Polish and English, and known combined rates stay visible when the component breakdown is unavailable. Breakdown separates measured devices, rooms and unmeasured energy; household fixed fees stay separate from group usage. A partial import and independently measured device cost do not establish the cost of their residual. Supported older analysis and mail-preview views are documented below with their own period and access rules.

With the updated report model, consumption, tariff-zone amounts and usage costs use available source readings. Missing readings are not estimated; a complete household balance, its unmeasured remainder and shares require complete coverage. Comparisons and previous-period chart lines use the sources and hours available in both periods, and the card labels that scope. The preceding release’s model remains supported. For solar or battery installations, device costs are estimates using the grid purchase price **excluding solar and battery use**; they are not the actual cost after self-consumption.

Dates follow your HA profile’s display settings and your device timezone by default. **Time zone → Server** explicitly selects the HA zone. **Time format → System** and **Date format → Use system locale** use your device preferences. Changing presentation leaves measurement periods, tariff clocks and costs unchanged.

On phones, consumption and cost are the primary readings; tariff share and peak time remain in a compact secondary row. Swipe the tab row or use the keyboard to reach every section. Very narrow cards provide a named view selector. The supported advanced views retain their help and optional power-sensor controls.

The sections below also describe supported older integration APIs. Only an explicit unsupported-command response activates the compatible view based on Home Assistant statistics; access or network errors do not silently switch to another data source. Legacy rolling windows and mail previews retain their documented limits.

## How it works

1. Current schema-2 views request shared analysis from HA Tools Email. Its server reads Energy Dashboard preferences, checks the statistics' units and types and uses measured hourly changes. Older compatible backends use the Home Assistant statistics directly in the cards, as documented. Solar production, grid export, power sensors in watts and unrelated statistics do not become grid-import totals.
2. Complete usage totals require every configured source and completed hourly bucket in the selected window. Insights and the Email overview retain available measured rows and clearly label partial coverage; recorded subsets never become complete totals or prices. Missing or invalid measurements remain gaps. No demo numbers are shown.
3. Costs require **HA Tools Email 2.4.0+**. A configured tariff uses the shared tariff engine over measured hourly import, with its own currency, clock and gross/net basis. Without a tariff book, recorded grid-import costs from HA Energy appear as **Cost recorded in HA**, in the recorded currency. A complete amount requires every source-hour; available subsets stay partial. Its breakdown, fixed fees and gross/net basis remain unknown. Configured current prices are labelled **now** and never reprice history. Energy, variable charges and fixed monthly charges remain separate; the result is not a complete utility bill.
4. Live power is shown only if you set `power_entity`; the card does not sum overlapping power sensors.
5. Chart.js is bundled in the single HACS JavaScript file. There is no CDN request or extra Lovelace resource.

An interrupted first load resumes in the current online Home Assistant context after the old read settles; it does not need a period click or another state update. The overview distinguishes sources with available measurements from all configured sources. A source with unsupported energy metadata remains part of incomplete coverage.

### Reading periods, tariff colors and live power

Chart dates, tooltips and period summaries use your Home Assistant language and your device’s time zone by default. In your Home Assistant profile, **Time zone** can select the server’s zone instead, and **Time format** selects 12- or 24-hour clocks. Choose **Date format → Use system locale** to use your device’s date language in axes, point tooltips and Data even when the Home Assistant interface uses another language. Short hourly windows use compact 24-hour axis marks every three hours in the selected display zone (00, 03, 06…), while point details retain your date and clock preferences. Repeated daylight-saving hours show their UTC offset so you can tell them apart. Changing these display settings keeps the same measurements and prices. Open **Source and time details** for the measurement calendar, exact UTC bounds and source information. Optimizer and Insights count measured completed intervals shared by every source; Email counts **source-hours** separately for each configured source. These units and rolling windows are not interchangeable. Partial coverage and unavailable costs remain visible.

Point summaries use readable numbers. Expand **Source and time details** for exact recorded values, source IDs and UTC intervals. **Data** retains the original measurements.

Dashboard colors come from the confirmed tariff for each complete measurement interval, with matching labels in **Data** and a visible legend. A midday tariff valley is shown at its actual hours. An interval spanning different rates stays unavailable; multiple zones with the same rate are explicitly labeled. Without a confirmed tariff, bars use one neutral color. **Highest consumption** identifies a measured consumption interval, independently of tariff peak hours.

When live power has no selected sensor, **Choose sensor** lists existing power sensors in W or kW and shows the `power_entity` setting. Edit the card and choose the sensor under **Live power sensor** in the visual editor (or add `power_entity` in the code editor), then save. The guide itself does not save card YAML or modify helpers. An unavailable configured sensor is labeled separately; a real zero stays zero.

Insights and [Smart Reports](https://github.com/MacSiem/ha-smart-reports#readme) retain separate views of the same Energy Dashboard grid-import sources. Compare matching time bounds, tariff and source coverage before comparing totals. Neither view replaces the other.

### One repo, three cards

Since v3.3.0 this single file/repo bundles three custom elements — install
once, use any of them:

| Card type | What it adds |
|---|---|
| `custom:ha-energy-optimizer` | Dashboard with hourly Chart/Data, measured Patterns by day/hour, tariff-zone costs and consecutive-week totals. |
| `custom:ha-energy-insights` | Overview, Daily / Weekly / Monthly Chart/Data and Tips. Device measurements configured in Energy Dashboard are read only on request; parent/submeter relationships and partial coverage stay visible, and device rows are never added to the grid-import total. |
| `custom:ha-energy-email` | Shared calendar analysis and in-HA reports with HA Tools Email 2.4+. Older APIs retain the 24h / 7d / 30d overview and report preview. Sending requires the saved execution permission; a mail server set up in HA Tools Email is required only for the email channel. With **HA Tools Email 2.3.1+**, actual emails retain available measurements and show incomplete coverage; a partial report does not claim a complete total or cost. Actual HTML mail previews and explicit manual calendar sends require **HA Tools Email 2.3.0+**; summary/rolling compatibility supports **2.1.2+**, and calendar schedules and shared tariffs require **2.2.0+**. Legacy direct sending also validates hourly coverage. Local schedule settings are retained but do not run a server schedule. HA Tools Email & Reports 4.5.0+ forwards to this maintained card. |

### Button, tile, compact and full views

New cards from Home Assistant’s picker start in **Compact** without extra fields. Choose **Button**, **Tile**, **Compact** or **Full** in the visual editor. Existing cards without a variant keep their full view.

The **button** is one row: icon, name and one line. Energy Optimizer and Energy Insights show today's energy and cost, the tariff zone and when the next cheap period starts (the Optimizer adds live power when `power_entity` is set); an expensive zone turns the row amber. Energy Email shows the next energy report and the last result. Tapping opens the full card in a window over the dashboard. Household members without administrator rights read the button from the HA Tools Email energy entities.

```yaml
# Half-width button next to another card
type: custom:ha-energy-insights
variant: button
grid_options:
  columns: 6
  rows: 1
```

```yaml
# Full-width pill with a custom name and a hold action
type: custom:ha-energy-optimizer
variant: button
name: Prąd
appearance: pill
hold_action: more-info
tap_entity: sensor.grid_power
grid_options:
  columns: 12
  rows: 1
```

```yaml
# Tile in a 3-column slot, no background
type: custom:ha-energy-email
variant: tile
appearance: flat
grid_options:
  columns: 3
```

The **tile** is drawn like the button and Bubble Card's button: a 42 px icon circle in the state colour, the name and one state line, with the theme's button shadow and the dashboard font. Energy Optimizer and Energy Insights show the tariff zone and when the next cheap period starts (for example “Cheap · Cheap from 22:00”); Energy Email shows the next report. In a narrow column the tile shows only the main value, never cut; the full line, with the complete date, stays in the tooltip and the spoken label. Compact shows measured energy today, usage cost, a like-for-like comparison and the day’s tariff zones. Future or unconfirmed intervals stay neutral. Fixed household fees remain separate from usage cost. Energy Email’s compact view instead shows the confirmed schedule and attempt status; unknown history stays unknown.

A tap on the button or tile, or **Open** on a compact card, opens the full card in a window over the dashboard. The window is titled with the card's `name`, then its `title`; inside it the card shows its title only once. Esc, the browser Back button or **Close** closes it and returns focus to the card. The section and period chosen in the window carry back to the small card. Household members read the tariff as text there; tariff editing and the Energy dashboard configuration appear only for accounts that may use them. From a full card, **Add to dashboard** lets you choose a destination, review a preview and confirm the write. **Undo** restores the saved dashboard only while no later change would be overwritten. YAML dashboards offer a copy action.

### What is automatic vs. manual

| Automatic | Manual |
|---|---|
| Grid import discovery from Energy Dashboard | Configure a grid import source in Energy Dashboard |
| Measured hourly charts when Home Assistant has statistics for them | Review a shared tariff in Settings, or provide an explicit `tariff_profile` / legacy card rate |
| Home Assistant theme and device date/time preferences | Set `power_entity` for live power; add Insights or Email cards if wanted |
| Bundled charts | Install HA Tools Email 2.4.0+ for prices; set up a mail server only when sending mail |

### Older compatibility windows and first run

The rolling-window descriptions in this section apply to the compatible older API path. Current schema-2 views use the selected server calendar day, week, month or year and display their actual bounds.

Optimizer and Insights “Today” cover completed hourly buckets since local midnight in the Home Assistant timezone. Repeated DST hours keep separate absolute identities and UTC offsets; a skipped or future hour is not a measured zero. Completed days may have 23 or 25 hours. Weekly comparisons use consecutive 168-hour windows; monthly and email views use the last 720 hours. Email daily reports use the last 24 completed hours. The displayed start/end timestamps identify the window, so Today and a daily email can legitimately differ.

Accepted measurements are cleared when the HA connection, user or measurement timezone changes, and when the card loses its HA context. A new context cannot display the preceding session’s cached grid or email totals while its own measurements are pending. Language and theme changes retain the current measurements.

If local midnight falls inside an hourly Home Assistant statistic (for example in a half-hour or quarter-hour timezone), the complete Today total and cost stay unavailable. The measured subset, timezone and exact interval remain visible; original hourly measurements are retained in Chart/Data without dividing a bucket. Rolling 24h / 168h / 720h reports keep their exact completed-hour windows.

The Email overview keeps valid sources when another source is missing or has incomplete history. Each row shows measured hours, while the recorded subtotal describes only those measurements. A failed refresh hides the older ranking instead of presenting stale values as the current period. A fully measured zero remains zero; an unknown tariff still leaves its price unavailable.

Wh, kWh and MWh are normalized to kWh. Unsupported units remain unavailable in all three cards. Missing sources, hours, duplicate timestamps, negative changes and unsupported metadata cannot produce a complete total. Future hours remain blank. Cost requires a configured tariff; there is no assumed electricity price.

Opening Energy Email only reads data and existing settings. It never creates helpers or automations. Explicit administrator saves use existing input_text helpers when available and browser storage otherwise. Ordinary users can read energy data; email configuration, scheduling and sending are reserved for administrators. With HA Tools Email 2.2.0+, all three cards can read the same server tariff. Administrator saves require confirmed backend readback; household users may read the profile. Card YAML tariffs remain compatibility inputs and are priced by the same backend; without its pricing API, usage remains visible and costs show N/A. A shared tariff that cannot be confirmed withholds costs rather than substituting another price.

When another card changes the shared tariff, confirmed prices refresh automatically. Your unsaved draft stays intact. **Load** refreshes the stored version used to reconcile your draft; **Cancel** discards the unsaved edits. Saving a draft based on an older version reports a revision conflict instead of replacing the newer tariff.

### Measured charts and Custom tariffs

Optimizer Dashboard and Patterns, and Insights Daily / Weekly / Monthly, provide **Chart / Data** views of the same measured intervals. Units, source, timezone, coverage and missing values stay explicit. Use the point selector with arrows, Home or End for exact values without a pointer. Changing presentation does not fetch another set of data. Patterns includes a day/hour selector and weekday averages from complete local days; partial days remain partial. Insights paginates long data and device lists, with search and visible parent/submeter relationships.

The Custom tariff supports a currency, IANA timezone or an explicitly configured fixed meter clock, gross/net basis, multiple zones and minute/overnight intervals. Rules may select weekdays, seasons and dated exceptions; no country-specific weekend or holiday is assumed. An hourly measurement crossing different prices is unavailable instead of being divided by a guessed load shape. Energy cost and variable per-kWh charges are calculated separately; a fixed monthly charge is shown separately and never spread over the hourly chart. A missing variable charge does not turn into a zero charge.

### Card options and compact view

Use Home Assistant's visual card editor for these settings; YAML remains supported. Unknown card keys are retained.

Use Left / Right to move between visible tabs, or Home / End for the first / last tab. The active tab stays in view and keeps keyboard focus when the card redraws. Hidden and disabled tabs are skipped; a narrow native picker retains its normal keyboard behavior.

| Option | Behavior |
|---|---|
| `title` | Card heading. |
| `default_tab` | Initial visible tab; defaults to the first visible tab. |
| `tabs` | Nonempty list of visible tab IDs; the default must stay visible. |
| `variant` | `button`, `tile`, `compact` or `full`. New cards start compact. Button and tile are one row; compact adds a short summary. All three open the full card in a window over the dashboard and return keyboard focus when it closes. Existing cards without this option keep their previous layout. |
| `appearance` | Button, tile and compact: `card` (default), `flat` (no background) or `pill`. |
| `accent` | Button: `state` (default, colour follows the tariff or report state) or `theme` (theme accent colour). |
| `icon`, `name` | Button, tile and compact: replace the icon or the name. |
| `show_icon`, `show_name`, `show_state` | Button, tile and compact: hide the icon, the name or the state line; default true. |
| `show_header` | Full card: `false` hides the heading; default true. |
| `show_title` | Full card: `false` hides only the title text and keeps the tariff line and actions; default true. The window opened from a button, tile or compact card uses it. |
| `tap_target` | `full` (default; window over the dashboard), `energy` (Home Assistant Energy), `more-info` with `entity`, or `navigate` with `navigation_path`. |
| `hold_action`, `double_tap_action` | Button: `none` (default), `full`, `more-info` (with `tap_entity`) or `navigate` (with `navigation_path`). |
| `compact` | Older boolean setting, retained for compatibility. Use `variant` for new cards. |
| `show_help` | Optional help; default true. Narrow cards start collapsed. A manual choice is remembered in this browser per user and instance. |
| `show_support` | Optional administrator support link; default true. Permissions and error messages stay visible. |
| `chart_hours` | 1–744 completed hours shown in hourly charts; empty keeps the full range. Daily/calendar periods, measured totals and prices are unchanged. Email has no hourly chart. |
| `power_entity` | Optimizer only: one existing sensor in W or kW for live power, chosen under **Live power sensor**. **None** removes it. The card never adds several sensors together. |

If an entity named in the card (`entity`, `tap_entity`, `power_entity`, or the entity of a `more-info` tap, hold or double tap) no longer exists, for example after it was renamed, the card names it and keeps showing its energy data. Administrators are told to choose an existing entity in the visual editor (or correct the id in YAML); household members are told to ask an administrator.

Optimizer tab IDs: `dashboard`, `patterns`, `recommendations`, `compare`. Insights: `overview`, `daily`, `weekly`, `monthly`, `tips`. Email: `overview`, `schedule`, `preview`, `send`, `config`, `history`. Sections support 3-column minimum, normal 12-column and compact 6-column sizing; button and tile take one row and fit 3 columns; Masonry and Panel remain available. Small layouts use a named tab picker.

### Add a card to another dashboard

Open the full card and choose **Add to dashboard** in its footer. Select an existing dashboard, view and, for a Sections view, section. Review the preview, then press **Add**. The card confirms the saved result. **Undo** restores the previous configuration only while no one has changed that destination since your addition. The closed dialog performs no dashboard requests.

In a compact Energy Email card, **Send now** opens the full card in the same window as **Open**, on **Reports** with the send form. Choose the channel and recipients there and confirm; opening the form does not send a message, and a double press of the confirmation sends one report. That action requires permission to send, independently of permission to read report status. Accounts that cannot send see **Send now** greyed, with the reason when you point at it, so the card has the same height for everyone. Tile keeps its single Open action.

### Native cost statistics

An administrator can open the full card and choose **Cost statistics** in its footer. Review the listed sources, currency and gross/net basis, then explicitly enable sharing. Automatic updates add completed hourly usage costs; the dialog shows when updates are paused and need the sources or permissions checked before enabling again. An optional **Add 7 days with current membership** action fills the last 168 completed hours using the current room assignments, rather than reconstructing past assignments.

Late meter readings are retried for their original hour, including across a restart. If an import remains unconfirmed after a source or permissions change, choose **Disable**, then **Read status**, review the new dataset and enable it explicitly. Disable keeps the old history and stops its retries; already queued work may still finish. The dialog shows unconfirmed historical imports separately. A new consent after Disable uses separate series and never confirms or retries the old import.

These Home Assistant statistics can be read by **all signed-in Home Assistant users**. Disabling sharing stops future writes; it leaves existing statistics and exported copies available. The feature is off until enabled. It does not enable notifications or send email. For a native seven-day chart, add Home Assistant's **Statistics graph** card, select the published cost series by their catalog names, choose hourly changes and seven days, and keep different currencies separate. Do not add a household zone total to its room breakdown: they describe the same cost from different views.

### Enable the seven Energy entities

1. Install **HA Tools Email 2.4.0+** in HACS and add **HA Tools Email** under **Settings → Devices & services → Add integration**. A mail server is not needed for energy values.
2. Configure your grid-import source in **Energy Dashboard** and review a shared tariff in the card's **Tariff settings**. An administrator saves it with confirmed readback.
3. For zone and next-cheap values, choose each zone's optional **Zone type**: Cheap, Expensive or Mixed. Missing classification means unknown; names or low prices never imply Cheap. Dynamic intervals accept the same optional `classification` field.
4. Open the Energy device under the HA Tools Email integration to find tariff zone, current usage price, cheap-zone binary state, next cheap start, usage cost today, grid import today and cheap-energy share today.

The entities and all compact cards show the persisted shared tariff. A card-owned tariff can differ and is used only by that card's view. The primary current price and today cost include energy plus variable fees, in the tariff's currency. Missing variable fees leave that combined amount unavailable; known energy-only cost stays separate in Tariff costs. These entities exclude monthly fixed fees; reports show household fixed fees separately. The daily energy, usage-cost and cheap-share entities combine completed five-minute Home Assistant statistics with non-overlapping full hours, using a common HA-local cutoff. Unknown values are unavailable, never measured zero. These entities do not enable notifications by themselves.

### Automate it

The Energy entities and the report action come from the **HA Tools Email** integration (2.4.0+) and can be used in your own automations. The entity IDs below are the defaults on an English Home Assistant; open **Settings → Devices & services → HA Tools Email → HA Tools Energy** to confirm yours.

| Entity | Meaning |
|---|---|
| `binary_sensor.ha_tools_energy_cheap_tariff` | On during a zone you marked **Cheap**; unknown without a zone type |
| `sensor.ha_tools_energy_tariff_zone` | Current tariff zone; the `classification` attribute is `cheap`, `expensive` or `mixed` |
| `sensor.ha_tools_energy_usage_price_now` | Current energy plus variable price per kWh |
| `sensor.ha_tools_energy_next_cheap_period` | Start of the next cheap zone (timestamp) |
| `sensor.ha_tools_energy_usage_cost_today` | Usage cost so far today, without fixed fees |
| `sensor.ha_tools_energy_grid_energy_imported_today` | Grid import so far today (kWh) |
| `sensor.ha_tools_energy_cheap_energy_share_today` | Share of today's import in cheap zones (%) |

Start a heavy load when the cheap zone begins and stop it when it ends (replace `switch.boiler` with your own device):

```yaml
automation:
  - alias: Boiler on cheap energy
    trigger:
      - platform: state
        entity_id: binary_sensor.ha_tools_energy_cheap_tariff
        to: "on"
        id: cheap
      - platform: state
        entity_id: binary_sensor.ha_tools_energy_cheap_tariff
        from: "on"
        id: other
    action:
      - service: "switch.turn_{{ 'on' if trigger.id == 'cheap' else 'off' }}"
        target:
          entity_id: switch.boiler
```

Send yesterday's energy report every morning as an HA notification (use `email` in `targets` only after the mail server is set up):

```yaml
automation:
  - alias: Daily energy report
    trigger:
      - platform: time
        at: "07:30:00"
    action:
      - service: ha_tools_email.send_energy_report
        data:
          cadence: daily
          targets:
            - persistent_notification
        response_variable: report
      - service: system_log.write
        data:
          message: "Energy report {{ report.result }} via {{ report.channel }}"
          level: info
```

`ha_tools_email.send_energy_report` sends one completed calendar period (`daily`, `weekly` or `monthly`; an optional `date` selects an earlier period). Its response contains `at`, `result`, `channel` and `attempt_id`. The examples use automation syntax accepted by every Home Assistant version that HA Tools Email supports (2024.7+). Acceptance is not proof of delivery, and an unknown outcome is never repeated automatically. Unavailable entity states mean unknown values, not zero; add a condition such as `not_from: [unknown, unavailable]` when a trigger must ignore them.

### Server calendars and send history

With HA Tools Email **2.2.0+**, Energy Email can manage multiple daily, weekly or monthly calendar schedules, local sending time, weekday/month day and IANA timezone (or follow Home Assistant). The server supplies the next firing time and the previous completed calendar period. The rolling 24h / 7d / 30d overview can therefore differ from a calendar preview. Opening the editor or Preview does not send mail or create a schedule; save/delete require an administrator and confirmed readback.

Existing automations are shown separately with warnings to avoid running both a legacy automation and a server schedule for the same report. Browser-only legacy settings do not run a schedule. History reads the server's bounded attempt log; **accepted by the mail server is not proof of delivery**. An unknown result is not automatically retried. The mail server login stays in the HA Tools Email integration.

### Older mail preview APIs and explicit manual periods (2.3 compatibility)

With stable **HA Tools Email 2.3.0+**, Preview reads the actual server-composed
subject and HTML without requiring a mail server or device discovery. Choose daily,
weekly or monthly, then select the last 24/168/720 completed hours or
the previous completed local day, ISO week or calendar month. The card displays
actual inclusive start, exclusive end, timezone, source and data limitations.
Calendar periods follow Home Assistant's timezone for manual selection.

The Send tab shares the chosen period mode and offers a button for each cadence.
The backend composes again at send time, so new data can change the report.
Schedules keep their own recipients and timezone. Their existing rolling Send
now button is explicitly labelled; a separate previous-calendar-period button
sends that schedule's last completed calendar period. Neither action saves or
changes the schedule. New calendar sends never silently fall back to rolling
when the backend is older or unavailable.

Completed calendar reports compare with the adjacent previous calendar period
when both have complete supported measurements. Actual durations remain
visible across DST and unequal months; totals are not normalized. A zero
baseline has no percentage change. Rolling reports do not claim this calendar
comparison. Measured grid import does not establish an appliance-flow diagram.

The HTML appears in an isolated sandbox with scripts, external resources and
form actions blocked. These older mail-preview and send endpoints require an administrator;
Overview remains available to household users. The compatibility energy summary
is retained separately. Legacy rolling and Quick Summary behavior remains
available in its supported older integration path. Server acceptance does not
confirm inbox delivery; an occupied send is never automatically retried.

## Screenshots

The 4.0.1 overview retains known readings when one configured meter is missing. These native Home Assistant captures use the same synthetic day: **92.60 kWh known source readings**, **8.6 kWh across 2 complete household hours** and 22 incomplete hourly bars. Hatching identifies the partial readings; missing prices and comparisons remain unavailable.

| Polish · Dark · 390 px | English · Light · 1280 px |
| --- | --- |
| ![Partial source readings in the Polish mobile overview](docs/screenshots/known-readings-pl-dark-390.jpg) | ![The same incomplete source measurements in the English desktop overview](docs/screenshots/known-readings-en-light-1280.jpg) |

The figures are different measurement scopes, not competing estimates of a complete household total. The Data view retains both columns. These are synthetic HA browser views; no household readings or recipients are included.


The 4.0.0 full cards share **Overview / Breakdown / Costs / Reports**, with dashboard placement and opt-in cost statistics in each footer:

![4.0.0 full Optimizer, Insights and Email cards in actual Home Assistant Light, using synthetic measurements](docs/screenshots/full-family-current-en-light.png)

This 4.0.0 HACS capture keeps incomplete measurements and unknown values visible. Opening the footer dialogs does not add a card or publish statistics.

In 4.0.0, the narrow Compact view retains its tariff context, comparison, hourly axis and complete legend in a 183 px Sections column:

![Actual narrow Compact cards in English and Home Assistant Dark, with measured 12.0 kWh and 7.20 EUR](docs/screenshots/compact-narrow-en-dark.jpg)

This unedited native capture uses synthetic data on HA 2026.9.4. Unknown comparisons and report history remain explicit. [Capture provenance](docs/screenshots/provenance.json) records each source version and the scope retained by later changes.

### Earlier analysis and compatibility views


The overview explains measured consumption using the selected comparable baseline. Unknown comparisons stay explicit; ordinary peak times follow your clock preference, with offsets retained for repeated DST hours or a different display zone.

![4.0.0 Polish dark overview: 250 kWh, previous-period change 0, cost 247 EUR and peak at 18:00](docs/screenshots/overview-comparison-pl-dark.png)

These unedited native Home Assistant browser captures use synthetic statistics and a
sample EUR tariff or an independently recorded EUR import-cost series. They contain no household data or real recipients. The cards
follow Home Assistant's light/dark theme and date/time preferences.

| Native HA cost, Polish light | Native HA cost in Compact, English dark |
|---|---|
| ![Optimizer shows 234 kWh and 58.50 EUR recorded by HA Energy, without a tariff book](docs/screenshots/native-ha-cost-pl-light.png) | ![Compact cards show 130 kWh and 32.50 EUR recorded by HA at 183-pixel card width](docs/screenshots/native-ha-cost-en-compact.png) |

These captures use the same recorded cost source without a tariff book or a mail server. The Polish analysis covers the completed 19 October 2026: 234 kWh and 58.50 EUR. The English Compact cards cover 20 October through 13:00 Europe/Warsaw: 130 kWh and 32.50 EUR. At a 390 px viewport their 183 px cards are 246 px high, with 44 px actions and 12 px metadata. Cost components and fixed fees remain unknown; no tariff-zone classification is inferred from the recorded cost. These are HA browser views, with no inbox-delivery claim.

| Compact and tile views (4.0.0), Polish dark | Narrow tariff tile, English light |
|---|---|
| ![Native Sections at 390 pixels: tariff clock, 120 kWh measured energy, 102 EUR usage cost and unknown Email schedule history](docs/screenshots/simple-sections-pl-dark.png) | ![Native Sections at 320 pixels: the complete next cheap clock remains visible in a 148-pixel tile](docs/screenshots/simple-sections-en-narrow.png) |

These 4.0.0 simple views use the shared tariff book on 20 October 2026. The Polish 390 px capture has 183 px cards: Energy compact is 214 px high, with 120 kWh and 102 EUR usage cost through 12:00 Europe/Warsaw. The English 320 px capture shows the adaptive 148 px tariff tile. The next cheap period starts at 20:00 Europe/Warsaw (08:00 PM in the English profile). Email has no confirmed schedule or attempt; its unknown state is intentional. Open and Send now are actions, not evidence that a report was sent.

| Optimizer, phone light | Optimizer, phone dark |
|---|---|
| ![Optimizer with 250 kWh, total period cost 247 EUR and 23.2% cheap-zone share](docs/screenshots/optimizer-mobile-light.jpg) | ![The same Optimizer view in the dark theme](docs/screenshots/optimizer-mobile-dark.jpg) |

| Insights, phone light | Insights, phone dark |
|---|---|
| ![Insights daily bars with short three-hour ticks and local point details](docs/screenshots/insights-mobile-light.jpg) | ![Insights daily chart and exact point selector in dark mode](docs/screenshots/insights-mobile-dark.jpg) |

| Email overview, phone light | Email overview, phone dark |
|---|---|
| ![Email overview: 90.6 kWh across 48 of 48 source-hours, with 103.20 EUR energy cost](docs/screenshots/email-mobile-light.jpg) | ![The same rolling Email overview and source measurements in dark mode](docs/screenshots/email-mobile-dark.jpg) |

| Actual Polish mail preview | Compact cards in Masonry |
|---|---|
| ![Server-composed Polish weekly mail in Phone/Dark preview; no message sent](docs/screenshots/email-polish-preview-dark.jpg) | ![Three compact cards after Polish visual-editor saves; missing data stays N/A](docs/screenshots/compact-masonry-pl-dark.jpg) |

These earlier Optimizer captures show the schema-2 view at 390 × 844 px: the complete
10 October 2026 measurement day, 250 kWh, total period cost 247 EUR and 23.2%
cheap-zone share. The total includes 221 EUR energy, 25 EUR variable charges and
1 EUR period fixed fee. The measured peak is 22 kWh at 18:00 Europe/Warsaw.
The first screen keeps the chart and its axis labels visible. Help and the
optional power selector expand on demand; the four-tab bar scrolls horizontally.

The remaining captures document earlier compatibility views at their recorded
source versions; they do not show the current schema-2 layout. Insights shows
37.20 kWh across 10 completed hours on 18 October. The earlier Email overview
uses a separate 24-hour window: 90.6 kWh across 48 source-hours and 103.20 EUR
energy cost. Its weekly preview covers 5–12 October: 634.20 kWh and 880.95 EUR
usage cost, with fixed monthly fees separate.

The compact example deliberately includes a missing new measured hour, so its
cost is N/A. Open full view reveals the detailed card. Configure compact mode,
title and visible/default tabs in the visual editor; Sections supports 3/6-column
compact cards and 12-column full cards, alongside Masonry and Panel layouts.
Phone/Computer and Light/Dark preview controls only change local presentation.
The mail image is the actual server HTML in HA, not an inbox-delivery test.
[Capture provenance](docs/screenshots/provenance.json) records image hashes,
source versions, exact dimensions and the qualified compact-image reuse.

## Installation

**Energy Optimizer is in the HACS default store** — no custom repository needed:

1. Open **HACS** in Home Assistant.
2. Search for **Energy Optimizer**.
3. Install and refresh your browser.

[![Open in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=MacSiem&repository=ha-energy-optimizer&category=plugin)

Requires Home Assistant **2024.1.0** or newer.

### Migrating from the archived standalone Energy Insights

Do not install the archived `MacSiem/ha-energy-insights` standalone repository for new dashboards. Its public **1.0.2** release can display zero weekly or monthly consumption when history cannot be read. That zero does not establish measured zero. The archived release has not been patched for this defect; the maintained Insights card is included in this Energy Optimizer package.

1. Back up your dashboard configuration and note the old standalone resource URL.
2. Remove the old standalone Energy Insights resource from **Settings → Dashboards → Resources** before loading this package. Both register `ha-energy-insights`; leaving the older resource loaded can keep the old card active.
3. Install **Energy Optimizer** using the HACS instructions above and fully reload Home Assistant in the browser. Keep the dashboard card type `custom:ha-energy-insights`; review its configuration against the current quick start below.
4. Explicitly configure the measured **grid import statistics in Energy Dashboard**. Configure individual device measurements there too if you use the device view. Power sensors in watts, solar production and grid export are not substitutes for grid-import energy statistics.
5. Check the displayed source, interval, units and coverage against Energy Dashboard and the card's **Data** view. Missing measurements must remain gaps or a partial result; historical zeros from the standalone card are not proof of complete measurements.

Migration replaces that installation with the maintained card. This notice does not change the archived source or repair installed standalone 1.0.2 files.

### Compatibility and optional services

The **2024.1.0** minimum applies to the three frontend cards. Their required Home Assistant APIs are `energy/get_prefs`, `recorder/get_statistics_metadata` and `recorder/statistics_during_period` with hourly `change` values; these commands and request fields exist in Home Assistant Core 2024.1.0. Energy Dashboard grid-import configuration and valid Home Assistant sum statistics are required for measured totals. The cards use Home Assistant state, theme, locale, currency and timezone data supplied to custom cards.

This minimum is based on the Core API contract; the release's live installation and UI checks were performed on the current Home Assistant staging version, rather than on a separate 2024.1.0 instance. Use a browser supported by your Home Assistant frontend. Chart.js **4.5.1** is bundled locally with its MIT license notice.

Email delivery requires an administrator and the optional HA Tools Email integration with a mail server set up. Summary previews and supported rolling sends use **2.1.2+**. Server calendar schedules and the shared tariff need **2.2.0+**; actual HTML previews and explicit manual calendar sends need stable **2.3.0+**. These integration APIs are separate from the Home Assistant Core minimum. Without compatible APIs, the local energy overview remains available; existing direct sending uses the integration's `send` service and validates hourly coverage. Settings can use existing `input_text` helpers or browser storage. Recipient discovery is best effort; set `recipient` explicitly if automatic discovery is unavailable.

### Manual / custom repository

1. HACS → the **⋮** menu → **Custom repositories** → add
   `https://github.com/MacSiem/ha-energy-optimizer` as category **Dashboard**
   (Lovelace plugin) — or download `ha-energy-optimizer.js` from the
   [latest release](https://github.com/MacSiem/ha-energy-optimizer/releases).
2. Copy to `/config/www/community/ha-energy-optimizer/`.
3. Add as a Lovelace resource:
   `/local/community/ha-energy-optimizer/ha-energy-optimizer.js` (type: `module`).

## Quick start

```yaml
type: custom:ha-energy-optimizer
# Optional settings — the card works with none of these set:
title: Energy Optimizer
currency: USD
peak_rate: 0.32
off_peak_rate: 0.14
peak_hours:
  start: 6
  end: 22
```

```yaml
# 30-day grid-import breakdown and trends:
type: custom:ha-energy-insights
```

```yaml
# Energy e-mail reports:
type: custom:ha-energy-email
```

## FAQ

**Do I have to configure anything?**
The usage cards need at least one grid import source configured in Home Assistant's Energy Dashboard, with valid Home Assistant sum statistics. A tariff is optional; costs show N/A until one is configured.

**Why are usage values unavailable?**
Check the Energy Dashboard grid import source and its statistics in Home Assistant. The card does not replace missing data with sample values.

**Does it support day/night or weekday/weekend tariffs?**
Yes. Configure currency, timezone, zones, rates, minute intervals, weekdays, seasons and dated exceptions in a Custom tariff. Zero rates are valid. Costs reflect measured consumption in those intervals; the cards do not estimate hypothetical load shifting.

**Does this send data anywhere?**
No telemetry or analytics. All energy figures come from your own Home
Assistant statistics — nothing leaves your instance. Chart.js is included in the card file; charts make no external library request. If you use `ha-energy-email` with the optional HA Tools Email
integration, mail is sent through the mail server *you* configure — not
through any MacSiem-operated service.

**What happened to the `entities:` option?**
Older stub configs mention an `entities` list. All cards use Energy Dashboard grid import sources instead. Legacy manual device lists and exclusions do not alter the grid-import report total.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## Support

- [Buy Me a Coffee](https://buymeacoffee.com/macsiem)
- [PayPal](https://www.paypal.com/donate/?hosted_button_id=Y967H4PLRBN8W)

The optional support link in Energy Optimizer, Insights and Email is shown only to administrators. Dismiss it in each card or set `show_support: false` in its configuration.

## License

MIT — see [LICENSE](LICENSE).

## Privacy and data

Energy analysis reads configured Energy Dashboard sources and statistics from Home Assistant. Consumption patterns can reveal household activity. Treat exported reports and screenshots as private; use synthetic series when sharing a reproduction.

See [SECURITY.md](SECURITY.md) for safe vulnerability reporting and [NOTICE](NOTICE) for licensing notices.

### Energy Email report preview

After loading a mail preview, use **Phone / Computer** and **Light / Dark** to inspect the same report at 390 px or 680 px. These local controls keep the report selection and cached server content; they do not fetch again or send mail. Wide previews scroll inside the card. Dark preview requires a HA Tools Email 2.4+ template; older templates explain why Dark is disabled. Manual and schedule previews keep separate temporary choices, cleared when the user or connection context changes. The embedded preview remains isolated with a sandbox and restrictive content policy.

With HA Tools Email 2.1.2 or newer, Energy Email reads the server report composer
for each cadence. Preview and sending use configured Energy Dashboard grid-import
sources and the exact completed-hour window shown in the preview.
Missing or incomplete data withholds the total; missing tariff withholds cost.
When an older backend explicitly lacks the report-preview API, local previews
and manual sends use checked Home Assistant statistics through `ha_tools_email.send`.
Without that service, sending stays disabled. Creating or updating server energy
calendar schedules requires HA Tools Email 2.2.0+; existing schedules remain visible and
can be deleted. Local previews never use lifetime readings as period consumption.

The legacy direct-send path also requires complete hourly statistics for the configured grid-import sources. Missing data stops period sending; measured zero remains a valid report. The exact completed-hour window is included in its email content.

## Upgrade and migration

### Updating an existing installation

**4.0 migration:** install HA Tools Email 2.4.0+ before updating this card if you need prices. All measurements and existing card configurations remain supported. Prices no longer fall back to a separate browser calculation. No mail server is needed for pricing or Energy entities.

Keep the existing dashboard card configuration and back up the current resource and settings before updating. Energy Optimizer, Insights and Energy Email are provided by one Energy Optimizer JavaScript resource; installing another maintained copy of the Email custom element is unnecessary.

Use HACS to update Energy Optimizer, then reload the browser. Keep the resource type `module` and ensure it points to the installed Energy Optimizer file. If an older version remains visible, inspect the installed resource and refresh its cache; do not add duplicate resources or erase settings as a troubleshooting shortcut. For a manual installation, replace the JavaScript at the existing resource path. If serving a precompressed `.gz` file, replace it together with the JavaScript so both contain the same version.

All three cards now report only the grid-import sources configured in Home Assistant's Energy Dashboard. Legacy `entities` lists, device exclusions, export and solar meters do not change the grid-import report total. Configure the source in Energy Dashboard if the cards show the missing-source guidance. Missing history stays unavailable; it is not replaced with lifetime readings or demo numbers.

Day, week, month and year follow the report's measurement calendar. The start is inclusive and the end is exclusive. An ongoing period includes only the part up to the data cutoff. Hours that have not occurred are not measured zeroes. Older rolling 24/168/720-hour reports retain their separate rules documented below.

Review the tariff explicitly if costs are wanted. Missing tariff, currency, measurement or rate coverage means unavailable cost; zero prices and zero measurements remain valid. The shared tariff supplies its currency and clock. Legacy `energy_price` / peak-hour settings remain compatibility inputs. They are sent to the same backend as an ephemeral read and never replace the stored shared tariff or global entities. HA Tools Email 2.4.0+ is required for all prices, including card-owned tariffs; older backends leave usage visible and prices unavailable. Update the backend before this card when upgrading from 3.x.

### Email installation and report modes

Install **HA Tools Email 2.4.0+** through HACS and add its integration under **Settings → Devices & services → Add integration** for the current report APIs and delivery channels. Reading a report and using **HA notification** do not require a mail server. To send email, set up the mail server through the integration's **Configure** action, then explicitly choose the email channel and review the recipient in **Reports**. No mail password is stored in the Energy card configuration.

With HA Tools Email 2.2.0 or newer, administrator calendar schedule saves use the backend. Server previews are available from 2.1.2; the calendar editor deliberately stays locked on that older version. Check the matching backend schedule readback before relying on automatic reports. An unavailable backend or permission error is not evidence that the integration is missing.

Legacy direct sending requires the HA Tools Email send service, a recipient and complete statistics for the requested window. Without the newer backend, schedule settings saved only in the browser do not run an automatic server schedule. They stay local to that browser and origin and can be lost when browser storage is cleared.

Opening the card does not create helpers or automations. Existing `input_text` helpers remain readable. Explicit administrator settings saves use an existing helper when available and browser storage when the helper is absent. If an existing helper rejects the value or its service write fails, the card reports the failure and retains the previous setting; it does not claim a successful save or hide a conflicting browser value. Cross-device persistence must be verified through the actual helper/backend readback; a local save alone does not establish it. Keep existing helper names and values when upgrading. An explicit card recipient takes precedence over a saved helper/browser recipient; a backend default is used only when neither is set.

Ordinary users can read energy data. Configuration, scheduling and sending require an administrator. Frontend controls are only one boundary: actual backend UI/API authorization and persistence must also be tested before accepting the candidate.

### Safe validation and rollback

After an update, verify all three card types, source selection, displayed periods and units; test measured zero separately from missing or incomplete data. Verify the settings readback after browser reload and Home Assistant restart using the correct storage mode. Do not send a real household email merely to test layout; use the approved local capture scenario.

If rollback is required, restore the backed-up JavaScript and matching gzip, restore the previous resource URL, and read back both served bytes and loaded UI. Preserve existing helpers, backend schedules and browser settings. A successful rollback of files alone does not prove that a cached browser has returned to the previous version.
