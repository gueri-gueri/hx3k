import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AskRequest } from '../src/main/ai/providers'

// A survey from the question to the kept answer, with the provider faked:
// who is asked, what the rig keeps from the answer, and the history.

const work = mkdtempSync(join(tmpdir(), 'hx3k-rigs-'))

vi.mock('electron', () => ({ app: { isPackaged: false, getPath: () => work } }))

const fake = vi.hoisted(() => ({
  key: 'sk-ant-test' as string | null,
  settings: {
    aiProvider: 'anthropic',
    aiModels: { anthropic: '', openai: '', gemini: '', compatible: '' },
    aiBaseUrl: '',
  },
  ask: null as null | ((req: AskRequest) => Promise<{ text: string; citations: { url: string; title?: string }[]; searched: boolean }>),
  asked: [] as AskRequest[],
}))

vi.mock('../src/main/settings', () => ({ getSettings: () => fake.settings }))
vi.mock('../src/main/ai/keyStore', () => ({ aiKeyStore: { get: () => fake.key } }))
vi.mock('../src/main/ai/providers', () => ({
  ask: (req: AskRequest) => {
    fake.asked.push(req)
    return fake.ask!(req)
  },
}))

const { surveyRig, cancelRig, listRigs, removeRig } = await import('../src/main/rig')

const answer = JSON.stringify({
  artist: 'David Gilmour',
  song: 'Time',
  items: [{ role: 'amp', name: 'Hiwatt DR103', certainty: 'documented', notes: 'x', search: 'Hiwatt DR103' }],
  sources: [{ title: 'Listed by the model', url: 'https://listed.example/a' }],
})

beforeEach(() => {
  rmSync(join(work, 'rigs.json'), { force: true })
  fake.key = 'sk-ant-test'
  fake.settings.aiProvider = 'anthropic'
  fake.asked = []
  fake.ask = async () => ({ text: answer, citations: [{ url: 'https://cited.example/b', title: 'Cited' }], searched: true })
})

afterAll(() => rmSync(work, { recursive: true, force: true }))

describe('a rig survey', () => {
  it('asks the provider in Settings, with its default model and the user’s key', async () => {
    const rig = await surveyRig({ artist: ' David  Gilmour ', song: 'Time', lang: 'pt-BR' })
    expect(fake.asked[0]).toMatchObject({ provider: 'anthropic', model: 'claude-opus-5-5', key: 'sk-ant-test', prompt: 'Artist: David Gilmour\nSong or record: Time' })
    expect(fake.asked[0].system).toContain('Brazilian Portuguese')
    expect(rig).toMatchObject({ artist: 'David Gilmour', song: 'Time', searched: true, by: 'Anthropic (Claude) · claude-opus-5-5' })
    expect(rig.items[0]).toMatchObject({ role: 'amp', search: 'Hiwatt DR103' })
  })

  it('lists the pages the provider cited first, then the ones the model named', async () => {
    const rig = await surveyRig({ artist: 'X', song: '', lang: 'en' })
    expect(rig.sources.map((s) => s.url)).toEqual(['https://cited.example/b', 'https://listed.example/a'])
  })

  it('trusts no address the model named when it did not search', async () => {
    fake.ask = async () => ({ text: answer, citations: [], searched: false })
    const rig = await surveyRig({ artist: 'X', song: '', lang: 'en' })
    expect(rig).toMatchObject({ searched: false, sources: [] })
  })

  it('needs a key, or a server and a model', async () => {
    fake.key = null
    await expect(surveyRig({ artist: 'X', song: '', lang: 'en' })).rejects.toMatchObject({ code: 'no_ai' })
    fake.settings.aiProvider = 'compatible'
    await expect(surveyRig({ artist: 'X', song: '', lang: 'en' })).rejects.toMatchObject({ code: 'no_ai' })
    expect(fake.asked).toHaveLength(0)
  })

  it('needs an artist', async () => {
    await expect(surveyRig({ artist: '  ', song: 'Time', lang: 'en' })).rejects.toMatchObject({ code: 'invalid' })
  })

  it('says so when the answer is not a rig', async () => {
    fake.ask = async () => ({ text: 'I could not find anything.', citations: [], searched: true })
    await expect(surveyRig({ artist: 'X', song: '', lang: 'en' })).rejects.toMatchObject({ code: 'ai_unreadable' })
  })

  it('runs one at a time, and stops when canceled', async () => {
    fake.ask = (req) =>
      new Promise((_resolve, reject) => {
        req.signal.addEventListener('abort', () => reject(req.signal.reason))
      })
    const first = surveyRig({ artist: 'X', song: '', lang: 'en' })
    await expect(surveyRig({ artist: 'Y', song: '', lang: 'en' })).rejects.toMatchObject({ code: 'invalid' })
    cancelRig()
    await expect(first).rejects.toMatchObject({ code: 'canceled' })
    // Done with: the next one runs.
    fake.ask = async () => ({ text: answer, citations: [], searched: true })
    await expect(surveyRig({ artist: 'Y', song: '', lang: 'en' })).resolves.toBeTruthy()
  })
})

describe('the history', () => {
  it('keeps the newest first, one answer per question', async () => {
    const a = await surveyRig({ artist: 'A', song: 'One', lang: 'en' })
    const b = await surveyRig({ artist: 'B', song: '', lang: 'en' })
    const a2 = await surveyRig({ artist: 'a', song: 'one', lang: 'en' })
    expect(listRigs().map((r) => r.id)).toEqual([a2.id, b.id])
    expect(listRigs().some((r) => r.id === a.id)).toBe(false)
    expect(removeRig(b.id).map((r) => r.id)).toEqual([a2.id])
  })
})
