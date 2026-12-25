// Types shared by the main process, the preload bridge and the renderer.

// ─── TONE3000 API v1 (https://www.tone3000.com/api#types) ───────────────────

export type Gear = 'amp' | 'amp-cab' | 'pedal' | 'outboard' | 'cab' | 'space' | 'experimental'
export type Format = 'nam' | 'ir' | 'aida-x' | 'aa-snapshot' | 'proteus'
export type Size = 'standard' | 'lite' | 'feather' | 'nano' | 'custom'
export type Architecture = '1' | '2' | 'custom'
export type License = 't3k' | 'cc-by' | 'cc-by-sa' | 'cc-by-nc' | 'cc-by-nc-sa' | 'cc-by-nd' | 'cc-by-nc-nd' | 'cco'

/** `display_name` is only set for a verified creator: fall back to `username`. */
export interface EmbeddedUser {
  id: number
  username: string
  display_name: string | null
  is_verified: boolean
  avatar_url: string | null
  url: string
}

export interface User extends EmbeddedUser {
  bio: string | null
  links: string[] | null
}

export interface Tone {
  id: number
  user: EmbeddedUser
  title: string
  description: string | null
  gear: Gear
  images: string[] | null
  format: Format
  license: License
  sizes: Size[]
  makes: { id: number; name: string }[]
  tags: { id: number; name: string }[]
  models_count: number
  a1_models_count: number
  a2_models_count: number
  downloads_count: number
  favorites_count: number
  url: string
}

export interface Model {
  id: number
  /** Download URL; fetched by the main process with the Bearer token. */
  model_url: string
  name: string
  size: Size
  tone_id: number
  /** null for a model that is not NAM (an IR, say). */
  architecture_version: Architecture | null
}

export interface TonePage {
  data: Tone[]
  page: number
  totalPages: number
  total: number
}

/** The bounded lists an independent integration may show. */
export type ToneListKind = 'favorited' | 'downloaded' | 'created' | 'trending' | 'latest'

// ─── The app ────────────────────────────────────────────────────────────────

export type Language = 'system' | 'en' | 'pt-BR'
export type Theme = 'dark' | 'light' | 'system'

export interface Settings {
  /** TONE3000 publishable key (t3k_pub_…), the OAuth client_id. "" until set. */
  clientId: string
  /** Folder the .wav files are written to. */
  outputDir: string
  language: Language
  theme: Theme
  /** Carry the capture's input level, so the HX Stomp trims its input to match. */
  includeLevel: boolean
  /** Carry the capture's loudness, so captures play at about the same volume. */
  includeLoudness: boolean
  /** Send each capture to the HX Stomp as soon as it is converted, when one is connected. */
  sendAfterConvert: boolean
  /** After a capture is sent, point the NAM A2 Lite block of the preset on the unit at its slot. On unless turned off. */
  pointBlock: boolean
}

/** What the converter says about a capture (vendor/hxtra/nam2ir-core.js `info`). */
export interface ConversionInfo {
  name: string
  modeledBy: string
  gear: string
  slimmable: boolean
  exponent: number
  inputDbu: number | null
  trimDb: number | null
  loudness: number | null
  loudDb: number | null
}

/** The tone a converted capture came from, kept so its creator and license stay with it. */
export interface ToneRef {
  id: number
  title: string
  url: string
  gear: Gear
  format: Format
  license: License
  image: string | null
  creator: { username: string; displayName: string | null; avatarUrl: string | null; url: string }
}

/** Where a capture was put on the HX Stomp, the last time it was sent. */
export interface DevicePlace {
  /** The User IR slot, 1 to 128: the number the NAM A2 Lite block's Model knob takes. */
  slot: number
  /** The MD5 of the samples sent, as the unit lists it. */
  hash: string
  sentAt: string
}

export interface ConversionRecord {
  id: string
  createdAt: string
  /** e.g. "JCM800 Crunch NAM.wav" */
  fileName: string
  filePath: string
  source: 'tone3000' | 'local'
  /** The model's name on TONE3000, or the dropped file's name. */
  sourceName: string
  info: ConversionInfo
  tone?: ToneRef
  model?: { id: number; name: string; size: Size }
  device?: DevicePlace
  /** The .wav is no longer where it was written. */
  missing?: boolean
}

/** A taken User IR slot of the HX Stomp. */
export interface DeviceSlot {
  /** 1 to 128. */
  slot: number
  /** The name the unit keeps. */
  name: string
  /** The MD5 of its samples. */
  hash: string
  /** A capture, an ordinary IR, or not read yet. */
  kind: 'nam' | 'ir' | 'unread'
  /** The conversion it came from, when it was converted on this computer. */
  recordId?: string
}

/** A NAM A2 Lite block of the preset being edited on the unit. */
export interface NamBlock {
  /** Its place in the preset, which is how the app names it to the unit. */
  place: number
  path: 'A' | 'B'
  /** 1 to 8, from the left. */
  position: number
  /** The User IR slot it plays. */
  slot: number
}

/** The HX Stomp as it was last read. */
export interface DeviceState {
  /** The taken slots, in order. The others of the 128 are free. */
  slots: DeviceSlot[]
  /** The name of the preset on the unit; null when it could not be read. */
  preset: string | null
  blocks: NamBlock[]
  /** The slots whose earlier content the app kept and can put back. */
  undo: { slot: number; name: string }[]
}

export interface LoadRequest {
  recordId: string
  /** 1 to 128. */
  slot: number
  /** The hash of what the user saw in the slot, or null for a free one: nothing else is written over. */
  expected: string | null
  /** The user knows that what is there cannot be put back. */
  withoutUndo?: boolean
}

export interface PlayRequest {
  slot: number
  expected: string
  /** Which NAM A2 Lite block, when the preset has several. */
  place?: number
}

export type BlockOutcome = 'set' | 'already' | 'none' | 'several' | 'failed'

export interface LoadOutcome {
  state: DeviceState
  /** As in SendOutcome. */
  block?: BlockOutcome
}

export interface PlayOutcome {
  state: DeviceState
  block: BlockOutcome
}

export interface SendOutcome {
  record: ConversionRecord
  slot: number
  /** The unit already held this capture in that slot: nothing was written. */
  already: boolean
  /**
   * When Settings asks to point the NAM A2 Lite block at what is sent: it was set, it
   * was on that slot already, the preset on the unit has no such block or has several,
   * or the unit did not take the change. Absent when Settings does not ask.
   */
  block?: BlockOutcome
}

export interface AppState {
  version: string
  /** process.platform: "darwin", "win32", "linux"… */
  platform: string
  /** The system's locale, e.g. "pt-BR". */
  locale: string
  settings: Settings
  /** The publishable key came from the build (.env), so it is not asked for. */
  clientIdFromBuild: boolean
  hasClientId: boolean
  connected: boolean
  user: User | null
  /** Development only: TONE3000 is faked with sample data (HX3K_MOCK=1). */
  mock: boolean
}

// ─── HXtra, the firmware ────────────────────────────────────────────────────

/**
 * The spare DSP memory of a release (its m4cache.json "dsp"): the room each NAM
 * A2 Lite slot count leaves, in words, and what each DSP feature takes of it.
 */
export interface DspTable {
  /** In the order the setup page lists them. */
  features: string[]
  cost: Record<string, number>
  /** By slot count, "0" for no NAM A2 Lite. */
  room: Record<string, number>
  /** The slot counts built, most first; 0 is no NAM A2 Lite. */
  slots: number[]
}

/** What the user picked for a build, as the setup page asks it. */
export interface HxtraChoice {
  /** NAM A2 Lite at all. */
  nam: boolean
  /** How many NAM A2 Lite blocks play a capture in one preset, when `nam`. */
  slots: number
  /** The DSP features turned on. */
  dsp: string[]
  /** The other features turned on (they take no DSP). */
  options: string[]
}

/** A release of HXtra the app can build. */
export interface HxtraRelease {
  /** e.g. "1.2.1-hx3k.1" */
  version: string
  /** e.g. "v1.2.1-hx3k.1" */
  tag: string
  notesUrl: string
  /** The Line 6 firmware file it is built from, e.g. HX_Stomp_v3.80.0_0x103966115.hxf. */
  stockFileName: string
  /** What every build has. */
  features: string[]
  /** The features that take no DSP and can be turned on. */
  options: string[]
  dsp: DspTable
  defaults: HxtraChoice
}

/** Line 6's own firmware file, checked: the right version, unchanged. */
export interface StockFirmware {
  path: string
  name: string
  size: number
}

/** A firmware file built here. */
export interface HxtraBuild {
  version: string
  /** e.g. "HXtra_v1.2.1-hx3k.1.hxf" */
  fileName: string
  md5: string
  /**
   * The very bytes the release pins for these features (it pins the MD5 of
   * every build it offers); null when the release pins none for them.
   */
  verified: boolean | null
  size: number
  choice: HxtraChoice
  builtAt: string
}

export interface HxtraState {
  releases: HxtraRelease[]
  /** The stock file picked last, while it is still there. */
  stock: StockFirmware | null
  /** The last build, while its file is still there. */
  built: HxtraBuild | null
  /** Where the user saved the last build. */
  savedPath: string | null
  /** What was picked last, by version. */
  choices: Record<string, HxtraChoice>
  /** Line 6 Updater on this computer: found, not found, or a system it does not run on. */
  updater: 'found' | 'missing' | 'unsupported'
  /** A build is under way. */
  building: boolean
}

/** What a build says while it runs: the step it is on (1 to BUILD_STEPS), or a line of its log. */
export type HxtraProgress = { kind: 'step'; step: number } | { kind: 'log'; text: string }

/** How an embedded TONE3000 flow ended. */
export type AuthResult =
  | { status: 'connected'; user: User | null; toneId?: number }
  | { status: 'canceled' }
  | { status: 'error'; error: string }

export interface AuthRequest {
  /** select_tone opens the TONE3000 catalog; load_tone checks access to one tone. */
  prompt: 'select_tone' | 'load_tone'
  toneId?: number
}

/** Where the renderer wants the embedded TONE3000 view, in window coordinates. */
export interface ViewBounds {
  x: number
  y: number
  width: number
  height: number
}

export type ErrorCode =
  | 'no_client_id'
  | 'not_connected'
  | 'session_expired'
  | 'rate_limited'
  | 'forbidden'
  | 'not_found'
  | 'network'
  | 'server'
  | 'not_convertible'
  | 'write_failed'
  | 'invalid'
  /** No HX Stomp is connected by USB. */
  | 'device_not_found'
  /** Another program holds the HX Stomp. */
  | 'device_busy'
  /** This system keeps the HX Stomp to its own driver. */
  | 'device_unsupported'
  /** Every User IR slot is taken. */
  | 'device_full'
  /** A slot no longer holds what the user saw there. */
  | 'device_changed'
  /** What is in the slot could not be put back once replaced. */
  | 'device_no_undo'
  | 'device_failed'
  /** A file that is not firmware. */
  | 'firmware_not_hxf'
  /** A firmware file built by HXtra, not Line 6's own. */
  | 'firmware_built'
  /** Not Line 6's 3.80.0 file for the HX Stomp, unchanged. */
  | 'firmware_wrong'
  /** HXtra's build tools could not be downloaded, or are not the release's. */
  | 'hxtra_tools'
  /** The firmware build stopped. */
  | 'hxtra_failed'
  /** The user stopped the build. */
  | 'canceled'
  /** Line 6 Updater is not on this computer. */
  | 'updater_missing'
  | 'unknown'

export type Result<T> = { ok: true; data: T } | { ok: false; code: ErrorCode; message: string }

/** One dropped or picked .nam file. */
export interface LocalNam {
  name: string
  text: string
}

export type LocalOutcome =
  | { name: string; ok: true; record: ConversionRecord }
  | { name: string; ok: false; message: string }
