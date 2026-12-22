import { useEffect, useRef, useState } from 'react'
import {
  ANY_BARBER, BARBERS, CLOSE, NOTE_LENGTH, SERVICES, createBooking, findBarber, findService,
  getSlots, isClosed, moveBooking, shopNow, toCalendarFile, toTime, upcomingDays, validateCustomer,
} from './booking.js'
import { formatDate, formatPrice } from './i18n.js'
import { downloadFile } from './downloadFile.js'
import Comb from './Comb.jsx'
import DayPicker from './DayPicker.jsx'

const EMPTY_CUSTOMER = { name: '', phone: '', note: '' }
export const FULL_DATE = { weekday: 'long', day: 'numeric', month: 'long' }

function firstOpenDay(now) {
  return upcomingDays(now.date).find(
    (date) => !isClosed(date) && (date !== now.date || now.minutes < CLOSE - 30),
  )
}

export default function BookingPage({ t, lang, now, saveBookings, readBookings, bookings: allBookings, moving }) {
  const [serviceId, setServiceId] = useState(moving?.serviceId ?? 'cut')
  const [barberId, setBarberId] = useState(moving?.barberId ?? ANY_BARBER)
  const [chosenDate, setDate] = useState(() => moving?.date ?? firstOpenDay(now))
  const [chosenStart, setStart] = useState(moving?.start ?? null)
  const [customer, setCustomer] = useState(EMPTY_CUSTOMER)
  const [errors, setErrors] = useState({})
  const [confirmed, setConfirmed] = useState(null)
  const form = useRef(null)

  const date = chosenDate < now.date ? firstOpenDay(now) : chosenDate
  const bookings = moving ? allBookings.filter((b) => b.id !== moving.id) : allBookings
  const service = findService(serviceId)
  const slots = getSlots(bookings, { barberId, date, duration: service.duration }, now)
  // A chosen time stops counting as soon as another choice makes it unavailable.
  const start = slots.some((s) => s.start === chosenStart && s.available) ? chosenStart : null

  useEffect(() => {
    if (Object.keys(errors).length === 0) return
    form.current?.querySelector('[data-invalid] input:not(:disabled)')?.focus()
  }, [errors])

  function editCustomer(field, value) {
    setCustomer({ ...customer, [field]: value })
    if (errors[field]) setErrors({ ...errors, [field]: undefined })
  }

  function chooseTime(next) {
    setStart(next)
    setErrors({ ...errors, time: undefined })
  }

  function submit(event) {
    event.preventDefault()
    const found = moving ? {} : validateCustomer(customer)
    if (start === null) found.time = 'timeError'
    if (Object.keys(found).length > 0) return setErrors(found)

    // Read storage again: another tab may have booked since this page last rendered.
    const latest = readBookings()
    const request = { serviceId, barberId, date, start }
    const booking = moving
      ? moveBooking(latest, moving.id, request, shopNow())
      : createBooking(latest, { ...request, ...customer }, shopNow())
    if (!booking) {
      saveBookings(latest)
      setStart(null)
      return setErrors({ time: 'takenError' })
    }
    if (!saveBookings([...latest.filter((b) => b.id !== booking.id), { ...booking, mine: true }])) return setErrors({ form: 'storageError' })
    setErrors({})
    setConfirmed(booking)
  }

  function startAgain() {
    setConfirmed(null)
    setStart(null)
    setCustomer(EMPTY_CUSTOMER)
    window.location.hash = '#/'
  }

  if (confirmed) return <Confirmation booking={confirmed} moved={Boolean(moving)} onAgain={startAgain} t={t} lang={lang} />

  return (
    <main className="booking">
      <section className="shop">
        <h1>Tarak Berber</h1>
        <p className="shop-intro">{moving ? t.moveTitle : t.intro}</p>
        <p>{t.hours}</p>
        {moving && (
          <p className="moving">{t.current}: {formatDate(moving.date, lang, FULL_DATE)}, {toTime(moving.start)}</p>
        )}
        <div className="summary" aria-live="polite">
          <h2>{t.summary}</h2>
          <p>{t[serviceId]}, {service.duration} {t.minutes}</p>
          <p>{formatDate(date, lang, FULL_DATE)}</p>
          <p className="summary-time">{start === null ? t.chooseTime : toTime(start)}</p>
          <p className="summary-price">{formatPrice(service.price, lang)}</p>
        </div>
      </section>

      <form ref={form} onSubmit={submit} noValidate>
        <fieldset>
          <legend>{t.service}</legend>
          <div className="services">
            {SERVICES.map(({ id, duration, price }) => (
              <label className="service" key={id}>
                <input type="radio" name="service" checked={serviceId === id} onChange={() => setServiceId(id)} />
                <span>
                  <b>{t[id]}</b>
                  <span>{duration} {t.minutes}</span>
                  <span className="price">{formatPrice(price, lang)}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>{t.barber}</legend>
          <div className="barbers">
            {[{ id: ANY_BARBER, name: t.any }, ...BARBERS].map(({ id, name }) => (
              <label className="barber" key={id}>
                <input type="radio" name="barber" checked={barberId === id} onChange={() => setBarberId(id)} />
                <span>{name}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>{t.day}</legend>
          <DayPicker today={now.date} value={date} onChange={setDate} t={t} lang={lang} />
        </fieldset>

        <fieldset data-invalid={errors.time ? '' : undefined} aria-describedby="time-error">
          <legend>{t.time}</legend>
          {slots.some((s) => s.available) ? (
            <div className="combs"><Comb slots={slots} value={start} onChange={chooseTime} t={t} /></div>
          ) : (
            <p className="notice">{t.noTimes}</p>
          )}
          <p className="error" id="time-error" role="alert">{errors.time && t[errors.time]}</p>
        </fieldset>

        {!moving && <fieldset>
          <legend>{t.details}</legend>
          <div className="fields">
            <Field id="name" label={t.name} autoComplete="name" value={customer.name}
              error={t[errors.name]} onChange={(v) => editCustomer('name', v)} />
            <Field id="phone" label={t.phone} hint={t.phoneHint} type="tel" autoComplete="tel" value={customer.phone}
              error={t[errors.phone]} onChange={(v) => editCustomer('phone', v)} />
            <Field id="note" label={t.note} hint={t.noteHint} maxLength={NOTE_LENGTH} value={customer.note}
              onChange={(v) => editCustomer('note', v)} />
          </div>
        </fieldset>}

        <p className="error" role="alert">{errors.form && t[errors.form]}</p>
        <button className="primary" type="submit">{moving ? t.moveSave : t.book}</button>
      </form>
    </main>
  )
}

function Field({ id, label, hint, error, onChange, ...input }) {
  return (
    <div className="field" data-invalid={error ? '' : undefined}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        {...input}
        aria-invalid={Boolean(error)}
        aria-describedby={`${id}-help`}
        onChange={(event) => onChange(event.target.value)}
      />
      <p id={`${id}-help`} className={error ? 'error' : 'hint'}>{error || hint}</p>
    </div>
  )
}

function Confirmation({ booking, moved, onAgain, t, lang }) {
  const heading = useRef(null)
  useEffect(() => {
    heading.current.focus()
    window.scrollTo(0, 0)
  }, [])

  function downloadCalendar() {
    downloadFile('tarak-berber.ics', 'text/calendar', toCalendarFile(booking, `Tarak Berber: ${t[booking.serviceId]}`))
  }

  const message = `Tarak Berber: ${t[booking.serviceId]}, ${formatDate(booking.date, lang, FULL_DATE)}, ${toTime(booking.start)}`

  return (
    <main className="confirmation">
      <div className="ticket">
        <h1 ref={heading} tabIndex={-1}>{moved ? t.moved : t.confirmed}</h1>
        <p className="ticket-time">{toTime(booking.start)}</p>
        <p className="ticket-date">{formatDate(booking.date, lang, FULL_DATE)}</p>
        <p>{t[booking.serviceId]}, {findBarber(booking.barberId).name}</p>
        <p>{formatPrice(findService(booking.serviceId).price, lang)}</p>
        <p className="ticket-name">{t.seeYou}, {booking.name}.</p>
      </div>
      <div className="actions">
        <button className="primary" type="button" onClick={downloadCalendar}>{t.addCalendar}</button>
        <a className="secondary" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">{t.share}</a>
        <a className="secondary" href="#/my">{t.manage}</a>
        <button className="secondary" type="button" onClick={onAgain}>{t.another}</button>
      </div>
    </main>
  )
}
