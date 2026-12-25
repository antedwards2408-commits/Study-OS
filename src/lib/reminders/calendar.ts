import type { T } from "@/lib/i18n/translate";

// A calendar file with a study slot every day and the interview. Works in every calendar app,
// without email and without an account anywhere else.

const DAY_MS = 86_400_000;
/** Without an interview date the study slots go on for this long. */
const OPEN_ENDED_DAYS = 60;
/** 6 pm where the person is: the time has no zone on purpose. */
const STUDY_TIME = "180000";

const compact = (date: string) => date.replaceAll("-", "");
const escape = (text: string) => text.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
const addDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/** Lines may be 75 bytes long at most; the rest goes on the next line after a space. */
const fold = (line: string) => {
  let out = "";
  let size = 0;
  for (const char of line) {
    const bytes = Buffer.byteLength(char);
    if (size + bytes > 74) {
      out += "\r\n ";
      size = 1;
    }
    out += char;
    size += bytes;
  }
  return out;
};

export function studyCalendar(o: {
  userId: string;
  /** Today where the learner is, yyyy-mm-dd. */
  today: string;
  examDate: string | null;
  minutes: number;
  url: string;
  now: Date;
  t: T;
}): string {
  const stamp = o.now.toISOString().replace(/[-:]|\.\d+/g, "");
  const upcoming = o.examDate !== null && o.examDate >= o.today;
  // The last slot is the day before the interview.
  const days = upcoming ? Math.round((Date.parse(o.examDate!) - Date.parse(o.today)) / DAY_MS) : OPEN_ENDED_DAYS;
  const study =
    days > 0
      ? [
          "BEGIN:VEVENT",
          `UID:study-${o.userId}@studyos`,
          `DTSTAMP:${stamp}`,
          `DTSTART:${compact(o.today)}T${STUDY_TIME}`,
          `DURATION:PT${o.minutes}M`,
          `RRULE:FREQ=DAILY;COUNT=${days}`,
          `SUMMARY:${escape(o.t("Study civics, {n} minutes", { n: o.minutes }))}`,
          `DESCRIPTION:${escape(o.t("Today's plan: {url}", { url: `${o.url}/exam` }))}`,
          `URL:${o.url}/exam`,
          "BEGIN:VALARM",
          "ACTION:DISPLAY",
          `DESCRIPTION:${escape(o.t("Study civics"))}`,
          "TRIGGER:PT0S",
          "END:VALARM",
          "END:VEVENT",
        ]
      : [];
  const interview = upcoming
    ? [
        "BEGIN:VEVENT",
        `UID:interview-${o.userId}@studyos`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${compact(o.examDate!)}`,
        `DTEND;VALUE=DATE:${compact(addDays(o.examDate!, 1))}`,
        `SUMMARY:${escape(o.t("Citizenship interview"))}`,
        `DESCRIPTION:${escape(o.t("Check the time and address on your appointment notice from USCIS."))}`,
        "END:VEVENT",
      ]
    : [];
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//PassN400//Study plan//EN`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...study,
    ...interview,
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
