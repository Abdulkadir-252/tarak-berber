import { useState } from 'react'
import { byTime, findBarber, isUpcoming, toTime } from './booking.js'
import { FULL_DATE } from './BookingPage.jsx'
import { formatDate } from './i18n.js'
import Dialog from './Dialog.jsx'

export default function MyPage({ t, lang, now, bookings, saveBookings, readBookings }) {
  const [asking, setAsking] = useState(null)
  const [message, setMessage] = useState('')
  const mine = bookings.filter((b) => b.mine && isUpcoming(b, now)).sort(byTime)

  function cancel() {
    const saved = saveBookings(readBookings().filter((b) => b.id !== asking.id))
    setMessage(saved ? t.cancelled : t.storageError)
    setAsking(null)
  }

  return (
    <main className="mine">
      <h1>{t.mine}</h1>
      <p>{t.mineNote}</p>
      <p className="message" role="status">{message}</p>
      {mine.length === 0 && (
        <div className="notice">
          <p>{t.mineEmpty}</p>
          <a className="primary" href="#/">{t.book}</a>
        </div>
      )}
      <ul>
        {mine.map((b) => (
          <li key={b.id}>
            <p className="mine-time">{toTime(b.start)}</p>
            <div>
              <h2>{formatDate(b.date, lang, FULL_DATE)}</h2>
              <p>{t[b.serviceId]}, {findBarber(b.barberId).name}</p>
              {b.note && <p className="hint">{b.note}</p>}
            </div>
            <div className="actions">
              <a className="secondary" href={`#/move/${b.id}`}>{t.move}</a>
              <button className="secondary" type="button" onClick={() => setAsking(b)}>{t.cancel}</button>
            </div>
          </li>
        ))}
      </ul>
      {asking && (
        <Dialog title={t.cancelAsk} onClose={() => setAsking(null)}>
          {(close) => (
            <>
              <p>{formatDate(asking.date, lang, FULL_DATE)}, {toTime(asking.start)}</p>
              <div className="actions">
                <button className="danger" type="button" onClick={cancel}>{t.cancel}</button>
                <button className="secondary" type="button" onClick={close}>{t.keep}</button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </main>
  )
}
