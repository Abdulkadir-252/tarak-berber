import { useState } from 'react'
import {
  BARBERS, CLOSE, OPEN, STEP, byTime, createBreak, dayTotals, findBarber, findService,
  formatPhone, isClosed, sampleBookings, searchBookings, toCsv, toTime,
} from './booking.js'
import { FULL_DATE } from './BookingPage.jsx'
import { downloadFile } from './downloadFile.js'
import { formatDate, formatPrice } from './i18n.js'
import DayPicker from './DayPicker.jsx'
import Dialog from './Dialog.jsx'

const HOURS = Array.from({ length: (CLOSE - OPEN) / 60 }, (_, i) => OPEN + i * 60)
const STARTS = Array.from({ length: (CLOSE - OPEN) / STEP }, (_, i) => OPEN + i * STEP)
const share = (minutes) => `${(minutes / (CLOSE - OPEN)) * 100}%`

export default function OwnerPage({ t, lang, now, bookings, saveBookings, readBookings }) {
  const [chosenDate, setDate] = useState(now.date)
  const [selectedId, setSelectedId] = useState(null)
  const [addingBreak, setAddingBreak] = useState(false)
  const [query, setQuery] = useState('')
  const date = chosenDate < now.date ? now.date : chosenDate
  const day = bookings.filter((b) => b.date === date).sort(byTime)
  const selected = bookings.find((b) => b.id === selectedId)
  const totals = dayTotals(bookings, date)
  const matches = searchBookings(bookings, query)

  function remove() {
    saveBookings(readBookings().filter((b) => b.id !== selectedId))
    setSelectedId(null)
  }

  function setStatus(status) {
    saveBookings(readBookings().map((b) => (b.id === selectedId ? { ...b, status } : b)))
  }

  function exportDay() {
    const header = [t.date, t.start, t.colBarber, t.colService, t.name, t.phone, t.colNote, t.status, t.price]
    const rows = day.filter((b) => !b.blocked).map((b) => [
      b.date, toTime(b.start), findBarber(b.barberId).name, t[b.serviceId], b.name, formatPhone(b.phone),
      b.note, t[b.status ?? 'waiting'], findService(b.serviceId).price,
    ])
    // The leading mark tells Excel the file is UTF-8, so Turkish letters survive.
    downloadFile(`tarak-${date}.csv`, 'text/csv', `\uFEFF${toCsv([header, ...rows])}`)
  }

  return (
    <main className="owner">
      <h1>{t.ownerTitle}</h1>
      <p>{t.ownerNote}</p>

      <div className="search">
        <label htmlFor="search">{t.search}</label>
        <input id="search" type="search" placeholder={t.searchHint} value={query} onChange={(e) => setQuery(e.target.value)} />
        <div aria-live="polite">
          {query.trim() !== '' && matches.length === 0 && <p className="hint">{t.noMatch}</p>}
          {matches.length > 0 && (
            <ul>
              {matches.slice(0, 8).map((b) => (
                <li key={b.id}>
                  <button type="button" onClick={() => { setDate(b.date); setSelectedId(b.id) }}>
                    <b>{b.name}</b>
                    <span>{formatDate(b.date, lang, { day: 'numeric', month: 'short' })}, {toTime(b.start)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <DayPicker today={now.date} value={date} onChange={setDate} t={t} lang={lang} allowClosed />
      <h2>{formatDate(date, lang, FULL_DATE)}</h2>

      {isClosed(date) && <p className="notice">{t.closedDay}</p>}
      {!isClosed(date) && (
        <>
          <dl className="totals">
            <div><dt>{t.count}</dt><dd>{totals.count}</dd></div>
            <div><dt>{t.income}</dt><dd>{formatPrice(totals.income, lang)}</dd></div>
            <div><dt>{t.freeTime}</dt><dd>{(totals.freeMinutes / 60).toLocaleString(lang)} {t.hour}</dd></div>
          </dl>
          <div className="actions owner-actions">
            <button className="secondary" type="button" onClick={() => setAddingBreak(true)}>{t.addBreak}</button>
            {totals.count > 0 && <button className="secondary" type="button" onClick={exportDay}>{t.export}</button>}
          </div>
        </>
      )}
      {!isClosed(date) && day.length === 0 && (
        <div className="notice">
          <p>{t.empty}</p>
          <button className="secondary" type="button" onClick={() => saveBookings([...readBookings(), ...sampleBookings(date)])}>
            {t.loadSample}
          </button>
        </div>
      )}

      {day.length > 0 && (
        <div className="schedule">
          <div className="schedule-hours" aria-hidden="true">
            {HOURS.map((hour) => <span key={hour} style={{ top: share(hour - OPEN) }}>{toTime(hour)}</span>)}
          </div>
          {BARBERS.map((barber) => (
            <section className="chair" key={barber.id}>
              <h3>{barber.name}</h3>
              <div className="chair-day">
                {day.filter((b) => b.barberId === barber.id).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className="appointment"
                    data-kind={b.blocked ? 'break' : b.status}
                    style={{ top: share(b.start - OPEN), height: share(b.duration) }}
                    onClick={() => setSelectedId(b.id)}
                  >
                    <b>{toTime(b.start)} {b.blocked ? t.break : b.name}</b>
                    {!b.blocked && <span>{t[b.serviceId]}{b.status && `, ${t[b.status].toLocaleLowerCase(lang)}`}</span>}
                  </button>
                ))}
                {date === now.date && now.minutes > OPEN && now.minutes < CLOSE && (
                  <div className="now" style={{ top: share(now.minutes - OPEN) }} />
                )}
              </div>
            </section>
          ))}
        </div>
      )}

      {selected && (
        <Dialog key={selected.id} title={selected.blocked ? t.break : selected.name} onClose={() => setSelectedId(null)}>
          {(close) => (
            <>
              <p>
                {toTime(selected.start)}–{toTime(selected.start + selected.duration)}, {findBarber(selected.barberId).name}
                {!selected.blocked && `, ${t[selected.serviceId]}`}
              </p>
              {!selected.blocked && (
                <>
                  <p><a href={`tel:+90${selected.phone}`}>{formatPhone(selected.phone)}</a></p>
                  {selected.note && <p className="customer-note">{selected.note}</p>}
                  <div className="status-choice" role="group" aria-label={t.status}>
                    {[undefined, 'done', 'missed'].map((status) => (
                      <button key={status ?? 'waiting'} type="button" aria-pressed={selected.status === status} onClick={() => setStatus(status)}>
                        {t[status ?? 'waiting']}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <div className="actions">
                <button className="danger" type="button" onClick={remove}>{selected.blocked ? t.removeBreak : t.cancel}</button>
                <button className="secondary" type="button" onClick={close}>{t.keep}</button>
              </div>
            </>
          )}
        </Dialog>
      )}

      {addingBreak && (
        <Dialog title={t.addBreak} onClose={() => setAddingBreak(false)}>
          {(close) => (
            <BreakForm
              t={t}
              onClose={close}
              onAdd={(wanted) => {
                const latest = readBookings()
                const added = createBreak(latest, { ...wanted, date })
                return added !== null && saveBookings([...latest, added])
              }}
            />
          )}
        </Dialog>
      )}
    </main>
  )
}

function BreakForm({ t, onAdd, onClose }) {
  const [barberId, setBarberId] = useState(BARBERS[0].id)
  const [start, setStart] = useState(13 * 60)
  const [duration, setDuration] = useState(60)
  const [failed, setFailed] = useState(false)

  function submit(event) {
    event.preventDefault()
    if (onAdd({ barberId, start, duration })) onClose()
    else setFailed(true)
  }

  return (
    <form className="break-form" onSubmit={submit}>
      <label>{t.barber}
        <select value={barberId} onChange={(e) => setBarberId(e.target.value)}>
          {BARBERS.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </label>
      <label>{t.start}
        <select value={start} onChange={(e) => setStart(Number(e.target.value))}>
          {STARTS.map((minutes) => <option key={minutes} value={minutes}>{toTime(minutes)}</option>)}
        </select>
      </label>
      <label>{t.length}
        <select value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
          {[30, 60, 90, 120].map((minutes) => <option key={minutes} value={minutes}>{minutes} {t.minutes}</option>)}
        </select>
      </label>
      <p className="error" role="alert">{failed && t.breakError}</p>
      <div className="actions">
        <button className="primary" type="submit">{t.breakSave}</button>
        <button className="secondary" type="button" onClick={onClose}>{t.keep}</button>
      </div>
    </form>
  )
}
