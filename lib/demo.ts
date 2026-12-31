import { CUSTOMERS } from './people';
import type { Shop, Store } from './store';
import { freeStarts, quartersOf, type Moment } from './times';

/**
 * Gives a day its invented bookings the first time someone looks at it, so the book is never
 * empty. The same day always gets the same ones. A real shop would not have this file.
 */
export async function fillDay(store: Store, shop: Shop, day: string, now: Moment): Promise<void> {
  const midnight = { day: now.day, minute: 0 };
  const plan = shop.staff.flatMap((person, seat) => {
    const held = new Set<number>();
    return [0, 1, 2, 3].flatMap((turn) => {
      const dice = Number(day.slice(8)) * 7 + seat * 5 + turn * 11;
      const service = shop.services[dice % shop.services.length]!;
      const customer = CUSTOMERS[dice % CUSTOMERS.length]!;
      const starts = freeStarts({ hours: shop, breakAt: person.breakAt, held, minutes: service.minutes, day, now: midnight });
      const minute = starts[(dice * 13) % starts.length];
      if (minute === undefined) return [];
      const quarters = quartersOf(minute, service.minutes);
      quarters.forEach((quarter) => held.add(quarter));
      return [{ staffId: person.id, serviceId: service.id, customer, minute, quarters }];
    });
  });

  // An empty plan means a closed day, or one that can't be booked.
  if (plan.length === 0 || !(await store.claimDemoDay(shop.id, day))) return;
  for (const { quarters, ...entry } of plan) {
    const id = crypto.randomUUID();
    // No code opens these: a fingerprint is 64 characters long and an id is not.
    await store.save({ id, shopId: shop.id, day, ...entry, codeHash: id, byVisitor: false, createdAt: Date.now() }, quarters);
  }
}
