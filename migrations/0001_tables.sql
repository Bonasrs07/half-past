-- The tables for D1 (SQLite). prisma/schema.prisma describes the same ones for Postgres.
-- Days are 'YYYY-MM-DD' and minutes count from midnight, both on the shop's own clock.

CREATE TABLE shops (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  time_zone TEXT NOT NULL,
  opens_at INTEGER NOT NULL,
  closes_at INTEGER NOT NULL,
  closed_on INTEGER NOT NULL, -- day of the week, 0 is Sunday
  owner_key_hash TEXT NOT NULL UNIQUE
);

CREATE TABLE staff (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops (id),
  name TEXT NOT NULL,
  break_at INTEGER NOT NULL, -- one hour long
  UNIQUE (shop_id, id)
);

CREATE TABLE services (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops (id),
  name TEXT NOT NULL,
  minutes INTEGER NOT NULL,
  UNIQUE (shop_id, id)
);

CREATE TABLE bookings (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  staff_id TEXT NOT NULL,
  service_id TEXT NOT NULL,
  customer TEXT NOT NULL,
  day TEXT NOT NULL,
  minute INTEGER NOT NULL,
  code_hash TEXT NOT NULL UNIQUE,
  by_visitor INTEGER NOT NULL,
  created_at INTEGER NOT NULL, -- milliseconds since 1970
  -- Two columns each, so a booking can't point at a person or a service of another shop.
  FOREIGN KEY (shop_id, staff_id) REFERENCES staff (shop_id, id),
  FOREIGN KEY (shop_id, service_id) REFERENCES services (shop_id, id)
);
CREATE INDEX bookings_by_day ON bookings (shop_id, day);

-- One row for each quarter of an hour that a booking holds. The primary key is what makes a
-- double booking impossible: one person, one day, one quarter, one row.
CREATE TABLE held_quarters (
  staff_id TEXT NOT NULL,
  day TEXT NOT NULL,
  minute INTEGER NOT NULL,
  booking_id TEXT NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
  PRIMARY KEY (staff_id, day, minute)
) WITHOUT ROWID;
CREATE INDEX held_quarters_by_booking ON held_quarters (booking_id);

-- Which days already got their invented bookings (lib/demo.ts).
CREATE TABLE demo_days (
  shop_id TEXT NOT NULL,
  day TEXT NOT NULL,
  PRIMARY KEY (shop_id, day)
) WITHOUT ROWID;
