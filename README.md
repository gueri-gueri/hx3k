# HX3K

A desktop app (Electron) that downloads NAM captures from **TONE3000** and converts them into the `.wav` that the
**NAM A2 Lite** block of [HXtra](https://github.com/wisemandenny/hxtra) loads from the HX Stomp's User IR slots.

<a href="https://www.tone3000.com"><img src="src/renderer/src/assets/brand/tone3000-logo.svg" alt="TONE3000" height="40"></a>

**Powered by [TONE3000](https://www.tone3000.com)**: the library of Neural Amp Modeler (NAM) captures and IRs of
real analog gear, built by a global community of musicians. You pick the tone in the TONE3000 catalog, inside the
app, and it comes back ready for the HX Stomp.

## What it does

- **TONE3000**: a sidebar item that opens the TONE3000 catalog inside the app (the *Select* flow), already filtered
  to NAM A2. The item stays selected while you browse it.
- **Your tones**: favorites, downloaded and created, plus trending and recent.
- **Copy a rig**: name an artist and a song, and an AI you pick, with your own key, looks up the gear on the
  recording: the guitar, the pedals in the order of the chain, the amp, the cab and the effects, each marked documented
  or likely, with the pages it rests on. Each amp and drive opens the TONE3000 catalog locked to that kind of gear, with
  its name copied to paste in TONE3000's search; the rest of the chain is named as the HX Stomp's own models. See
  [Copying a rig](#copying-a-rig).
- **Convert**: downloads the model you chose and writes `<name> NAM.wav` to the output folder.
- **Local files**: converts `.nam` files you already have, with no account and no network.
- **Send to the HX Stomp**: puts a converted capture in a free User IR slot of the HX Stomp connected by USB and tells
  you the slot's number, so HX Edit is not needed. It then points the NAM A2 Lite block of the preset on the unit at
  that slot, so the capture plays at once (Settings can turn that off). Settings can also have a capture sent as
  soon as it is converted.
  macOS and Linux (not tried on Linux, where the user needs access to the USB device); on Windows Line 6's driver
  keeps the unit to itself, and the `.wav` goes in with HX Edit.
- **Credits**: writes `TONE3000 credits.txt` beside the `.wav` files, with the creator, license and link of each
  capture.
- **Install HXtra**: builds HXtra 1.2.1-hx3k.1 (HXtra 1.2.1 with the tuner's Notes setting, which shows sharps
  instead of flats, and HX3K's boot picture) from Line 6's own firmware file with the features you pick, as HXtra's setup page does (the DSP
  features share the DSP's spare memory, and the screen offers only what fits), checks the result is byte for byte the
  build the release pins, and walks you through installing it with Line 6 Updater. The firmware file never leaves the
  computer. Like the setup page, the app does not write firmware to the unit: Line 6 Updater does.
- Interface in Portuguese and English, dark and light themes.
- Keyboard: **F6** switches between the app's menu and the TONE3000 page (Tab alone does not cross from one to the
  other).

The conversion is HXtra's own: [`vendor/hxtra/nam2ir-core.js`](vendor/hxtra/README.md) is HXtra's file, unmodified,
and the `.wav` comes out byte for byte the same as the one from its setup page.

### What it converts

Only the **A2 Lite** size (a 3-channel WaveNet, 1,871 weights) trained at **48 kHz**: it is the only one the
HX Stomp's DSP runs. On TONE3000 that is the A2 architecture: every A2 `.nam` carries the Lite size, whatever size it
lists (a file with several sizes gives up its A2 Lite model). The `.wav` is not a sound: it carries the capture's numbers and only works in the
NAM A2 Lite block.

The HX Stomp needs HXtra installed: from the app's **Install HXtra** screen, or from
<https://wisemandenny.github.io/hxtra/web/>.

### How it builds HXtra

The app offers only HX3K's own releases of HXtra, made in its fork,
[gueri-gueri/hxtra](https://github.com/gueri-gueri/hxtra): an HXtra release with HX3K's changes, tagged
`v<HXtra's version>-hx3k.<n>`. The build is HXtra's own: its Python tools, run in [Pyodide](https://pyodide.org) 0.26.4
(the version its setup page uses) in a worker thread, with the same commands and switches as the setup page's
`web/firmware-worker.js`. The app ships none of HXtra's build code. The first build downloads it from the fork at the
release's commit, with the release's `m4cache.json`, and numpy from Pyodide's CDN (about 13 MB in all), and keeps them
in the app's data folder; later builds need no network. Every file must have the SHA-256 that
[`src/main/hxtra/releases/v1.2.1-hx3k.1.json`](src/main/hxtra/releases/v1.2.1-hx3k.1.json) gives, or the build does not
start. The result's MD5 is compared with the one the release pins for those features.

A release is made in a clone of the fork: a branch from HXtra's tag with HX3K's changes, `tools/features/splash.py`'s
`TEXT` set to the new tag (the boot screen shows it), the pinned default build updated (`tests/test_firmware.py`,
`web/firmware-worker.js`), committed and tagged. Then, with clang (macOS), the `m4cache.json` that pins every build
(about an hour):

```bash
python3 tools/m4cache.py path/to/HX_Stomp_v3.80.0_0x103966115.hxf -o build/m4cache.json --release v1.2.1-hx3k.1
```

The branch and tag are pushed to the fork, and a GitHub release of the tag gets the `m4cache.json` attached. The
manifest is written from that clone and file:

```bash
node scripts/hxtra-release.mjs path/to/hxtra v1.2.1-hx3k.1 path/to/m4cache.json > src/main/hxtra/releases/v1.2.1-hx3k.1.json
```

### Copying a rig

The survey is asked of the provider picked in Settings, with the user's own key:

| Provider | Default model | Web search |
|---|---|---|
| Anthropic | `claude-opus-5-5` | The `web_search` server tool, through the Messages API |
| OpenAI | `gpt-6.2-sol` | The `web_search` tool, through the Responses API (`store: false`) |
| Google Gemini | `gemini-4-hydrogen` | Google Search, through the Interactions API (`store: false`) |
| OpenAI-compatible (OpenRouter, Groq, Mistral, Ollama, LM Studio…) | none: Settings names it | Only models that search by themselves, such as OpenRouter's `:online` |

Settings can name another model for each. Every provider gets the same instructions and answers with one JSON object,
which [`src/shared/rig.ts`](src/shared/rig.ts) finds in the text and checks field by field: structured-output modes
differ between providers, and Claude's cannot be combined with the citations of a web search. A rig answered without
a web search says so on screen, and keeps no address the model named.

The app only names the gear. It does not search TONE3000 for it: the API terms give an independent app the OAuth
flows and the bounded lists, not the search endpoint. So **Find on TONE3000** opens the Select flow with `gears`
locked to the piece's kind (`amp_amp-cab` for an amp, `pedal` for a drive), copies the words to search for, and keeps
them under the menu while the catalog is open.

The keys are encrypted with `safeStorage`, like the TONE3000 session, and only their last four characters reach the
interface. A key goes only to its provider's address, or to the one typed for a compatible server (https, or http on
this computer only), and redirects are refused. The last 20 surveys are kept in the app's data folder.

## Running

Requires Node.js 22 or newer.

```bash
npm install
```

npm 11 does not run the script that downloads the Electron binary. If `npm run dev` complains that Electron is not
installed:

```bash
node node_modules/electron/install.js
```

```bash
npm run dev
```

### TONE3000 key

The app asks for the **publishable key** (`t3k_pub_…`) on first run. Create one at
[tone3000.com](https://www.tone3000.com/settings) → Settings → API Keys. No redirect URI needs registering: the app
uses `http://127.0.0.1:38300/callback`, and TONE3000 always accepts loopback.

To embed the key in the build, copy `.env.example` to `.env` and fill in `MAIN_VITE_T3K_PUBLISHABLE_KEY`.
Never use the secret key (`t3k_cs_…`) in this project.

### No key: sample mode

```bash
HX3K_MOCK=1 npm run dev
```

It swaps TONE3000 for made-up tones and a sample catalog in the same embedded area, and the rig survey for a made-up
answer, so you can work on the interface with no key and no network. It only works outside the packaged app.

## Tests and build

| Command | What it does |
|---|---|
| `npm test` | Unit tests: conversion, API client, OAuth/PKCE, library |
| `npm run typecheck` | Types of the main process and of the interface |
| `npm run build` | Compiles to `out/` |
| `npm run test:e2e` | Drives the compiled app, in sample mode, from the first screen to the `.wav` files on disk |
| `npm run hx:probe` | Reads the loaded preset, the setlist's names, the blocks and the User IRs from a real HX Stomp over USB (macOS and Linux, HX Edit closed); changes nothing on it |
| `HX3K_WAV='… NAM.wav' npm run hx:import` | Writes a converted capture into the first free User IR slot of a real HX Stomp, or into slot `HX3K_SLOT`, and reads it back |
| `HX3K_POINT=12 npm run hx:point` | Sets the Model of the NAM A2 Lite block in the preset on a real HX Stomp to that slot (changed, not saved), and reads it back |
| `npm run hxtra:build` | Downloads HXtra 1.2.1-hx3k.1's build tools and runs them in Pyodide up to the firmware check, which refuses a file that is not Line 6's. With `HX3K_STOCK_HXF=…/HX_Stomp_v3.80.0_0x103966115.hxf`, it also builds HXtra from that file and checks it is the build the release pins. Nothing is written to a unit |
| `npm run dist` | Packages with electron-builder into `release/` (dmg/zip, NSIS, AppImage/deb) |
| `npm run icon` | Regenerates `build/icon.png` from `build/icon.svg` |

### Releasing

Start [`release.yml`](.github/workflows/release.yml) by hand from the Actions tab (*Release → Run workflow*) and
choose `patch`, `minor` or `major`. It always releases `main`, and the new version is the last `vX.Y.Z` tag with
that part raised (`v0.1.0` → `v0.1.1`, `v0.2.0` or `v1.0.0`). Don't edit the version in `package.json` or push tags
yourself.

The workflow runs the tests and packages the app on macOS, Windows and Linux. Then it commits the new version to
`package.json` on `main`, tags that commit and opens a **draft** release with the installers. Publish it from the
repository's Releases page. If `main` gets a new commit while it runs, the push is refused and nothing is tagged:
start it again.

The release opens with the install instructions of [`release-notes.md`](.github/release-notes.md), where
`{{version}}` and `{{repo}}` are filled in, followed by GitHub's list of changes.

The installers are not signed with a certificate Apple or Microsoft trusts. macOS asks for *System Settings →
Privacy & Security → Open Anyway* on first launch, and Windows shows SmartScreen's *More info → Run anyway*.

The macOS app is signed with a self-signed certificate, so that the Keychain knows every version as the same app and
does not ask for the login password after each update. Make it once with
`scripts/make-mac-signing-cert.sh <folder outside the repository>` and add the two repository secrets it names,
`MAC_CERT_P12` and `MAC_CERT_PASSWORD`. Keep the certificate: a new one changes the signature again. Without the
secrets, the app is signed ad hoc, and the Keychain asks after every update.

## How it is built

| Path | Role |
|---|---|
| `src/main/oauth.ts` | OAuth 2.0 with PKCE in an embedded `WebContentsView`; intercepts the redirect |
| `src/renderer/src/views/Tone3000.tsx` | The TONE3000 screen: the area where the embedded page is placed |
| `src/main/t3k.ts` | API client: lists, tone, models, download; token refresh |
| `src/main/convert.ts` | Calls HXtra's converter |
| `src/main/library.ts` | Writes the `.wav` files, the history and the credits file |
| `src/main/hx/` | The HX Stomp's USB protocol, as HX Edit speaks it: reads presets and User IRs, writes a User IR slot |
| `src/main/device.ts` | Sends a converted capture to the unit: picks the slot, never one that holds something else, and points the NAM A2 Lite block at it when asked |
| `src/main/hxtra/` | Installs HXtra: the release's manifest, its build tools (downloaded and checked), Line 6's firmware file (checked by MD5), the build in Pyodide, and the hand-off to Line 6 Updater |
| `src/shared/hxtra.ts` | What a build of HXtra takes: the DSP memory its features share, as the setup page counts it |
| `src/main/tokenStore.ts` | Tokens encrypted with `safeStorage` (Keychain, DPAPI, libsecret) |
| `src/main/rig.ts`, `src/shared/rig.ts` | Copying a rig: the survey, its instructions, reading the answer, the history |
| `src/main/ai/` | The AI providers (one request shape each, through Electron's `net`) and their keys, encrypted |
| `src/preload/index.ts` | The `window.hx` bridge; the interface has no Node and no network |
| `src/renderer/src/styles/tokens.css` | TONE3000's `--t3k-*` tokens |
| `src/renderer/src/i18n/` | Texts in English and Portuguese |

The TONE3000 tokens stay in the main process only, and the token is only ever sent to `www.tone3000.com`.

## TONE3000: what this app follows

Access is the **independent developer** tier of the [API terms](https://www.tone3000.com/api/terms): the OAuth flows
(*Select* and *Load Tone*) and the limited lists (favorites, downloaded, created, trending, recent). There is no
search of its own; the search is the TONE3000 catalog's.

- A splash screen before sign-in, with the full TONE3000 logo.
- Lists with image, title, gear type, format and creator (avatar and username), and the connected user in view.
- The full catalog always one click away: TONE3000 is a fixed sidebar item, with the full logo.
- A tone screen with a model picker and the creator's description.
- The full logo at entry points; the T3K mark only in compact places, after the full logo.
- It downloads a model only when you ask. It does not keep the `.nam` files, only the converted `.wav`.
- The creator's name and the license go with each capture.

## License

[GPL-3.0-or-later](LICENSE). Third-party notices in [NOTICE](NOTICE).

The TONE3000 logos are TONE3000's trademarks and are not covered by this program's license. Line 6, Helix, HX Stomp
and HX Edit are trademarks of Yamaha Guitar Group, Inc. This is an independent project: it is not affiliated with,
endorsed by or supported by TONE3000, HXtra, Line 6 or Yamaha Guitar Group.
