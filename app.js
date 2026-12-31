import { cash, count, esc, form, goButton, heading, hero, link, pill, Problem, rows } from './ui.js';

const workshops = [
  { id: 'map', name: 'Map & Compass', summary: 'Read contour lines, find your bearings, and practice on a short field course.', price: 2400 },
  { id: 'cooking', name: 'Backcountry Cooking', summary: 'Plan meals for the trail and cook a one-pot lunch outdoors.', price: 3200 },
  { id: 'night', name: 'Night Navigation', summary: 'Make a route plan and practice navigating by headlamp.', price: 2800 },
];

function seed() {
  const pack = process.env.TREX_WORKSHOP_PACK ?? 'standard';
  if (!['standard', 'extra-seats'].includes(pack)) throw new Error('TREX_WORKSHOP_PACK must be standard or extra-seats.');
  const sessions = [
    { id: 'map-morning', workshopId: 'map', date: 'Sat, Feb 20 · 9:00 AM', capacity: 3 },
    { id: 'map-afternoon', workshopId: 'map', date: 'Sat, Feb 20 · 1:00 PM', capacity: pack === 'extra-seats' ? 4 : 1 },
    { id: 'map-sunday', workshopId: 'map', date: 'Sun, Feb 21 · 10:00 AM', capacity: 4 },
    { id: 'cooking-sunday', workshopId: 'cooking', date: 'Sun, Feb 21 · 11:00 AM', capacity: 5 },
    { id: 'night-saturday', workshopId: 'night', date: 'Sat, Feb 20 · 7:00 PM', capacity: 2 },
  ];
  return { pack, workshops, sessions, initial: { reservations: [], nextId: 101 } };
}

function seatsLeft(state, session, excludedId) {
  const booked = state.reservations.filter(entry => entry.id !== excludedId && entry.sessionId === session.id && !entry.canceled);
  return Math.max(0, session.capacity - booked.reduce((total, entry) => total + entry.seats, 0));
}

function chooseSession(state, fixtures, workshop, fields, seats, reservationId) {
  const session = fixtures.sessions.find(entry => entry.id === fields.get('session') && entry.workshopId === workshop.id);
  if (!session) throw new Problem('Choose a session for this workshop.');
  const remaining = seatsLeft(state, session, reservationId);
  if (remaining < seats) throw new Problem(`Only ${remaining} ${remaining === 1 ? 'seat is' : 'seats are'} available for that session.`, 409);
  return session;
}

function sessionPicker(state, fixtures, workshopId, reservation, selected) {
  const choices = fixtures.sessions.filter(session => session.workshopId === workshopId && session.id !== reservation?.sessionId);
  return `<label>Session<select name="session" required>${choices.map(session => {
    const seats = seatsLeft(state, session);
    return `<option value="${session.id}" ${selected === session.id ? 'selected' : ''} ${seats === 0 ? 'disabled' : ''}>${esc(session.date)} · ${seats} ${seats === 1 ? 'seat' : 'seats'} left</option>`;
  }).join('')}</select></label>`;
}

function record(fixtures, reservation) {
  return {
    session: fixtures.sessions.find(entry => entry.id === reservation.sessionId),
    workshop: fixtures.workshops.find(entry => entry.id === reservation.workshopId),
  };
}

function view({ path, fixtures, state, fields }) {
  if (path === '/') return { title: 'Workshop guide', html: hero({
    title: 'Find your footing outdoors.',
    lead: 'Book a spot in a small-group field workshop, then manage your session from one place.',
    action: link('/#workshops', 'Explore workshops', 'button'),
    detail: `<strong>${fixtures.workshops.length} workshops</strong><small>February field sessions</small>`,
  }) + `<section class="section" id="workshops"><h2>Field workshops</h2><div class="cards">${fixtures.workshops.map(workshop => `
    <article class="panel feature"><h3>${esc(workshop.name)}</h3><p>${esc(workshop.summary)}</p>
    ${rows([['Per person', cash(workshop.price)], ['Sessions', fixtures.sessions.filter(session => session.workshopId === workshop.id).length]])}
    ${link('/workshops/' + workshop.id, 'View ' + workshop.name)}</article>`).join('')}</div></section>` };

  if (path.startsWith('/workshops/')) {
    const workshop = fixtures.workshops.find(entry => path === '/workshops/' + entry.id);
    if (!workshop) return;
    const availableSeats = fixtures.sessions
      .filter(session => session.workshopId === workshop.id)
      .reduce((total, session) => total + seatsLeft(state, session), 0);
    return { title: workshop.name, html: heading(workshop.name, workshop.summary) + `
      <div class="layout"><section class="panel"><h2>Reserve a session</h2>${form('reserve', path, `
        <input type="hidden" name="workshop" value="${workshop.id}">
        ${sessionPicker(state, fixtures, workshop.id, null, fields?.get('session'))}
        <label>Seats<input type="number" name="seats" min="1" max="6" value="${esc(fields?.get('seats') ?? 1)}" required></label>
        ${goButton('Reserve seats')}`)}</section>
        <aside class="panel"><h2>Workshop details</h2>${rows([['Per person', cash(workshop.price)], ['Seats across sessions', availableSeats], ['Location', 'Pine Creek Field Station'], ['Time zone', 'Pacific']])}</aside></div>` };
  }

  if (path === '/reservations') return { title: 'My reservations', html: heading('My reservations', 'View, move, or cancel a session.', link('/', 'Browse workshops')) +
    (state.reservations.length ? `<div class="stack">${state.reservations.map(reservation => {
      const { session, workshop } = record(fixtures, reservation);
      return `<article class="panel row"><div><h2>${esc(workshop.name)}</h2><p>${esc(session.date)} · ${reservation.seats} seats</p></div>
        ${pill(reservation.canceled ? 'Canceled' : 'Confirmed')}${link('/reservations/' + reservation.id, 'View ' + reservation.id)}</article>`;
    }).join('')}</div>` : '<p class="empty">No reservations yet.</p>') };

  const reservation = state.reservations.find(entry => path === '/reservations/' + entry.id);
  if (!reservation) return;
  const { session, workshop } = record(fixtures, reservation);
  const controls = reservation.canceled ? '' : `<section class="panel"><h2>Move session</h2>${form('move', path, `
    <input type="hidden" name="id" value="${reservation.id}">${sessionPicker(state, fixtures, workshop.id, reservation, fields?.get('session'))}
    ${goButton('Save new session')}`)}
    ${form('cancel', path, `<input type="hidden" name="id" value="${reservation.id}">${goButton('Cancel reservation', 'secondary')}`, 'section')}</section>`;
  return { title: reservation.id, html: heading(workshop.name, reservation.canceled ? 'This reservation was canceled.' : 'Your workshop reservation is confirmed.', link('/reservations', 'My reservations')) +
    `<div class="layout"><section class="panel"><div class="row"><h2>Reservation ${reservation.id}</h2>${pill(reservation.canceled ? 'Canceled' : 'Confirmed')}</div>
    ${rows([['Session', session.date], ['Seats', reservation.seats], ['Total', cash(workshop.price * reservation.seats)]])}</section>${controls}</div>` };
}

function act({ action, fixtures, state, fields }) {
  if (action === 'reserve') {
    const workshop = fixtures.workshops.find(entry => entry.id === fields.get('workshop'));
    if (!workshop) throw new Problem('Choose a workshop.');
    const seats = count(fields, 'seats', 'a seat count', 6);
    const session = chooseSession(state, fixtures, workshop, fields, seats);
    const id = 'TH-' + state.nextId++;
    state.reservations.unshift({ id, workshopId: workshop.id, sessionId: session.id, seats, canceled: false });
    return '/reservations/' + id;
  }
  const reservation = state.reservations.find(entry => entry.id === fields.get('id'));
  if (!reservation || reservation.canceled) throw new Problem('This reservation is unavailable.', 404);
  if (action === 'move') {
    const { workshop } = record(fixtures, reservation);
    const target = chooseSession(state, fixtures, workshop, fields, reservation.seats, reservation.id);
    reservation.sessionId = target.id;
  } else if (action === 'cancel') {
    reservation.canceled = true;
  } else {
    throw new Problem('This action is unavailable.', 404);
  }
  return '/reservations/' + reservation.id;
}

export const app = {
  slug: 'trailhead-workshops', name: 'Trailhead Workshops', mark: 'TH', port: 3101, fixtureVersion: 1,
  setupHelp: 'Run npm run setup from the repository root.',
  nav: [['/', 'Workshops'], ['/reservations', 'My reservations']],
  seed, view, act,
};
