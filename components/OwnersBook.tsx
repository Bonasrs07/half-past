'use client';

import { useEffect, useState } from 'react';
import type { Book } from '@/lib/booking';
import { DEMO_SHOPS, type DemoShop } from '@/lib/people';
import { clockText } from '@/lib/times';
import { ask, type Answer } from './api';
import { DayChoice, ShopChoice } from './Choices';

const read = (slug: string, key: string, day?: string) =>
  ask<Book>(`/api/shops/${slug}/book${day ? `?day=${day}` : ''}`, { headers: { authorization: `Bearer ${key}` } });

export function OwnersBook() {
  const [shop, setShop] = useState<DemoShop>(DEMO_SHOPS[0]);
  const [day, setDay] = useState<string>();
  const [book, setBook] = useState<Answer<Book> | null>(null);
  const [attempt, setAttempt] = useState<Answer<Book> | null>(null);
  const other = DEMO_SHOPS.find(({ slug }) => slug !== shop.slug)!;

  useEffect(() => {
    let current = true;
    void read(shop.slug, shop.ownerKey, day).then((answer) => current && setBook(answer));
    return () => {
      current = false;
    };
  }, [shop, day]);

  function open(next: DemoShop) {
    setShop(next);
    setDay(undefined);
    setBook(null);
    setAttempt(null);
  }

  const data = book?.data;
  return (
    <>
      <h1>Each owner’s key opens one book. The other shop’s stays shut.</h1>
      <ShopChoice shop={shop} onPick={open} />

      {book?.message && (
        <p className="problem" role="alert">
          {book.message}
        </p>
      )}
      {!book && <p className="plate waiting">Opening the book…</p>}

      {data && (
        <div className="desk">
          <section className="plate" aria-label="Bookings">
            <DayChoice days={data.days} day={day ?? data.day} onPick={setDay} />
            <div className="tables" inert={day !== undefined && day !== data.day}>
              {data.shop.staff.map((person) => {
                const mine = data.bookings.filter(({ staffId }) => staffId === person.id);
                return (
                  <section key={person.id} className="persons-day">
                    <h2>{person.name}</h2>
                    {mine.length === 0 && <p>Nobody booked yet.</p>}
                    <ol>
                      {mine.map((entry) => (
                        <li key={entry.id} className={entry.byVisitor ? 'visitor' : undefined}>
                          <b>{clockText(entry.minute)}</b>
                          <span>
                            {entry.customer}
                            {entry.byVisitor && <em>booked on this demo</em>}
                          </span>
                          <span>{data.shop.services.find(({ id }) => id === entry.serviceId)?.name}</span>
                        </li>
                      ))}
                    </ol>
                  </section>
                );
              })}
            </div>
          </section>

          <section className="plate order" aria-label="The key">
            <p>
              You are holding the key of <b>{shop.name}</b>:
            </p>
            <p>
              <code>{shop.ownerKey}</code>
            </p>
            <div className="buttons">
              <button type="button" onClick={() => void read(other.slug, shop.ownerKey).then(setAttempt)}>
                Try it on {other.name}
              </button>
            </div>
            <div role="status">
              {attempt && (
                <ul className="results">
                  <li className={attempt.data ? 'yes' : 'no'}>
                    <b>{other.name}</b> <span className="status">{attempt.status || 'no answer'}</span>
                    <p>{attempt.message ?? 'This should not have opened.'}</p>
                  </li>
                </ul>
              )}
            </div>
            <p className="hint">
              A wrong key and a shop that does not exist get the same answer, so guessing teaches nothing.
            </p>
          </section>
        </div>
      )}
    </>
  );
}
