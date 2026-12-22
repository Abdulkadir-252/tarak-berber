import { toTime } from './booking.js'

const TEETH = 6
const PERIODS = ['morning', 'afternoon', 'evening']

// Time picker drawn as three combs. A free time is a full tooth, a taken one is snapped off.
export default function Comb({ slots, value, onChange, t }) {
  return PERIODS.map((period, i) => (
    <div className="comb" key={period} role="group" aria-label={t[period]}>
      <p className="comb-spine">{t[period]}</p>
      <div className="comb-teeth">
        {slots.slice(i * TEETH, (i + 1) * TEETH).map(({ start, available }) => (
          <label className="tooth" key={start}>
            <input
              type="radio"
              name="time"
              value={start}
              checked={value === start}
              disabled={!available}
              onChange={() => onChange(start)}
            />
            <span>
              {toTime(start)}
              {!available && <span className="sr-only"> {t.taken}</span>}
            </span>
          </label>
        ))}
      </div>
    </div>
  ))
}
