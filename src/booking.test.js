import { describe, expect, it } from 'vitest'
import {
  createBooking, createBreak, dayTotals, getSlots, isClosed, isUpcoming, moveBooking, normalizePhone,
  pickBarber, sampleBookings, searchBookings, shopNow, toCalendarFile, toCsv, upcomingDays, validateCustomer,
} from './booking.js'
import { text } from './i18n.js'

const now = { date: '2026-12-22', minutes: 12 * 60 } // a Tuesday
const tomorrow = '2026-12-23'
const request = {
  serviceId: 'cut', barberId: 'emre', date: tomorrow, start: 660,
  name: ' Ali Veli ', phone: '0532 123 45 67',
}
const available = (slots) => slots.filter((s) => s.available).map((s) => s.start)

describe('booking', () => {
  it('saves a clean booking', () => {
    expect(createBooking([], request, now, 'x')).toEqual({
      id: 'x', serviceId: 'cut', barberId: 'emre', date: tomorrow, start: 660,
      duration: 30, name: 'Ali Veli', phone: '5321234567', note: '',
    })
  })

  it('refuses a time that is already taken', () => {
    const first = createBooking([], request, now)
    expect(createBooking([first], request, now)).toBeNull()
  })

  it('refuses a long service that runs into the next appointment', () => {
    const first = createBooking([], request, now)
    expect(createBooking([first], { ...request, serviceId: 'both', start: 630 }, now)).toBeNull()
  })

  it('allows back-to-back appointments', () => {
    const first = createBooking([], request, now)
    expect(createBooking([first], { ...request, start: 690 }, now)).not.toBeNull()
    expect(createBooking([first], { ...request, start: 630 }, now)).not.toBeNull()
  })

  it('gives "any barber" to whoever is free, then nobody', () => {
    const any = { ...request, barberId: 'any' }
    const first = createBooking([], any, now)
    const second = createBooking([first], any, now)
    expect(second.barberId).not.toBe(first.barberId)
    expect(createBooking([first, second], any, now)).toBeNull()
  })

  it('prefers the less busy barber', () => {
    const busy = createBooking([], request, now)
    expect(pickBarber([busy], { barberId: 'any', date: tomorrow, start: 900, duration: 30 })).toBe('selim')
  })
})

describe('slots', () => {
  it('hides past times today', () => {
    expect(available(getSlots([], { barberId: 'any', date: now.date, duration: 30 }, now))[0]).toBe(750)
  })

  it('stops long services running past closing', () => {
    expect(available(getSlots([], { barberId: 'any', date: tomorrow, duration: 60 }, now)).at(-1)).toBe(1080)
  })

  it('has nothing on Sundays or past days', () => {
    expect(isClosed('2026-12-27')).toBe(true)
    expect(available(getSlots([], { barberId: 'any', date: '2026-12-27', duration: 30 }, now))).toEqual([])
    expect(available(getSlots([], { barberId: 'any', date: '2026-12-21', duration: 30 }, now))).toEqual([])
  })
})

describe('moving an appointment', () => {
  const mine = { ...createBooking([], request, now, 'mine'), mine: true }

  it('may overlap its own old time', () => {
    const long = { ...createBooking([], { ...request, serviceId: 'both' }, now, 'long'), mine: true }
    expect(moveBooking([long], 'long', { start: 690 }, now)).toMatchObject({ id: 'long', start: 690, mine: true, name: 'Ali Veli' })
  })

  it('cannot take a time someone else has', () => {
    const other = createBooking([mine], { ...request, start: 720 }, now, 'other')
    expect(moveBooking([mine, other], 'mine', { start: 720 }, now)).toBeNull()
  })

  it('refuses past and missing appointments', () => {
    expect(moveBooking([{ ...mine, date: '2026-12-21' }], 'mine', { start: 720 }, now)).toBeNull()
    expect(moveBooking([], 'mine', { start: 720 }, now)).toBeNull()
    expect(isUpcoming({ date: now.date, start: now.minutes }, now)).toBe(false)
  })
})

describe('owner tools', () => {
  it('keeps a break free of customers', () => {
    const pause = createBreak([], { barberId: 'emre', date: tomorrow, start: 660, duration: 60 })
    expect(createBooking([pause], request, now)).toBeNull()
    expect(createBreak([pause], { barberId: 'emre', date: tomorrow, start: 690, duration: 30 })).toBeNull()
    expect(createBreak([], { barberId: 'emre', date: tomorrow, start: 1110, duration: 60 })).toBeNull()
  })

  it('adds up the day without no-shows or breaks', () => {
    const cut = createBooking([], request, now, 'a')
    const beard = { ...createBooking([cut], { ...request, serviceId: 'beard', start: 720 }, now, 'b'), status: 'missed' }
    const pause = createBreak([], { barberId: 'selim', date: tomorrow, start: 780, duration: 60 })
    expect(dayTotals([cut, beard, pause], tomorrow)).toEqual({ count: 2, income: 600, freeMinutes: 960 })
  })

  it('finds customers by name or phone', () => {
    const samples = sampleBookings(tomorrow)
    expect(searchBookings(samples, 'kılıç').map((b) => b.name)).toEqual(['Ozan Kılıç'])
    expect(searchBookings(samples, '0532 111 00 04').map((b) => b.name)).toEqual(['Deniz Acar'])
    expect(searchBookings(samples, ' ')).toEqual([])
  })

  it('writes a safe spreadsheet', () => {
    expect(toCsv([['a,b', 'say "hi"', '=SUM(A1)', 5]])).toBe('"a,b","say ""hi""",\'=SUM(A1),5\r\n')
  })
})

describe('dates', () => {
  it('uses the shop clock, across midnight', () => {
    expect(shopNow(new Date('2026-12-22T21:30:00Z'))).toEqual({ date: '2026-12-23', minutes: 30 })
  })

  it('crosses the year', () => {
    expect(upcomingDays('2026-12-31', 2)).toEqual(['2026-12-31', '2027-01-01'])
  })

  it('writes calendar times in UTC', () => {
    const file = toCalendarFile(createBooking([], request, now, 'x'), 'Tarak, saç')
    expect(file).toContain('DTSTART:20261223T080000Z')
    expect(file).toContain('DTEND:20261223T083000Z')
    expect(file).toContain('SUMMARY:Tarak\\, saç')
  })
})

describe('customer details', () => {
  it.each(['05321234567', '+90 532 123 45 67', '532 123 45 67'])('accepts %s', (phone) => {
    expect(normalizePhone(phone)).toBe('5321234567')
  })

  it.each(['', '0312 123 45 67', '0532 123', '053212345678'])('rejects "%s"', (phone) => {
    expect(normalizePhone(phone)).toBeNull()
  })

  it('reports both fields', () => {
    expect(validateCustomer({ name: ' ', phone: '1' })).toEqual({ name: 'nameError', phone: 'phoneError' })
  })
})

it('sample bookings never overlap', () => {
  const samples = sampleBookings(tomorrow)
  samples.forEach((sample) => {
    const others = samples.filter((s) => s !== sample)
    expect(pickBarber(others, sample)).toBe(sample.barberId)
  })
})

it('has every text in both languages', () => {
  expect(Object.keys(text.en).sort()).toEqual(Object.keys(text.tr).sort())
})
