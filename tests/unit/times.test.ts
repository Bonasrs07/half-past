import { describe, expect, it } from 'vitest';
import { addDays, bookableDays, clockIn, clockText, freeStarts, quartersOf, weekday } from '../../lib/times';

const hours = { opensAt: 540, closesAt: 720, closedOn: 0 }; // 9:00 to 12:00, closed on Sunday
const monday = '2027-01-04';
const before = { day: '2027-01-03', minute: 600 };
const free = (options: Partial<Parameters<typeof freeStarts>[0]> = {}) =>
  freeStarts({ hours, breakAt: 1440, held: new Set(), minutes: 60, day: monday, now: before, ...options }).map(clockText);

describe('free starts', () => {
  it('leaves out starts that would run past closing time', () => {
    expect(free()).toEqual(['09:00', '09:15', '09:30', '09:45', '10:00', '10:15', '10:30', '10:45', '11:00']);
  });

  it('leaves out starts that would run into a held quarter, and allows ending right before it', () => {
    expect(free({ held: new Set(quartersOf(600, 30)) })).toEqual(['09:00', '10:30', '10:45', '11:00']);
  });

  it('keeps the break free', () => {
    expect(free({ breakAt: 600 })).toEqual(['09:00', '11:00']);
  });

  it('never offers the past, not even the minute that is running', () => {
    expect(free({ now: { day: monday, minute: 645 } })).toEqual(['11:00']);
    expect(free({ now: { day: '2027-01-05', minute: 0 } })).toEqual([]);
  });

  it('offers nothing on the closed day, after the last bookable day or on a day that does not exist', () => {
    expect(free({ day: '2027-01-03' })).toEqual([]);
    expect(free({ day: '2027-01-11' })).toEqual([]);
    expect(free({ day: '' })).toEqual([]);
  });
});

describe('the clock on the wall', () => {
  it('differs from shop to shop at the same moment', () => {
    const moment = new Date('2027-01-01T01:30:00Z');
    expect(clockIn('Europe/Lisbon', moment)).toEqual({ day: '2027-01-01', minute: 90 });
    expect(clockIn('America/Sao_Paulo', moment)).toEqual({ day: '2026-12-31', minute: 22 * 60 + 30 });
  });

  it('follows summer time', () => {
    expect(clockIn('Europe/Lisbon', new Date('2027-07-01T09:00:00Z')).minute).toBe(600);
  });

  it('says 0 at midnight, not 24', () => {
    expect(clockIn('Europe/Lisbon', new Date('2027-01-01T00:00:00Z')).minute).toBe(0);
  });
});

it('counts days over the end of a month and a year', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(bookableDays('2027-02-26').at(-1)).toBe('2027-03-04');
  expect(weekday('2027-01-03')).toBe(0);
});
