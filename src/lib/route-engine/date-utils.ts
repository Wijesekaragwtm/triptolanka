/**
 * Pure Calendar-Date Arithmetic for Asia/Colombo (UTC+05:30)
 * ROUTE-06 non-negotiable rule:
 * Operates purely on YYYY-MM-DD calendar date strings.
 * Never uses toISOString() or native UTC conversions that cause date-shift drift.
 */

export function parseDateString(dateStr: string): { year: number; month: number; day: number } {
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3 || isNaN(parts[0]) || isNaN(parts[1]) || isNaN(parts[2])) {
    throw new Error(`Invalid calendar date string format (expected YYYY-MM-DD): "${dateStr}"`);
  }
  return { year: parts[0], month: parts[1], day: parts[2] };
}

export function formatDateParts(year: number, month: number, day: number): string {
  const mm = month.toString().padStart(2, "0");
  const dd = day.toString().padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  const days = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return days[month - 1];
}

/**
 * Adds an integer number of whole calendar days to a YYYY-MM-DD string.
 */
export function addDays(dateStr: string, daysToAdd: number): string {
  let { year, month, day } = parseDateString(dateStr);
  day += daysToAdd;

  while (day > daysInMonth(year, month)) {
    day -= daysInMonth(year, month);
    month++;
    if (month > 12) {
      month = 1;
      year++;
    }
  }

  while (day < 1) {
    month--;
    if (month < 1) {
      month = 12;
      year--;
    }
    day += daysInMonth(year, month);
  }

  return formatDateParts(year, month, day);
}

/**
 * Returns whole calendar days between two YYYY-MM-DD strings (date2 - date1).
 */
export function differenceInCalendarDays(dateStr1: string, dateStr2: string): number {
  const p1 = parseDateString(dateStr1);
  const p2 = parseDateString(dateStr2);

  // Use UTC midnight timestamps strictly for ordinal calendar day arithmetic
  const utc1 = Date.UTC(p1.year, p1.month - 1, p1.day);
  const utc2 = Date.UTC(p2.year, p2.month - 1, p2.day);
  return Math.round((utc2 - utc1) / (1000 * 60 * 60 * 24));
}

/**
 * Checks whether a given calendar date string falls between start and end (inclusive).
 */
export function isDateWithinRange(targetDate: string, startDate: string, endDate: string): boolean {
  return targetDate >= startDate && targetDate <= endDate;
}

/**
 * Returns today's calendar date in Asia/Colombo (YYYY-MM-DD) without using toISOString() (ROUTE-06, QUAL-03).
 */
export function getTodayColombo(now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(now);
}


