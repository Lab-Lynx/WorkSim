const INVALID_DATE = '—';

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const dateTimeFormatter = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function getDateParts(date: Date): Record<string, string> {
  return Object.fromEntries(
    dateFormatter.formatToParts(date).map(({ type, value }) => [type, value])
  );
}

function getDateTimeParts(date: Date): Record<string, string> {
  return Object.fromEntries(
    dateTimeFormatter.formatToParts(date).map(({ type, value }) => [type, value])
  );
}

function parseDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;

  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(iso: string | null | undefined): string {
  const date = parseDate(iso);
  if (!date) return INVALID_DATE;

  const { day, month, year } = getDateParts(date);
  return `${day} ${month} ${year}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  const date = parseDate(iso);
  if (!date) return INVALID_DATE;

  const { day, month, year, hour, minute } = getDateTimeParts(date);
  return `${day} ${month} ${year}, ${hour}:${minute}`;
}

/** "5400.00" becomes "5,400 ETB". The amount stays a string, so no cents are lost. */
export function formatAmount(amount: string, currency = 'ETB'): string {
  const [whole, ...cents] = amount.replace(/\.0+$/, '').split('.');
  const grouped = whole.startsWith('0') ? whole : whole.replace(/\B(?=(\d{3})+$)/g, ',');
  return `${[grouped, ...cents].join('.')} ${currency}`;
}

/** Time left, as "1:05:09" or "4:59". Null when the date is missing or not valid. */
export function formatCountdown(
  expiresAt: string | null | undefined,
  now: number = Date.now()
): string | null {
  const end = parseDate(expiresAt);
  if (!end) return null;

  const total = Math.max(0, Math.ceil((end.getTime() - now) / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`
    : `${minutes}:${seconds}`;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * How long has passed since `iso`, as "4 days", "3 hours" or "18 minutes". Null when the date is
 * missing or not valid, so a caller can fall back to "—".
 */
export function formatSince(
  iso: string | null | undefined,
  now: number = Date.now()
): string | null {
  const start = parseDate(iso);
  if (!start) return null;

  const passed = Math.max(0, now - start.getTime());
  const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'}`;
  if (passed >= DAY) return plural(Math.floor(passed / DAY), 'day');
  if (passed >= HOUR) return plural(Math.floor(passed / HOUR), 'hour');
  return plural(Math.floor(passed / MINUTE), 'minute');
}

/** 0.256 becomes "26%". */
export const formatPercent = (share: number): string => `${Math.round(share * 100)}%`;

export function formatScore(value: number): string {
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 1,
    useGrouping: false,
  }).format(value);
}
