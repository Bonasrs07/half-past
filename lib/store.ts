import type { Hours } from './times';

export interface Shop extends Hours {
  id: string;
  slug: string;
  name: string;
  timeZone: string;
  staff: { id: string; name: string; breakAt: number }[];
  services: { id: string; name: string; minutes: number }[];
}

export interface NewBooking {
  id: string;
  shopId: string;
  staffId: string;
  serviceId: string;
  customer: string;
  day: string;
  minute: number;
  codeHash: string;
  byVisitor: boolean;
  createdAt: number;
}

export type BookEntry = Pick<NewBooking, 'id' | 'customer' | 'minute' | 'staffId' | 'serviceId' | 'byVisitor'>;

/**
 * Everything the app asks of a database. store.d1.ts answers on Cloudflare and
 * store.postgres.ts in Docker, and tests/database puts both through the same tests.
 */
export interface Store {
  findShop(slug: string): Promise<Shop | null>;
  /** Null for a wrong key and for a shop that does not exist: from outside they look the same. */
  findOwnShop(slug: string, ownerKeyHash: string): Promise<Shop | null>;
  heldQuarters(shopId: string, day: string): Promise<{ staffId: string; minute: number }[]>;
  /** Saves the booking with all its quarters, or nothing. False when a quarter is already held. */
  save(booking: NewBooking, quarters: number[]): Promise<boolean>;
  /** False when no booking has this code. */
  cancel(codeHash: string): Promise<boolean>;
  bookingsOn(shopId: string, day: string): Promise<BookEntry[]>;
  /** Removes visitors' bookings made before a moment and counts the ones that stay. */
  pruneVisitors(before: number): Promise<number>;
  /** True for the first caller only, who then fills the day with invented bookings. */
  claimDemoDay(shopId: string, day: string): Promise<boolean>;
}
