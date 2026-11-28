import { T3KMark } from 'hx3k'

export const Default = () => <T3KMark />

export const OriginMarker = () => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--t3k-muted)', fontSize: 13 }}>
    <T3KMark decorative />
    From TONE3000
  </span>
)
