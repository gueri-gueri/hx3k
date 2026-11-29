// Copying a rig: what the AI is asked, and how its answer is read.
//
// Every provider is asked the same way, for one JSON object written as plain
// text. Structured-output modes differ from one provider to the next and some
// cannot be combined with web search (Claude's refuses citations), so the
// answer is read here instead: found in the text, checked field by field, and
// cut down to what the screen shows.

import type { Gear, RigItem, RigQuery, RigRole, RigSource } from './types'

export const RIG_ROLES: RigRole[] = ['guitar', 'drive', 'amp', 'cab', 'modulation', 'delay', 'reverb', 'wah', 'compressor', 'eq', 'other']

/**
 * Where TONE3000 keeps captures of a piece in this role: amp heads and full
 * rigs for an amp, pedals for a drive. The other roles are played by the HX
 * Stomp's own blocks.
 */
export const CAPTURE_GEARS: Partial<Record<RigRole, Gear[]>> = {
  amp: ['amp', 'amp-cab'],
  drive: ['pedal'],
}

/** The answer's own fields: what the model writes. */
export interface RigAnswer {
  artist: string
  song: string | null
  context: string | null
  summary: string
  items: RigItem[]
  sources: RigSource[]
}

const LANGUAGE: Record<RigQuery['lang'], string> = { en: 'English', 'pt-BR': 'Brazilian Portuguese' }

/** The instructions, the same for every provider. */
export function rigInstructions(lang: RigQuery['lang'], web: boolean): string {
  return [
    'You research guitar tones for a guitarist who plays a Line 6 HX Stomp running HXtra. It plays NAM captures',
    '(neural captures of real amps and pedals) from TONE3000, alongside the HX Stomp’s own models.',
    '',
    'Given an artist and, when there is one, a song or a record, find out what the guitarist used for that tone:',
    'the guitar and its pickups, each pedal in the order of the signal chain, the amp, the cabinet and the effects',
    '(delay, modulation, reverb), with the settings where a source gives them. With no song, answer for the',
    'artist’s best-known tone and say which in "context". When the band has several guitarists, answer for the one',
    'who plays the part the song is known for.',
    '',
    web
      ? 'Search the web first. Prefer sources about the recording itself: interviews with the guitarist or the crew, ' +
        'rig rundowns, the gear makers, books, fan sites that cite their sources. List in "sources" the pages you relied on.'
      : 'You cannot search the web: answer from what you know, and give "sources" as an empty list.',
    '',
    'Never invent gear. Mark a piece "documented" only when a source ties it to this recording or era; otherwise',
    '"likely". Leave out what nothing points to. When sources disagree, say so in the notes.',
    '',
    'For each piece:',
    '- "role": one of guitar, drive (overdrive, distortion, fuzz, boost, treble booster, preamp pedal), amp, cab,',
    '  modulation, delay, reverb, wah, compressor, eq, other.',
    '- "search": for an amp or a drive only, the few words that find captures of that exact unit on TONE3000: make',
    '  and model, such as "Hiwatt DR103" or "Fuzz Face". null for every other role.',
    '- "helix": the name of the HX Stomp’s own model of it, or of the closest one, such as "WhoWatt 100". null when',
    '  you do not know one.',
    '',
    'Answer with a single JSON object and nothing else: no prose before or after it, no code fence.',
    '{"artist": string, "song": string or null, "context": string or null (the record, year or tour the answer is',
    'about), "summary": string (two or three sentences on how the tone is made), "items": [{"role": string,',
    '"name": string, "certainty": "documented" or "likely", "notes": string (what it does in this tone),',
    '"settings": string or null, "search": string or null, "helix": string or null}], "sources": [{"title": string,',
    '"url": string}]}',
    '',
    `Write "context", "summary", "notes" and "settings" in ${LANGUAGE[lang]}. Keep gear names as their makers write them.`,
  ].join('\n')
}

/** The question itself. */
export function rigQuestion(query: Pick<RigQuery, 'artist' | 'song'>): string {
  return `Artist: ${query.artist}\nSong or record: ${query.song || '(none given)'}`
}

// ─── Reading the answer ─────────────────────────────────────────────────────

/** The text from `start`, a "{", to the "}" that closes it, strings and escapes respected; null if it never closes. */
function balanced(text: string, start: number): string | null {
  let depth = 0
  let inString = false
  for (let i = start; i < text.length; i++) {
    const c = text[i]
    if (inString) {
      if (c === '\\') i++
      else if (c === '"') inString = false
    } else if (c === '"') {
      inString = true
    } else if (c === '{') {
      depth++
    } else if (c === '}') {
      depth--
      if (depth === 0) return text.slice(start, i + 1)
    }
  }
  return null
}

/**
 * The first JSON object in `text` that has an "items" list. Models are asked
 * for the object alone, but some still fence it or say something first.
 */
export function findRigJson(text: string): Record<string, unknown> | null {
  const candidates: string[] = []
  for (const m of text.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)) candidates.push(m[1])
  candidates.push(text)
  for (const candidate of candidates) {
    for (let i = candidate.indexOf('{'); i !== -1; i = candidate.indexOf('{', i + 1)) {
      const slice = balanced(candidate, i)
      if (!slice) break
      try {
        const value: unknown = JSON.parse(slice)
        if (value && typeof value === 'object' && Array.isArray((value as { items?: unknown }).items)) return value as Record<string, unknown>
      } catch {
        /* not this one */
      }
    }
  }
  return null
}

/** A trimmed string of at most `max` characters, or null. */
function str(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null
  const s = value.replace(/\s+/g, ' ').trim()
  if (!s || /^(null|none|n\/a|unknown)$/i.test(s)) return null
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s
}

// Words a model may use for a role instead of the ones asked for.
const ROLE_WORDS: [RegExp, RigRole][] = [
  [/guitar|pickup/, 'guitar'],
  [/wah/, 'wah'],
  [/fuzz|drive|distort|boost|treble|preamp|pedal/, 'drive'],
  [/cab|speaker/, 'cab'],
  [/amp|head|combo/, 'amp'],
  [/delay|echo/, 'delay'],
  [/reverb|spring|plate/, 'reverb'],
  [/chorus|phase|phaser|flang|vibe|trem|rotary|leslie|modulation|octave|pitch/, 'modulation'],
  [/compress|sustain/, 'compressor'],
  [/eq|equali/, 'eq'],
]

function role(value: unknown): RigRole {
  const word = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (RIG_ROLES.includes(word as RigRole)) return word as RigRole
  return ROLE_WORDS.find(([re]) => re.test(word))?.[1] ?? 'other'
}

export function httpsUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' && url.hostname.includes('.') ? url.toString() : null
  } catch {
    return null
  }
}

const MAX_ITEMS = 24
const MAX_SOURCES = 12

/** Sources by address, the first title kept; at most MAX_SOURCES, only https. */
export function mergeSources(...lists: { title?: unknown; url?: unknown }[][]): RigSource[] {
  const out = new Map<string, RigSource>()
  for (const list of lists) {
    for (const s of list) {
      const url = httpsUrl(s?.url)
      if (!url || out.has(url)) continue
      out.set(url, { url, title: str(s.title, 160) ?? new URL(url).hostname.replace(/^www\./, '') })
      if (out.size >= MAX_SOURCES) return [...out.values()]
    }
  }
  return [...out.values()]
}

function item(raw: unknown): RigItem | null {
  if (!raw || typeof raw !== 'object') return null
  const x = raw as Record<string, unknown>
  const name = str(x.name, 120)
  if (!name) return null
  const r = role(x.role)
  // Only an amp or a drive is looked for on TONE3000; for one, its name will do when no search is given.
  const search = CAPTURE_GEARS[r] ? (str(x.search, 80) ?? name) : null
  return {
    role: r,
    name,
    certainty: x.certainty === 'documented' ? 'documented' : 'likely',
    notes: str(x.notes, 600) ?? '',
    settings: str(x.settings, 300),
    search,
    helix: str(x.helix, 80),
  }
}

/** The rig in a model's answer; throws when there is none. */
export function parseRig(text: string, query: Pick<RigQuery, 'artist' | 'song'>): RigAnswer {
  const json = findRigJson(text)
  if (!json) throw new Error('The answer has no rig in it.')
  const items = (json.items as unknown[]).map(item).filter((x): x is RigItem => x !== null).slice(0, MAX_ITEMS)
  const sources = Array.isArray(json.sources) ? mergeSources(json.sources as { title?: unknown; url?: unknown }[]) : []
  return {
    artist: str(json.artist, 120) ?? query.artist,
    song: str(json.song, 160) ?? (query.song || null),
    context: str(json.context, 160),
    summary: str(json.summary, 1200) ?? '',
    items,
    sources,
  }
}
