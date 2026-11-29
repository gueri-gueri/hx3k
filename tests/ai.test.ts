import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AskRequest } from '../src/main/ai/providers'

// The AI providers against a fake network: what each is sent, with which key
// and where, and how its answer and its citations are read.

const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>()

vi.mock('electron', () => ({
  app: { isPackaged: false, getPath: () => '/nowhere' },
  net: { fetch: (url: string, init?: RequestInit) => fetchMock(url, init) },
}))

const { ask, httpError } = await import('../src/main/ai/providers')
const { AppError } = await import('../src/main/errors')

const json = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const sent = (call = 0): { url: string; headers: Record<string, string>; body: Record<string, unknown>; init: RequestInit } => {
  const [url, init] = fetchMock.mock.calls[call]
  return { url, headers: init?.headers as Record<string, string>, body: JSON.parse(String(init?.body)), init: init as RequestInit }
}

function request(over: Partial<AskRequest> = {}): AskRequest {
  return {
    provider: 'anthropic',
    model: 'claude-opus-5-5',
    key: 'sk-ant-test-key',
    baseUrl: '',
    system: 'the instructions',
    prompt: 'Artist: X',
    signal: new AbortController().signal,
    ...over,
  }
}

beforeEach(() => fetchMock.mockReset())

describe('Anthropic', () => {
  it('asks the Messages API with web search, the key in its own header and no redirect followed', async () => {
    fetchMock.mockResolvedValueOnce(json({ content: [{ type: 'text', text: '{}' }], stop_reason: 'end_turn' }))
    await ask(request())
    const { url, headers, body, init } = sent()
    expect(url).toBe('https://api.anthropic.com/v1/messages')
    expect(headers).toMatchObject({ 'x-api-key': 'sk-ant-test-key', 'anthropic-version': '2026-10-21' })
    expect(init.redirect).toBe('error')
    expect(body).toMatchObject({
      model: 'claude-opus-5-5',
      system: 'the instructions',
      messages: [{ role: 'user', content: 'Artist: X' }],
      tools: [{ type: 'web_search_20260209', name: 'web_search' }],
      output_config: { effort: 'medium' },
      fallbacks: 'default',
    })
    expect(headers['anthropic-beta']).toBe('server-side-fallback-2026-07-01')
  })

  it('gives older models the tools they take, and no fallback', async () => {
    fetchMock.mockResolvedValueOnce(json({ content: [], stop_reason: 'end_turn' }))
    await ask(request({ model: 'claude-haiku-4-5' }))
    const { headers, body } = sent()
    expect(body.tools).toEqual([{ type: 'web_search_20250305', name: 'web_search', max_uses: 8 }])
    expect(body).not.toHaveProperty('output_config')
    expect(body).not.toHaveProperty('fallbacks')
    expect(headers).not.toHaveProperty('anthropic-beta')
  })

  it('joins the text blocks as they come and keeps the pages they cite', async () => {
    fetchMock.mockResolvedValueOnce(
      json({
        stop_reason: 'end_turn',
        content: [
          { type: 'server_tool_use', name: 'web_search', input: { query: 'x' } },
          { type: 'web_search_tool_result', content: [] },
          { type: 'text', text: '{"items": [{"name": "Hiwatt', citations: null },
          { type: 'text', text: ' DR103"}]}', citations: [{ type: 'web_search_result_location', url: 'https://a.com/x', title: 'A' }] },
        ],
      }),
    )
    const answer = await ask(request())
    expect(answer).toEqual({ text: '{"items": [{"name": "Hiwatt DR103"}]}', citations: [{ url: 'https://a.com/x', title: 'A' }], searched: true })
  })

  it('resumes a paused turn with the whole of it, and no new user message', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ stop_reason: 'pause_turn', content: [{ type: 'server_tool_use', name: 'web_search' }] }))
      .mockResolvedValueOnce(json({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'done' }] }))
    const answer = await ask(request())
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(sent(1).body.messages).toEqual([
      { role: 'user', content: 'Artist: X' },
      { role: 'assistant', content: [{ type: 'server_tool_use', name: 'web_search' }] },
    ])
    expect(answer.text).toBe('done')
  })

  it('stops at a refusal', async () => {
    fetchMock.mockResolvedValueOnce(json({ stop_reason: 'refusal', content: [] }))
    await expect(ask(request())).rejects.toMatchObject({ code: 'ai_refused' })
  })
})

describe('OpenAI', () => {
  it('asks the Responses API with web search, stores nothing, and reads url citations', async () => {
    fetchMock.mockResolvedValueOnce(
      json({
        status: 'completed',
        output: [
          { type: 'web_search_call', id: 'ws_1' },
          { type: 'message', content: [{ type: 'output_text', text: '{"items": []}', annotations: [{ type: 'url_citation', url: 'https://b.com', title: 'B' }] }] },
        ],
      }),
    )
    const answer = await ask(request({ provider: 'openai', model: 'gpt-6.2-sol', key: 'sk-test' }))
    const { url, headers, body } = sent()
    expect(url).toBe('https://api.openai.com/v1/responses')
    expect(headers.Authorization).toBe('Bearer sk-test')
    expect(body).toMatchObject({ model: 'gpt-6.2-sol', instructions: 'the instructions', input: 'Artist: X', tools: [{ type: 'web_search' }], store: false })
    expect(answer).toEqual({ text: '{"items": []}', citations: [{ url: 'https://b.com', title: 'B' }], searched: true })
  })

  it('says when the answer failed', async () => {
    fetchMock.mockResolvedValueOnce(json({ status: 'failed', error: { message: 'boom' }, output: [] }))
    await expect(ask(request({ provider: 'openai' }))).rejects.toMatchObject({ code: 'ai_failed', message: 'boom' })
  })
})

describe('Gemini', () => {
  it('asks the Interactions API with Google Search and reads the model output step', async () => {
    fetchMock.mockResolvedValueOnce(
      json({
        status: 'completed',
        steps: [
          { type: 'google_search_call', arguments: { queries: ['x'] } },
          { type: 'model_output', content: [{ type: 'text', text: '{"items": []}', annotations: [{ type: 'url_citation', url: 'https://c.com', title: 'C' }] }] },
        ],
      }),
    )
    const answer = await ask(request({ provider: 'gemini', model: 'gemini-4-hydrogen', key: 'AIza-test' }))
    const { url, headers, body } = sent()
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/interactions')
    expect(headers['x-goog-api-key']).toBe('AIza-test')
    expect(body).toMatchObject({ model: 'gemini-4-hydrogen', system_instruction: 'the instructions', input: 'Artist: X', tools: [{ type: 'google_search' }] })
    expect(answer).toEqual({ text: '{"items": []}', citations: [{ url: 'https://c.com', title: 'C' }], searched: true })
  })
})

describe('an OpenAI-compatible server', () => {
  it('is asked at its own address, with no key when it takes none, and no search', async () => {
    fetchMock.mockResolvedValueOnce(json({ choices: [{ message: { content: '{"items": []}' } }] }))
    const answer = await ask(request({ provider: 'compatible', model: 'llama3.1', key: null, baseUrl: 'http://localhost:11434/v1' }))
    const { url, headers, body } = sent()
    expect(url).toBe('http://localhost:11434/v1/chat/completions')
    expect(headers).not.toHaveProperty('Authorization')
    expect(body.messages).toEqual([
      { role: 'system', content: 'the instructions' },
      { role: 'user', content: 'Artist: X' },
    ])
    expect(answer).toEqual({ text: '{"items": []}', citations: [], searched: false })
  })

  it('reads the citations of a model that searched (OpenRouter’s :online)', async () => {
    fetchMock.mockResolvedValueOnce(
      json({ choices: [{ message: { content: 'x', annotations: [{ type: 'url_citation', url_citation: { url: 'https://d.com', title: 'D' } }] } }] }),
    )
    const answer = await ask(request({ provider: 'compatible', key: 'sk-or', baseUrl: 'https://openrouter.ai/api/v1' }))
    expect(sent().headers.Authorization).toBe('Bearer sk-or')
    expect(answer).toMatchObject({ citations: [{ url: 'https://d.com', title: 'D' }], searched: true })
  })
})

describe('failures', () => {
  it('tell a refused key, a spent quota and an unknown model apart, in the provider’s words', () => {
    expect(httpError(401, { error: { message: 'invalid x-api-key' } })).toMatchObject({ code: 'ai_key', message: 'invalid x-api-key' })
    expect(httpError(400, { error: { message: 'API key not valid. Please pass a valid API key.' } }).code).toBe('ai_key')
    expect(httpError(429, { error: { message: 'You exceeded your current quota' } }).code).toBe('ai_quota')
    expect(httpError(404, {}).code).toBe('ai_model')
    expect(httpError(400, { error: { message: 'The model `gpt-9` does not exist' } }).code).toBe('ai_model')
    expect(httpError(400, { error: { message: 'Your credit balance is too low' } })).toMatchObject({ code: 'ai_failed', message: 'Your credit balance is too low' })
    expect(httpError(500, null)).toMatchObject({ code: 'ai_failed', message: 'The AI provider answered 500.' })
  })

  it('come back from the network as such', async () => {
    fetchMock.mockResolvedValueOnce(json({ error: { type: 'authentication_error', message: 'bad key' } }, 401))
    await expect(ask(request())).rejects.toMatchObject({ code: 'ai_key' })
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'))
    await expect(ask(request())).rejects.toMatchObject({ code: 'ai_network' })
  })

  it('end with the reason the survey was stopped for', async () => {
    const controller = new AbortController()
    fetchMock.mockImplementationOnce(async () => {
      controller.abort(new AppError('canceled', 'stopped'))
      throw new DOMException('aborted', 'AbortError')
    })
    await expect(ask(request({ signal: controller.signal }))).rejects.toMatchObject({ code: 'canceled' })
  })
})
