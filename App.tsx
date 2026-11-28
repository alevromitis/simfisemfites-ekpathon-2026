import { useEffect, useState, type ReactNode } from 'react'

type Mood = 'ready' | 'alert' | 'celebrate' | 'thinking'
type View = 'home' | 'status' | 'saved' | 'settings'

function Doko({ mood = 'ready', size = 72 }: { mood?: Mood; size?: number }) {
  const eyes =
    mood === 'celebrate' ? (
      <>
        <path d="M31 48l4 3 4-3M55 48l4 3 4-3" />
        <path d="M42 58c4 4 8 4 12 0" />
      </>
    ) : mood === 'alert' ? (
      <>
        <circle cx="35" cy="49" r="2.5" fill="currentColor" stroke="none" />
        <circle cx="59" cy="49" r="2.5" fill="currentColor" stroke="none" />
        <path d="M43 60h8" />
      </>
    ) : mood === 'thinking' ? (
      <>
        <path d="M30 49h8M55 47l6 4" />
        <path d="M44 59c3-2 6-2 9 0" />
      </>
    ) : (
      <>
        <circle cx="35" cy="49" r="2" fill="currentColor" stroke="none" />
        <circle cx="59" cy="49" r="2" fill="currentColor" stroke="none" />
        <path d="M43 58c3 3 7 3 10 0" />
      </>
    )

  return (
    <svg
      aria-label={`Doko is ${mood}`}
      className="doko"
      height={size}
      role="img"
      viewBox="0 0 96 96"
      width={size}
    >
      <path d="M27 39C19 27 19 10 27 8c7-2 12 17 13 27M56 35c2-17 8-29 15-27 8 3 5 23-4 34" />
      <path d="M48 34c-21 0-33 11-33 29 0 17 14 27 33 27s33-10 33-27c0-18-12-29-33-29Z" fill="var(--surface)" />
      {eyes}
      {mood === 'alert' && <path d="M73 15v11m0 6v1" strokeWidth="4" />}
      {mood === 'celebrate' && <path d="M10 34l-5-4m77 7 7-3M13 15l3 7m66-8-4 7" />}
    </svg>
  )
}

function Icon({
  name,
  size = 24,
}: {
  name: 'arrow' | 'bell' | 'bookmark' | 'check' | 'home' | 'map' | 'moon' | 'route' | 'settings' | 'sun'
  size?: number
}) {
  const paths: Record<string, ReactNode> = {
    arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
    bell: <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" />,
    bookmark: <path d="M6 3h12v18l-6-4-6 4V3Z" />,
    check: <path d="m4 12 5 5L20 6" />,
    home: <path d="m3 11 9-8 9 8v10h-6v-6H9v6H3V11Z" />,
    map: <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15" />,
    moon: <path d="M20 15a8 8 0 0 1-11-11 9 9 0 1 0 11 11Z" />,
    route: <path d="M6 19a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm12-8a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM8 15c5 0 3-6 8-6" />,
    settings: (
      <>
        <path d="M4 6h6m4 0h6M4 18h10m4 0h2M10 3v6m4 6v6" />
        <rect x="10" y="3" width="4" height="6" />
        <rect x="14" y="15" width="4" height="6" />
      </>
    ),
    sun: <path d="M12 3V1m0 22v-2M3 12H1m22 0h-2M4.2 4.2 2.8 2.8m18.4 18.4-1.4-1.4m0-15.6 1.4-1.4M2.8 21.2l1.4-1.4M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z" />,
  }
  return (
    <svg aria-hidden="true" className="icon" height={size} viewBox="0 0 24 24" width={size}>
      {paths[name]}
    </svg>
  )
}

function LineBadge({ code, mode }: { code: string; mode: 'metro' | 'tram' | 'rail' | 'bus' }) {
  return <span className={`line-badge ${mode}`}>{code}</span>
}

function Status({
  kind,
  children,
}: {
  kind: 'ok' | 'warning' | 'closed' | 'info'
  children: ReactNode
}) {
  const mark = { ok: '✓', warning: '!', closed: '×', info: '•' }[kind]
  return (
    <span className={`status status-${kind}`}>
      <b aria-hidden="true">{mark}</b> {children}
    </span>
  )
}

function Toggle({
  checked,
  label,
  onChange,
}: {
  checked: boolean
  label: string
  onChange: () => void
}) {
  return (
    <button
      aria-pressed={checked}
      className="toggle-row"
      onClick={onChange}
      type="button"
    >
      <span>{label}</span>
      <span aria-hidden="true" className={`switch ${checked ? 'on' : ''}`}>
        <span />
      </span>
      <span className="sr-only">{checked ? 'On' : 'Off'}</span>
    </button>
  )
}

function HomeView({ onStatus }: { onStatus: () => void }) {
  const [monitoring, setMonitoring] = useState(true)
  const [acknowledged, setAcknowledged] = useState(false)

  const vibrate = (pattern: number | number[]) => {
    if ('vibrate' in navigator) navigator.vibrate(pattern)
  }

  const toggleMonitoring = () => {
    setMonitoring((value) => !value)
    vibrate([80, 40, 80])
  }

  return (
    <main id="main-content">
      <section className="welcome">
        <div>
          <p className="eyebrow">THURSDAY, 16 MAY</p>
          <h1>Good morning, Alex.</h1>
          <p className="lede">Your route is moving. Doko is watching the details.</p>
        </div>
        <Doko mood="ready" size={88} />
      </section>

      {!acknowledged && (
        <section aria-labelledby="alert-title" className="alert-card">
          <div className="alert-heading">
            <span aria-hidden="true" className="warning-mark">!</span>
            <div>
              <p className="eyebrow">PROBLEM · VISUAL + VIBRATION</p>
              <h2 id="alert-title">Lift out at Central</h2>
            </div>
          </div>
          <p>Use the King Street exit instead. It adds about 4 minutes and has a working lift.</p>
          <div className="button-row">
            <button
              className="button button-invert"
              onClick={() => {
                setAcknowledged(true)
                vibrate(120)
              }}
              type="button"
            >
              <Icon name="check" size={20} /> GOT IT
            </button>
            <button className="button button-invert secondary" onClick={onStatus} type="button">
              VIEW DETAILS
            </button>
          </div>
        </section>
      )}

      <section aria-labelledby="trip-heading" className="trip-card">
        <div className="section-top">
          <div>
            <p className="eyebrow">LIVE TRIP</p>
            <h2 id="trip-heading">Home to Riverside</h2>
          </div>
          <Status kind="info">On time</Status>
        </div>

        <div className="countdown-block">
          <span className="countdown">06</span>
          <span className="countdown-label">MIN<br />TO LEAVE</span>
        </div>

        <ol className="journey">
          <li className="done">
            <span className="journey-mark">✓</span>
            <div><b>8:24</b><span>Walk to Oak Street</span></div>
          </li>
          <li className="active">
            <span className="journey-mark"><LineBadge code="M1" mode="metro" /></span>
            <div><b>8:32 · Platform 2</b><span>Metro toward Northbank</span></div>
          </li>
          <li>
            <span className="journey-mark"><LineBadge code="T1" mode="tram" /></span>
            <div><b>8:49 · Change at Central</b><span>Follow signs for King Street lift</span></div>
          </li>
          <li>
            <span className="journey-mark destination">■</span>
            <div><b>9:02</b><span>Arrive Riverside</span></div>
          </li>
        </ol>

        <button className="button full" onClick={toggleMonitoring} type="button">
          <Icon name={monitoring ? 'bell' : 'route'} size={20} />
          {monitoring ? 'TRIP MONITORING ON' : 'START TRIP MONITORING'}
        </button>
        <p className="helper">
          {monitoring
            ? 'Doko will vibrate and show a full-screen alert before your stop.'
            : 'Turn on monitoring for visual and vibration alerts.'}
        </p>
      </section>

      <section aria-labelledby="access-heading" className="section-block">
        <div className="section-top">
          <div>
            <p className="eyebrow">YOUR ROUTE</p>
            <h2 id="access-heading">Step-free access</h2>
          </div>
          <button className="text-button" onClick={onStatus} type="button">SEE ALL <Icon name="arrow" size={18} /></button>
        </div>
        <div className="facility-grid">
          <article className="facility">
            <span className="facility-icon" aria-hidden="true">L1</span>
            <div><b>Oak Street lift</b><Status kind="ok">Working</Status></div>
          </article>
          <article className="facility">
            <span className="facility-icon" aria-hidden="true">L2</span>
            <div><b>Central lift</b><Status kind="warning">Out of service</Status></div>
          </article>
          <article className="facility">
            <span className="facility-icon" aria-hidden="true">E1</span>
            <div><b>Riverside escalator</b><Status kind="ok">Working</Status></div>
          </article>
        </div>
      </section>
    </main>
  )
}

function StatusView() {
  return (
    <main id="main-content">
      <header className="page-heading">
        <p className="eyebrow">NETWORK NOW</p>
        <h1>What’s working</h1>
        <p className="lede">Plain-language updates for lines and step-free facilities.</p>
      </header>

      <section aria-labelledby="lines-title" className="section-block bordered-top">
        <h2 id="lines-title">Lines</h2>
        <div className="status-list">
          <article><LineBadge code="M1" mode="metro" /><div><b>Metro 1</b><Status kind="info">Minor delay · 4 min</Status></div></article>
          <article><LineBadge code="T1" mode="tram" /><div><b>Tram 1</b><Status kind="ok">Good service</Status></div></article>
          <article><LineBadge code="P1" mode="rail" /><div><b>Suburban P1</b><Status kind="closed">Closed after 22:00</Status></div></article>
          <article><LineBadge code="B1" mode="bus" /><div><b>Bus 1</b><Status kind="ok">Good service</Status></div></article>
        </div>
      </section>

      <section aria-labelledby="facilities-title" className="section-block bordered-top">
        <h2 id="facilities-title">Lifts and escalators</h2>
        <article className="problem-detail">
          <div className="alert-heading">
            <span aria-hidden="true" className="warning-mark">!</span>
            <div><p className="eyebrow">OUT OF SERVICE</p><h3>Central · Lift 2</h3></div>
          </div>
          <p>Street to southbound platform. Engineers are on the way. No return time yet.</p>
          <div className="instruction"><b>What to do</b><span>Use King Street entrance, 240 m east.</span></div>
        </article>
        <article className="problem-detail closed-card">
          <div><Status kind="closed">Closed</Status><h3>Park Lane · Escalator 1</h3></div>
          <p>Closed for planned work until Friday. The adjacent lift is working.</p>
        </article>
      </section>
    </main>
  )
}

function SavedView({ onHome }: { onHome: () => void }) {
  return (
    <main id="main-content">
      <header className="page-heading">
        <p className="eyebrow">QUICK START</p>
        <h1>Saved journeys</h1>
        <p className="lede">Your familiar routes, with accessibility checked before you leave.</p>
      </header>
      <div className="saved-list">
        {[
          ['HOME', 'Riverside', '38 min', 'M1 + T1'],
          ['WORK', 'Oak Street', '24 min', 'B1'],
          ['FAVOURITE', 'City Library', '31 min', 'M1'],
        ].map(([tag, place, time, lines]) => (
          <button className="saved-card" key={tag} onClick={onHome} type="button">
            <span><small>{tag}</small><b>{place}</b><em>{lines} · Step-free route</em></span>
            <strong>{time}</strong>
            <Icon name="arrow" />
          </button>
        ))}
      </div>
      <section className="empty-note">
        <Doko mood="thinking" size={64} />
        <div><b>Going somewhere new?</b><p>Search is ready when you are. Doko will check the route as you go.</p></div>
      </section>
    </main>
  )
}

function SettingsView({
  dark,
  onDark,
}: {
  dark: boolean
  onDark: () => void
}) {
  const [vibration, setVibration] = useState(true)
  const [push, setPush] = useState(true)
  const [largeText, setLargeText] = useState(false)

  useEffect(() => {
    document.documentElement.classList.toggle('large-text', largeText)
  }, [largeText])

  return (
    <main id="main-content">
      <header className="page-heading">
        <p className="eyebrow">MAKE DOKO YOURS</p>
        <h1>Access settings</h1>
        <p className="lede">Every important alert always uses more than one non-audio channel.</p>
      </header>
      <section className="settings-section">
        <h2>Alerts</h2>
        <Toggle checked={vibration} label="Vibration alerts" onChange={() => setVibration(!vibration)} />
        <Toggle checked={push} label="Push notifications" onChange={() => setPush(!push)} />
        <p className="helper">Visual alerts stay on. Doko never uses sound.</p>
      </section>
      <section className="settings-section">
        <h2>Display</h2>
        <Toggle checked={dark} label="Dark mode" onChange={onDark} />
        <Toggle checked={largeText} label="Larger text" onChange={() => setLargeText(!largeText)} />
      </section>
      <section className="settings-section">
        <h2>Movement access</h2>
        <div className="static-setting"><span>Route preference</span><b>Step-free only</b></div>
        <div className="static-setting"><span>Walking speed</span><b>Extra time</b></div>
      </section>
      <aside className="promise">
        <Doko mood="celebrate" size={72} />
        <div><b>Doko’s promise</b><p>No alert relies on sound. Important updates use visual information, vibration, and push when allowed.</p></div>
      </aside>
    </main>
  )
}

export default function App() {
  const [view, setView] = useState<View>('home')
  const [dark, setDark] = useState(false)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  const go = (next: View) => {
    setView(next)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const labels: Array<[View, 'home' | 'map' | 'bookmark' | 'settings', string]> = [
    ['home', 'home', 'Today'],
    ['status', 'map', 'Status'],
    ['saved', 'bookmark', 'Saved'],
    ['settings', 'settings', 'Settings'],
  ]

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <header className="topbar">
        <button aria-label="Go to Today" className="wordmark" onClick={() => go('home')} type="button">
          DOKO<span aria-hidden="true">•</span>
        </button>
        <button
          aria-label={dark ? 'Use light mode' : 'Use dark mode'}
          className="mode-button"
          onClick={() => setDark(!dark)}
          type="button"
        >
          <Icon name={dark ? 'sun' : 'moon'} size={20} />
          {dark ? 'LIGHT' : 'DARK'}
        </button>
      </header>

      {view === 'home' && <HomeView onStatus={() => go('status')} />}
      {view === 'status' && <StatusView />}
      {view === 'saved' && <SavedView onHome={() => go('home')} />}
      {view === 'settings' && <SettingsView dark={dark} onDark={() => setDark(!dark)} />}

      <nav aria-label="Primary" className="bottom-nav">
        {labels.map(([id, icon, label]) => (
          <button
            aria-current={view === id ? 'page' : undefined}
            key={id}
            onClick={() => go(id)}
            type="button"
          >
            <Icon name={icon} size={22} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}

