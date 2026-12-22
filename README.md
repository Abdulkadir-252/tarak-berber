# Tarak Berber

**Live: https://abdulkadir-252.github.io/tarak-berber/**

[![Test and deploy](https://github.com/Abdulkadir-252/tarak-berber/actions/workflows/deploy.yml/badge.svg)](https://github.com/Abdulkadir-252/tarak-berber/actions/workflows/deploy.yml)

![Screenshot](public/preview.jpg)

Appointment booking for a fictional two-chair barbershop in Ankara, in Turkish and English.

## What it does

- Customers pick a service, barber, day and time, then get a confirmation they can add to their calendar.
- Customers can see, move or cancel their appointments, leave a note and share the booking on WhatsApp.
- The owner view (`#/owner`) shows each day by chair, with totals, customer search, breaks, arrived and no-show marks, and a CSV export.
- Two appointments with the same barber can never overlap, including 60-minute services.
- Times are checked against the shop's clock in Türkiye, wherever the visitor is.

## Run it

```bash
npm install
npm run dev
npm test
```

## How it is organised

| File | Role |
|---|---|
| `src/booking.js` | All booking rules, with no React in them |
| `src/booking.test.js` | Tests for those rules |
| `src/useStoredState.js` | Saves to the browser and syncs open tabs |
| `src/BookingPage.jsx` | Customer form and confirmation |
| `src/Comb.jsx` | The comb-shaped time picker |
| `src/MyPage.jsx` | The customer's own appointments |
| `src/OwnerPage.jsx` | Daily schedule and owner tools |
| `src/i18n.js` | Turkish and English text |

## Limits

Bookings are stored in `localStorage`, so each browser has its own. A real shop would need a server and database, with the overlap check repeated there, and a login for the owner view.

Built with help from an AI coding agent.
