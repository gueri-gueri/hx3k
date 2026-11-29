import { app, safeStorage } from 'electron'
import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { AI_PROVIDERS } from '@shared/ai'
import type { AiProvider } from '@shared/types'
import { MOCK } from '../config'

// The user's AI keys, one per provider, encrypted with the OS keystore as the
// TONE3000 session is (src/main/tokenStore.ts). Where there is no keystore they
// stay in memory until the app quits and are never written in the clear. They
// never reach the renderer: it is told only the last characters of each.
const file = (): string => join(app.getPath('userData'), 'ai-keys.bin')

type Keys = Partial<Record<AiProvider, string>>

let cached: Keys = {}
let kept = false
/** set() or clear() ran: a load still in flight must not bring old keys back. */
let touched = false
let loading: Promise<void> | null = null
let writes: Promise<void> = Promise.resolve()

function valid(keys: unknown): Keys {
  const out: Keys = {}
  if (!keys || typeof keys !== 'object') return out
  for (const p of AI_PROVIDERS) {
    const k = (keys as Record<string, unknown>)[p]
    if (typeof k === 'string' && k) out[p] = k
  }
  return out
}

async function persist(keys: Keys): Promise<void> {
  // Sample mode asks no provider, and has no business in the keystore.
  if (MOCK) return
  try {
    if (!(await safeStorage.isAsyncEncryptionAvailable())) return
    if (Object.keys(keys).length === 0) await rm(file(), { force: true })
    else await writeFile(file(), await safeStorage.encryptStringAsync(JSON.stringify(keys)), { mode: 0o600 })
  } catch (err) {
    console.warn('The AI keys could not be saved; they last until the app quits.', err)
  }
}

function queue(work: () => Promise<void>): Promise<void> {
  writes = writes.then(work, work)
  return writes
}

async function load(): Promise<void> {
  if (MOCK) return
  try {
    kept = await safeStorage.isAsyncEncryptionAvailable()
    if (!kept) return
    const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(await readFile(file()))
    if (touched) return
    cached = valid(JSON.parse(result))
    if (shouldReEncrypt) void queue(() => persist(cached))
  } catch {
    /* no keys saved, or keys this machine can no longer decrypt */
  }
}

/** "…a1B2": enough to tell keys apart, never enough to use one. */
export function keyHint(key: string): string {
  return `…${key.slice(-4)}`
}

export const aiKeyStore = {
  /** Reads the saved keys, once. Await it (after the app is ready) before the first get(). */
  ready(): Promise<void> {
    return (loading ??= load())
  },

  get(provider: AiProvider): string | null {
    return cached[provider] ?? null
  },

  /** The last characters of each key set. */
  hints(): Record<AiProvider, string | null> {
    return Object.fromEntries(AI_PROVIDERS.map((p) => [p, cached[p] ? keyHint(cached[p]) : null])) as Record<AiProvider, string | null>
  },

  /** The keys are written to disk, encrypted; false: they last until the app quits. */
  kept(): boolean {
    return kept
  },

  set(provider: AiProvider, key: string): Promise<void> {
    touched = true
    cached = { ...cached, [provider]: key }
    const snapshot = cached
    return queue(() => persist(snapshot))
  },

  clear(provider: AiProvider): Promise<void> {
    touched = true
    const snapshot: Keys = { ...cached }
    delete snapshot[provider]
    cached = snapshot
    return queue(() => persist(snapshot))
  },
}
