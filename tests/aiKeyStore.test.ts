import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

// The user's AI keys, with a stand-in for the OS keystore.

const work = mkdtempSync(join(tmpdir(), 'hx3k-ai-keys-'))
const file = join(work, 'ai-keys.bin')

const keystore = vi.hoisted(() => ({ available: true }))

vi.mock('electron', () => ({
  app: { isPackaged: true, getPath: () => work },
  safeStorage: {
    isAsyncEncryptionAvailable: async () => keystore.available,
    encryptStringAsync: async (text: string) => Buffer.from(`sealed:${text}`),
    decryptStringAsync: async (data: Buffer) => {
      const text = data.toString()
      if (!text.startsWith('sealed:')) throw new Error('not ours')
      return { result: text.slice(7), shouldReEncrypt: false }
    },
  },
}))

async function freshStore(): Promise<(typeof import('../src/main/ai/keyStore'))['aiKeyStore']> {
  vi.resetModules()
  const store = (await import('../src/main/ai/keyStore')).aiKeyStore
  await store.ready()
  return store
}

beforeEach(() => {
  rmSync(file, { force: true })
  keystore.available = true
})

afterAll(() => rmSync(work, { recursive: true, force: true }))

describe('the AI keys', () => {
  it('are kept encrypted, one per provider, and read back after a restart', async () => {
    const store = await freshStore()
    await store.set('anthropic', 'sk-ant-api03-abcdWXYZ')
    await store.set('openai', 'sk-proj-1234')
    expect(readFileSync(file, 'utf8').startsWith('sealed:')).toBe(true)

    const again = await freshStore()
    expect(again.get('anthropic')).toBe('sk-ant-api03-abcdWXYZ')
    expect(again.kept()).toBe(true)
  })

  it('show only their last characters', async () => {
    const store = await freshStore()
    await store.set('gemini', 'AIzaSyExampleKEY9')
    expect(store.hints()).toEqual({ anthropic: null, openai: null, gemini: '…KEY9', compatible: null })
  })

  it('go when cleared, and the file with the last one', async () => {
    const store = await freshStore()
    await store.set('openai', 'sk-1')
    await store.set('gemini', 'AIza-2')
    await store.clear('openai')
    expect((await freshStore()).get('openai')).toBeNull()
    await (await freshStore()).clear('gemini')
    expect(existsSync(file)).toBe(false)
  })

  it('stay in memory only where there is no keystore', async () => {
    keystore.available = false
    const store = await freshStore()
    await store.set('anthropic', 'sk-ant-api03-x')
    expect(store.get('anthropic')).toBe('sk-ant-api03-x')
    expect(store.kept()).toBe(false)
    expect(existsSync(file)).toBe(false)
  })
})
