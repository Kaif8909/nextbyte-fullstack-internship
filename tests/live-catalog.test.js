import test from 'node:test';
import assert from 'node:assert/strict';
import { allEvents, getEvent, remaining, setLiveEvent, setLiveEvents } from '../assets/js/data.js';
import { upcomingThisWeek } from '../assets/js/filters.js';
import { home } from '../assets/js/home.js';

test('a server catalog replaces local sample events, including when empty', () => {
  setLiveEvents([]);
  assert.deepEqual(allEvents(), []);
  const event = { id: 'host-test', title: 'Backend event' };
  setLiveEvents([event]);
  assert.equal(getEvent('host-test'), event);
  setLiveEvent(event, [{ id: 'early', remaining: 4 }]);
  assert.equal(remaining(event, { id: 'early', capacity: 20 }), 4);
  assert.equal(remaining(event, { id: 'vip', capacity: 15 }), 0);
});

test('the weekly list excludes past and invalid dates and caps ordered results at three', () => {
  const now = Date.parse('2026-12-01T00:00:00Z');
  const make = (id, offset) => ({ id, date: new Date(now + offset * 86400000).toISOString() });
  const input = [make('sixth-day', 6), make('past', -1), make('first-day', 1),
    make('eighth-day', 8), make('third-day', 3), make('today', 0), { id: 'invalid', date: 'bad' }];
  assert.deepEqual(upcomingThisWeek(input, now).map(x => x.id), ['today', 'first-day', 'third-day']);
  assert.match(home([]), /No upcoming events this week/);
  assert.match(home(null), /Upcoming events are temporarily unavailable/);
});
