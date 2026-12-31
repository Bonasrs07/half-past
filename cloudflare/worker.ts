import type { D1Database } from '@cloudflare/workers-types';
import { deleteBooking, getBook, getTimes, postBooking } from '../lib/api';
import { D1Store } from '../lib/store.d1';

/** The addresses of app/api, without the Next.js server around them. */
const ROUTES = [
  ['GET', /^\/api\/shops\/([^/]+)\/times$/, getTimes],
  ['POST', /^\/api\/shops\/([^/]+)\/bookings$/, postBooking],
  ['GET', /^\/api\/shops\/([^/]+)\/book$/, getBook],
  ['DELETE', /^\/api\/bookings\/([^/]+)$/, deleteBooking],
] as const;

export default {
  async fetch(request: Request, env: { DB: D1Database }): Promise<Response> {
    const { pathname } = new URL(request.url);
    for (const [method, address, answer] of ROUTES) {
      const name = address.exec(pathname)?.[1];
      if (name && method === request.method) return answer(new D1Store(env.DB), request, name);
    }
    return Response.json({ error: 'not_found', message: 'There is nothing at this address.' }, { status: 404 });
  },
};
