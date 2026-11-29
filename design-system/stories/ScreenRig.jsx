import { Shell } from './_shell.jsx'

// A made-up survey, the way the app's sample mode makes one up (src/main/rig.ts): the band, the gear and the pages
// are not real. Shown as a provider's answer, with a web search and its sources.
export const Survey = () => {
  const [artist, setArtist] = useState('The Sample Band')
  const [song, setSong] = useState('Sample Song')
  const by = 'Anthropic (Claude) · claude-opus-5-5'
  const items = [
    { role: 'Guitar', name: 'Sample S-type guitar', documented: false, notes: 'Single coils, bridge and middle together.', settings: null, helix: null, search: null },
    { role: 'Drive', name: 'Sample Fuzz', documented: true, notes: 'Into the amp for the solo.', settings: 'Volume 6, Fuzz 7', helix: 'Arbitrator Fuzz', search: 'Sample Fuzz' },
    { role: 'Amp', name: 'Sample 100 W head', documented: true, notes: 'Clean and loud; the fuzz does the rest.', settings: 'Normal 5, Bass 4, Treble 6', helix: 'WhoWatt 100', search: 'Sample 100' },
    { role: 'Delay', name: 'Sample tape echo', documented: false, notes: 'One repeat, low in the mix.', settings: null, helix: 'Transistor Tape', search: null },
  ]
  const sources = [
    { title: 'The Sample Band: the rig behind Sample Record', url: 'https://www.example.com/sample-band-rig' },
    { title: 'Interview: making Sample Record', url: 'https://example.org/interviews/sample-record' },
  ]
  return (
    <Shell current="rig" count={1} height={1420}>
      <div className="page page-narrow">
        <div className="page-head">
          <div>
            <h1>Copy a rig</h1>
            <p>Name an artist and a song. An AI looks up the gear on the recording, and each amp and pedal takes you to its captures on TONE3000.</p>
          </div>
        </div>

        <form className="card rig-form" onSubmit={(e) => e.preventDefault()}>
          <div className="rig-fields">
            <div className="field">
              <label htmlFor="rig-artist">Artist</label>
              <input id="rig-artist" className="input" value={artist} onChange={(e) => setArtist(e.target.value)} placeholder="David Gilmour" maxLength={120} autoComplete="off" spellCheck={false} />
            </div>
            <div className="field">
              <label htmlFor="rig-song">Song or record</label>
              <input id="rig-song" className="input" value={song} onChange={(e) => setSong(e.target.value)} placeholder="Time" maxLength={160} autoComplete="off" spellCheck={false} />
            </div>
          </div>
          <div className="rig-form-foot">
            <p className="muted small">
              Asked of {by}. It searches the web.{' '}
              <button type="button" className="link">
                Change
              </button>
            </p>
            <div className="actions">
              <button type="submit" className="btn btn-primary" disabled={!artist.trim()}>
                Look up the rig
              </button>
            </div>
          </div>
        </form>

        <section className="section rig-result" aria-labelledby="rig-result-title">
          <div className="stack-sm">
            <h2 id="rig-result-title" className="rig-title selectable" tabIndex={-1}>
              The Sample Band — Sample Song
            </h2>
            <p className="muted selectable">Sample Record (1979), the studio take</p>
            <p className="selectable">A fuzz into a clean, loud 100 W head gives the solo its edge, and a tape echo set to one repeat sits low behind it.</p>
          </div>

          {/* In the order of the signal chain, as the answer gives it. */}
          <ol className="rows rig-chain">
            {items.map((item) => (
              <li className="row" key={item.name}>
                <div className="row-main">
                  <div className="chips">
                    <span className="chip">{item.role}</span>
                    {item.documented ? (
                      <span className="chip chip-ready" title="A source ties it to this recording">
                        <span className="dot" />
                        Documented
                      </span>
                    ) : (
                      <span className="chip chip-line chip-off" title="Likely, but no source ties it to this recording">
                        Likely
                      </span>
                    )}
                  </div>
                  <div className="row-title selectable">{item.name}</div>
                  <div className="row-sub selectable">{item.notes}</div>
                  {item.settings && (
                    <div className="row-sub selectable">
                      <strong>Settings:</strong> {item.settings}
                    </div>
                  )}
                  {item.helix && (
                    <div className="row-sub selectable">
                      <strong>On the HX Stomp:</strong> {item.helix}
                    </div>
                  )}
                </div>
                {item.search && (
                  <button type="button" className="btn btn-outline btn-sm" title={`Opens the TONE3000 catalog for this kind of gear, and copies “${item.search}” to paste in its search`}>
                    <T3KMark decorative />
                    Find on TONE3000
                  </button>
                )}
              </li>
            ))}
          </ol>

          <Notice>Each capture takes a NAM A2 Lite block. The rest of the chain comes from the HX Stomp’s own blocks.</Notice>

          <div className="stack-sm">
            <h3 className="label">Sources</h3>
            <ul className="rig-sources">
              {sources.map((s) => (
                <li key={s.url}>
                  <ExternalLink href={s.url}>{s.title}</ExternalLink> <span className="muted small">{new URL(s.url).hostname.replace(/^www\./, '')}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="muted small">Looked up by {by}. An AI can be wrong: the sources show what each piece rests on.</p>
        </section>

        <section className="section">
          <h2>Recent surveys</h2>
          <div className="rows">
            {[
              { title: 'The Sample Band — Sample Song', date: 'Nov 28, 2026', current: true },
              { title: 'Sample Trio', date: 'Nov 21, 2026', current: false },
            ].map((r) => (
              <div className="row" key={r.title}>
                <div className="row-main">
                  <button type="button" className="row-link" aria-current={r.current ? 'true' : undefined}>
                    {r.title}
                  </button>
                  <div className="row-sub">
                    {r.date} · {by}
                  </div>
                </div>
                <button type="button" className="btn btn-quiet btn-sm" aria-label={`Remove ${r.title}`} title={`Remove ${r.title}`}>
                  <Icon name="trash" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </Shell>
  )
}
