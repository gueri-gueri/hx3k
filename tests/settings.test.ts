import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'

// What the app does with the HX Stomp before anyone has opened Settings, and
// that a choice made there is kept.

const work = mkdtempSync(join(tmpdir(), 'hx3k-settings-'))
let userData = join(work, 'fresh')

vi.mock('electron', () => ({
  app: { isPackaged: false, getPath: (name: string) => (name === 'userData' ? userData : join(work, name)) },
}))

afterAll(() => rmSync(work, { recursive: true, force: true }))

async function settingsIn(dir: string, saved?: object) {
  userData = join(work, dir)
  mkdirSync(userData, { recursive: true })
  if (saved) writeFileSync(join(userData, 'settings.json'), JSON.stringify(saved))
  vi.resetModules()
  return import('../src/main/settings')
}

describe('The settings for the HX Stomp', () => {
  it('point the NAM A2 Lite block at what is sent, and send nothing unasked', async () => {
    const { getSettings } = await settingsIn('fresh')
    expect(getSettings()).toMatchObject({ pointBlock: true, sendAfterConvert: false })
  })

  it('keep what an earlier version saved, and take the rest as new', async () => {
    const { getSettings } = await settingsIn('older', { theme: 'light', includeLevel: false })
    expect(getSettings()).toMatchObject({ theme: 'light', includeLevel: false, pointBlock: true, sendAfterConvert: false })
  })

  it('stay as they were set', async () => {
    const first = await settingsIn('chosen')
    first.updateSettings({ pointBlock: false, sendAfterConvert: true })
    const again = await settingsIn('chosen')
    expect(again.getSettings()).toMatchObject({ pointBlock: false, sendAfterConvert: true })
  })
})

describe('The settings for the rig survey', () => {
  it('start on Anthropic with its default model and no server address', async () => {
    const { getSettings } = await settingsIn('ai-fresh')
    expect(getSettings()).toMatchObject({ aiProvider: 'anthropic', aiModels: { anthropic: '', openai: '', gemini: '', compatible: '' }, aiBaseUrl: '' })
  })

  it('keep a model for each provider', async () => {
    const first = await settingsIn('ai-models')
    first.updateSettings({ aiProvider: 'compatible', aiModels: { compatible: 'openai/gpt-oss-120b:online' } as never })
    first.updateSettings({ aiModels: { gemini: 'gemini-3.8-flash' } as never })
    const again = await settingsIn('ai-models')
    expect(again.getSettings()).toMatchObject({ aiProvider: 'compatible', aiModels: { compatible: 'openai/gpt-oss-120b:online', gemini: 'gemini-3.8-flash', anthropic: '' } })
  })

  it('refuse what is not a provider or a model name', async () => {
    const { updateSettings } = await settingsIn('ai-bad')
    expect(() => updateSettings({ aiProvider: 'skynet' as never })).toThrow()
    expect(() => updateSettings({ aiModels: { openai: 'gpt 6; rm -rf' } as never })).toThrow()
  })

  it('tidy a server address, and send a key in the clear only to this computer', async () => {
    const { normalizeBaseUrl } = await settingsIn('ai-url')
    expect(normalizeBaseUrl(' https://openrouter.ai/api/v1/ ')).toBe('https://openrouter.ai/api/v1')
    expect(normalizeBaseUrl('https://api.groq.com/openai/v1/chat/completions')).toBe('https://api.groq.com/openai/v1')
    expect(normalizeBaseUrl('http://localhost:11434/v1')).toBe('http://localhost:11434/v1')
    expect(normalizeBaseUrl('http://127.0.0.1:1234/v1')).toBe('http://127.0.0.1:1234/v1')
    expect(normalizeBaseUrl('')).toBe('')
    expect(() => normalizeBaseUrl('http://example.com/v1')).toThrow(/https/)
    expect(() => normalizeBaseUrl('https://user:pw@example.com/v1')).toThrow()
    expect(() => normalizeBaseUrl('file:///etc/passwd')).toThrow()
    expect(() => normalizeBaseUrl('not a url')).toThrow()
  })
})
