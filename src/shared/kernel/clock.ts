/**
 * Source of the current time. Injected wherever business rules depend on "now"
 * (order cutoff times, delivery dates) so tests can control time.
 */
export interface Clock {
  now(): Date;
}

export const systemClock: Clock = { now: () => new Date() };
