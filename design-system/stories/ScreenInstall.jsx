import { Shell } from './_shell.jsx'

// HXtra 1.2.1-hx3k.1 as the app offers it (src/main/hxtra/releases/v1.2.1-hx3k.1.json), with the choice the setup page starts with:
// NAM A2 Lite on 2 blocks and every DSP feature, after a build in sample mode that was saved.
export const InstallHxtra = () => (
  <Shell current="install" count={1} height={2920}>
    <div className="page page-narrow">
      <div className="page-head">
        <div>
          <h1>Install HXtra</h1>
          <p>Build HXtra from Line 6’s own firmware file, with the features you pick, then install it with Line 6 Updater. The firmware file never leaves this computer.</p>
        </div>
      </div>

      <Notice>
        Unofficial and experimental. HXtra is not made by Line 6: installing modified firmware is at your own risk and may void your warranty. If anything goes
        wrong, Recovery below puts the stock firmware back.
      </Notice>

      <section className="section">
        <h2>Version</h2>
        <div className="card setting">
          <div className="setting-text">
            <strong>
              <label htmlFor="hxtra-version">HXtra</label>
            </strong>
            <span>Built from Line 6’s firmware 3.80.0 for the HX Stomp.</span>
          </div>
          <div className="setting-controls">
            <ExternalLink href="https://github.com/gueri-gueri/hxtra/releases/tag/v1.2.1-hx3k.1">Release notes</ExternalLink>
            <span className="select-wrap">
              <select id="hxtra-version" className="select" defaultValue="1.2.1-hx3k.1">
                <option value="1.2.1-hx3k.1">1.2.1-hx3k.1</option>
              </select>
            </span>
          </div>
        </div>
      </section>

      <section className="section">
        <h2>Before you start</h2>
        <div className="card">
          <div className="setting">
            <div className="setting-text">
              <span className="note">An HX Stomp. HXtra is for the HX Stomp only: not the HX Stomp XL, the HX Effects or any Helix.</span>
            </div>
          </div>
          <div className="setting">
            <div className="setting-text">
              <span className="note">Line 6 Updater and HX Edit on this computer. Both are free from Line 6 with a free account.</span>
            </div>
            <div className="actions">
              <ExternalLink href="https://line6.com/software/readeula.html?rid=12240">Line 6 Updater</ExternalLink>
              <ExternalLink href="https://line6.com/software/readeula.html?rid=12926">HX Edit</ExternalLink>
            </div>
          </div>
          <div className="setting">
            <div className="setting-text">
              <span className="note">A backup of your presets and IRs (in HX Edit, File › Create Backup…). Installing HXtra erases nothing on the unit.</span>
            </div>
          </div>
          <div className="setting">
            <div className="setting-text">
              <span className="note">Line 6’s own firmware file, HX_Stomp_v3.80.0_0x103966115.hxf, from line6.com with your account. Keep it: Recovery needs it.</span>
            </div>
            <ExternalLink href="https://line6.com/software/readeula.html?rid=12906">Get it from Line 6</ExternalLink>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <h2>DSP features</h2>
            <p>These run on the HX Stomp’s DSP chip and share its spare memory.</p>
          </div>
        </div>
        <div className="card">
          <div className="dsp-room">
            <div className="meter" role="meter" aria-label="DSP features" aria-valuemin={0} aria-valuemax={14239} aria-valuenow={13733}>
              <span className="meter-nam" style={{ width: `${(100 * 11711) / 14239}%` }} />
              <span className="meter-used" style={{ width: `${(100 * 2022) / 14239}%` }} />
            </div>
            <p className="meter-text">DSP memory: 13,733 of 14,239 words used, 506 left</p>
          </div>

          <div className="setting">
            <div className="setting-text">
              <strong>NAM A2 Lite blocks</strong>
              <span>The most NAM A2 Lite blocks that play a capture in one preset; a further one plays none. Off: no NAM A2 Lite.</span>
              <span className="cost">Uses 11,711 words</span>
            </div>
            <div className="setting-controls">
              <div className="segmented" role="group" aria-label="NAM A2 Lite blocks">
                <button type="button" aria-pressed={false} disabled>
                  3
                </button>
                <button type="button" aria-pressed={true}>
                  2
                </button>
                <button type="button" aria-pressed={false}>
                  1
                </button>
              </div>
              <Toggle checked label="NAM A2 Lite blocks" onChange={() => {}} />
            </div>
          </div>

          <div className="setting">
            <div className="setting-text">
              <strong>Gain reduction meter</strong>
              <span>
                Shows how hard a compressor is working, on the Home screen and in its Edit view. Adds Mtr Size, Mtr Pos and Mtr Dir knobs to six compressors; Mtr
                Size starts Off.
              </span>
              <span className="cost">Uses 780 words</span>
            </div>
            <Toggle checked label="Gain reduction meter" onChange={() => {}} />
          </div>
          <div className="setting">
            <div className="setting-text">
              <strong>Noise gate in the FX Loop and Return blocks</strong>
              <span>
                Adds Gate, Threshold and Decay knobs to the FX Loop and Return blocks, like the Input block’s gate. Each of those blocks then uses 0.2% (mono) or 0.4%
                (stereo) more DSP.
              </span>
              <span className="cost">Uses 291 words</span>
            </div>
            <Toggle checked label="Noise gate in the FX Loop and Return blocks" onChange={() => {}} />
          </div>
          <div className="setting">
            <div className="setting-text">
              <strong>Input Sidechain on the Noise Gate block</strong>
              <span>
                On, the Noise Gate opens and closes on your guitar as it comes in, so a gate after a drive follows the clean guitar. Each Noise Gate block then uses
                0.1% (mono) or 0.2% (stereo) more DSP. Experimental: tested with recorded signals, not yet with a played instrument, and only with a cable in the
                guitar input.
              </span>
              <span className="cost">Uses 324 words</span>
            </div>
            <Toggle checked label="Input Sidechain on the Noise Gate block" onChange={() => {}} />
          </div>
          <div className="setting">
            <div className="setting-text">
              <strong>Metronome block</strong>
              <span>Adds Looper › Metronome, with Time, Level, Accent and Thru knobs.</span>
              <span className="cost">Uses 213 words</span>
            </div>
            <Toggle checked label="Metronome block" onChange={() => {}} />
          </div>
          <div className="setting">
            <div className="setting-text">
              <strong>USB monitoring: Path A Out</strong>
              <span>
                Adds Path A Out to Global Settings › Ins/Outs: path A can go to the computer on USB 3/4 instead of Main L/R, so your DAW monitors it, or to Main L/R
                and USB 3/4 both. Do not use it with an FX Loop block.
              </span>
              <span className="cost">Uses 414 words</span>
            </div>
            <Toggle checked label="USB monitoring: Path A Out" onChange={() => {}} />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <h2>Other features</h2>
            <p>These take no DSP.</p>
          </div>
        </div>
        <div className="card">
          <div className="setting">
            <div className="setting-text">
              <strong>Real block names</strong>
              <span>Renames blocks to the gear they were based on: Deez One Mod becomes Boss DS-1 Mod.</span>
            </div>
            <Toggle checked={false} label="Real block names" onChange={() => {}} />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <h2>In every build</h2>
            <p>HXtra 1.2.1-hx3k.1 always has these.</p>
          </div>
          <ExternalLink href="https://wisemandenny.github.io/hxtra/web/features.html">HXtra feature guide</ExternalLink>
        </div>
        <ul className="chips" aria-label="In every build">
          {[
            'Teal labels on HXtra’s settings',
            'Extra tuner settings',
            'TAP LED color',
            'BPM display',
            'Breathing Line',
            'DSP usage display',
            'Long press and virtual footswitches (FS6–10)',
            'More snapshots (4–6)',
            'Preset mode LED color',
            'Tap command',
          ].map((name) => (
            <li key={name} className="chip chip-line">
              {name}
            </li>
          ))}
        </ul>
      </section>

      <section className="section">
        <h2>Build the firmware</h2>
        <div className="card setting">
          <div className="setting-text">
            <strong className="mono selectable path">HX_Stomp_v3.80.0_0x103966115.hxf</strong>
            <span className="row-status row-ok">
              <Icon name="check" />
              Line 6 firmware 3.80.0 for the HX Stomp
            </span>
          </div>
          <button type="button" className="btn btn-outline btn-sm">
            <Icon name="folder" />
            Choose another…
          </button>
        </div>

        <div className="actions">
          <button type="button" className="btn btn-outline">
            <Icon name="firmware" />
            Build again
          </button>
        </div>

        <div className="card status status-ok">
          <span className="status-title">
            <Icon name="check" />
            Verified: your HX Stomp firmware is ready.
          </span>
          <p className="small muted">It is byte for byte the build this release pins, with the features you picked.</p>
          <span className="mono muted selectable">MD5 1d0259405d8f809d22e32dc164143ebb</span>
        </div>
        <details className="log">
          <summary>Technical details</summary>
          <pre className="selectable">
            {'sample step 1\nsample step 2\nsample step 3\nsample step 4\nsample step 5\nsample step 6\n\nbuilt HXtra_v1.2.1-hx3k.1.hxf, MD5 1d0259405d8f809d22e32dc164143ebb (the tested build)\n'}
          </pre>
        </details>
        <p className="muted small">The first build downloads HXtra’s build tools and takes up to a minute. Later builds need no network.</p>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <h2>Install with Line 6 Updater</h2>
            <p>The same way as a Line 6 update, with the file built here.</p>
          </div>
        </div>
        <ol className="steps steps-lg">
          <li>
            <div>
              Save the firmware on this computer.
              <div className="actions step-actions">
                <button type="button" className="btn btn-primary btn-sm">
                  <Icon name="download" />
                  Save firmware…
                </button>
                <button type="button" className="btn btn-quiet btn-sm">
                  <Icon name="folder" />
                  Show in folder
                </button>
              </div>
              <p className="mono muted selectable step-actions">/Users/sample/Downloads/HXtra_v1.2.1-hx3k.1.hxf</p>
              <p className="muted small step-actions">Do not share the file: it is Line 6’s firmware with changes.</p>
            </div>
          </li>
          <li>Close HX Edit, if it is open. Line 6 Updater cannot reach the HX Stomp while HX Edit is using it.</li>
          <li>Connect the HX Stomp by USB and turn it on.</li>
          <li>
            <div>
              Open Line 6 Updater, sign in, and select your HX Stomp.
              <div className="actions step-actions">
                <button type="button" className="btn btn-outline btn-sm">
                  Open Line 6 Updater
                  <Icon name="external" />
                </button>
              </div>
            </div>
          </li>
          <li>Click Choose File, not the normal update, and pick HXtra_v1.2.1-hx3k.1.hxf.</li>
          <li>Let it finish. Do not unplug or switch off the HX Stomp while it updates: it restarts on its own when done, after up to 20 minutes.</li>
          <li>Check it worked: the boot screen shows the HX3K logo, and v1.2.1-hx3k.1 under it.</li>
        </ol>
        <div className="card setting">
          <div className="setting-text">
            <span className="note">With NAM A2 Lite in, the HX Stomp is ready for captures.</span>
          </div>
          <button type="button" className="btn btn-outline btn-sm">
            Load on the HX Stomp
          </button>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <h2>Recovery, or going back to stock</h2>
            <p>If the HX Stomp stops at the boot screen, or you want the stock firmware back.</p>
          </div>
        </div>
        <ol className="steps steps-lg">
          <li>Turn the HX Stomp off.</li>
          <li>Hold the Page › button while you turn it on. It starts in update mode, with a dark screen.</li>
          <li>In Line 6 Updater, click Choose File and pick the stock file, HX_Stomp_v3.80.0_0x103966115.hxf.</li>
          <li>Restore your backup with File › Restore From Backup… in HX Edit.</li>
        </ol>
        <p className="muted small">HXtra never changes the bootloader, so the stock firmware can always go back on.</p>
      </section>
    </div>
  </Shell>
)
