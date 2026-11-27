import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { createHandler } from '../server/api.js';
import { openDatabase } from '../server/db.js';
import { sqliteStore } from '../server/sqlite-store.js';
import { apiGet, apiPost } from '../assets/js/api.js';
import { getEvent, setLiveEvents, setLiveEvent } from '../assets/js/data.js';
import { validateCart } from '../assets/js/booking.js';
import { home } from '../assets/js/home.js';

test('a saved event appears in the API-backed weekly picks and can be booked', async () => {
  const db = sqliteStore(openDatabase(':memory:'));
  const bookingSecret = process.env.BOOKING_TOKEN_SECRET;
  process.env.BOOKING_TOKEN_SECRET = randomBytes(32).toString('hex');
  const server = createServer(createHandler(db));
  if (bookingSecret === undefined) delete process.env.BOOKING_TOKEN_SECRET;
  else process.env.BOOKING_TOKEN_SECRET = bookingSecret;
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  try {
    const title = 'Catalog integration test event';
    const date = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10) + 'T19:00:00+05:00';
    const { event } = await apiPost(origin + '/api/events', {
      title, category: 'Technology', city: 'Karachi', venue: 'Test Hall',
      description: 'One future event saved only in the test database.',
      organizer: 'Demo Organizer', date, capacity: 100, price: 500
    });
    const { events } = await apiGet(origin + '/api/events');
    assert(events.some(item => item.id === event.id));
    setLiveEvents(events);
    assert.equal(getEvent(event.id).title, title);
    assert.match(home(events), /Catalog integration test event/);
    const detailURL = origin + '/api/events/' + event.id;
    const detail = await apiGet(detailURL);
    setLiveEvent(detail.event, detail.tickets);
    const cart = validateCart({ eventId: event.id, items: [{id: 'early', quantity: 1 }] });
    assert.equal(cart.total, 420);
    const { booking } = await apiPost(origin + '/api/bookings', {
      eventId: event.id, items: [{ id: 'early', quantity: 1 }],
      customer: { name: 'Demo Visitor', email: 'demo@example.test', phone: '03001234567' },
      payment: 'demo-card', consent: true
    });
    assert.equal(booking.eventId, event.id);
    assert.equal((await apiGet(detailURL)).tickets[0].remaining, 19);
  } finally {
    await new Promise(resolve => server.close(resolve));
    await db.close();
  }
});
