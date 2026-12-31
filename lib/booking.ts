import { fillDay } from './demo';
import { BookingError } from './errors';
import { CUSTOMERS } from './people';
import { newCode, sha256 } from './secrets';
import type { Shop, Store } from './store';
import { bookableDays, clockIn, freeStarts, quartersOf, weekday } from './times';

const DAY_MS = 24 * 60 * 60 * 1000;
export const VISITOR_LIMIT = 200;

export interface BookingRequest {
  staffId: string;
  serviceId: string;
  customer: string;
  day: string;
  minute: number;
}

/** The days that can be booked. Without a wish it picks the next open day, which still has all its times. */
function calendar(shop: Shop, wanted: string | undefined, at: Date) {
  const now = clockIn(shop.timeZone, at);
  const days = bookableDays(now.day).map((day) => ({ day, open: weekday(day) !== shop.closedOn }));
  return { now, days, day: wanted ?? days.slice(1).find(({ open }) => open)!.day };
}

/** What anyone may see: when each person is free and when not. Never who has booked. */
export async function readTimes(
  store: Store,
  slug: string,
  wanted: { day?: string | undefined; serviceId?: string | undefined } = {},
  at = new Date(),
) {
  const shop = await store.findShop(slug);
  if (!shop) throw new BookingError(404, 'no_such_shop', 'There is no shop at this address.');
  const service = wanted.serviceId ? shop.services.find(({ id }) => id === wanted.serviceId) : shop.services[0];
  if (!service) throw new BookingError(404, 'no_such_service', 'This shop does not offer that.');

  const { now, days, day } = calendar(shop, wanted.day, at);
  await fillDay(store, shop, day, now);
  const rows = await store.heldQuarters(shop.id, day);

  return {
    shop,
    days,
    day,
    serviceId: service.id,
    people: shop.staff.map(({ id, name, breakAt }) => {
      const held = rows.filter(({ staffId }) => staffId === id).map(({ minute }) => minute);
      const starts = freeStarts({ hours: shop, breakAt, held: new Set(held), minutes: service.minutes, day, now });
      return { staffId: id, name, breakAt, held, starts };
    }),
  };
}

export type Times = Awaited<ReturnType<typeof readTimes>>;

/** Books a time, or refuses. */
export async function book(store: Store, slug: string, request: BookingRequest, at = new Date()) {
  const shop = await store.findShop(slug);
  if (!shop) throw new BookingError(404, 'no_such_shop', 'There is no shop at this address.');
  const person = shop.staff.find(({ id }) => id === request.staffId);
  const service = shop.services.find(({ id }) => id === request.serviceId);
  if (!person || !service) throw new BookingError(404, 'not_in_this_shop', 'This shop has no such person or service.');
  if (!CUSTOMERS.some((name) => name === request.customer)) {
    throw new BookingError(422, 'unknown_customer', 'Pick one of the invented customers.');
  }

  // Opening hours, breaks and the past are checked here. Whether the time is still free is
  // not: between a check and a write someone else can get in. The database decides that, below.
  const possible = freeStarts({
    hours: shop,
    breakAt: person.breakAt,
    held: new Set(),
    minutes: service.minutes,
    day: request.day,
    now: clockIn(shop.timeZone, at),
  });
  if (!possible.includes(request.minute)) {
    throw new BookingError(422, 'not_a_time', `${person.name} can't do "${service.name}" at that time.`);
  }

  // The public demo stays small: visitors' bookings last a day, and there is a limit to them.
  if ((await store.pruneVisitors(at.getTime() - DAY_MS)) >= VISITOR_LIMIT) {
    throw new BookingError(429, 'demo_full', 'The demo has had enough bookings for today. Try again tomorrow.');
  }

  const code = newCode();
  const saved = await store.save(
    { id: crypto.randomUUID(), shopId: shop.id, ...request, codeHash: await sha256(code), byVisitor: true, createdAt: at.getTime() },
    quartersOf(request.minute, service.minutes),
  );
  if (!saved) throw new BookingError(409, 'taken', 'Someone else just took this time. Pick another one.');
  return { code };
}

/** The code is the only thing that opens a booking. */
export async function cancel(store: Store, code: string): Promise<void> {
  if (await store.cancel(await sha256(code))) return;
  throw new BookingError(404, 'no_such_booking', 'No booking has this code. It may be cancelled already.');
}

/** What only the owner may see: who comes, and for what. */
export async function readBook(store: Store, slug: string, key: string, wantedDay?: string, at = new Date()) {
  const shop = await store.findOwnShop(slug, await sha256(key));
  if (!shop) throw new BookingError(404, 'no_such_book', 'This key opens no book at this address.');

  const { now, days, day } = calendar(shop, wantedDay, at);
  await fillDay(store, shop, day, now);
  return { shop, days, day, bookings: await store.bookingsOn(shop.id, day) };
}

export type Book = Awaited<ReturnType<typeof readBook>>;
