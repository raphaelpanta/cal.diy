# Research: Copy booking summary ("copy booking resume")

_Date: 2026-12-08 · Commit: 06531fbda0_

## Task
Add a "copy booking summary" action that puts the booking's **title, date, time (start–end) and time zone** on the clipboard, built only from data the page already has (no new query, no new endpoint). After copying, show a feedback to the user (e.g. toast). The summary must **not** be sent to any other service (no server call, no webhook, no analytics, no share API) — clipboard only.

Out of scope: copying attendees, location, meeting links or custom booking-question responses; sharing via e-mail/SMS/Web Share; any schema or API change.

## Current behavior

### Where title / date / time / time zone are shown today
There are two screens that show exactly these four fields:

**A. Public booking success / booking detail page — `/booking/[uid]`** (attendee and host both land here)
- View: `apps/web/modules/bookings/views/bookings-single-view.tsx` (`Success`, line 108). Data comes from `bookings-single-view.getServerSideProps.tsx` as props — everything needed is already in the client.
- **Time zone used for display** (`:136-139`): `props.tz` → else attendee's time zone (when `isSuccessBookingPage` and the `email` query param matches an attendee) → else browser `timeZone()` from `@calcom/web/lib/clock`.
- **12/24h** (`:171-173`, `:298-302`): `props.userTimeFormat` or browser locale; re-read from `localStorage` in an effect.
- **Title** (`:258-284`, `:599-607`): `eventName = getEventName(eventNameObject, true)`; for round-robin it shows `bookingInfo.title` instead. `data-testid="booking-title"`.
- **When** (`:609-635`): rendered by `RecurringBookings` (`:1219-1351`). Single booking: `formatToLocalizedDate(date, language, "full", tz)` + `formatToLocalizedTime(start/end, hour12: !is24h, timeZone: tz)` + `(formatToLocalizedTimezone(date, language, tz))` (`:1337-1349`). Duration comes from `calculatedDuration` state (`endTime - startTime`, set in effect `:304-307`), so it is `undefined` on the first render (component returns `null`, `:1233`).
- Recurring bookings (`allRemainingBookings` + `recurringBookings`) render a list of up to N occurrences with "time shift" badges (`:1237-1330`).
- Rescheduled bookings with `formerTime` render the old time struck-through above the new one (`:610-623`).
- Cancelled bookings render the time struck-through (`isCancelled`, `:292-296`).
- There is already an "Add to calendar" row (`:963+`), only when `!needsConfirmation && !isCancellationMode && isReschedulable && calculatedDuration` — a natural neighbour for a "Copy summary" button.
- The page is also rendered **inside embeds** (`useIsEmbed`, `:199`).

**B. Host's bookings list → Booking details sheet** (`/bookings/*`, logged-in host)
- `apps/web/modules/bookings/components/BookingDetailsSheet.tsx`. Title: `booking.title` (`:366-369`, `data-testid="booking-sheet-title"`). Time: `startTime/endTime = dayjs(...).tz(userTimeZone)` (`:228-229`), rendered by `WhenSection`/`DisplayTimestamp` (`:495-560`).
- **Inconsistency (verified):** `DisplayTimestamp` uses hard-coded English dayjs formats `"dddd, MMMM D, YYYY"` and `"h:mma"` (`:557-558`), ignoring the user's locale and 12/24h setting, while page A uses `Intl` helpers with locale + `is24h`.
- Row actions live in `apps/web/components/booking/actions/bookingActions.ts` (`getEditEventActions`, `getAfterEventActions`, … each returning `{ id, label, icon }`) and are rendered in `BookingActionsDropdown.tsx`. The list row (`apps/web/components/booking/BookingListItem.tsx`) formats times with `formatTime(…, userTimeFormat, userTimeZone)` (`:299-300`).

### Clipboard + feedback today (precedent)
- Hook: `packages/lib/hooks/useCopy.ts` → `copyToClipboard(text, { onSuccess, onFailure })`; uses `navigator.clipboard.writeText`, calls `onFailure` when there is no secure context / API; exposes `isCopied` that auto-resets after 3 s. Purely client-side — satisfies "don't send to another service".
- Canonical usage with toast: `apps/web/modules/settings/oauth/create/OAuthClientPreviewDialog.tsx:70-82` — `copyToClipboard(value, { onSuccess: () => showToast(t("client_id_copied"), "success"), onFailure: () => showToast(t("error"), "error") })`, button with `StartIcon="clipboard"` inside a `Tooltip content={t("copy_to_clipboard")}`.
- Weaker pattern (avoid): `event-types-listing-view.tsx:641-642` shows the success toast **before/independently of** the copy result.
- Toast: `showToast` from `@calcom/ui/components/toast` — already imported in `bookings-single-view.tsx:64` and `BookingActionsDropdown.tsx:18`.

### No server involvement needed
All four values are already in client props/state in both screens; the summary string can be built in the component (or a pure helper) and written with `useCopy`. No tRPC route, API route, or DB access is required.

## Relevant files
| File | Role | Likely to change? |
|---|---|---|
| `apps/web/modules/bookings/views/bookings-single-view.tsx` | Success/detail page; has `eventName`, `date`, `calculatedDuration`, `tz`, `is24h`, `language` | **Yes** (button + handler) if screen A is chosen |
| `apps/web/modules/bookings/components/BookingDetailsSheet.tsx` | Host booking details sheet | Yes if screen B is chosen |
| `apps/web/components/booking/actions/bookingActions.ts` + `BookingActionsDropdown.tsx` | Row action menu in bookings list | Maybe (if the action goes in the dropdown) |
| `packages/lib/hooks/useCopy.ts` | Clipboard hook | No (reuse) |
| `packages/lib/dayjs/index.ts` | `formatToLocalizedDate/Time/Timezone` | No (reuse) |
| New pure helper, e.g. `packages/features/bookings/lib/buildBookingSummaryText.ts` (name TBD) | Build the summary string, unit-testable | **Yes (new)** |
| `packages/i18n/locales/en/common.json` | New keys (button label, success toast, maybe line labels) | **Yes**; other 43 locales get filled by the translation pipeline |
| `apps/web/playwright/booking-pages.e2e.ts` | E2E for success page (`[data-testid=success-page]`) | Maybe (new e2e) |

## Data model
No change. Uses `Booking.title`, `startTime`, `endTime`, `Attendee.timeZone`, `User.timeZone`/`timeFormat` (already loaded). No migration.

## Existing tests
- No unit test for `bookings-single-view.tsx`. E2E coverage of the success page in `apps/web/playwright/booking-pages.e2e.ts` (e.g. `:124`, `:270-309`) asserts visibility / title, not clipboard.
- `apps/web/modules/bookings/components/BookingDetailsSheet.test.tsx` exists (Vitest + mocks) — a model if the sheet is chosen.
- `packages/lib/dayjs/formatToLocalizedTimezone.test.ts` covers the time-zone label helper.
- `packages/ui/components/toast/toast.test.tsx` covers toast rendering.
- No tests for `useCopy`. Nothing in `apps/web/playwright` reads the clipboard today (Playwright needs `context.grantPermissions(["clipboard-read","clipboard-write"])` to assert it).
- Gap / suggestion: a pure `buildBookingSummaryText` helper can be unit-tested in TZ=UTC with fixed dates, locales and 12/24h (and a `*.timezone.test.ts` if DST edge cases matter).

## Precedent / patterns to follow
- Copy + toast: `OAuthClientPreviewDialog.tsx:70-82` (success/failure toasts tied to the promise result).
- Date/time formatting identical to what the user sees: the `RecurringBookings` single-booking branch, `bookings-single-view.tsx:1337-1349`. Reusing the same helpers and `tz`/`is24h`/`language` guarantees the copied text matches the screen.
- Action menu items: `bookingActions.ts` `{ id, label, icon }` objects.
- Conventions: `CONTRIBUTING.md` (small PRs), i18n via `t()` keys in `en/common.json`; existing keys usable: `copy` ("Copy"), `copied` ("Copied!"), `copy_to_clipboard`, `error`, `what`, `when`, `timezone`.

## Risks and impact
- **Embeds:** the embed iframe is created with only `allow="payment"` (`packages/embeds/embed-core/src/embed.ts:339`). In a cross-origin iframe `navigator.clipboard.writeText` is blocked without `clipboard-write`, so copy will **fail inside embeds** (useCopy calls `onFailure`). Either hide the button when `isEmbed`, show an error toast, or add `clipboard-write` to the iframe `allow` (that is an embed-core change affecting all embedders — likely out of scope).
- **Insecure context:** on plain `http://` self-hosted instances (not localhost) `navigator.clipboard` is undefined → `onFailure`. Needs an error toast; a `document.execCommand("copy")` fallback is not present in the codebase.
- **Which time zone:** page A may show attendee tz, `props.tz`, or browser tz depending on query params — the copied text should use the same `tz` the page displays, otherwise it contradicts the screen.
- **First render:** `calculatedDuration` is `undefined` until an effect runs; the button must not build an end time from it before then (use `bookingInfo.endTime` directly instead).
- **Recurring / rescheduled / cancelled / pending / awaiting payment** bookings each render differently (see Current behavior) — the summary behaviour for each needs a decision.
- **Title source differs**: page A uses `getEventName(...)` (or `bookingInfo.title` for round-robin), sheet B uses `booking.title`.
- **Locale-sensitive output**: `Intl` output differs by browser/locale (e.g. narrow no-break space before "PM" in recent ICU), so unit tests must assert with the helpers or tolerate that.
- **Privacy**: title can contain attendee names (event name templates). Clipboard-only keeps it local; just don't add analytics/telemetry payloads with the text.
- API v2 / platform atoms: not affected unless the helper is placed in a shared package and reused by atoms (no need).

## Open questions
1. ✅ **Answered (2026-12-08): on the booking page** (`/booking/[uid]`, `bookings-single-view.tsx`) only. The details panel and the booking list menu are out of scope. **Where does the button live?** — Why it matters: determines the files touched, the user (attendee vs host) and test strategy. Evidence: page A `bookings-single-view.tsx:599-635`, sheet B `BookingDetailsSheet.tsx:366-394`, row menu `bookingActions.ts`. Options: A only (success page, attendee + host) / B only (host sheet or row menu) / both (shared helper).
2. ✅ **Answered (2026-12-08): localized.** The time zone uses its localized name (`formatToLocalizedTimezone`, as on screen), not the IANA id. Still open for the plan: labelled lines vs a single line (default: labelled lines). **Exact text format?** — Why it matters: tests and translations. Options: (a) labelled lines, e.g. `What: 30 Min Meeting between X and Y` / `When: Tuesday, December 8, 2026` / `10:00 AM - 10:30 AM` / `Time zone: Brasília Standard Time`; (b) single line `Title — Tue, Dec 8, 2026, 10:00–10:30 (America/Sao_Paulo)`. Also: tz as localized long name (what the page shows, `formatToLocalizedTimezone`) or IANA id (`America/Sao_Paulo`), or both?
3. ✅ **Answered (2026-12-08): same as what is displayed.** Reuse the page's `tz` (`:139`), `is24h` (`:171`) and `language` with the same helpers as `RecurringBookings` (`:1337-1349`). **Which time zone / 12-24h to use?** — Why it matters: copied text vs screen consistency. Evidence: `bookings-single-view.tsx:139`, `:171`; sheet uses `userTimeZone` and ignores 12/24h (`BookingDetailsSheet.tsx:557-558`). Recommendation: "same as currently displayed".
4. **Recurring bookings** — copy only the current occurrence, the series description (`getEveryFreqFor`) + first occurrence, or all listed dates? Evidence: `bookings-single-view.tsx:1237-1330`.
5. **Cancelled / rejected / rescheduled / pending / awaiting-payment bookings** — show the button at all? If rescheduled, copy only the new time? Evidence: `:292-296`, `:610-623`, `:963`.
6. **Embeds and insecure contexts** — hide the button in embeds, or show it and fall back to an error toast? Evidence: `embed.ts:339`, `useCopy.ts:14-31`.
7. **Feedback form** — toast only (`showToast(t("…copied"), "success")`), or also an in-button state change using `isCopied` (icon `check`, label "Copied!" for 3 s)? And error message on failure: generic `t("error")` or a specific one?

## Suggested next steps
- Q1–Q3 answered (2026-12-08). Scope is now `bookings-single-view.tsx` plus a helper and i18n keys; `BookingDetailsSheet.tsx` and `bookingActions.ts` won't change. Q4–Q7 can default to: current occurrence only, hide for cancelled, hide in embed, toast + error toast.
- Rough approach (for the plan phase, not decided): a pure helper `buildBookingSummaryText({ title, start, end, timeZone, locale, hour12, t })` reusing `formatToLocalizedDate/Time/Timezone`; a small `CopyBookingSummaryButton` using `useCopy` + `showToast` placed next to "Add to calendar" on page A; new i18n keys in `en/common.json`; unit tests for the helper and one Playwright test granting clipboard permissions.
