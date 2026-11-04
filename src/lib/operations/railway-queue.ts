/**
 * 30-Day Railway Ticket Queue (OPS-06)
 * Sri Lanka Railways opens ticket reservations exactly 30 calendar days
 * prior to departure date at 09:30 AM Asia/Colombo time.
 * Operational alerts trigger at T-31 days to ensure queue readiness.
 */

import { addDays } from '../route-engine/date-utils';

export interface RailwayBookingWindow {
  travelDate: string; // YYYY-MM-DD
  ticketReleaseDate: string; // T-30 days
  tMinus31AlertDate: string; // T-31 days
  releaseTimeColombo: string; // '09:30 AM'
}

/**
 * Calculates the exact release window and alert date for Sri Lanka Railways reservations
 */
export function calculateRailwayBookingWindow(travelDate: string): RailwayBookingWindow {
  // Release date is exactly 30 days prior
  const ticketReleaseDate = addDays(travelDate, -30);
  // Alert date is 31 days prior (1 day before release)
  const tMinus31AlertDate = addDays(travelDate, -31);

  return {
    travelDate,
    ticketReleaseDate,
    tMinus31AlertDate,
    releaseTimeColombo: '09:30 AM',
  };
}

/**
 * Checks if tickets can currently be booked or if an alert should be raised
 */
export function getRailwayQueueStatus(
  travelDate: string,
  today: string
): 'UPCOMING' | 'ALERT_T_MINUS_31' | 'OPEN_READY_TO_BOOK' | 'PAST_DUE' {
  const window = calculateRailwayBookingWindow(travelDate);

  if (today < window.tMinus31AlertDate) {
    return 'UPCOMING';
  } else if (today === window.tMinus31AlertDate) {
    return 'ALERT_T_MINUS_31';
  } else if (today >= window.ticketReleaseDate && today <= travelDate) {
    return 'OPEN_READY_TO_BOOK';
  } else {
    return 'PAST_DUE';
  }
}
