import { Spinner } from 'hx3k'

export const WithLabel = () => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: 16 }}>
    <Spinner label="Opening TONE3000…" />
    <strong>Opening TONE3000…</strong>
  </div>
)

export const BesideText = () => (
  <button type="button" className="btn btn-outline btn-sm" disabled>
    <Spinner />
    Converting
  </button>
)
