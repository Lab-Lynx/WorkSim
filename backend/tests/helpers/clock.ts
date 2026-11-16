import { vi } from 'vitest';

export const EXPIRY_WINDOW_MS = 48 * 60 * 60 * 1000; // 48h (Doc 14 §14.7, Doc 17 §17.1)
export const RESEND_COOLDOWN_MS = 60 * 1000; // 60s
export const REMINDER_DAYS_MS = 7 * 24 * 60 * 60 * 1000; // 7d
export const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15m

/**
 * Freezes system time to a specific Date or timestamp using Vitest fake timers.
 */
export function freezeTime(dateOrIso: string | Date | number = new Date()): void {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(dateOrIso));
}

/**
 * Advances the fake clock by milliseconds.
 */
export function advanceTime(ms: number): void {
  vi.advanceTimersByTime(ms);
}

/**
 * Advances the fake clock by minutes.
 */
export function advanceMinutes(minutes: number): void {
  advanceTime(minutes * 60 * 1000);
}

/**
 * Advances the fake clock by hours.
 */
export function advanceHours(hours: number): void {
  advanceTime(hours * 60 * 60 * 1000);
}

/**
 * Advances the fake clock by days.
 */
export function advanceDays(days: number): void {
  advanceTime(days * 24 * 60 * 60 * 1000);
}

/**
 * Restores real timers.
 */
export function restoreTime(): void {
  vi.useRealTimers();
}

/**
 * Utility to calculate a past date relative to a reference.
 */
export function timeAgo(ms: number, from: Date = new Date()): Date {
  return new Date(from.getTime() - ms);
}

/**
 * Utility to calculate a future date relative to a reference.
 */
export function timeFromNow(ms: number, from: Date = new Date()): Date {
  return new Date(from.getTime() + ms);
}

