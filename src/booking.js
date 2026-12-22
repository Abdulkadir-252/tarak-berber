// Booking rules. No React and no storage in here, so every rule can be unit tested.

export const OPEN = 10 * 60
export const CLOSE = 19 * 60
export const STEP = 30
export const DAYS_AHEAD = 14
export const NOTE_LENGTH = 200
const CLOSED_WEEKDAY = 0 // Sunday
const SHOP_TIME_ZONE = 'Europe/Istanbul'

export const SERVICES = [
  { id: 'cut', duration: 30, price: 600 },
  { id: 'beard', duration: 30, price: 350 },
  { id: 'both', duration: 60, price: 850 },
  { id: 'kids', duration: 30, price: 450 },
]

export const BARBERS = [
  { id: 'emre', name: 'Emre' },
  { id: 'selim', name: 'Selim' },
]

export const ANY_BARBER = 'any'

export const findService = (id) => SERVICES.find((service) => service.id === id)
export const findBarber = (id) => BARBERS.find((barber) => barber.id === id)

export function toTime(minutes) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}

// The shop's clock decides what is in the past, not the visitor's.
export function shopNow(instant = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: SHOP_TIME_ZONE,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
      .formatToParts(instant)
      .map((part) => [part.type, part.value]),
  )
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  }
}

// Calendar dates are handled in UTC so daylight saving can never shift a day.
export function addDays(date, count) {
  const day = new Date(`${date}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + count)
  return day.toISOString().slice(0, 10)
}

export function isClosed(date) {
  return new Date(`${date}T00:00:00Z`).getUTCDay() === CLOSED_WEEKDAY
}

export function upcomingDays(today, count = DAYS_AHEAD) {
  return Array.from({ length: count }, (_, i) => addDays(today, i))
}

function overlaps(a, b) {
  return a.start < b.start + b.duration && b.start < a.start + a.duration
}

export function isBarberFree(bookings, { barberId, date, start, duration }) {
  return !bookings.some(
    (booking) =>
      booking.barberId === barberId &&
      booking.date === date &&
      overlaps(booking, { start, duration }),
  )
}

// Returns the barber who takes the appointment, or null when nobody can.
// "Any barber" goes to whoever has fewer bookings that day.
export function pickBarber(bookings, { barberId, date, start, duration }) {
  const candidates = barberId === ANY_BARBER ? BARBERS.map((b) => b.id) : [barberId]
  const load = (id) => bookings.filter((b) => b.barberId === id && b.date === date && !b.blocked).length
  const free = candidates
    .filter((id) => isBarberFree(bookings, { barberId: id, date, start, duration }))
    .sort((a, b) => load(a) - load(b))
  return free[0] ?? null
}

export function isBookable(bookings, request, now) {
  const { date, start, duration } = request
  if (date < now.date || isClosed(date)) return false
  if (date === now.date && start <= now.minutes) return false
  if (start < OPEN || start + duration > CLOSE) return false
  return pickBarber(bookings, request) !== null
}

export function getSlots(bookings, { barberId, date, duration }, now) {
  const slots = []
  for (let start = OPEN; start < CLOSE; start += STEP) {
    slots.push({
      start,
      available: isBookable(bookings, { barberId, date, start, duration }, now),
    })
  }
  return slots
}

// Accepts 0532 123 45 67, +90 532..., 532... and returns 5321234567, or null.
export function normalizePhone(input) {
  const digits = input.replace(/\D/g, '').replace(/^(0090|90|0)/, '')
  return /^5\d{9}$/.test(digits) ? digits : null
}

export function formatPhone(phone) {
  return `0${phone.slice(0, 3)} ${phone.slice(3, 6)} ${phone.slice(6, 8)} ${phone.slice(8)}`
}

export function validateCustomer({ name, phone }) {
  const errors = {}
  if (name.trim().length < 2) errors.name = 'nameError'
  if (!normalizePhone(phone)) errors.phone = 'phoneError'
  return errors
}

// Availability is checked again here: the slot may have gone while the form was open.
export function createBooking(bookings, request, now, id = crypto.randomUUID()) {
  const { duration } = findService(request.serviceId)
  const wanted = { ...request, duration }
  if (!isBookable(bookings, wanted, now)) return null
  return {
    id,
    serviceId: request.serviceId,
    barberId: pickBarber(bookings, wanted),
    date: request.date,
    start: request.start,
    duration,
    name: request.name.trim(),
    phone: normalizePhone(request.phone),
    note: (request.note ?? '').trim().slice(0, NOTE_LENGTH),
  }
}

// Moves an appointment. Its own old time does not count as taken.
export function moveBooking(bookings, id, request, now) {
  const existing = bookings.find((b) => b.id === id)
  if (!existing || !isUpcoming(existing, now)) return null
  const others = bookings.filter((b) => b.id !== id)
  const moved = createBooking(others, { ...existing, ...request }, now, id)
  return moved && { ...existing, ...moved }
}

export function isUpcoming(booking, now) {
  return booking.date > now.date || (booking.date === now.date && booking.start > now.minutes)
}

export const byTime = (a, b) => a.date.localeCompare(b.date) || a.start - b.start

// A break keeps a barber's time free of customers.
export function createBreak(bookings, { barberId, date, start, duration }, id = crypto.randomUUID()) {
  if (isClosed(date) || start < OPEN || start + duration > CLOSE) return null
  if (!isBarberFree(bookings, { barberId, date, start, duration })) return null
  return { id, blocked: true, barberId, date, start, duration }
}

export function dayTotals(bookings, date) {
  const day = bookings.filter((b) => b.date === date)
  const appointments = day.filter((b) => !b.blocked)
  const usedMinutes = day.reduce((sum, b) => sum + b.duration, 0)
  return {
    count: appointments.length,
    income: appointments
      .filter((b) => b.status !== 'missed')
      .reduce((sum, b) => sum + findService(b.serviceId).price, 0),
    freeMinutes: isClosed(date) ? 0 : BARBERS.length * (CLOSE - OPEN) - usedMinutes,
  }
}

// Matches part of a name, or at least three digits of a phone number.
export function searchBookings(bookings, query) {
  const plain = (value) => value.toLocaleLowerCase('tr').trim()
  const wanted = plain(query)
  if (wanted === '') return []
  const digits = query.replace(/\D/g, '').replace(/^0/, '')
  return bookings
    .filter((b) => !b.blocked && (plain(b.name).includes(wanted) || (digits.length >= 3 && b.phone.includes(digits))))
    .sort(byTime)
}

export function toCsv(rows) {
  const cell = (value) => {
    // A leading apostrophe stops spreadsheets from running customer text as a formula.
    const text = String(value ?? '').replace(/^[=+\-@\t\r]/, "'$&")
    return /[",;\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
  }
  return rows.map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'
}

export function toCalendarFile(booking, title) {
  // Türkiye is UTC+3 all year.
  const stamp = (minutes) =>
    new Date(Date.parse(`${booking.date}T00:00:00+03:00`) + minutes * 60_000)
      .toISOString()
      .replace(/[-:]|\.\d{3}/g, '')
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tarak Berber//Booking//EN',
    'BEGIN:VEVENT',
    `UID:${booking.id}@tarak-berber.example`,
    `DTSTAMP:${stamp(booking.start)}`,
    `DTSTART:${stamp(booking.start)}`,
    `DTEND:${stamp(booking.start + booking.duration)}`,
    `SUMMARY:${title.replace(/([,;\\])/g, '\\$1')}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}

export function sampleBookings(date) {
  return [
    ['emre', 'cut', 600, 'Burak Şahin', '5321110001'],
    ['emre', 'both', 690, 'Kerem Aydın', '5321110002'],
    ['emre', 'beard', 840, 'Ozan Kılıç', '5321110003'],
    ['selim', 'kids', 630, 'Deniz Acar', '5321110004'],
    ['selim', 'cut', 720, 'Mert Yalçın', '5321110005'],
    ['selim', 'both', 960, 'Arda Güneş', '5321110006'],
  ].map(([barberId, serviceId, start, name, phone], i) => ({
    id: `sample-${date}-${i}`,
    barberId,
    serviceId,
    date,
    start,
    duration: findService(serviceId).duration,
    name,
    phone,
  }))
}
