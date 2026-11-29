// Copying a rig: the survey of an artist's gear, asked of the AI provider the
// user picked, and the last surveys, kept so going back to one costs nothing.
//
// The answer only names gear and how to search TONE3000 for it. Finding the
// captures stays with the user, in TONE3000's own catalog (the Select flow):
// an independent integration may not search TONE3000's API itself.

import { app } from 'electron'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { AI_INFO, aiLabel, aiModel, aiReady } from '@shared/ai'
import { mergeSources, parseRig, rigInstructions, rigQuestion } from '@shared/rig'
import type { Rig, RigQuery } from '@shared/types'
import { ask } from './ai/providers'
import { aiKeyStore } from './ai/keyStore'
import { MOCK } from './config'
import { AppError } from './errors'
import { readJson, writeJson } from './jsonFile'
import { getSettings } from './settings'

/** A search-heavy answer can take a couple of minutes; past this, it is given up. */
const TIMEOUT_MS = 4 * 60_000
const KEEP = 20

const file = (): string => join(app.getPath('userData'), 'rigs.json')

let running: AbortController | null = null

function checkQuery(query: RigQuery): RigQuery {
  const artist = typeof query?.artist === 'string' ? query.artist.replace(/\s+/g, ' ').trim() : ''
  const song = typeof query?.song === 'string' ? query.song.replace(/\s+/g, ' ').trim() : ''
  if (!artist || artist.length > 120 || song.length > 160) throw new AppError('invalid', 'Name an artist.')
  return { artist, song, lang: query.lang === 'pt-BR' ? 'pt-BR' : 'en' }
}

// ─── The history ────────────────────────────────────────────────────────────

function isRig(x: unknown): x is Rig {
  const r = x as Rig
  return !!r && typeof r.id === 'string' && typeof r.artist === 'string' && Array.isArray(r.items) && Array.isArray(r.sources)
}

export function listRigs(): Rig[] {
  const saved = readJson<unknown>(file(), [])
  return Array.isArray(saved) ? saved.filter(isRig).slice(0, KEEP) : []
}

const sameQuery = (a: Rig['query'], b: Rig['query']): boolean =>
  a.artist.toLowerCase() === b.artist.toLowerCase() && a.song.toLowerCase() === b.song.toLowerCase()

/** Newest first; asking the same again replaces the older answer. */
function keep(rig: Rig): void {
  const rest = listRigs().filter((r) => !sameQuery(r.query, rig.query))
  writeJson(file(), [rig, ...rest].slice(0, KEEP))
}

export function removeRig(id: string): Rig[] {
  const rigs = listRigs().filter((r) => r.id !== id)
  writeJson(file(), rigs)
  return rigs
}

// ─── Sample mode ────────────────────────────────────────────────────────────

/** HX3K_MOCK=1: a made-up answer, so the screen runs without a key or a network. Nothing in it is research. */
function sampleItems(): Rig['items'] {
  return [
    { role: 'guitar', name: 'Sample S-type guitar', certainty: 'likely', notes: 'Single coils, bridge and middle together.', settings: null, search: null, helix: null },
    { role: 'drive', name: 'Sample Fuzz', certainty: 'documented', notes: 'Into the amp for the solo.', settings: 'Volume 6, Fuzz 7', search: 'Sample Fuzz', helix: 'Arbitrator Fuzz' },
    { role: 'amp', name: 'Sample 100 W head', certainty: 'documented', notes: 'Clean and loud; the fuzz does the rest.', settings: 'Normal 5, Bass 4, Treble 6', search: 'Sample 100', helix: 'WhoWatt 100' },
    { role: 'delay', name: 'Sample tape echo', certainty: 'likely', notes: 'One repeat, low in the mix.', settings: null, search: null, helix: 'Transistor Tape' },
  ]
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason)
    })
  })
}

// ─── The survey ─────────────────────────────────────────────────────────────

function readAnswer(text: string, query: RigQuery): ReturnType<typeof parseRig> {
  try {
    return parseRig(text, query)
  } catch {
    throw new AppError('ai_unreadable', 'The answer was not a rig.')
  }
}

/** Asks the AI provider for the rig, keeps the answer and returns it. One at a time. */
export async function surveyRig(input: RigQuery): Promise<Rig> {
  const query = checkQuery(input)
  if (running) throw new AppError('invalid', 'A survey is already running.')

  const settings = getSettings()
  const provider = settings.aiProvider
  const model = aiModel(provider, settings.aiModels)
  const key = aiKeyStore.get(provider)
  if (!MOCK && !aiReady(provider, settings.aiModels, settings.aiBaseUrl, key !== null)) {
    throw new AppError('no_ai', 'No AI provider is set up.')
  }

  const controller = new AbortController()
  running = controller
  const timer = setTimeout(() => controller.abort(new AppError('ai_timeout', 'The AI provider took too long.')), TIMEOUT_MS)
  try {
    const base = { id: randomUUID(), createdAt: new Date().toISOString(), query: { artist: query.artist, song: query.song } }
    if (MOCK) {
      await wait(400, controller.signal)
      const rig: Rig = {
        ...base,
        artist: query.artist,
        song: query.song || null,
        context: 'Sample mode',
        summary: 'Sample mode: a made-up rig, not research. It shows how an answer looks.',
        items: sampleItems(),
        sources: [],
        searched: false,
        by: 'Sample mode',
      }
      keep(rig)
      return rig
    }

    const web = AI_INFO[provider].web
    const answer = await ask({
      provider,
      model,
      key,
      baseUrl: settings.aiBaseUrl,
      system: rigInstructions(query.lang, web),
      prompt: rigQuestion(query),
      signal: controller.signal,
    })
    const parsed = readAnswer(answer.text, query)
    const rig: Rig = {
      ...base,
      ...parsed,
      // The pages the provider cited first; the ones the model listed only when it did search.
      sources: answer.searched ? mergeSources(answer.citations, parsed.sources) : mergeSources(answer.citations),
      searched: answer.searched,
      by: aiLabel(provider, model, settings.aiBaseUrl),
    }
    keep(rig)
    return rig
  } finally {
    clearTimeout(timer)
    running = null
  }
}

/** Stops the survey under way, if there is one: it ends with a `canceled` error. */
export function cancelRig(): void {
  running?.abort(new AppError('canceled', 'The survey was stopped.'))
}
