export const Building = () => (
  <section className="section">
    <div className="actions">
      <button type="button" className="btn btn-primary" disabled>
        <Spinner />
        Building…
      </button>
      <button type="button" className="btn btn-quiet">
        Cancel
      </button>
    </div>
    <div className="card status">
      <span className="status-title">Building…</span>
      <div className="progress" role="progressbar" aria-label="Building…" aria-valuemin={0} aria-valuemax={6} aria-valuenow={3}>
        <i style={{ width: `${(100 * (3 - 0.5)) / 6}%` }} />
      </div>
      <p className="small muted">Step 3 of 6: Building the NAM kernel…</p>
    </div>
  </section>
)

export const Ready = () => (
  <div className="card status status-ok">
    <span className="status-title">
      <Icon name="check" />
      Verified: your HX Stomp firmware is ready.
    </span>
    <p className="small muted">It is byte for byte the build this release pins, with the features you picked.</p>
    <span className="mono muted selectable">MD5 1d0259405d8f809d22e32dc164143ebb</span>
  </div>
)

export const NotTheTestedFile = () => (
  <div className="card status status-bad">
    <span className="status-title">
      <Icon name="alert" />
      Built, but not the tested file.
    </span>
    <p className="small muted">Every checksum passed, but the result differs from the build this release pins. Do not install it: report it to HX3K first.</p>
    <span className="mono muted selectable">MD5 9b3f62c0d41e8a7755c2f0e1a6d4b913</span>
  </div>
)

export const Stopped = () => (
  <div className="card status status-bad" role="alert">
    <span className="status-title">
      <Icon name="alert" />
      The build stopped.
    </span>
    <p className="small">HXtra’s build tools could not be downloaded. Check your connection and try again.</p>
    <p className="small muted">Nothing was written. The technical details say what happened.</p>
  </div>
)

export const TechnicalDetails = () => (
  <details className="log" open>
    <summary>Technical details</summary>
    <pre className="selectable">
      {'sample step 1\nsample step 2\nsample step 3\nsample step 4\nsample step 5\nsample step 6\n\nbuilt HXtra_v1.2.1-hx3k.1.hxf, MD5 1d0259405d8f809d22e32dc164143ebb (the tested build)\n'}
    </pre>
  </details>
)
