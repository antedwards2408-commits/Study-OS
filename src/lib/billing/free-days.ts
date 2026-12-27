// Days on which everything is free for everyone. The access itself is a pass in the database that ends
// by itself (migrations 0013 and 0014); this is only what the site says about it. Pure, also for the browser.

/** The end of January 15, 2027 in Los Angeles. Must equal free_days_end() in the database. */
export const FREE_DAYS_END = "2027-01-16T08:00:00.000Z";

export const freeDaysOn = (now: number = Date.now()): boolean => now < Date.parse(FREE_DAYS_END);

/** Whether access that ends then is the free pass. */
export const isFreePass = (endsAt: string | null): boolean =>
  endsAt !== null && Date.parse(endsAt) === Date.parse(FREE_DAYS_END);

/** The last free day, such as "January 15". */
export const lastFreeDay = (locale: string): string =>
  new Date(Date.parse(FREE_DAYS_END) - 1).toLocaleDateString(locale, {
    month: "long",
    day: "numeric",
    timeZone: "America/Los_Angeles",
  });
