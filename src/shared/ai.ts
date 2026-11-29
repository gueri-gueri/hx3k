// The AI providers the rig survey can ask, with the user's own key.

import type { AiProvider } from './types'

export const AI_PROVIDERS: AiProvider[] = ['anthropic', 'openai', 'gemini', 'compatible']

export interface AiProviderInfo {
  /** As the provider names itself. */
  name: string
  /** Asked when Settings names no model; "" when there is none to assume (an OpenAI-compatible server). */
  defaultModel: string
  /** The provider searches the web itself. An OpenAI-compatible server may (OpenRouter's ":online" models do). */
  web: boolean
  /** Where a key is made. */
  keysUrl: string | null
  /** How a key starts, shown in the empty field. */
  keyHint: string
}

export const AI_INFO: Record<AiProvider, AiProviderInfo> = {
  anthropic: {
    name: 'Anthropic (Claude)',
    defaultModel: 'claude-opus-5-5',
    web: true,
    keysUrl: 'https://platform.claude.com/settings/keys',
    keyHint: 'sk-ant-…',
  },
  openai: {
    name: 'OpenAI',
    defaultModel: 'gpt-6.2-sol',
    web: true,
    keysUrl: 'https://platform.openai.com/api-keys',
    keyHint: 'sk-…',
  },
  gemini: {
    name: 'Google Gemini',
    defaultModel: 'gemini-4-hydrogen',
    web: true,
    keysUrl: 'https://aistudio.google.com/apikey',
    keyHint: 'AIza…',
  },
  compatible: {
    name: 'OpenAI-compatible',
    defaultModel: '',
    web: false,
    keysUrl: null,
    keyHint: '',
  },
}

export function isAiProvider(value: unknown): value is AiProvider {
  return AI_PROVIDERS.includes(value as AiProvider)
}

/** The model a survey asks: the one Settings names, else the provider's default. */
export function aiModel(provider: AiProvider, models: Record<AiProvider, string>): string {
  return models[provider] || AI_INFO[provider].defaultModel
}

/** Who answers, as the screen names it: "Anthropic (Claude) · claude-opus-5-5", or the server's host for a compatible one. */
export function aiLabel(provider: AiProvider, model: string, baseUrl: string): string {
  if (provider !== 'compatible') return `${AI_INFO[provider].name} · ${model}`
  let host = baseUrl
  try {
    host = new URL(baseUrl).host
  } catch {
    /* shown as typed */
  }
  return `${host} · ${model}`
}

/**
 * A survey can be asked: a key for the three providers; for an OpenAI-compatible
 * server its address and a model (a local server needs no key).
 */
export function aiReady(provider: AiProvider, models: Record<AiProvider, string>, baseUrl: string, hasKey: boolean): boolean {
  if (provider === 'compatible') return baseUrl !== '' && aiModel(provider, models) !== ''
  return hasKey
}
