import { Avatar } from 'hx3k'

export const Fallback = () => <Avatar name="fluxtone" src={null} />

export const Sizes = () => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
    <Avatar name="amp_sculptor" src={null} size={14} />
    <Avatar name="amp_sculptor" src={null} size={22} />
    <Avatar name="amp_sculptor" src={null} size={32} />
  </div>
)
