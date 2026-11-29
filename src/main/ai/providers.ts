// One question to the AI provider the user picked, with their own key, and
// the answer's text with the pages it cited.
//
// Plain HTTP through Electron's net module, as for TONE3000: one request shape
// per provider, no SDK for each. Every provider but an OpenAI-compatible server
// is asked to search the web itself:
//   Anthropic   POST /v1/messages        web_search server tool (pause_turn resumed)
//   OpenAI      POST /v1/responses       web_search tool
//   Gemini      POST /v1beta/interactions google_search tool
//   compatible  POST {base}/chat/completions, no tool: OpenRouter's ":online"
//               models search anyway, and their citations are read the same way.
// Keys go only to the provider's own address, or the one the user typed for a
// compatible server, and redirects are refused so no key follows one elsewhere.

import { net } from 'electron'
import type { AiProvider } from '@shared/types'
import { AppError } from '../errors'

export interface AskRequest {
  provider: AiProvider
  model: string
  /** null for a compatible server that takes none. */
  key: string | null
  /** The compatible server's address, without a trailing slash. */
  baseUrl: string
  system: string
  prompt: string
  /** Aborted with an AppError as its reason (canceled, ai_timeout), which ask() throws. */
  signal: AbortSignal
}

export interface Citation {
  url: string
  title?: string
}

export interface AskAnswer {
  text: string
  citations: Citation[]
  /** A web search actually ran. */
  searched: boolean
}

export interface HttpCall {
  url: string
  headers: Record<string, string>
  body: Record<string, unknown>
}

const MAX_TOKENS = 16000
/** A rig is a few kilobytes of JSON; anything near this is not one. */
const MAX_ANSWER_CHARS = 8 * 1024 * 1024
/** Resumptions of a paused Anthropic turn (its server-side loop stops every ten searches or so). */
const MAX_CONTINUATIONS = 4

// ─── HTTP ───────────────────────────────────────────────────────────────────

/** What the provider said went wrong, in its own words: each puts it somewhere else. */
function providerMessage(data: unknown): string {
  const d = data as { error?: { message?: unknown } | string; errors?: { message?: unknown }[]; message?: unknown } | null
  const m = (typeof d?.error === 'object' ? d.error?.message : d?.error) ?? d?.errors?.[0]?.message ?? d?.message ?? ''
  return typeof m === 'string' ? m.replace(/\s+/g, ' ').trim().slice(0, 300) : ''
}

export function httpError(status: number, data: unknown): AppError {
  const message = providerMessage(data) || `The AI provider answered ${status}.`
  if (status === 401 || status === 403) return new AppError('ai_key', message)
  if (status === 429) return new AppError('ai_quota', message)
  if (status === 404) return new AppError('ai_model', message)
  if (status === 400 && /api[ _-]?key/i.test(message)) return new AppError('ai_key', message)
  if (status === 400 && /model/i.test(message) && /not found|does not exist|unknown|invalid|not supported|unsupported/i.test(message)) {
    return new AppError('ai_model', message)
  }
  return new AppError('ai_failed', message)
}

async function post(call: HttpCall, signal: AbortSignal): Promise<unknown> {
  let res: Response
  let text: string
  try {
    res = await net.fetch(call.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...call.headers },
      body: JSON.stringify(call.body),
      signal,
      redirect: 'error',
    })
    text = await res.text()
  } catch {
    if (signal.aborted) throw signal.reason
    throw new AppError('ai_network', 'The AI provider could not be reached.')
  }
  if (text.length > MAX_ANSWER_CHARS) throw new AppError('ai_unreadable', 'The answer is far too large.')
  let data: unknown = null
  try {
    data = JSON.parse(text)
  } catch {
    /* an HTML error page, say */
  }
  if (!res.ok) throw httpError(res.status, data)
  if (!data || typeof data !== 'object') throw new AppError('ai_failed', 'The AI provider sent an answer that could not be read.')
  return data
}

// ─── Anthropic ──────────────────────────────────────────────────────────────

/** Models with the web search tool that filters its own results. */
const DYNAMIC_SEARCH = /^claude-(opus-(5|4-[678])|sonnet-(5|4-6)|fable-5|mythos-5)/
/** Models that take an effort level (it is an error on older ones). */
const EFFORT = /^claude-(opus|sonnet|haiku|fable|mythos)-(5|4-[678])/
/** Models whose policy declines are rerun on another model in the same call. */
const FALLBACK = new Set(['claude-fable-5-2', 'claude-fable-5-1', 'claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5'])

interface AnthropicBlock {
  type: string
  text?: string
  name?: string
  citations?: { type?: string; url?: string; title?: string }[] | null
}

export function anthropicCall(req: AskRequest, messages: unknown[]): HttpCall {
  const fallback = FALLBACK.has(req.model)
  return {
    url: 'https://api.anthropic.com/v1/messages',
    headers: {
      'x-api-key': req.key ?? '',
      'anthropic-version': '2026-10-21',
      ...(fallback ? { 'anthropic-beta': 'server-side-fallback-2026-07-01' } : {}),
    },
    body: {
      model: req.model,
      max_tokens: MAX_TOKENS,
      system: req.system,
      messages,
      tools: [{ type: DYNAMIC_SEARCH.test(req.model) ? 'web_search_20260209' : 'web_search_20250305', name: 'web_search', max_uses: 8 }],
      ...(EFFORT.test(req.model) ? { output_config: { effort: 'medium' } } : {}),
      ...(fallback ? { fallbacks: 'default' } : {}),
    },
  }
}

export function readAnthropic(content: AnthropicBlock[]): AskAnswer {
  const citations: Citation[] = []
  let text = ''
  for (const block of content) {
    if (block.type !== 'text' || typeof block.text !== 'string') continue
    // A cited passage is a text block of its own, even inside a JSON string: joined as they come.
    text += block.text
    for (const c of block.citations ?? []) {
      if (c?.type === 'web_search_result_location' && typeof c.url === 'string') citations.push({ url: c.url, title: c.title })
    }
  }
  const searched = content.some((b) => (b.type === 'server_tool_use' && b.name === 'web_search') || b.type === 'web_search_tool_result')
  return { text, citations, searched }
}

async function askAnthropic(req: AskRequest): Promise<AskAnswer> {
  const user = { role: 'user', content: req.prompt }
  const content: AnthropicBlock[] = []
  for (let turn = 0; turn <= MAX_CONTINUATIONS; turn++) {
    // A paused turn resumes from the whole of it so far, with no new user message.
    const messages = content.length ? [user, { role: 'assistant', content }] : [user]
    const data = (await post(anthropicCall(req, messages), req.signal)) as { content?: AnthropicBlock[]; stop_reason?: string }
    content.push(...(Array.isArray(data.content) ? data.content : []))
    if (data.stop_reason === 'refusal') throw new AppError('ai_refused', 'The model declined to answer.')
    if (data.stop_reason !== 'pause_turn') break
  }
  return readAnthropic(content)
}

// ─── OpenAI ─────────────────────────────────────────────────────────────────

export function openaiCall(req: AskRequest): HttpCall {
  return {
    url: 'https://api.openai.com/v1/responses',
    headers: { Authorization: `Bearer ${req.key ?? ''}` },
    body: {
      model: req.model,
      instructions: req.system,
      input: req.prompt,
      tools: [{ type: 'web_search' }],
      // Nothing of this is kept on OpenAI's side for later.
      store: false,
      max_output_tokens: MAX_TOKENS,
    },
  }
}

interface OpenAiResponse {
  status?: string
  error?: { message?: string } | null
  output?: {
    type: string
    content?: { type: string; text?: string; refusal?: string; annotations?: { type?: string; url?: string; title?: string }[] }[]
  }[]
}

export function readOpenAI(data: OpenAiResponse): AskAnswer {
  if (data.status === 'failed') throw new AppError('ai_failed', data.error?.message ?? 'The answer failed.')
  const output = Array.isArray(data.output) ? data.output : []
  const citations: Citation[] = []
  let text = ''
  let refused = false
  for (const item of output) {
    if (item.type !== 'message') continue
    for (const part of item.content ?? []) {
      if (part.type === 'refusal') refused = true
      if (part.type !== 'output_text' || typeof part.text !== 'string') continue
      text += part.text
      for (const a of part.annotations ?? []) {
        if (a?.type === 'url_citation' && typeof a.url === 'string') citations.push({ url: a.url, title: a.title })
      }
    }
  }
  if (!text && refused) throw new AppError('ai_refused', 'The model declined to answer.')
  return { text, citations, searched: output.some((o) => o.type === 'web_search_call') }
}

// ─── Gemini ─────────────────────────────────────────────────────────────────

export function geminiCall(req: AskRequest): HttpCall {
  return {
    url: 'https://generativelanguage.googleapis.com/v1beta/interactions',
    // The revision the steps below are read in.
    headers: { 'x-goog-api-key': req.key ?? '', 'Api-Revision': '2026-05-20' },
    body: {
      model: req.model,
      system_instruction: req.system,
      input: req.prompt,
      tools: [{ type: 'google_search' }],
      store: false,
      generation_config: { max_output_tokens: MAX_TOKENS },
    },
  }
}

interface GeminiInteraction {
  status?: string
  errors?: { message?: string }[]
  steps?: { type: string; content?: { type: string; text?: string; annotations?: { type?: string; url?: string; title?: string }[] }[] }[]
}

export function readGemini(data: GeminiInteraction): AskAnswer {
  if (data.status === 'failed' || data.status === 'cancelled') {
    throw new AppError('ai_failed', data.errors?.[0]?.message ?? 'The answer failed.')
  }
  const steps = Array.isArray(data.steps) ? data.steps : []
  const citations: Citation[] = []
  let text = ''
  for (const step of steps) {
    if (step.type !== 'model_output') continue
    for (const part of step.content ?? []) {
      if (part.type !== 'text' || typeof part.text !== 'string') continue
      text += part.text
      for (const a of part.annotations ?? []) {
        if (a?.type === 'url_citation' && typeof a.url === 'string') citations.push({ url: a.url, title: a.title })
      }
    }
  }
  return { text, citations, searched: steps.some((s) => s.type === 'google_search_call') }
}

// ─── An OpenAI-compatible server ────────────────────────────────────────────

export function compatibleCall(req: AskRequest): HttpCall {
  return {
    url: `${req.baseUrl}/chat/completions`,
    headers: req.key ? { Authorization: `Bearer ${req.key}` } : {},
    body: {
      model: req.model,
      messages: [
        { role: 'system', content: req.system },
        { role: 'user', content: req.prompt },
      ],
    },
  }
}

interface ChatCompletion {
  choices?: {
    finish_reason?: string
    message?: {
      content?: string | { type?: string; text?: string }[] | null
      annotations?: { type?: string; url_citation?: { url?: string; title?: string } }[]
    }
  }[]
}

export function readCompatible(data: ChatCompletion): AskAnswer {
  const choice = data.choices?.[0]
  const content = choice?.message?.content
  const text = typeof content === 'string' ? content : Array.isArray(content) ? content.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('') : ''
  if (!text && choice?.finish_reason === 'content_filter') throw new AppError('ai_refused', 'The model declined to answer.')
  const citations: Citation[] = []
  for (const a of choice?.message?.annotations ?? []) {
    const c = a?.url_citation
    if (a?.type === 'url_citation' && typeof c?.url === 'string') citations.push({ url: c.url, title: c.title })
  }
  return { text, citations, searched: citations.length > 0 }
}

// ─── Asking ─────────────────────────────────────────────────────────────────

export async function ask(req: AskRequest): Promise<AskAnswer> {
  switch (req.provider) {
    case 'anthropic':
      return askAnthropic(req)
    case 'openai':
      return readOpenAI((await post(openaiCall(req), req.signal)) as OpenAiResponse)
    case 'gemini':
      return readGemini((await post(geminiCall(req), req.signal)) as GeminiInteraction)
    case 'compatible':
      return readCompatible((await post(compatibleCall(req), req.signal)) as ChatCompletion)
  }
}
