export const PathAndActions = () => (
  <div className="card">
    <div className="setting">
      <div className="setting-text">
        <strong className="mono selectable path">/Users/sample/Music/HX3K</strong>
        <span>Where the .wav files are written.</span>
      </div>
      <div className="actions">
        <button type="button" className="btn btn-quiet btn-sm">
          <Icon name="folder" />
          Open folder
        </button>
        <button type="button" className="btn btn-outline btn-sm">Choose…</button>
      </div>
    </div>
  </div>
)

export const Toggles = () => {
  const [level, setLevel] = useState(true)
  const [loudness, setLoudness] = useState(false)
  return (
    <div className="card">
      <div className="setting">
        <div className="setting-text">
          <strong>Match the capture’s input level</strong>
          <span>When a capture gives its input level, the HX Stomp trims its input so the capture is driven as it was recorded. Off: no trim.</span>
        </div>
        <Toggle checked={level} onChange={setLevel} label="Match the capture’s input level" />
      </div>
      <div className="setting">
        <div className="setting-text">
          <strong>Even out loudness</strong>
          <span>When a capture gives its loudness, its output is set to −18 dB so captures play at about the same volume. Off: as it comes out.</span>
        </div>
        <Toggle checked={loudness} onChange={setLoudness} label="Even out loudness" />
      </div>
    </div>
  )
}

export const DspMemory = () => {
  // HXtra 1.2.1-hx3k.1's table (as 1.2.1's): the room each count of NAM A2 Lite blocks leaves in the DSP's memory, and what each feature takes, in words.
  const room = { 0: 14239, 1: 7290, 2: 2528, 3: 512 }
  const features = [
    ['Gain reduction meter', 780],
    ['Noise gate in the FX Loop and Return blocks', 291],
    ['Input Sidechain on the Noise Gate block', 324],
    ['Metronome block', 213],
    ['USB monitoring: Path A Out', 414],
  ]
  const [namOn, setNamOn] = useState(true)
  const [slots, setSlots] = useState(3)
  const [on, setOn] = useState(['Noise gate in the FX Loop and Return blocks', 'Metronome block'])
  const total = room[0]
  const nam = namOn ? total - room[slots] : 0
  const used = features.filter(([name]) => on.includes(name)).reduce((n, [, cost]) => n + cost, 0)
  const left = total - nam - used
  const fit = [3, 2, 1].find((n) => room[n] >= used)
  const pct = (n) => `${(100 * n) / total}%`
  const num = (n) => n.toLocaleString('en')
  return (
    <div className="card">
      <div className="dsp-room">
        <div className="meter" role="meter" aria-label="DSP features" aria-valuemin={0} aria-valuemax={total} aria-valuenow={nam + used}>
          <span className="meter-nam" style={{ width: pct(nam) }} />
          <span className="meter-used" style={{ width: pct(used) }} />
        </div>
        <p className="meter-text">
          DSP memory: {num(nam + used)} of {num(total)} words used, {num(left)} left
        </p>
      </div>
      <div className="setting">
        <div className="setting-text">
          <strong>NAM A2 Lite blocks</strong>
          <span>The most NAM A2 Lite blocks that play a capture in one preset; a further one plays none. Off: no NAM A2 Lite.</span>
          <span className="cost">Uses {num(nam)} words</span>
        </div>
        <div className="setting-controls">
          <div className="segmented" role="group" aria-label="NAM A2 Lite blocks">
            {[3, 2, 1].map((n) => (
              <button key={n} type="button" aria-pressed={namOn && slots === n} disabled={!namOn || (slots !== n && room[n] < used)} onClick={() => setSlots(n)}>
                {n}
              </button>
            ))}
          </div>
          <Toggle
            checked={namOn}
            label="NAM A2 Lite blocks"
            disabled={!namOn && fit === undefined}
            onChange={(next) => {
              if (next && room[slots] < used) setSlots(fit)
              setNamOn(next)
            }}
          />
        </div>
      </div>
      {features.map(([name, cost]) => {
        const can = on.includes(name) || cost <= left
        return (
          <div className="setting" key={name}>
            <div className="setting-text">
              <strong>{name}</strong>
              <span className={can ? 'cost' : 'cost cost-full'}>
                {can ? `Uses ${num(cost)} words` : `Needs ${num(cost)} words, ${num(left)} left: turn off another feature or pick fewer NAM blocks.`}
              </span>
            </div>
            <Toggle
              checked={on.includes(name)}
              label={name}
              disabled={!can}
              onChange={(next) => setOn(next ? [...on, name] : on.filter((f) => f !== name))}
            />
          </div>
        )
      })}
    </div>
  )
}

export const Account = () => (
  <div className="card">
    <div className="setting">
      <div className="setting-text setting-text-row">
        <Tone3000Logo />
        <span className="account">
          <Avatar name="sample_player" src={null} size={22} />
          Connected as @sample_player
        </span>
      </div>
      <button type="button" className="btn btn-outline btn-sm">Sign out</button>
    </div>
    <div className="setting">
      <div className="setting-text">
        <strong>Publishable key</strong>
        <span className="mono">t3k_pub_4f1c…</span>
      </div>
      <button type="button" className="btn btn-quiet btn-sm">Change key</button>
    </div>
  </div>
)

export const Notes = () => (
  <div className="card">
    <div className="setting">
      <div className="setting-text">
        <span className="note">Presets remember the model number, so if you move a capture to another slot, update the presets that use it.</span>
      </div>
    </div>
    <div className="setting">
      <div className="setting-text">
        <span className="note">A slot with a normal cab IR, or nothing, is silent in the NAM A2 Lite block.</span>
      </div>
    </div>
  </div>
)

export const About = () => (
  <div className="card about">
    <strong className="about-title">HX3K · Version 0.1.0</strong>
    <p>HX3K downloads the NAM captures you pick on TONE3000 and converts them with HXtra’s own converter, so the files are the ones HXtra’s setup page would give.</p>
    <p>
      Free software under the GNU General Public License, version 3 or later. <ExternalLink href="https://www.gnu.org/licenses/gpl-3.0.html">GPL-3.0-or-later</ExternalLink>
    </p>
    <p className="actions actions-loose">
      <ExternalLink href="https://www.tone3000.com">TONE3000</ExternalLink>
      <ExternalLink href="https://github.com/wisemandenny/hxtra">HXtra</ExternalLink>
      <ExternalLink href="https://www.neuralampmodeler.com">Neural Amp Modeler</ExternalLink>
    </p>
    <small>TONE3000 is a trademark of its owner. Line 6, Helix, HX Stomp and HX Edit are trademarks of Yamaha Guitar Group, Inc. This project is not affiliated with, endorsed by or supported by any of them.</small>
  </div>
)
