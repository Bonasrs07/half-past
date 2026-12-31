import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/client';
import type { NewBooking, Shop, Store } from './store';

const withPeople = { staff: { orderBy: { id: 'asc' } }, services: { orderBy: { minutes: 'asc' } } } as const;

export class PostgresStore implements Store {
  constructor(private readonly db: PrismaClient) {}

  findShop(slug: string): Promise<Shop | null> {
    return this.db.shop.findUnique({ where: { slug }, include: withPeople, omit: { ownerKeyHash: true } });
  }

  findOwnShop(slug: string, ownerKeyHash: string): Promise<Shop | null> {
    return this.db.shop.findUnique({ where: { slug, ownerKeyHash }, include: withPeople, omit: { ownerKeyHash: true } });
  }

  heldQuarters(shopId: string, day: string) {
    return this.db.heldQuarter.findMany({
      where: { day, booking: { shopId } },
      orderBy: { minute: 'asc' },
      select: { staffId: true, minute: true },
    });
  }

  async save({ createdAt, ...booking }: NewBooking, quarters: number[]) {
    const { id: bookingId, staffId, day } = booking;
    try {
      // The earliest quarter goes first in every booking, so two of them can't lock each other.
      await this.db.$transaction([
        this.db.booking.createMany({ data: [{ ...booking, createdAt: BigInt(createdAt) }] }),
        this.db.heldQuarter.createMany({ data: quarters.map((minute) => ({ staffId, day, minute, bookingId })) }),
      ]);
      return true;
    } catch (error) {
      const refused = error as { code?: string; meta?: { modelName?: string } };
      if (refused.code === 'P2002' && refused.meta?.modelName === 'HeldQuarter') return false;
      throw error;
    }
  }

  async cancel(codeHash: string) {
    const { count } = await this.db.booking.deleteMany({ where: { codeHash } });
    return count > 0;
  }

  bookingsOn(shopId: string, day: string) {
    return this.db.booking.findMany({
      where: { shopId, day },
      orderBy: [{ minute: 'asc' }, { staffId: 'asc' }],
      select: { id: true, customer: true, minute: true, staffId: true, serviceId: true, byVisitor: true },
    });
  }

  async pruneVisitors(before: number) {
    await this.db.booking.deleteMany({ where: { byVisitor: true, createdAt: { lt: BigInt(before) } } });
    return this.db.booking.count({ where: { byVisitor: true } });
  }

  async claimDemoDay(shopId: string, day: string) {
    const { count } = await this.db.demoDay.createMany({ data: [{ shopId, day }], skipDuplicates: true });
    return count > 0;
  }
}

let store: PostgresStore | undefined;

export const getStore = (): Store =>
  (store ??= new PostgresStore(
    new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env['DATABASE_URL']! }) }),
  ));
