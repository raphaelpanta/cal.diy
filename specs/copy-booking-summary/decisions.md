# Copy Booking Summary Decisions

## ADR-001: Scope, format and source of the copied text

### Context
The booking page (`/booking/[uid]`) shows title, date, time range and time zone. Users want to copy these without the text going to any service. Research: `research.md`. Plan: `plan.md`.

### Options Considered
1. Build the text with a pure helper that uses the same `@calcom/lib/dayjs` formatters, time zone, 12/24h setting and locale as the page. It is testable and always matches the screen.
2. Copy the rendered DOM text of the "When" cell. It is fragile, includes recurring lists and badges, and can't be unit-tested.

### Decision
Option 1 (`packages/features/bookings/lib/getBookingSummaryText.ts`). Answered by the user on 2026-12-08: booking page only; the time zone uses its localized name; time zone, 12/24h and locale are the same as displayed. Accepted with plan approval on 2026-12-08:
- Three labelled lines (`What` / `When` / `Timezone`), reusing the existing keys.
- Only this booking's own start/end is copied; a recurring series is not listed.
- Hidden for cancelled bookings, in cancellation mode (`?cancel=true`) and in embeds. Shown for pending and awaiting-payment bookings.
- Feedback is a toast only, for both success and failure.

### Consequences
- The copy fails inside embeds, because the iframe has only `allow="payment"`, so the button is hidden there.
- An insecure context (plain `http://` on a non-localhost host) shows the failure toast.
- The host booking details panel still uses hard-coded English time formats. That is out of scope and could be a separate cleanup.
