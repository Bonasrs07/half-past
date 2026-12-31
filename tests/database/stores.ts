import type { D1Database } from '@cloudflare/workers-types';
import { readFileSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import { getPlatformProxy } from 'wrangler';
import { PrismaClient } from '../../lib/generated/client';
import type { Store } from '../../lib/store';
import { D1Store } from '../../lib/store.d1';
import { PostgresStore } from '../../lib/store.postgres';

export interface OpenStore {
  store: Store;
  /** For looking behind the store's back. */
  sql: (query: string) => Promise<Record<string, unknown>[]>;
  close: () => Promise<void>;
}

const shops = readFileSync('migrations/0002_shops.sql', 'utf8');
const statements = (file: string) =>
  file
    .replace(/--.*$/gm, '')
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean);

/** The local D1 that ships with Wrangler, empty and in memory. */
async function openD1(): Promise<OpenStore> {
  const { env, dispose } = await getPlatformProxy<{ DB: D1Database }>({ persist: false });
  for (const statement of [...statements(readFileSync('migrations/0001_tables.sql', 'utf8')), ...statements(shops)]) {
    await env.DB.prepare(statement).run();
  }
  return {
    store: new D1Store(env.DB),
    sql: async (query) => (await env.DB.prepare(query).all()).results as Record<string, unknown>[],
    close: dispose,
  };
}

/** The Postgres at DATABASE_URL. Its tables are thrown away and made again. */
async function openPostgres(url: string): Promise<OpenStore> {
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: 20 }) });
  await db.$executeRawUnsafe('DROP SCHEMA public CASCADE');
  for (const statement of [...statements(readFileSync('prisma/tables.sql', 'utf8')), ...statements(shops)]) {
    await db.$executeRawUnsafe(statement);
  }
  return {
    store: new PostgresStore(db),
    sql: (query) => db.$queryRawUnsafe(query),
    close: () => db.$disconnect(),
  };
}

const url = process.env['TEST_DATABASE_URL'];

export const DATABASES: [name: string, open: () => Promise<OpenStore>][] = [
  ['D1', openD1],
  ...(url ? [['Postgres through Prisma', () => openPostgres(url)] as [string, () => Promise<OpenStore>]] : []),
];
