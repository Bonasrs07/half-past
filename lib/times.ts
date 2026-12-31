// The calendar arithmetic, with no database and no clock of its own.
// A day is 'YYYY-MM-DD' and a time is minutes from midnight, both on the shop's own clock.

export const QUARTER = 15;
export const BREAK = 60;
export const DAYS_AHEAD = 7;

export interface Hours {
  opensAt: number;
  closesAt: number;
  closedOn: number;
}

export interface Moment {
  day: string;
  minute: number;
}

/** What the clock on the shop's wall says. */
export function clockIn(timeZone: string, now = new Date()): Moment {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return {
    day: `${get('year')}-${get('month')}-${get('day')}`,
    minute: Number(get('hour')) * 60 + Number(get('minute')),
  };
}

export function addDays(day: string, count: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export const weekday = (day: string): number => new Date(`${day}T00:00:00Z`).getUTCDay();

/** The days that can be booked, today included. */
export const bookableDays = (today: string): string[] =>
  Array.from({ length: DAYS_AHEAD }, (_, index) => addDays(today, index));

/** The quarters of an hour that an appointment holds: 9:00 for 45 minutes is 9:00, 9:15 and 9:30. */
export const quartersOf = (start: number, minutes: number): number[] =>
  Array.from({ length: Math.ceil(minutes / QUARTER) }, (_, index) => start + index * QUARTER);

/** Every start at which the whole appointment fits. */
export function freeStarts(options: {
  hours: Hours;
  breakAt: number;
  held: ReadonlySet<number>;
  minutes: number;
  day: string;
  now: Moment;
}): number[] {
  const { hours, breakAt, held, minutes, day, now } = options;
  if (weekday(day) === hours.closedOn || !bookableDays(now.day).includes(day)) return [];

  const starts: number[] = [];
  for (let start = hours.opensAt; start + minutes <= hours.closesAt; start += QUARTER) {
    const inThePast = day === now.day && start <= now.minute;
    const overBreak = start < breakAt + BREAK && start + minutes > breakAt;
    if (inThePast || overBreak) continue;
    if (quartersOf(start, minutes).some((quarter) => held.has(quarter))) continue;
    starts.push(start);
  }
  return starts;
}

export const clockText = (minute: number): string =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
