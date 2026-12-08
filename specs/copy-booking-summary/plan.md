# Plan: Copy booking summary

_Date: 2026-12-08 · Commit: 06531fbda0 · Research: `specs/copy-booking-summary/research.md`_
_Status: **implemented** (approved 2026-12-08 via `/implement`; assumptions Q2-layout, Q4–Q7 accepted). Branch `feat/exercicio-005`_

## Task
Add a "Copy booking summary" button to the booking page (`/booking/[uid]`). It copies the booking's title, date, start–end time and time zone to the clipboard, formatted exactly as the page shows them, and gives success or error feedback with a toast. Everything happens in the browser: no new endpoint or query, and nothing is sent to any service. The host's booking details panel and the bookings list are not changed.

Research check: no commits touched the relevant files since `06531fbda0` (`git log 06531fbda0..HEAD` is empty for `apps/web/modules/bookings`, `packages/lib/hooks`, `packages/lib/dayjs`, `packages/i18n/locales/en`). The line numbers below were re-read at HEAD.

## Decisions and assumptions
| # | Question (from research) | Resolution | Status |
|---|---|---|---|
| Q1 | Where does the button live? | Only on the booking page, `bookings-single-view.tsx` | Answered |
| Q2 | Text format / time-zone form | Time zone uses its localized name (`formatToLocalizedTimezone`), like the page. Layout is 3 labelled lines using existing keys `what` / `when` / `timezone` (see Approach) | Answered (localized) · **layout Assumed — confirm** |
| Q3 | Which tz / 12-24h / locale | Same as displayed: the page's `tz` (`:139`), `is24h` (`:171`) and `i18n.language` | Answered |
| Q4 | Recurring bookings | Copy only this booking (its own `startTime`/`endTime`), not the series list | **Assumed — confirm** |
| Q5 | Cancelled / rescheduled / pending / awaiting payment | Hidden when `isCancelled` or in cancellation mode (`cancel` query). Shown for pending and awaiting-payment bookings. A rescheduled booking copies only the new time, not the struck-through `formerTime` | **Assumed — confirm** |
| Q6 | Embeds / insecure context | Hidden when `isEmbed`, because the iframe has only `allow="payment"` and copying would always fail. In an insecure context `useCopy` calls `onFailure`, which shows an error toast | **Assumed — confirm** |
| Q7 | Feedback form | Toast only: success `booking_summary_copied`, failure `copy_booking_summary_failed`. No change to the button's own state | **Assumed — confirm** |

## Approach
A pure helper, `getBookingSummaryText`, builds the text using the same `@calcom/lib/dayjs` formatters as the "When" section on the page (`RecurringBookings`, single-booking branch, `bookings-single-view.tsx:1337-1349`), so the copied text matches the screen. The view adds a secondary button that calls `useCopy().copyToClipboard`, with `showToast` in `onSuccess`/`onFailure`. This follows the precedent in `OAuthClientPreviewDialog.tsx:70-82`.

Example output (en, 12h, America/Sao_Paulo):
```
What: 30 min between Pro Example and testBooker
When: Tuesday, December 8, 2026 10:00 AM - 10:30 AM
Timezone: Brasilia Standard Time
```

Alternative not chosen: reading the rendered DOM text (`innerText` of the "When" cell). It is fragile, includes the recurring list and badges, and can't be unit-tested.

## Proposed changes

### Step 1 — Pure helper that builds the summary text
- **New** `packages/features/bookings/lib/getBookingSummaryText.ts`, next to `getCalendarLinks.ts`, which is also a client-side helper that takes `t`:
  ```ts
  export function getBookingSummaryText(params: {
    title: string;
    startTime: Date | string;
    endTime: Date | string;
    timeZone: string;
    locale: string;
    hour12: boolean;
    t: TFunction;
  }): string
  ```
  Returns three lines joined with `\n`:
  1. `` `${t("what")}: ${title}` ``
  2. `` `${t("when")}: ${formatToLocalizedDate(start, locale, "full", timeZone)} ${formatToLocalizedTime({ date: start, locale, hour12, timeZone })} - ${formatToLocalizedTime({ date: end, locale, hour12, timeZone })}` ``
  3. `` `${t("timezone")}: ${formatToLocalizedTimezone(start, locale, timeZone) ?? timeZone}` ``

  `start`/`end` are `dayjs.utc(startTime)` / `dayjs.utc(endTime)`. It doesn't use `calculatedDuration`, which is `undefined` on the first render (research, risks).

**Verify:** new `packages/features/bookings/lib/getBookingSummaryText.test.ts` (Vitest, `mockT = (k) => k` as in `getCalendarLinks.test.ts:28`). Fixed booking `2026-12-08T13:00:00Z`–`13:30:00Z`:
- `"formats title, date, 12h time and tz name in en"`: `timeZone: "America/Sao_Paulo"`, `locale: "en"`, `hour12: true`. Line 1 is `what: <title>`. Line 2 matches `/^when: Tuesday, December 8, 2026 10:00\sAM - 10:30\sAM$/` (`\s` covers the narrow no-break space newer ICU puts before AM/PM). Line 3 starts with `timezone: ` and contains `Bras`.
- `"uses 24h clock when hour12 is false"`: line 2 contains `10:00 - 10:30` and no `AM`/`PM`.
- `"converts to the given time zone"`: `timeZone: "Asia/Tokyo"` → line 2 contains `Tuesday, December 8, 2026` and `22:00` (with `hour12: false`).
- `"uses the given locale"`: `locale: "pt-BR"` → line 2 contains `8 de dezembro de 2026`.
- `"falls back to the IANA id when Intl returns no tz name"`: mock `formatToLocalizedTimezone` to return `undefined` → line 3 is `timezone: America/Sao_Paulo`.

Command: `yarn test packages/features/bookings/lib/getBookingSummaryText.test.ts`

### Step 2 — Translation keys
- `packages/i18n/locales/en/common.json`: add three keys, next to `"add_to_calendar"` (`:449`):
  - `"copy_booking_summary": "Copy booking summary"`
  - `"booking_summary_copied": "Booking summary copied to clipboard"`
  - `"copy_booking_summary_failed": "Could not copy the booking summary"`
- The other 43 locales are not edited by hand. They fall back to `en` until the translation pipeline fills them in, which is the repo's usual practice for new keys.

**Verify:** the JSON still parses (`yarn lint`, or `node -e "require('./packages/i18n/locales/en/common.json')"`). The keys are used in Step 3.

### Step 3 — Button on the booking page
`apps/web/modules/bookings/views/bookings-single-view.tsx`:
- Imports: `useCopy` from `@calcom/lib/hooks/useCopy` and `getBookingSummaryText` from `@calcom/features/bookings/lib/getBookingSummaryText`. `showToast` (`:64`) and `Button` (`:53`) are already imported.
- In `Success`: `const { copyToClipboard } = useCopy();` with the other hooks, near `:171-178`.
- Pull out the displayed title so the screen and the copied text can't diverge. The expression at `:603-607` becomes `const displayedTitle = isRoundRobin && typeof bookingInfo.title === "string" ? bookingInfo.title : eventName;` after `eventName` (`:284`), and `:603-607` renders `{displayedTitle}`. The behaviour is identical.
- Read the language from `useLocale` in `Success`. Today only `t` is destructured (`:109`); change it to `const { t, i18n: { language } } = useLocale();`.
- Handler:
  ```ts
  const handleCopySummary = () =>
    copyToClipboard(
      getBookingSummaryText({ title: displayedTitle, startTime: bookingInfo.startTime,
        endTime: bookingInfo.endTime, timeZone: tz, locale: language, hour12: !is24h, t }),
      {
        onSuccess: () => showToast(t("booking_summary_copied"), "success"),
        onFailure: () => showToast(t("copy_booking_summary_failed"), "error"),
      }
    );
  ```
- Render the button right after the details grid closes (`:842`, the `</div>` after the custom responses) and inside the centered `mb-8 mt-6 text-center` container, when `!isCancelled && !isCancellationMode && !isEmbed`:
  ```tsx
  <div className="mt-6 flex justify-center">
    <Button color="secondary" size="sm" StartIcon="clipboard"
      data-testid="copy-booking-summary" onClick={handleCopySummary}>
      {t("copy_booking_summary")}
    </Button>
  </div>
  ```
  `<Toaster position="bottom-right" />` is already rendered on this page (`:1161`), so the toasts appear.

**Verify:**
- `yarn type-check`, `yarn lint`.
- E2E: add a test to the `pro user` describe in `apps/web/playwright/booking-pages.e2e.ts` (`:133`), modelled on `"book an event first day in next month"` (`:144`):
  `test("can copy the booking summary from the success page")`:
  1. `context.grantPermissions(["clipboard-read", "clipboard-write"])`.
  2. Book the first event (same helpers as at `:144`). Expect `[data-testid=success-page]`.
  3. Click `[data-testid=copy-booking-summary]`. Expect the toast text `Booking summary copied to clipboard`.
  4. `page.evaluate(() => navigator.clipboard.readText())`. It contains the text of `[data-testid=booking-title]` and three lines starting with `What:`, `When:` and `Timezone:`.

  Also assert the button is **not** visible after cancelling, by extending `"Can cancel the recently created booking and shouldn't be allowed to reschedule it"` (`:217`) with `await expect(page.locator('[data-testid="copy-booking-summary"]')).toBeHidden()`.

  Command: `yarn test-e2e apps/web/playwright/booking-pages.e2e.ts`. It needs `yarn dx` and `NEXTAUTH_URL=http://localhost:3000`. If e2e can't run in this environment, `implementation.md`/the PR will say so and the manual check below becomes mandatory.
- Manual check (`yarn dev`): book `/pro/30min` as attendee. On the success page, click "Copy booking summary" → a success toast appears, and pasting into a text editor gives the 3 lines with the same date/time/tz as the "When" section. Switch the page's time format (log in as `pro` with 24h set) → the paste uses 24h. Open `/booking/<uid>?cancel=true` → no button. Open the cancelled booking → no button. Open the page over a LAN IP on `http://` (insecure context) → error toast.

## Verification summary
- [ ] `yarn test packages/features/bookings/lib/getBookingSummaryText.test.ts`
- [ ] `yarn type-check`
- [ ] `yarn lint`
- [ ] `yarn test-e2e apps/web/playwright/booking-pages.e2e.ts` (new copy test and the cancelled-booking assertion)
- [ ] Manual check: success toast, pasted text matches the screen, 24h, hidden on cancelled/cancel mode, error toast in an insecure context

## Risks and rollback
- **Only one view changes**, plus a new helper and 3 new i18n keys. No API v2, platform atoms, schema, e-mail or webhook impact. `getBookingSummaryText` has no callers outside this view.
- **The `displayedTitle` refactor** touches the "What" cell, which the e2e tests check through `data-testid="booking-title"`. The output is identical, and existing e2e tests that assert the title catch any regression.
- **Locale/ICU differences**: the copied text varies by browser locale and ICU version by design (it matches the screen). The unit tests use `\s` and substring assertions to avoid brittleness.
- **Privacy**: the text can contain attendee names (event-name templates). It only goes to the local clipboard; no logging or analytics of the text is added.
- **Rollback**: revert the PR. There is no data migration or persisted state.

## Out of scope
- Booking details panel / bookings list action (`BookingDetailsSheet.tsx`, `bookingActions.ts`).
- Fixing the hard-coded English `h:mma` format in `BookingDetailsSheet.tsx:557-558` (research finding). Could be a separate cleanup.
- Enabling the clipboard in embeds (adding `clipboard-write` to the iframe `allow` in `packages/embeds/embed-core/src/embed.ts:339`).
- Copying location, attendees, meeting link or the full recurring series; a Web Share / `mailto:` option.
- Translating the new keys into the other 43 locales by hand.

## Deviations
- **Extra commit** `b4937c9601`: added explicit types (`GetBookingSummaryTextParams`, `string[]`) in the unit test and `(): void` on `handleCopySummary` to clear biome `useExplicitType` notices. There is no behaviour change.
- **Extra unit test** `"accepts ISO strings for start and end time"`, because `bookingInfo.startTime` can be serialized as a string in page props.
- **Button** has `type="button"`, which the plan didn't mention, so it can never submit a surrounding form.
- **E2E** asserts the first clipboard line equals `What: <booking-title text>` exactly, which is stricter than "contains".
- **Manual checks** (24h, `?cancel=true`, insecure context) were not done by the implementer. The e2e test covers the success toast, the clipboard content and the cancelled-booking case. The rest is left for the reviewer.

## Changelog
- 2026-12-08 — first version
- 2026-12-08 — implemented on `feat/exercicio-005`; deviations recorded above
