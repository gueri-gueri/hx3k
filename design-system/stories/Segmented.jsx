export const Theme = () => {
  const [theme, setTheme] = useState('dark')
  return (
    <div className="segmented" role="group" aria-label="Theme">
      {['Dark', 'Light', 'System'].map((name) => (
        <button key={name} type="button" aria-pressed={theme === name.toLowerCase()} onClick={() => setTheme(name.toLowerCase())}>
          {name}
        </button>
      ))}
    </div>
  )
}

export const BlockCount = () => {
  // NAM A2 Lite's blocks on Install HXtra: 3 leaves too little room for the DSP features turned on, so it cannot be picked.
  const [slots, setSlots] = useState(2)
  return (
    <div className="segmented" role="group" aria-label="NAM A2 Lite blocks">
      {[3, 2, 1].map((n) => (
        <button key={n} type="button" aria-pressed={slots === n} disabled={n === 3} onClick={() => setSlots(n)}>
          {n}
        </button>
      ))}
    </div>
  )
}
