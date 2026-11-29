export const Menu = () => {
  const NAV = [
    { view: 'tones', icon: 'tones', label: 'Tones' },
    { view: 'rig', icon: 'rig', label: 'Copy a rig' },
    { view: 'converted', icon: 'wave', label: 'Converted' },
    { view: 'local', icon: 'file', label: 'Local files' },
    { view: 'install', icon: 'firmware', label: 'Install HXtra' },
    { view: 'guide', icon: 'guide', label: 'Load on the HX Stomp' },
    { view: 'settings', icon: 'settings', label: 'Settings' },
  ]
  const [current, setCurrent] = useState('converted')
  return (
    <div style={{ height: 540, width: 232, background: 'var(--t3k-canvas)', display: 'grid' }}>
      <nav className="sidebar" aria-label="HX3K">
        <div className="wordmark">
          <Hx3kLogo />
          <div className="wordmark-tag">TONE3000 captures for the HX Stomp</div>
        </div>
        <Hx3kMark className="when-rail" />
        {/* TONE3000's entry is the Browse button; on TONE3000's pages it is current
            and the foot adds the F6 hint (see OnTone3000). */}
        <BrowseButton menu current={current === 'tone3000'} />
        {NAV.map((item) => (
          <button
            key={item.view}
            type="button"
            className="nav-item"
            aria-label={item.label}
            aria-current={current === item.view ? 'page' : undefined}
            onClick={() => setCurrent(item.view)}
          >
            <Icon name={item.icon} />
            <span className="nav-label">{item.label}</span>
            {item.view === 'converted' && <span className="nav-count">4</span>}
          </button>
        ))}
        <div className="sidebar-foot">
          <button type="button" className="powered" aria-label="Powered by TONE3000" title="tone3000.com">
            <span className="powered-label">Powered by</span>
            <Tone3000Logo className="when-wide" />
            <T3KMark className="when-rail" decorative />
          </button>
        </div>
      </nav>
    </div>
  )
}

// On TONE3000's pages, come from a piece of a rig: the Browse button is current, and the foot keeps the F6 hint and
// the words to type in TONE3000's search.
export const OnTone3000 = () => {
  const NAV = [
    { view: 'tones', icon: 'tones', label: 'Tones' },
    { view: 'rig', icon: 'rig', label: 'Copy a rig' },
    { view: 'converted', icon: 'wave', label: 'Converted' },
    { view: 'local', icon: 'file', label: 'Local files' },
    { view: 'install', icon: 'firmware', label: 'Install HXtra' },
    { view: 'guide', icon: 'guide', label: 'Load on the HX Stomp' },
    { view: 'settings', icon: 'settings', label: 'Settings' },
  ]
  return (
    <div style={{ height: 640, width: 232, background: 'var(--t3k-canvas)', display: 'grid' }}>
      <nav className="sidebar" aria-label="HX3K">
        <div className="wordmark">
          <Hx3kLogo />
          <div className="wordmark-tag">TONE3000 captures for the HX Stomp</div>
        </div>
        <Hx3kMark className="when-rail" />
        <BrowseButton menu current />
        {NAV.map((item) => (
          <button key={item.view} type="button" className="nav-item" aria-label={item.label}>
            <Icon name={item.icon} />
            <span className="nav-label">{item.label}</span>
            {item.view === 'converted' && <span className="nav-count">4</span>}
          </button>
        ))}
        <div className="sidebar-foot">
          <p className="keys-hint">
            <kbd>F6</kbd> <span>moves between this menu and TONE3000</span>
          </p>
          <p className="keys-hint search-hint when-wide">
            Search for <strong className="selectable">Sample 100</strong>
          </p>
          <button type="button" className="powered" aria-label="Powered by TONE3000" title="tone3000.com">
            <span className="powered-label">Powered by</span>
            <Tone3000Logo className="when-wide" />
            <T3KMark className="when-rail" decorative />
          </button>
        </div>
      </nav>
    </div>
  )
}
