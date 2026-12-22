import { useEffect, useState } from 'react'
import { isUpcoming, shopNow } from './booking.js'
import { LANGUAGES, text } from './i18n.js'
import { useStoredState } from './useStoredState.js'
import BookingPage from './BookingPage.jsx'
import MyPage from './MyPage.jsx'
import OwnerPage from './OwnerPage.jsx'

const NO_BOOKINGS = []
const FIRST_LANGUAGE = navigator.language.startsWith('tr') ? 'tr' : 'en'

function useHash() {
  const [hash, setHash] = useState(window.location.hash)
  useEffect(() => {
    const update = () => setHash(window.location.hash)
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  return hash
}

// Re-reads the shop clock every 30 seconds so past times close by themselves.
function useShopNow() {
  const [now, setNow] = useState(() => shopNow())
  useEffect(() => {
    const timer = setInterval(() => setNow(shopNow()), 30_000)
    return () => clearInterval(timer)
  }, [])
  return now
}

export default function App() {
  const [lang, setLang] = useStoredState('tarak.lang', FIRST_LANGUAGE)
  const [bookings, saveBookings, readBookings] = useStoredState('tarak.bookings', NO_BOOKINGS)
  const now = useShopNow()
  const hash = useHash()
  const upcoming = bookings.filter((b) => b.mine && isUpcoming(b, now))
  const isOwner = hash === '#/owner'
  const moving = upcoming.find((b) => hash === `#/move/${b.id}`)
  // A link to an appointment that is gone falls back to the list.
  const isMine = hash === '#/my' || (hash.startsWith('#/move/') && !moving)
  const t = text[lang]

  const title = isOwner ? t.ownerTitle : isMine ? t.mine : moving ? t.moveTitle : t.book

  useEffect(() => {
    document.documentElement.lang = lang
    document.title = `${title} | Tarak Berber`
  }, [lang, title])

  const Page = isOwner ? OwnerPage : isMine ? MyPage : BookingPage

  return (
    <>
      <header className="topbar">
        <a className="brand" href="#/">Tarak</a>
        <nav>
          <a href="#/" aria-current={isOwner || isMine || moving ? undefined : 'page'}>{t.navBook}</a>
          <a href="#/my" aria-current={isMine || moving ? 'page' : undefined}>
            {t.mine}{upcoming.length > 0 && <span className="badge">{upcoming.length}</span>}
          </a>
          <a href="#/owner" aria-current={isOwner ? 'page' : undefined}>{t.owner}</a>
        </nav>
        <div className="languages" role="group" aria-label={t.language}>
          {LANGUAGES.map((code) => (
            <button key={code} type="button" lang={code} aria-pressed={lang === code} onClick={() => setLang(code)}>
              {code === 'tr' ? 'Türkçe' : 'English'}
            </button>
          ))}
        </div>
      </header>
      <Page key={moving?.id ?? 'page'} {...{ t, lang, now, bookings, saveBookings, readBookings, moving }} />
      <footer>{t.demo}</footer>
    </>
  )
}
