# Changelog — Energy Optimizer

## 4.1.3 (2026-12-22)

- The card file is smaller: 1.02 MB instead of 1.08 MB (312 kB instead of 330 kB compressed), so dashboards load faster. All functions stay.
- **HA Tools Email installed but not running:** the cards now say so and tell you what to do: open **Settings → Devices & services → HA Tools Email** and reload it, turn it on or add it again. You see this in the energy views, schedules, email preview, send history, **Send now** and the test email. A schedule, tariff or access change that was refused is shown as not saved, and an email as not sent. Household members are asked to turn to an administrator. The full message needs HA Tools Email 2.5.1.
- **Many schedules:** schedule lists show 25 at a time with **Show more** and a counter ("Shown 25 of 120"). A list of more than 500 schedules can be shown too. On the **Schedule** tab, **Edit** and **New schedule** bring the form into view, and **Cancel** takes you back to the schedule you were editing.
- **Periods that have not started:** the card says so and names the period, for example "November 2026: this period has not started yet".
- **Greyed date arrows** say why they are greyed when you point at them. Screen readers read the reason too.
- **Loading a year** can take a minute or two. The card shows that it is still working, and you can choose another period at any time. If there is no answer within 5 minutes, the card offers **Retry**.
- **Simpler texts** in English and Polish, for example "mail server" instead of "SMTP" and "No data" instead of "N/A". The send history now uses everyday words too.
- Dates and times in the email preview, the schedule list and the energy summary follow your Home Assistant profile.
- Household members no longer see hints meant for administrators.

**Fixed**

- A notice about a missing entity names the field as the visual editor does, for example "live power sensor".
- Under **Reports**, the schedule and delivery lists say when they are still loading, could not be loaded or are shown only to administrators. Before, they looked empty.
- The schedule preview shows the period in the time zone of the report, also when your browser is in another one.
- The section tabs stay in place while another period loads and after a failed read.

## 4.1.2 (2026-12-18)

- The card file the browser loads is less than half as large: 1.07 MB instead of 2.6 MB (324 kB instead of 720 kB compressed). Shared parts of the three cards are now included once and the file is minified, so dashboards open faster, especially on phones. Nothing the cards show or calculate changes.
- **Send now** on a compact Energy Email card opens the full card in the window over the dashboard, on **Reports** with the send form, like **Open** and every other compact action. The compact card no longer turns into the send form. Nothing is sent until you confirm in the window, and pressing the confirmation twice sends one report.
- The compact Energy Email card has the same height for every account and width: each line stays on one line (the full text is shown when you point at it) and the two actions stay side by side. Accounts that cannot send reports see **Send now** greyed with the reason instead of no button.
- If an entity named in the card (`entity`, `tap_entity`, `power_entity`, or the entity of a `more-info` tap, hold or double tap) no longer exists, for example after it was renamed or removed, the card says which one, in English or Polish. Administrators are told to choose an existing entity in the visual editor; household members are told to ask an administrator. The visual editor says so next to the entity and the live power sensor too.

**Fixed**

- Button, tile, compact and the Energy Email card say **No data** (Polish: **Brak danych**) where they said a raw "Unknown", like the full card.
- Times on a 12-hour clock show the hour like Home Assistant ("9:00 PM", not "09:00 PM"); 24-hour times stay "09:00".
- First run without HA Tools Email: the card says the integration is not installed, what it adds and how to install it, instead of asking to "upgrade for schema2 analysis". The request to update appears only when an older HA Tools Email is installed.
- When Energy is not set up in Home Assistant, the cards say "Energy is not configured" with the path **Settings → Dashboards → Energy** (Polish: **Ustawienia → Panele → Energia**) instead of "Energy statistics could not be loaded". Administrators get a link to set it up.
- **Refresh report status and history** and the other report actions use the card's button style instead of the browser's square buttons, and the **Add to dashboard / Cost statistics** footer has the card's side padding.
- At 520 px or less the date arrows stay in one row with the date instead of "›" dropping below "‹".
- A name that is cut off on a button or tile shows in full when you point at it. (The same change goes to the shared card layout module, ha-tools-shared 1.0.4.)
- A greyed **Send now** for a household member looks unavailable (faded, no pointer) and still gives the reason when you point at it.
- **Patterns** shows your days and hours again with HA Tools Email 2.5.0 instead of always saying "Patterns are unavailable". The card now accepts the yes/no check HA Tools Email adds to each day's and hour's tariff-zone breakdown; every other value is checked as strictly as before.
- The schedule list under **Reports** names each schedule **Daily**, **Weekly** or **Monthly** (Polish: **Dzienny**, **Tygodniowy**, **Miesięczny**), like the delivery history, instead of the raw "daily", "weekly" or "monthly".
- **Load preview** no longer writes a "Content-Security-Policy directive 'navigate-to'" warning to the browser console. The preview is still shown in a fully sandboxed frame that cannot run scripts, open pages or submit forms.
- Switching quickly between Day, Week, Month and Year shows "Loading…" until the period you chose last has loaded, then shows that period. An older answer, error or time-out no longer leaves the card on "Energy report unavailable" or "No data" until the next click. A year, which HA Tools Email takes about a minute to calculate, shows "Loading…" and then appears on its own; day, week and month reads now wait up to 2 minutes, because they can queue behind a yearly calculation. If a read runs out of time while HA Tools Email is still working on it, the card reads the chosen period once more when that work ends. An energy update that arrives while a year is loading no longer restarts the year from the beginning.
- **Refresh report status and history** and the other report actions under **Reports** start at the card's side padding, aligned with the text above them, instead of at the card edge.
- On a 360 px phone the section tabs (**Overview**, **Breakdown**, **Costs**, **Reports**) keep their full width: tabs never shrink, and at 400 px or less they sit 8 px apart instead of 16 px, so the English tabs fit a 360 px phone.
- **Load preview** always answers the click. It shows "Loading preview…" (Polish: "Wczytywanie podglądu…") at once. If report status or history is still loading, it says the preview starts right after it and then loads it by itself, instead of doing nothing. An error or time-out says what happened, in Polish or English, with a **Retry** button, and the button is unavailable while a preview is waiting or loading. A day, week or month preview may now wait up to 120 s behind a yearly report in HA Tools Email instead of failing after 15 s.
- A household member on a first run without HA Tools Email or without Energy is asked to have the administrator set them up ("Ask your administrator to configure HA Tools Email", "Ask your administrator to set up Energy"; Polish: "Poproś administratora o konfigurację HA Tools Email", "… o konfigurację Energii") instead of being shown **Settings →** paths they cannot open. **Tariff settings** is not offered to them there, because there is no tariff they could read or save. With HA Tools Email, a household member keeps the read-only tariff view.
- The tabs of the Energy Email card without HA Tools Email wrap into rows on a phone instead of one row that scrolled sideways (621 px of tabs in 310 px at 360 px).
- An open report preview stays on screen while it is refreshed, with a small "Refreshing preview…" note above it, instead of disappearing for 1.5 to 3 minutes every few minutes. A server update no longer throws away a preview that is still loading: a yearly preview clicked on the card now appears when HA Tools Email answers (about 75 s), not after more than 4 minutes. A preview clicked while the card reads a period waits only for that read, then goes before the next reads.
- HA Tools Email reports an analysis update about every 5 minutes. A month is now read again at most every 15 minutes and a year at most every 30 minutes (a yearly read takes HA Tools Email 75 to 100 s); updates in between only re-check access. Day and week are read again on every update, as before. Saving a tariff or pressing **Retry** still reads everything at once.
- **Load preview** for a period HA Tools Email has no report for yet, such as today just after midnight, says "No data for today yet. Choose yesterday." (Polish: "Brak jeszcze danych za dziś. Wybierz wczoraj.") with a **Yesterday** button; for another period it offers the previous period.
- The items of the **⋯** menu (such as **Recommendations** in the Energy card) and the **Retry** under an error are styled like the other card buttons instead of plain browser buttons.
- **Patterns** with a missing source: HA Tools Email 2.5.0 leaves a day's total empty when one of the sources has no readings. The card now says "Partial data: 43 of 44 sources." (Polish: "Dane częściowe: 43 z 44 źródeł.") and draws the recorded energy of those days as hollow points. It says "No data" only when HA Tools Email gave no value at all.
- A loaded preview is no longer rebuilt on each change of the card: the preview document (about 211 KB for a year) is built once per preview and theme, and report buttons are disabled in place while a read runs instead of redrawing the section with the preview in it.
- On a 360 px phone the Energy report tile of a household member says **Admin only** (Polish: **Tylko admin**) instead of a sentence that ran past the tile; the full sentence "Reports are for the administrator" is shown when you point at the tile and is read by screen readers. The compact card keeps the full sentence.
- An Energy tile with no known tariff zone or cheap window says **No data** once instead of "No data · No data", which also ran past the tile in Polish at 360 px.
- The send history shows **No data** (Polish: **Brak danych**) for an attempt of unknown origin instead of "Unknown"; the history module is the same file as in HA Tools Email Reports.
- A failed refresh no longer removes what is on screen. When HA Tools Email cannot refresh an open report preview (for example a yearly report at its 30-minute re-read), the preview stays with "Couldn't refresh – showing data from HH:MM." (Polish: "Nie udało się odświeżyć – pokazuję dane z HH:MM.") and **Retry**; when the energy data itself cannot be refreshed, the shown data stays with the same note under the card. The note is a status message, not an alert, and the next regular refresh tries again on its own.
- "No data for this period yet" appears only when the period really has no data. HA Tools Email gives the same answer for any failure of a report, so the card now checks the period's energy data first: a period with data that cannot be previewed says "Preview unavailable" with **Retry**, and the current day, week, month or year with data so far says the report is not ready yet (partial data so far) instead of asking to choose the previous period.
- **Yesterday** and **Previous period** under an empty preview open that period and load its preview by themselves, without another click on **Load preview**.
- The full Energy cards no longer redraw on every Home Assistant entity change. They show none of those entities, so they now redraw only when the account, language, theme or connection changes, or when their own energy data or report changes (on a busy home this was a full redraw of 2–7 ms several times a second).
- The time in "Couldn't refresh – showing data from …" follows the Home Assistant profile like the rest of the card: "3:18 AM" on a 12-hour clock instead of "03:18 am", and "03:18" on a 24-hour clock. The "last sent" time of the Energy Email card without HA Tools Email follows the profile too instead of always using a 24-hour clock.
- The Energy Email card without HA Tools Email has a Polish title in Polish (**Raporty e-mail o energii** instead of "Energy Email Reports") unless you set your own title, and a tariff that is not set up reads "Taryfa nieskonfigurowana" instead of "PLN Taryfa nieskonfigurowana". The header of the Energy card separates the tariff from its name: "Tariff: G12", "Taryfa: brak danych".
- **›** (next day, week, month or year) is greyed while the next period has not started in Home Assistant's time zone, with "The next period has not started yet" (Polish: "Następny okres jeszcze się nie zaczął") when you point at it, instead of opening a future day with "Energy report unavailable… Retry". A card that is still on a future period (for example after a time zone change) says "This period has not started yet." (Polish: "Ten okres jeszcze się nie zaczął.") as a status, not an error, with **Back to the current period**.

## 4.1.1 (2026-12-07)

- A tap on a Tile or Compact card no longer turns the small card into the whole card in place. The full card now opens in a window over the dashboard, like the Button, titled with the card's `name`, then its `title`. Esc, Back or Close returns focus to the card. The section and period you choose in the window carry back to the small card and to the next window. `tap_target: energy`, `more-info` and `navigate` work as before.
- In that window the card shows its title once, in the window header; the tariff line and the card's actions stay in the card header. The new `show_title: false` option (also in the visual editor) hides the title text on any full card.
- The window keeps keyboard focus inside while it is open, leaves the dashboard behind it inert, and returns focus to the card even if the card refreshed meanwhile.
- Tile now matches the Button and Bubble Card's button: the same icon circle, name and state sizes, state colour on the icon and the theme's button shadow. It shows the tariff zone and when the next cheap period starts; a narrow Tile shows only the zone, never cut.
- Household members (users who are not administrators) read the saved tariff as a plain list instead of a form with disabled fields. Tariff editing, tariff templates and the Energy dashboard configuration are left out for them; saved versions stay readable. The cards make no administrator requests for them.
- Energy Email asks for the report status only when your account may read reports. Household members without that access no longer trigger a report request: their Energy Email cards stay calm and read-only, with no error, and show "Reports are for the administrator" where there is no other source. Administrators see the status as before.
- On a half-width phone the Energy Email button and tile drop the word before the next report date, so the date and time are never cut.
- In the visual editor, **Open destination** now offers **Window over the dashboard** instead of **Full card**.
- Cards without a size (`variant`) look exactly as in 4.1.0.

## 4.1.0 (2026-12-06)

- New `variant: button` for all three cards: one row with an icon, a name and one line, like the Home Assistant tile and bubble buttons. Energy cards show today's energy and cost, the tariff zone and when the next cheap period starts; the line turns amber in an expensive zone. Energy Email shows the next energy report and the last result, and red when reports have a problem. Tapping opens the full card in a dialog; the browser Back button or Esc closes it.
- Household members without administrator rights see the button from the HA Tools Email energy entities, without any extra reads. Administrators without those entities see the card's existing tariff reading.
- New `appearance` (`card`, `flat`, `pill`), `accent`, `icon`, `name`, `show_icon`, `show_name` and `show_state` for button, tile and compact. `show_header: false` hides the full card heading. The button also supports `hold_action` and `double_tap_action`, and `tap_target: navigate` with `navigation_path` opens another view.
- Tile now fits a 3-column Sections slot; on half-width phone cards it shows only the main value so nothing is cut off.
- The visual editor adds a Button size, an Appearance group, hold and double-tap actions and the navigation path. Defaults are not written to YAML, and choosing a size keeps the older `compact: true`, so clearing the size brings back the earlier layout.
- Tile and compact show today's energy and cost from the same HA Tools Email entities as the button when their own reading has none, so cards on one page show the same values. "Unknown" remains only when no source has data.
- Cards without `variant`, and existing tile, compact and full cards, look and behave as in 4.0.8.

## 4.0.8 (2026-12-05)

- Choose the live power sensor (`power_entity`) in the Optimizer visual editor, with English and Polish labels. The editors no longer redraw on every Home Assistant update, so typing and open pickers stay in place.
- Keep the current energy view on screen while a background update loads, instead of a loading placeholder. Unchanged views, focused buttons, open details and scroll positions stay put, and charts redraw without replaying their animation.
- The cards no longer redraw every 30 seconds while prices are rechecked. The last prices stay on screen during the check, and the card redraws only when a price, zone or cost actually changes or a failed price lookup is retried. The Optimizer also no longer redraws once shortly after loading when an unrelated entity changes.
- Energy Email Overview and the energy analysis no longer rebuild on every Home Assistant update when nothing they show has changed, so open sections, scroll position and focus stay where you left them.
- Compact and tile cards ignore unrelated entity updates; theme colors are read again only when the Home Assistant theme changes.
- On narrow phones, buttons and labels wrap between words instead of splitting them, and status labels stay on one line.
- Card picker descriptions now match what each card shows.
- README: new "Automate it" section with automation examples for the Energy entities and the report action.

## 4.0.7 (2026-12-02)

- Refresh an open energy report preview after analysis updates while keeping its space and focused control steady. Re-enable the preview button when loading finishes and check access and the selected period again before showing the report.

## 4.0.6 (2026-11-24)

- Keep missing readings and configuration facts in one unobtrusive data detail while preserving reported energy, costs and comparisons.
- Keep all recorded daily energy visible when tariff zone data does not cover the complete reading.

## 4.0.5 (2026-11-18)

- Keep annual energy reports and monthly email previews loading while Home Assistant processes longer requests.
- Accept the native calendar period returned by monthly energy email previews.

## 4.0.4 (2026-11-18)

- Show available energy, tariff costs and comparable readings when individual sources are missing. Keep the coverage required for a full household balance.
- Label device cost estimates based on the purchase tariff in installations with solar or a battery.
- Summarize missing sources once and retain a useful device-only view.

## 4.0.3 (2026-11-04)

- Show known Energy source readings in the main tiles and identify missing sources and intervals alongside complete-hour and source-hour coverage.

## 4.0.2 (2026-11-03)

- Show matched comparison hours, readable tariff zones and localized fixed-fee labels across the Energy cards.
- Clarify all-day tariff labels in Energy analysis and show known combined rates without presenting unknown distribution as zero.

## 4.0.1 (2026-10-21)

- Preserve measured historical tariff classifications, full numeric Data precision and incomplete daily coverage even when a missing-source interval has a real zero reading. Clarify that the household balance uses intervals covered by every source, including an available current short interval.

- Show known source readings and incomplete chart bars separately from the qualified household balance. Make unclassified consumption visible without claiming it is cheap energy, and explain single-price-zone tariffs.
- List the actual largest consumers for the selected period independently of stable identity colors. Preserve coverage checks and withhold percentages for partial periods.

## 4.0.0 (2026-10-21)

- Start the negotiated model without obsolete automatic analysis or mail previews filling the Recorder queue. Preserve legacy startup on older backends and resume correctly after observing or stopping an idle client.
- Keep the native Add to dashboard and Cost statistics controls connected after model redraws, including their existing access, dialog and Undo protections.

- Keep the accepted result of a manual report action visible across its own secured refresh, while preserving fresh permission checks and unconfirmed outcomes without replay. Refresh schedules in other active report cards after an authorized change; retain local drafts and locked unknown writes.
- Fit narrow Compact Energy cards into their bounded Sections height with complete tariff context, comparisons and legends, readable units and compact hourly axes. Retain full date/offset details and scroll access for unusually long content.

- Explain overview consumption with a matching published comparison, preserving unknown baselines. Omit redundant offsets from ordinary peak times while keeping DST disambiguation, different display zones and exact time details.

- Show the grid-import cost already recorded by HA Energy in analysis, Compact and HTML/text/CSV reports when no tariff book is configured. Keep current prices explicitly current-only, partial coverage distinct, and cost components and fixed fees unknown; preserve tariff-book calculations and source permissions.

- Default new picker cards to Compact while preserving existing full cards. Keep native tariff tiles readable in narrow Sections columns, with a complete next-cheap clock, accessible product names and full calendar details. Compact summaries retain measured energy, usage cost and neutral unconfirmed intervals.
- Use one schema-2 analysis service for calendar periods, historical tariff versions, measured group comparisons and reports read inside HA without SMTP. Keep roomless and unmeasured energy separate, household fixed fees separate from group usage, and existing legacy compatibility explicit.
- Add reviewed dashboard placement with preview, explicit confirmation and guarded Undo through native Home Assistant dialogs. Preserve the dialog across Lovelace remounts and refuse to overwrite later dashboard changes.
- Expose administrator-controlled feature access and opt-in native cost statistics with explicit consent, late-hour recovery and seven-day backfill. Reading a card does not publish statistics, send mail or grant access.

- Clear recovered pricing warnings after a successful retry while retaining warnings for other queries that still fail.

- Refresh native full-card and narrow Compact captures, light/dark phone screenshots, visual-editor examples and the actual Polish weekly mail preview, with capture hashes and explicit measurement windows.

- Switch manual and schedule mail previews between Phone/Computer widths and Light/Dark themes locally, retaining the cached server report and focus without another request or send. Older mail templates remain light-only with an explanation.

- Support Left / Right and Home / End across visible tabs in all three cards, retaining focus after redraw and revealing the active tab horizontally.

- Keep Patterns source explanations folded and point summaries readable, with exact measurements and UTC intervals available in details and Data.

- Align compact hourly chart axes to the user display zone at three-hour clock marks; retain every measurement, full tooltip date and Data value.

- Refresh confirmed prices after a shared tariff changes while preserving unsaved drafts and their revision conflict protection.
- Keep the measurement time zone in source details while chart labels follow the user’s display settings.
- Register Energy Insights once when its script loads again, preserving other custom cards.
- Use HA Tools Email 2.4.0+ as the sole price engine for shared and card-owned tariffs, historical charts and compact summaries. Keep measurements available when pricing is unavailable; preserve unknowns, zero, negative costs and tariff currency. Existing legacy rates are ephemeral backend read inputs without settings writes.
- Add visual title/default-tab/visible-tabs/compact/help/support/hourly-range options to all three cards, with narrow named navigation, Sections sizing, persistent help gestures and unchanged measurement/calendar semantics.
- Show primary compact cost today, tariff classification and the next strictly future cheap period from the same backend snapshot as the native Energy entities. Clear stale context, fence late replies, coalesce slow-wire updates and refresh mounted views.
- Use tonal KPI surfaces, accessible action text and labels of at least 12px. Keep live measured power in the summary grid, source details collapsed, friendly hourly axes and full date/offset detail without changing data or pricing.

## 3.7.1 (2026-10-17)

- Respect the system date format in full chart point labels, tooltips and Data when it differs from the Home Assistant interface language. Keep measured point identities and costs unchanged.
- Add advisory frontend review hints to CI without creating a release gate.

## 3.7.0 (2026-10-17)

- Color Dashboard bars by the confirmed tariff's actual interval zones, with a persistent legend and matching Data column. Preserve midnight start, midday valleys, unavailable rates and explicitly mixed zones; reprice without reloading measurements.
- Replace the absent live-power tile with a compact sensor setup guide. Distinguish an unavailable configured sensor from no selection; preserve measured zero and reject empty sensor states.
- Label the measured maximum as Highest consumption, independently of tariff peak hours.
- Use friendly chart dates and times in the user’s system time zone by default, respecting Home Assistant profile local/server and 12/24-hour preferences. Distinguish repeated DST hours and preserve measured bucket identities, periods and tariff costs. Apply live power updates even when the same event changes display preferences, without refetching cached measurements.
- Share local period, coverage and number formatting across Optimizer, Insights and Energy Email. Keep exact UTC bounds and full source details expandable, preserve rolling/source-hour semantics and visible partial warnings, and recognize regional Polish locales.
- Keep Insights and Smart Reports as separate views, explain their shared grid-import source and link to the related tool.

## 3.6.2 (2026-10-16)

- Finish an interrupted initial measurement read in the current online context across all three cards, even when Home Assistant sends no further update. Coalesce Email discovery, wait for old raw reads to settle, and preserve later-refresh and privacy fences.
- Distinguish available measured sources from configured sources and explain unsupported energy metadata alongside retained readings.

- Reject unsupported Recorder units in all three cards, including names inherited from JavaScript objects. Such sources cannot produce NaN measurements or a falsely complete Email overview.
- Document migration from archived standalone Energy Insights 1.0.2, including its history-read false-zero limitation, resource load order and measured-source/coverage checks. The archived release itself is unchanged.
- Retain available measured rows in the Energy Email overview when another configured grid source has missing or unsupported Recorder data. Show recorded subtotals and measured source-hour coverage while leaving incomplete full-period totals and costs unavailable.
- Replace an older complete ranking with the new partial result, and hide stale rankings after failed reads. Exclude conflicting duplicate hourly buckets; preserve complete measured zero without inventing a tariff price.
- Clarify the difference between the local rolling overview and the shared mail composer. HA Tools Email 2.3.1+ preserves partial measurements in actual HTML and plain-text reports for both mail consumers.

## 3.6.1 (2026-10-16)

- Show the settled first-read status in Energy Email even when Recorder data is partial, no grid-import source is configured, or the read fails. A quiet Home Assistant no longer needs another state update or a period click to replace the initial empty state. Keep the session guard and do not retry stale reads.

## 3.6.0 (2026-10-15)

- Let the next ordinary Home Assistant update recover a discarded Optimizer or Energy Email measurement read after session, tab or mount changes. A blocked read does not consume the refresh window; stale completion never retries or bypasses the occupied raw request.

- Give legacy local and backend schedule time/recipient fields, selects and enabled labels a 44px touch target while preserving their native checkbox, keyboard behavior and explicit-save semantics.

- Keep active units and cost subtitles readable in light and dark themes in Insights and Energy Email. Format partial device summaries for readability while retaining every recorded digit in expanded measurement details.
- Keep the Optimizer source, measurement window and timezone readable in both themes.

- Clear a settled first-read spinner after tab, mount or connection-context changes and let the next HA update read the current context without waiting five minutes. Discard stale responses and preserve the existing raw-read fence.

- Preview the actual server-composed Energy email for daily, weekly and monthly reports, with rolling or previous completed calendar periods. Requires stable HA Tools Email 2.3+ for actual HTML and explicit calendar sending.
- Share manual period selection between Preview and Send; show actual bounds with timezone and preserve missing measurements. Keep the legacy overview and supported older rolling send paths.
- Label the existing schedule-row manual send as rolling; provide a separate explicit previous-calendar-period send using that schedule's recipients and timezone. Neither action edits the saved schedule.
- Isolate email HTML in a sandbox with scripts, external resources and form actions blocked. Preserve pending raw-send locks across context changes and require an exact modern SMTP acceptance acknowledgement without claiming inbox delivery.


- Reconfirm the shared tariff when an existing card is reattached, without refetching settled Recorder measurements or clearing an unknown tariff write.

- Clear accepted measurements across all three cards when the HA connection, user, timezone or context changes, including in-place HA updates; retain measurements for language and theme changes and reject late old-session reads.

- Replace hypothetical load-shifting savings with measured import × configured tariff. Show energy, variable charges and fixed monthly fees separately, with explicit missing coverage and valid zero prices.
- Share an optional server-backed Custom tariff across Optimizer, Insights and Energy Email. Preserve currency, timezone or meter clock, zones, minute/overnight rules, weekdays, seasons and dated exceptions; require administrator saves and matching readback.
- Add matching Chart/Data views and keyboard point selection to Optimizer Dashboard/Patterns and Insights Daily/Weekly/Monthly. Keep repeated DST hours distinct, retain missing measurements, and show sources, units, timezones and coverage.
- Keep Today totals and costs unavailable when local midnight cuts an hourly Recorder bucket; show the measured subset and exact range without changing rolling email windows. Select the peak from one absolute interval rather than combining repeated DST hours.
- Read configured device statistics in Insights only on request; preserve parent/submeter relationships, search, pagination, zero and partial states without adding device usage to the grid total.
- Use the existing HA Tools Email 2.2+ server scheduler for daily/weekly/monthly calendars and timezone-aware previews. Keep legacy automation warnings and distinguish confirmed, failed and unknown results.
- Display the server's durable send-attempt history separately from local state; SMTP acceptance is not delivery confirmation.
- Keep tariff confirmation across navigation through bounded reads, preserve drafts and focus, and invalidate stale data on role, source, connection or offline changes.
- Apply touch-size controls, responsive tabs, narrow records, theme/localization and calendar-editor styles across the three cards.

## 3.5.4 (2026-10-08)

- Correct the release date for the published 3.5.3 entry and document the Home Assistant API compatibility boundary and optional email backend requirements.
- Preserve the existing card behavior and bundled Chart.js; this maintenance release only updates documentation and the bundle version header.

## 3.5.3 (2026-10-05)

- Keep existing helper or browser recipients when loading backend defaults, preserving explicit card-recipient priority after reload.

- Validate existing helper value lengths and report failed settings writes before changing the displayed tariff or recipient. Preserve previous values after failure and retain browser saves when helpers are absent.

- When an older email backend lacks the report-preview API, preserve validated Recorder previews and manual sends through the legacy service. Disable sending when the service is absent, and block new or updated server energy schedules until HA Tools Email 2.1.2+ is installed.

- Keep schedule time and recipient inputs inside their cards at narrow widths in backend and legacy modes.

- Localize active/disabled Energy Email schedule statuses and support link/dismissal labels in Polish, retaining English, administrator guards and dismissed-link persistence.

- Translate Energy Email Send buttons, manual/instant badges, sending and last-sent text into Polish, including live HA locale changes, while retaining English labels and send guards.
- Use the primary HA theme text color for manual badges and last-sent status, preserving readable small-text contrast in light and dark themes.

- When the email backend and legacy send service are missing, guide first run through HACS installation, adding the integration, then SMTP configuration. Keep transport or unavailable-backend errors distinct and preserve disabled sends and administrator-only actions.

- Translate Insights tariff status and Email inline tariff editor accessibility labels in Polish and English.
- Refresh Insights and Email headings and navigation when the HA language changes. Preserve unsaved Email fields and focus, and update existing Insights chart colors when the theme changes.

- Use Home Assistant theme colors for Optimizer chart labels and axes. Translate Optimizer views and Email navigation for Polish, and describe browser-only legacy settings accurately when HA helpers are unavailable.

- Guide Email first run to configure a missing grid-import source. Distinguish absent Recorder measurements, incomplete or unsupported statistics, and failed reads instead of showing raw status codes.

- Describe report rows as grid-import sources, label chart dates accurately and show the required HA Tools Email version in schedule/send instructions.

- Refresh open email report windows every five minutes without replacing a settings form while it is being edited.

- Validate every configured import source against the complete requested hourly window. Reject duplicate and missing buckets; retain unavailable history and future hours as gaps instead of partial totals or zeros.
- Share grid-source selection and unit/timestamp normalization across cards, including legacy grid flows, Wh/kWh/MWh and current Recorder millisecond timestamps.
- Default Energy Email to its 24-hour Recorder view; remove the mixed lifetime “All” sum and report controls for unrelated device counters.
- Opening the email card no longer creates helpers. Existing settings remain readable; explicit saves retain the helper/browser fallback. Limit sends, schedules and configuration to administrators.
- Use actual date labels and nullable chart values, and consumption-weighted tariff costs for chart tooltips. Show exact windows and the Home Assistant timezone.
- Legacy automation creation now directs users to the Recorder-backed email scheduler instead of generating templates from lifetime states.

## 3.5.2 (2026-09-30)

- Keep the accessible selected Optimizer tab in sync with the visible panel immediately after navigation.

- Bound responsive Optimizer chart plots so full Recorder data cannot repeatedly enlarge the card while resizing.

- Optimizer and Insights reject an interior gap in today's hourly Recorder buckets instead of presenting a complete daily model or peak-hour advice. Absolute UTC coverage preserves valid 23-hour and 25-hour daylight-saving days.

- Period overview preserves measured zero and keeps missing daily/weekly/monthly data unavailable instead of using lifetime or another period. Recorder windows are explicit.
- Time-dependent tariff costs weight actual hourly consumption in the Home Assistant timezone; aggregate usage alone has no estimated time-tariff cost.

- Energy Email previews no longer substitute lifetime counters for daily, weekly or monthly energy, or missing measurements with zero.
- With HA Tools Email 2.1.2+, preview reads the server composer model used by manual sends and schedules, including exact Recorder windows and configured grid sources. Unavailable server previews stay unavailable.
- Keep measured zero and escape source names in the preview. Tariff absence remains explicit.
- Without the new backend, period previews and manual sends also use configured grid sources, complete hourly Recorder coverage and exact windows; incomplete data stops the send.

## 3.5.1 (2026-09-29)

- Use measured grid-import statistics with explicit empty/partial states, including missing and daylight-saving hours; never invent a rate or currency for Energy Email.
- Bundle pinned Chart.js locally and keep Energy Insights honest when recent Recorder statistics are absent.
- Let all three cards grow naturally in Sections and use compact administrator-only support links.

## 3.5.0 (2026-09-24)

- Energy Email: Energy Optimizer is now the single maintained source of `custom:ha-energy-email`. HA Tools Email & Reports 4.5.0 no longer ships its own copy; it keeps a thin wrapper that renders this card, so existing dashboards keep working in either load order.
- Energy Email: new always-free alias `ha-energy-optimizer-email` that the Email & Reports wrapper delegates to.
- Energy Email: SMTP hints now link to **Settings → Devices & services → HA Tools Email → Configure** (HA Tools Email 2.1.0) instead of the retired HA Tools panel, and the "not configured" state says what to set.
- Energy Email: the card-picker entry is registered once.

## 3.4.9 (2026-08-28)

- Isolation: persistence is now card-local per bundled IIFE, removing `window._haToolsPersistence` load-order coupling while retaining existing localStorage keys.
- Security: normalize values before inherited escaping and harden card, persisted schedule, device, preview and email HTML sinks against arrays/objects.
- Lifecycle: cancel deferred renders, chart work and toasts when bundled cards disconnect.
- Isolation: all three maintained cards render their own support footer inside their own shadow root instead of relying on the retired panel injector.
- Isolation: Energy Insights and Energy Email use component-local Bento CSS and ignore any pre-existing `window.HAToolsBentoCSS` value.
- Test: seed the legacy global helper and exercise all three bundled cards with hostile non-string configuration.

## 3.4.8 (2026-07-18)

- Fix: the visual card editor no longer opens blank. The card advertised an editor element (ha-energy-optimizer-editor) that was never registered; Home Assistant now falls back to its built-in editor.

## [3.4.7] - 2026-07-12

- Fix: `_drawHeatmap` is now wrapped in try/catch (errors logged via `console.error`, matching the other chart routines) and guards against a null 2D canvas context, so a heatmap drawing error can no longer break the whole render pass.
- Docs: README now documents that cost estimates fall back to a built-in 0.65/kWh rate until `peak_rate`/`energy_price` is configured, and that "current power" sums all W-unit sensors without de-duplication (overlapping sensors are double-counted).
- Chore: aligned bundle version header (was stale at 3.4.3).

## [3.4.6] - 2026-06-28

- Privacy/offline: both chart loaders now prefer the locally-vendored Chart.js (`/local/community/ha-tools/vendor/chart.umd.min.js`) and fall back to the CDN only if the local copy is absent, instead of loading from the CDN unconditionally. Consistent with the rest of the HA Tools suite; no chart breakage if the local copy is missing.

## [3.4.5] - 2026-06-27

- Fix: in dark themes the card title and header text rendered dark-on-dark — the main card stylesheet had no `:host(.bento-dark)` token override (the dark overrides existed only in the bundled panel/insights styles). Added the dark token mapping to the main styles so `--bento-text` and related tokens follow the active HA theme.

## [3.4.4] - 2026-06-27

- Fix: dashboard summary tiles and the power-draw banner used an invalid CSS gradient (`var(--primary)cc`) that resolved to no background, so tiles rendered as white text on a transparent background and looked blank. Replaced with `color-mix()` so the cards render correctly (fixes #1 "Screenshot doesn't show card").
- Fix: the data-source badge was hardcoded in Polish; it now renders in English ("Demo data — no kWh sensors" / "Data from N kWh sensor(s)").
- Docs: refreshed README screenshot to show the fully rendered card (summary tiles + 24-hour usage chart).

## [3.4.3] - 2026-06-15

- Theme: dark/light now follows the active Home Assistant theme (luminance of --card-background-color) instead of OS prefers-color-scheme.


## [3.4.2] - 2026-06-15

- Theme: dark/light now follows the active Home Assistant theme (luminance of --card-background-color) instead of OS prefers-color-scheme.


## [3.4.1] - 2026-06-15

- Theme: dark/light now follows the active Home Assistant theme (luminance of --card-background-color) instead of OS prefers-color-scheme.


All notable changes to **Energy Optimizer** are documented here.

## [3.4.0] - 2026-06-13

### Added
- `ha-energy-email` now progressively uses the HA Tools Email v2.0.0 websocket API for SMTP status, server-side `energy_report` schedules, and backend `send_now`.

### Changed
- Legacy service/manual send, input_text recipient discovery, and localStorage schedule fallback remain available when the websocket backend is unavailable.

## [3.3.0] - 2026-06-12

### Added
- Bundled the **Energy Insights** and **Energy Email** cards into this repo (IIFE-scoped, panel-mode safe) — ships three custom elements from one repo.

## [3.2.2] - 2026-06-12

### Fixed
- Initialise data structures in the constructor + render-error panel — full panel/sidebar mode support.

## [3.2.1] - 2026-06-12

### Fixed
- Guard `reduce` on empty energy data (panel crashed before render with default config).

## [3.2.0] - 2026-06-12

### Added
- `getGridOptions()` + panel-mode config defaults (works without `setConfig`).

## [3.1.2] - 2026-05-12

### Fixed
- Added `_esc(...)` helper and wrapped user-controllable interpolations (card title, currency) in render templates.
- Added LICENSE file (MIT).
- `hacs.json` now declares minimum Home Assistant version (`2024.1.0`).
- README rewritten to point to `CHANGELOG.md`, dropped stale inline changelog block.

## [3.1.1] - 2026-05-12

### Changed
- Internal release readiness improvements (no user-visible changes).

## [3.1.0] - 2026-03-19

### Added
- Dual-tariff support (peak / off-peak rates with configurable hours).
- Chart.js-powered visualizations.
- Dark mode and theme integration.
