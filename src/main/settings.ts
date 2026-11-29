import { app } from 'electron'
import { join } from 'node:path'
import { AI_PROVIDERS, isAiProvider } from '@shared/ai'
import type { AiProvider, Language, Settings, Theme } from '@shared/types'
import { APP_NAME, BUILD_CLIENT_ID, isPublishableKey } from './config'
import { AppError } from './errors'
import { readJson, writeJson } from './jsonFile'

const LANGUAGES: Language[] = ['system', 'en', 'pt-BR']
const THEMES: Theme[] = ['dark', 'light', 'system']

const file = (): string => join(app.getPath('userData'), 'settings.json')

function defaults(): Settings {
  return {
    clientId: '',
    outputDir: join(app.getPath('documents'), APP_NAME),
    language: 'system',
    theme: 'dark',
    includeLevel: true,
    includeLoudness: true,
    sendAfterConvert: false,
    pointBlock: true,
    aiProvider: 'anthropic',
    aiModels: { anthropic: '', openai: '', gemini: '', compatible: '' },
    aiBaseUrl: '',
  }
}

/** A model's name as providers write them: "claude-opus-5-5", "openai/gpt-oss-120b:online", "llama3.1:8b". */
export function isModelName(name: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._:/@+-]{0,199}$/.test(name)
}

/**
 * The address of an OpenAI-compatible server, as its requests are built on it:
 * no trailing slash, and without "/chat/completions" if it was pasted with it.
 * https only, so the key never travels in the clear; http only for this
 * computer (Ollama, LM Studio).
 */
export function normalizeBaseUrl(input: string): string {
  const s = input.trim()
  if (!s) return ''
  let url: URL
  try {
    url = new URL(s)
  } catch {
    throw new AppError('invalid', 'Not a server address.')
  }
  const host = url.hostname
  const local = host === 'localhost' || host.endsWith('.localhost') || host === '127.0.0.1' || host === '[::1]'
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) {
    throw new AppError('invalid', 'Use an https address (http only for a server on this computer).')
  }
  if (url.username || url.password || url.search || url.hash) throw new AppError('invalid', 'Not a server address.')
  return `${url.origin}${url.pathname}`.replace(/\/chat\/completions\/?$/, '').replace(/\/+$/, '')
}

function savedModels(saved: unknown, base: Record<AiProvider, string>): Record<AiProvider, string> {
  const out = { ...base }
  if (!saved || typeof saved !== 'object') return out
  for (const p of AI_PROVIDERS) {
    const m = (saved as Record<string, unknown>)[p]
    if (typeof m === 'string' && (m === '' || isModelName(m))) out[p] = m
  }
  return out
}

function savedBaseUrl(saved: unknown): string {
  try {
    return typeof saved === 'string' ? normalizeBaseUrl(saved) : ''
  } catch {
    return ''
  }
}

let cached: Settings | null = null

export function getSettings(): Settings {
  if (!cached) {
    const base = defaults()
    const saved = readJson<Partial<Settings>>(file(), {})
    cached = {
      clientId: typeof saved.clientId === 'string' && isPublishableKey(saved.clientId) ? saved.clientId : base.clientId,
      outputDir: typeof saved.outputDir === 'string' && saved.outputDir ? saved.outputDir : base.outputDir,
      language: LANGUAGES.includes(saved.language as Language) ? (saved.language as Language) : base.language,
      theme: THEMES.includes(saved.theme as Theme) ? (saved.theme as Theme) : base.theme,
      includeLevel: typeof saved.includeLevel === 'boolean' ? saved.includeLevel : base.includeLevel,
      includeLoudness: typeof saved.includeLoudness === 'boolean' ? saved.includeLoudness : base.includeLoudness,
      sendAfterConvert: typeof saved.sendAfterConvert === 'boolean' ? saved.sendAfterConvert : base.sendAfterConvert,
      pointBlock: typeof saved.pointBlock === 'boolean' ? saved.pointBlock : base.pointBlock,
      aiProvider: isAiProvider(saved.aiProvider) ? saved.aiProvider : base.aiProvider,
      aiModels: savedModels(saved.aiModels, base.aiModels),
      aiBaseUrl: savedBaseUrl(saved.aiBaseUrl),
    }
  }
  return cached
}

/** The key the app signs in with: the build's, else the one typed on first run. */
export function clientId(): string {
  return BUILD_CLIENT_ID || getSettings().clientId
}

/** Applies the fields of `patch` that are valid; throws on one that is not. */
export function updateSettings(patch: Partial<Settings>): Settings {
  const next = { ...getSettings() }
  if (patch.clientId !== undefined) {
    const key = String(patch.clientId).trim()
    if (key.startsWith('t3k_cs_')) {
      throw new AppError('invalid', 'That is a secret key. Use the publishable key (it starts with t3k_pub_).')
    }
    if (key !== '' && !isPublishableKey(key)) {
      throw new AppError('invalid', 'A TONE3000 publishable key starts with t3k_pub_.')
    }
    next.clientId = key
  }
  if (patch.outputDir !== undefined) {
    if (typeof patch.outputDir !== 'string' || !patch.outputDir) throw new AppError('invalid', 'No folder given.')
    next.outputDir = patch.outputDir
  }
  if (patch.language !== undefined) {
    if (!LANGUAGES.includes(patch.language)) throw new AppError('invalid', 'Unknown language.')
    next.language = patch.language
  }
  if (patch.theme !== undefined) {
    if (!THEMES.includes(patch.theme)) throw new AppError('invalid', 'Unknown theme.')
    next.theme = patch.theme
  }
  if (patch.includeLevel !== undefined) next.includeLevel = Boolean(patch.includeLevel)
  if (patch.includeLoudness !== undefined) next.includeLoudness = Boolean(patch.includeLoudness)
  if (patch.sendAfterConvert !== undefined) next.sendAfterConvert = Boolean(patch.sendAfterConvert)
  if (patch.pointBlock !== undefined) next.pointBlock = Boolean(patch.pointBlock)
  if (patch.aiProvider !== undefined) {
    if (!isAiProvider(patch.aiProvider)) throw new AppError('invalid', 'Unknown AI provider.')
    next.aiProvider = patch.aiProvider
  }
  if (patch.aiModels !== undefined) {
    const models = { ...next.aiModels }
    for (const p of AI_PROVIDERS) {
      const m = (patch.aiModels as Partial<Record<AiProvider, unknown>>)?.[p]
      if (m === undefined) continue
      const name = String(m).trim()
      if (name !== '' && !isModelName(name)) throw new AppError('invalid', 'Not a model name.')
      models[p] = name
    }
    next.aiModels = models
  }
  if (patch.aiBaseUrl !== undefined) next.aiBaseUrl = normalizeBaseUrl(String(patch.aiBaseUrl))
  cached = next
  writeJson(file(), next)
  return next
}
