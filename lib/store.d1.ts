import type { D1Database, D1PreparedStatement } from '@cloudflare/workers-types';
import type { BookEntry, Shop, Store } from './store';

const SHOP = `id, slug, name, time_zone AS "timeZone", opens_at AS "opensAt", closes_at AS "closesAt", closed_on AS "closedOn"`;

export class D1Store implements Store {
  constructor(private readonly db: D1Database) {}

  findShop(slug: string) {
    return this.readShop(this.db.prepare(`SELECT ${SHOP} FROM shops WHERE slug = ?`).bind(slug), slug);
  }

  findOwnShop(slug: string, ownerKeyHash: string) {
    const own = this.db.prepare(`SELECT ${SHOP} FROM shops WHERE slug = ? AND owner_key_hash = ?`);
    return this.readShop(own.bind(slug, ownerKeyHash), slug);
  }

  private async readShop(shop: D1PreparedStatement, slug: string): Promise<Shop | null> {
    const of = (columns: string, table: string, order: string) =>
      this.db
        .prepare(`SELECT ${columns} FROM ${table} WHERE shop_id = (SELECT id FROM shops WHERE slug = ?) ORDER BY ${order}`)
        .bind(slug);
    const [found, staff, services] = await this.db.batch<unknown>([
      shop,
      of('id, name, break_at AS "breakAt"', 'staff', 'id'),
      of('id, name, minutes', 'services', 'minutes'),
    ]);
    const [row] = found!.results as Shop[];
    if (!row) return null;
    return { ...row, staff: staff!.results as Shop['staff'], services: services!.results as Shop['services'] };
  }

  async heldQuarters(shopId: string, day: string) {
    const { results } = await this.db
      .prepare(
        `SELECT staff_id AS "staffId", minute FROM held_quarters
         WHERE day = ? AND staff_id IN (SELECT id FROM staff WHERE shop_id = ?) ORDER BY minute`,
      )
      .bind(day, shopId)
      .all<{ staffId: string; minute: number }>();
    return results;
  }

  async save(b: Parameters<Store['save']>[0], quarters: number[]) {
    const rows = quarters.map(() => '(?, ?, ?, ?)').join(', ');
    try {
      // A batch is one transaction: if the second statement fails, the first one is undone.
      await this.db.batch([
        this.db
          .prepare(
            `INSERT INTO bookings (id, shop_id, staff_id, service_id, customer, day, minute, code_hash, by_visitor, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(b.id, b.shopId, b.staffId, b.serviceId, b.customer, b.day, b.minute, b.codeHash, Number(b.byVisitor), b.createdAt),
        this.db
          .prepare(`INSERT INTO held_quarters (staff_id, day, minute, booking_id) VALUES ${rows}`)
          .bind(...quarters.flatMap((quarter) => [b.staffId, b.day, quarter, b.id])),
      ]);
      return true;
    } catch (error) {
      if (String(error).includes('UNIQUE constraint failed: held_quarters')) return false;
      throw error;
    }
  }

  async cancel(codeHash: string) {
    // RETURNING, because the count of changed rows would include the quarters that go with it.
    const gone = await this.db.prepare('DELETE FROM bookings WHERE code_hash = ? RETURNING id').bind(codeHash).first();
    return gone !== null;
  }

  async bookingsOn(shopId: string, day: string) {
    const { results } = await this.db
      .prepare(
        `SELECT id, customer, minute, staff_id AS "staffId", service_id AS "serviceId", by_visitor AS "byVisitor"
         FROM bookings WHERE shop_id = ? AND day = ? ORDER BY minute, staff_id`,
      )
      .bind(shopId, day)
      .all<BookEntry>();
    return results.map((row) => ({ ...row, byVisitor: Boolean(row.byVisitor) }));
  }

  async pruneVisitors(before: number) {
    const [, left] = await this.db.batch<{ count: number }>([
      this.db.prepare('DELETE FROM bookings WHERE by_visitor = 1 AND created_at < ?').bind(before),
      this.db.prepare('SELECT count(*) AS count FROM bookings WHERE by_visitor = 1'),
    ]);
    return left!.results[0]!.count;
  }

  async claimDemoDay(shopId: string, day: string) {
    const claimed = await this.db
      .prepare('INSERT INTO demo_days (shop_id, day) VALUES (?, ?) ON CONFLICT DO NOTHING RETURNING day')
      .bind(shopId, day)
      .first();
    return claimed !== null;
  }
}
