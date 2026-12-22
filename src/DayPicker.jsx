import { isClosed, upcomingDays } from './booking.js'
import { formatDate } from './i18n.js'

export default function DayPicker({ today, value, onChange, t, lang, allowClosed = false }) {
  return (
    <div className="days">
      {upcomingDays(today).map((date) => (
        <label className="day" key={date}>
          <input
            type="radio"
            name="day"
            value={date}
            checked={value === date}
            disabled={isClosed(date) && !allowClosed}
            onChange={() => onChange(date)}
          />
          <span>
            <small>{date === today ? t.today : formatDate(date, lang, { weekday: 'short' })}</small>
            <b>{formatDate(date, lang, { day: 'numeric' })}</b>
            <small>{isClosed(date) ? t.closed : formatDate(date, lang, { month: 'short' })}</small>
          </span>
        </label>
      ))}
    </div>
  )
}
