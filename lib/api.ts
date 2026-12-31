import { book, cancel, readBook, readTimes, type BookingRequest } from './booking';
import { BookingError } from './errors';
import type { Store } from './store';

/**
 * What each address of the API does. Two servers call this: Next.js in Docker (app/api) and a
 * small worker on Cloudflare (cloudflare/worker.ts). `name` is the part of the address in brackets.
 */
type Answer = (store: Store, request: Request, name: string) => Promise<Response>;

export const getTimes: Answer = (store, request, slug) =>
  respond(async () => {
    const query = new URL(request.url).searchParams;
    const wanted = { day: query.get('day') ?? undefined, serviceId: query.get('service') ?? undefined };
    return Response.json(await readTimes(store, slug, wanted));
  });

export const postBooking: Answer = (store, request, slug) =>
  respond(async () => {
    const wanted = readBody(await request.json().catch(() => null));
    return Response.json(await book(store, slug, wanted), { status: 201 });
  });

export const deleteBooking: Answer = (store, _request, code) =>
  respond(async () => {
    await cancel(store, code);
    return new Response(null, { status: 204 });
  });

export const getBook: Answer = (store, request, slug) =>
  respond(async () => {
    const key = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
    const day = new URL(request.url).searchParams.get('day') ?? undefined;
    return Response.json(await readBook(store, slug, key, day));
  });

function readBody(body: unknown): BookingRequest {
  const { staffId, serviceId, customer, day, minute } = (body ?? {}) as Record<string, unknown>;
  const texts = [staffId, serviceId, customer, day];
  if (texts.some((text) => typeof text !== 'string') || !Number.isInteger(minute)) {
    throw new BookingError(422, 'incomplete', 'Send staffId, serviceId, customer and day as text, and minute as a whole number.');
  }
  return { staffId, serviceId, customer, day, minute } as BookingRequest;
}

/** Runs a request and turns a refusal into its answer. */
async function respond(work: () => Promise<Response>): Promise<Response> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof BookingError) {
      return Response.json({ error: error.code, message: error.message }, { status: error.status });
    }
    console.error(error);
    return Response.json({ error: 'broken', message: 'Something broke on our side. Try again.' }, { status: 500 });
  }
}
