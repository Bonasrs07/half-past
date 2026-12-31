import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { book, cancel, readBook, readTimes, VISITOR_LIMIT, type BookingRequest } from '../../lib/booking';
import type { NewBooking } from '../../lib/store';
import { addDays } from '../../lib/times';
import { DATABASES, type OpenStore } from './stores';

const CLOCKS = 'pell-street-clocks';
const DOGS = 'marrow-lane-dogs';
const now = new Date('2027-01-05T08:00:00Z'); // a Tuesday
const day = '2027-01-06';

const request = (change: Partial<BookingRequest> = {}): BookingRequest => ({
  staffId: 'ines',
  serviceId: 'tuning', // an hour
  customer: 'Clio Hartmann',
  day,
  minute: 600,
  ...change,
});

describe.each(DATABASES)('booking on %s', (_name, open) => {
  let db: OpenStore;
  const bookClocks = (change?: Partial<BookingRequest>, at = now) => book(db.store, CLOCKS, request(change), at);
  const outcome = (work: Promise<unknown>) =>
    work.then(
      () => 'booked',
      (error: { code?: string }) => error.code,
    );
  const count = async (table: string) => Number((await db.sql(`SELECT count(*) AS n FROM ${table}`))[0]!['n']);

  beforeAll(async () => {
    db = await open();
  });
  afterAll(() => db.close());
  beforeEach(async () => {
    await db.sql('DELETE FROM bookings');
    await db.sql('DELETE FROM demo_days');
  });

  describe('one time, one booking', () => {
    it('gives a time to one of 25 requests that arrive together', async () => {
      const outcomes = await Promise.all(Array.from({ length: 25 }, () => outcome(bookClocks())));
      expect(outcomes.filter((it) => it === 'booked')).toHaveLength(1);
      expect(outcomes.filter((it) => it === 'taken')).toHaveLength(24);
      expect(await count('bookings')).toBe(1);
    });

    it('never lets two overlap when the starts differ, and leaves nothing of the refused ones', async () => {
      const starts = [540, 555, 570, 585, 600, 615, 630, 645, 660, 675, 690, 705, 720];
      const outcomes = await Promise.all([...starts, ...starts].map((minute) => outcome(bookClocks({ minute }))));

      expect(new Set(outcomes)).toEqual(new Set(['booked', 'taken']));
      const booked = (await db.store.bookingsOn('clocks', day)).map(({ minute }) => minute);
      booked.slice(1).forEach((minute, index) => expect(minute - booked[index]!).toBeGreaterThanOrEqual(60));
      expect(booked).toHaveLength(outcomes.filter((it) => it === 'booked').length);
      expect(await count('held_quarters')).toBe(booked.length * 4);
    });

    it('refuses an overlap of a single quarter, at the start and at the end', async () => {
      await bookClocks({ minute: 600 });
      expect(await outcome(bookClocks({ minute: 555 }))).toBe('taken');
      expect(await outcome(bookClocks({ minute: 645 }))).toBe('taken');
    });

    it('allows one right after another, and the same time with someone else or on another day', async () => {
      await bookClocks({ minute: 600 });
      await bookClocks({ minute: 660 });
      await bookClocks({ staffId: 'tobias' });
      await bookClocks({ day: '2027-01-07' });
      expect(await count('bookings')).toBe(4);
    });
  });

  describe('cancelling', () => {
    it('frees the time, and works once', async () => {
      const { code } = await bookClocks();
      await cancel(db.store, code);
      expect(await count('held_quarters')).toBe(0);
      expect(await outcome(cancel(db.store, code))).toBe('no_such_booking');
      expect(await outcome(bookClocks())).toBe('booked');
    });

    it('needs the code, which is not in the database', async () => {
      const { code } = await bookClocks();
      const [row] = await db.sql('SELECT * FROM bookings');
      expect(JSON.stringify(Object.values(row!).map(String))).not.toContain(code);
      expect(await outcome(cancel(db.store, String(row!['id'])))).toBe('no_such_booking');
      expect(await outcome(cancel(db.store, String(row!['code_hash'])))).toBe('no_such_booking');
      expect(await count('bookings')).toBe(1);
    });
  });

  describe('one shop, one book', () => {
    it("opens with the owner's key and shows only that shop", async () => {
      await bookClocks();
      const { bookings } = await readBook(db.store, CLOCKS, 'demo-key-clocks', day, now);
      expect(bookings).toContainEqual(expect.objectContaining({ customer: 'Clio Hartmann', minute: 600, byVisitor: true }));
      expect(new Set(bookings.map(({ staffId }) => staffId))).toEqual(new Set(['ines', 'tobias']));
    });

    it('answers a wrong key exactly like a shop that does not exist', async () => {
      const failure = (slug: string, key: string) => readBook(db.store, slug, key, day, now).catch((error) => ({ ...error, message: error.message }));
      const wrongKey = await failure(DOGS, 'demo-key-clocks');
      expect(wrongKey).toMatchObject({ status: 404, code: 'no_such_book' });
      expect(await failure('no-such-shop', 'demo-key-clocks')).toEqual(wrongKey);
      expect(await failure(DOGS, '')).toEqual(wrongKey);
    });

    it('does not book a person or a service of another shop', async () => {
      expect(await outcome(book(db.store, DOGS, request(), now))).toBe('not_in_this_shop');
      expect(await outcome(bookClocks({ serviceId: 'bath' }))).toBe('not_in_this_shop');
    });

    it('has a database that refuses such a booking even if the code forgets to', async () => {
      const mixed: NewBooking = {
        ...request({ staffId: 'odile' }),
        id: 'mixed',
        shopId: 'clocks',
        codeHash: 'mixed',
        byVisitor: true,
        createdAt: 0,
      };
      await expect(db.store.save(mixed, [600])).rejects.toThrow(/foreign key/i);
      expect(await count('bookings')).toBe(0);
    });

    it('tells the public when someone is busy, never who booked', async () => {
      await bookClocks();
      const times = await readTimes(db.store, CLOCKS, { day, serviceId: 'tuning' }, now);
      const ines = times.people.find(({ staffId }) => staffId === 'ines')!;
      expect(ines.held).toEqual(expect.arrayContaining([600, 615, 630, 645]));
      expect(ines.starts).not.toContain(600);
      const text = JSON.stringify(times);
      expect(text).not.toContain('Clio');
      expect(text).not.toMatch(/key|code/i);
    });
  });

  describe('requests that make no sense', () => {
    it.each([
      ['before opening', { minute: 525 }],
      ['past closing time', { minute: 1035 }],
      ['over the break', { minute: 750 }],
      ['off the quarter', { minute: 607 }],
      ['on the closed day', { day: '2027-01-10' }],
      ['in the past', { day: '2027-01-05', minute: 0 }],
      ['too far ahead', { day: '2027-01-12' }],
      ['on a day that does not exist', { day: '2027-01-32' }],
    ])('refuses a time %s', async (_case, change) => {
      expect(await outcome(bookClocks(change))).toBe('not_a_time');
    });

    it('takes no free text as a name', async () => {
      expect(await outcome(bookClocks({ customer: 'Real Person' }))).toBe('unknown_customer');
    });
  });

  describe('the public demo', () => {
    it('fills a day once, even when many people look at it together', async () => {
      const looks = await Promise.all(Array.from({ length: 10 }, () => readBook(db.store, DOGS, 'demo-key-dogs', day, now)));
      const { bookings } = await readBook(db.store, DOGS, 'demo-key-dogs', day, now);
      expect(looks).toHaveLength(10);
      expect(bookings.length).toBeGreaterThan(4);
      expect(await count('bookings')).toBe(bookings.length);
    });

    it("forgets visitors' bookings after a day and keeps the invented ones", async () => {
      await readTimes(db.store, CLOCKS, { day }, now);
      const invented = await count('bookings');
      const { people } = await readTimes(db.store, CLOCKS, { day, serviceId: 'battery' }, now);
      await bookClocks({ serviceId: 'battery', minute: people[0]!.starts[0]! });
      await bookClocks({ day: '2027-01-08' }, new Date(now.getTime() + 25 * 60 * 60 * 1000));
      expect(await count('bookings')).toBe(invented + 1);
    });

    it('stops at the limit', async () => {
      const row = (index: number): [NewBooking, number[]] => [
        { ...request(), id: `b${index}`, shopId: 'clocks', codeHash: `c${index}`, byVisitor: true, createdAt: now.getTime() },
        [index],
      ];
      for (let index = 0; index < VISITOR_LIMIT; index++) await db.store.save(...row(index));
      expect(await outcome(bookClocks({ day: addDays(day, 1) }))).toBe('demo_full');
    });
  });
});
