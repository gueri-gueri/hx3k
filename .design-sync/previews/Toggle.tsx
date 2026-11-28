import { useState } from 'react'
import { Toggle } from 'hx3k'

export const On = () => <Toggle checked onChange={() => {}} label="Include level" />

export const Off = () => <Toggle checked={false} onChange={() => {}} label="Include loudness" />

export const InSettingRow = () => {
  const [on, setOn] = useState(true)
  return (
    <div className="setting" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, maxWidth: 420 }}>
      <div className="setting-text">
        <strong>Match the capture's level</strong>
        <span>Writes the model's output level into the IR.</span>
      </div>
      <Toggle checked={on} onChange={setOn} label="Match the capture's level" />
    </div>
  )
}

export const Disabled = () => <Toggle checked={false} onChange={() => {}} label="Gain reduction meter" disabled />
