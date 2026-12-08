import type { TFunction } from "i18next";
import { describe, expect, it, vi } from "vitest";

import * as dayjsLib from "@calcom/lib/dayjs";

import type { GetBookingSummaryTextParams } from "./getBookingSummaryText";
import { getBookingSummaryText } from "./getBookingSummaryText";

const mockT = ((key: string) => key) as TFunction;

const baseParams: GetBookingSummaryTextParams = {
  title: "30 min between Pro Example and testBooker",
  startTime: new Date("2026-12-08T13:00:00Z"),
  endTime: new Date("2026-12-08T13:30:00Z"),
  timeZone: "America/Sao_Paulo",
  locale: "en",
  hour12: true,
  t: mockT,
};

const getLines = (text: string): string[] => text.split("\n");

describe("getBookingSummaryText", () => {
  it("formats title, date, 12h time and tz name in en", () => {
    const [what, when, timezone, ...rest] = getLines(getBookingSummaryText(baseParams));

    expect(rest).toHaveLength(0);
    expect(what).toBe("what: 30 min between Pro Example and testBooker");
    expect(when).toMatch(/^when: Tuesday, December 8, 2026 10:00\sAM - 10:30\sAM$/);
    expect(timezone.startsWith("timezone: ")).toBe(true);
    expect(timezone).toContain("Bras");
  });

  it("uses 24h clock when hour12 is false", () => {
    const [, when] = getLines(getBookingSummaryText({ ...baseParams, hour12: false }));

    expect(when).toContain("10:00 - 10:30");
    expect(when).not.toMatch(/AM|PM/);
  });

  it("converts to the given time zone", () => {
    const [, when] = getLines(
      getBookingSummaryText({ ...baseParams, timeZone: "Asia/Tokyo", hour12: false })
    );

    expect(when).toContain("Tuesday, December 8, 2026");
    expect(when).toContain("22:00");
  });

  it("uses the given locale", () => {
    const [, when] = getLines(getBookingSummaryText({ ...baseParams, locale: "pt-BR" }));

    expect(when).toContain("8 de dezembro de 2026");
  });

  it("accepts ISO strings for start and end time", () => {
    const fromStrings = getBookingSummaryText({
      ...baseParams,
      startTime: "2026-12-08T13:00:00.000Z",
      endTime: "2026-12-08T13:30:00.000Z",
    });

    expect(fromStrings).toBe(getBookingSummaryText(baseParams));
  });

  it("falls back to the IANA id when Intl returns no tz name", () => {
    const spy = vi.spyOn(dayjsLib, "formatToLocalizedTimezone").mockReturnValue(undefined);

    const [, , timezone] = getLines(getBookingSummaryText(baseParams));

    expect(timezone).toBe("timezone: America/Sao_Paulo");
    spy.mockRestore();
  });
});
