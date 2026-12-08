import type { TFunction } from "i18next";

import dayjs from "@calcom/dayjs";
import { formatToLocalizedDate, formatToLocalizedTime, formatToLocalizedTimezone } from "@calcom/lib/dayjs";

export type GetBookingSummaryTextParams = {
  title: string;
  startTime: Date | string;
  endTime: Date | string;
  timeZone: string;
  locale: string;
  hour12: boolean;
  t: TFunction;
};

/**
 * Builds a plain-text summary (title, date, time range and time zone) of a booking,
 * formatted the same way the booking page displays it. Runs entirely on the client.
 */
export function getBookingSummaryText({
  title,
  startTime,
  endTime,
  timeZone,
  locale,
  hour12,
  t,
}: GetBookingSummaryTextParams): string {
  const start = dayjs.utc(startTime);
  const end = dayjs.utc(endTime);

  const date = formatToLocalizedDate(start, locale, "full", timeZone);
  const startLabel = formatToLocalizedTime({ date: start, locale, hour12, timeZone });
  const endLabel = formatToLocalizedTime({ date: end, locale, hour12, timeZone });
  const timeZoneLabel = formatToLocalizedTimezone(start, locale, timeZone) ?? timeZone;

  return [
    `${t("what")}: ${title}`,
    `${t("when")}: ${date} ${startLabel} - ${endLabel}`,
    `${t("timezone")}: ${timeZoneLabel}`,
  ].join("\n");
}
