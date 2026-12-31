# Trailhead Workshops

A demo booking app for Greptile TREX. Browse field workshops, reserve seats, and move or cancel a reservation. Each browser session has independent availability.

## Local setup

Requires Node.js 24 or newer.

```sh
npm run setup
npm start
```

Open [http://127.0.0.1:3101](http://127.0.0.1:3101). **Reset demo** clears reservations for the current browser.

## TREX environment

- **Build setup** — Run `npm run setup`. It seeds the catalog, sessions, and capacity into an ignored SQLite file required at startup.
- **Review instructions** — Run `npm start` from the repo root and open `http://127.0.0.1:3101`. Start each flow in a fresh browser or use **Reset demo**.
- **Setup experiment** — A cold checkout fails on `npm start`. Build with `TREX_WORKSHOP_PACK=extra-seats` to give the one-seat afternoon session four seats and compare the same flow across snapshots. Use the default `standard` pack for the PR tests.

## Sample flows

1. Open **Map & Compass**, reserve **2** seats for **Sat, Feb 20 · 9:00 AM**, and verify reservation **TH-101**.
2. Try moving it to **Sat, Feb 20 · 1:00 PM**. Verify the one-seat error and that the original morning session is still on the reservation.
3. Move to **Sun, Feb 21 · 10:00 AM**. Reload **My reservations** and verify it lists Sunday. Return to the workshop and verify the original morning session has three seats left.
4. Cancel **TH-101** and reload. Verify its canceled status and that all four Sunday seats are available again.
