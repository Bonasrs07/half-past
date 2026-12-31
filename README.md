# Half Past (demo)

Appointment booking for two invented shops, where two people can press Book at the same moment and the database lets only one of them have the time. Every shop, person and booking is made up.

![The booking page: two timetables and two requests for the same time, one booked and one refused](docs/screenshot.png)

**Try it:** https://half-past.pages.dev

Pick a time and press "Send two at once". Two requests leave together, one comes back with 201 and the other with 409. Then open the owner's book and try one shop's key on the other shop.

## Run it

You need Node 22 or newer. There is no key and no account to set up.

```bash
npm install && npm run demo
```

Then open http://localhost:4173. This is the Cloudflare version, with a local D1 database.

To run the same app on Postgres, through Prisma, you only need Docker:

```bash
docker compose up
```

Then open http://localhost:3000.

## How it fits together

```text
                  Cloudflare                         Docker

 pages            plain files, built by Next.js      Next.js
 /api             cloudflare/worker.ts               app/api/
                        │                              │
                        └────────► lib/api.ts ◄────────┘
                                   lib/booking.ts, the rules
                                        │
                                      Store
                        ┌───────────────┴──────────────┐
 database         store.d1.ts                        store.postgres.ts
                  SQL on D1                          Prisma on Postgres
```

| Folder | What it holds |
|---|---|
| `lib/times.ts` | Calendar arithmetic, with no database and no clock of its own |
| `lib/booking.ts` | What the app allows: book, cancel, read the times, read the owner's book |
| `lib/api.ts` | What each address answers, the same for both servers |
| `lib/store*.ts` | The questions the app asks a database, and the two answers |
| `migrations/`, `prisma/` | The same tables for D1 and for Postgres |

**Stack:** TypeScript, Next.js 16, React 19, Prisma 7, Postgres, Cloudflare Pages and D1, Vitest, Playwright, Docker.

This demo runs on Cloudflare. For production apps I use Supabase and Vercel.

## Three decisions

**1. A primary key prevents the double booking, not a check.** The usual bug is to look whether a time is free and then write. Between the two, someone else can get in. Here a booking takes one row for each quarter of an hour it holds, and the primary key of that table is person, day and quarter. A second booking for any of those quarters breaks the key, so the whole transaction is undone and the visitor hears "taken". The price is more rows, up to six for a booking, and that every time has to be a multiple of 15 minutes. With Postgres alone, an exclusion constraint on a time range would do the same without the grid.

**2. On Cloudflare the API leaves Next.js and Prisma behind, because they did not fit the free plan.** The plan gives a request 10 ms of processor time. Prisma took about 17 ms on my machine, and its adapter for D1 ignores transactions: if the second write fails, the first one stays. So D1 gets plain SQL and its own `batch`, which is a real transaction. Then I put the demo online and measured it: starting the whole Next.js server for a small request took 80 to 280 ms. Now the pages are plain files and a worker of a few kilobytes answers the API, in 3 to 8 ms. The rules exist once. The price is a list of addresses and the queries, both written twice, so the same 23 database tests and the same browser tests run against both.

**3. The key is part of the search.** To open the owner's book, the query looks for a shop with this address *and* this key. There is no separate "is this allowed?" that someone could forget, and a wrong key looks exactly like a shop that does not exist. One level down, a booking refers to its staff member by shop and person together, so the database itself refuses a booking that mixes two shops.

## Tests

```bash
npm test                 # the rules, and the real D1 that ships with Wrangler
npx playwright install chromium
npm run test:browser     # the built site, on a desktop and a phone screen
```

Set `TEST_DATABASE_URL` to an **empty** Postgres database to run the database tests on it as well. They delete everything in it first.

- 25 requests for the same time: one is booked, 24 are refused and leave nothing behind.
- 26 requests with different starts that overlap: whatever gets booked never overlaps.
- Both tests fail as soon as the primary key is removed.
- The browser tests also cover the keyboard, a lost connection and an accessibility scan with axe. They run in Chromium only.

## Left out on purpose

- **Moving a booking.** You cancel and book again.
- **Accounts.** An owner has a key and a customer has a code. Both are stored as SHA-256 fingerprints. In this demo the owners' keys are public.
- **Free text.** The demo is open to everyone, so you book under one of eight invented names. Bookings disappear after a day, and there are at most 200 at a time.
- **Reminders, payments and holidays.**

Times are kept on the shop's own clock, without a time zone. That is enough while a shop is closed when the clocks change, and it would need work for a place that is open all night.

## Put it on Cloudflare

```bash
npx wrangler login
npx wrangler d1 create half-past                 # copy the id into wrangler.jsonc
npx wrangler pages project create half-past --production-branch main
npm run deploy
```

## Credit

Built by me with AI coding agents.

The typeface is [Overpass](https://github.com/RedHatOfficial/Overpass), under the SIL Open Font License.
