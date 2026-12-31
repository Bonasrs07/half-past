'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Times } from '@/lib/booking';
import { CUSTOMERS, DEMO_SHOPS, type DemoShop } from '@/lib/people';
import { clockText } from '@/lib/times';
import { ask, type Answer } from './api';
import { DayChoice, ShopChoice } from './Choices';
import { Results, type Result } from './Results';
import { Timetable, type Pick } from './Timetable';

/** On a phone the order sits below the timetables, so it is brought into view when it changes. */
const showOrder = () =>
  requestAnimationFrame(() => document.getElementById('order')?.scrollIntoView({ block: 'nearest' }));

export function BookingDesk() {
  const [shop, setShop] = useState<DemoShop>(DEMO_SHOPS[0]);
  const [wanted, setWanted] = useState<{ day?: string; service?: string }>({});
  const [times, setTimes] = useState<Answer<Times> | null>(null);
  const [pick, setPick] = useState<Pick | null>(null);
  const [customer, setCustomer] = useState<string>(CUSTOMERS[0]);
  const [results, setResults] = useState<Result[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () => ask<Times>(`/api/shops/${shop.slug}/times?${new URLSearchParams(wanted)}`),
    [shop, wanted],
  );

  useEffect(() => {
    let current = true; // an answer that arrives after another choice was made is dropped
    void load().then((answer) => current && setTimes(answer));
    return () => {
      current = false;
    };
  }, [load]);

  function choose(next: Pick) {
    setPick(next);
    setResults([]);
    showOrder();
  }

  function change(next: () => void) {
    next();
    setPick(null);
    setResults([]);
  }

  async function send(names: string[]) {
    if (!pick || !times?.data) return;
    const { day, serviceId } = times.data;
    setBusy(true);
    // All requests leave before any answer comes back. Which one wins is up to the database.
    const answers = await Promise.all(
      names.map((name) =>
        ask<{ code: string }>(`/api/shops/${shop.slug}/bookings`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...pick, day, serviceId, customer: name }),
        }),
      ),
    );
    setResults(names.map((name, index) => ({ name, ...answers[index]! })));
    setPick(null);
    setTimes(await load());
    setBusy(false);
    showOrder();
  }

  async function cancel(code: string) {
    setBusy(true);
    const answer = await ask<undefined>(`/api/bookings/${code}`, { method: 'DELETE' });
    setResults((all) =>
      all.map((result) =>
        result.data?.code === code ? { ...result, data: undefined, status: answer.status, message: answer.message ?? 'Cancelled. The time is free again.' } : result,
      ),
    );
    setTimes(await load());
    setBusy(false);
  }

  const data = times?.data;
  // A choice shows at once. The timetable follows, and until then it can't be used.
  const day = wanted.day ?? data?.day ?? '';
  const serviceId = wanted.service ?? data?.serviceId;
  const behind = data !== undefined && (day !== data.day || serviceId !== data.serviceId);
  const service = data?.shop.services.find(({ id }) => id === data.serviceId);
  const person = data?.people.find(({ staffId }) => staffId === pick?.staffId);
  const rival = CUSTOMERS[(CUSTOMERS.findIndex((name) => name === customer) + 1) % CUSTOMERS.length]!;

  return (
    <>
      <h1>Two people press Book at the same moment. One of them gets the time.</h1>
      <ShopChoice shop={shop} onPick={(next) => change(() => (setShop(next), setWanted({}), setTimes(null)))} />

      {times?.message && (
        <p className="problem" role="alert">
          {times.message}{' '}
          <button type="button" onClick={() => void load().then(setTimes)}>
            Try again
          </button>
        </p>
      )}

      {!times && <p className="plate waiting">Opening the timetable…</p>}

      {data && service && (
        <div className="desk">
          <section className="plate" aria-label="Free times">
            <fieldset className="services">
              <legend>What for</legend>
              {data.shop.services.map((option) => (
                <label key={option.id}>
                  <input
                    type="radio"
                    name="service"
                    checked={option.id === serviceId}
                    onChange={() => change(() => setWanted({ ...wanted, service: option.id }))}
                  />
                  <span>{option.name}</span>
                  <span className="minutes">{option.minutes} min</span>
                </label>
              ))}
            </fieldset>
            <DayChoice days={data.days} day={day} onPick={(day) => change(() => setWanted({ ...wanted, day }))} />
            <div className="tables" inert={behind}>
              {data.people.map((entry) => (
                <Timetable
                  key={entry.staffId}
                  person={entry}
                  opensAt={data.shop.opensAt}
                  closesAt={data.shop.closesAt}
                  minutes={service.minutes}
                  pick={pick}
                  onPick={choose}
                />
              ))}
            </div>
            <p className="key">
              <b>30</b> free to start <span className="too-long">30</span> {service.minutes} min do not fit{' '}
              <span className="block" /> taken
            </p>
          </section>

          <section id="order" className="plate order" aria-label="Your booking">
            <label className="who">
              Booking as
              <select value={customer} onChange={(event) => setCustomer(event.target.value)}>
                {CUSTOMERS.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>

            <p className="chosen">
              {pick && person ? (
                <>
                  <b>
                    {clockText(pick.minute)} to {clockText(pick.minute + service.minutes)}
                  </b>{' '}
                  with {person.name}
                </>
              ) : (
                'Pick a time in the timetable.'
              )}
            </p>
            <div className="buttons">
              <button type="button" className="main" disabled={!pick || busy} onClick={() => void send([customer])}>
                Book it
              </button>
              <button type="button" disabled={!pick || busy} onClick={() => void send([customer, rival])}>
                Send two at once
              </button>
            </div>
            <p className="hint">“Send two at once” asks for the same time as {customer} and as {rival}, together.</p>

            <Results results={results} busy={busy} onCancel={(code) => void cancel(code)} />
          </section>
        </div>
      )}
    </>
  );
}
