/**
 * How much of the shared advisor allowance one account may use.
 *
 * The free tier is capped per OpenRouter account — 20 requests a minute and
 * 1,000 a day — and every user shares it, so one person asking all day would
 * close the advisor for everyone else. This is one account's slice of that day.
 */
export const ADVISOR_REQUESTS_PER_DAY = 20;
