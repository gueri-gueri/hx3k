import { Icon } from 'hx3k'

export const All = () => (
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 72px)', gap: 12, color: 'var(--t3k-fg)' }}>
    {(['tones', 'wave', 'file', 'guide', 'settings', 'folder', 'external', 'back', 'close', 'check', 'alert', 'trash', 'refresh',
      'upload', 'download', 'firmware', 'info', 'rig'] as const).map((n) => (
      <div key={n} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--t3k-muted)' }}>
        <Icon name={n} />
        {n}
      </div>
    ))}
  </div>
)

export const InButton = () => (
  <button type="button" className="btn btn-outline btn-sm">
    <Icon name="folder" />
    Show in folder
  </button>
)
