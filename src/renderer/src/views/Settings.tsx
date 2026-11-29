import { type FormEvent, type ReactNode, useEffect, useState } from 'react'
import { AI_INFO, AI_PROVIDERS } from '@shared/ai'
import type { AiProvider, Language, Settings, Theme } from '@shared/types'
import { LINKS, call, hx } from '../api'
import { Tone3000Logo } from '../components/Brand'
import { Icon } from '../components/Icon'
import { Avatar, ExternalLink, Toggle } from '../components/ui'
import { SCREEN_TITLE_ID, useApp, useScreenTitle } from '../context'
import { type Key, errorText } from '../i18n'
import { KeyForm } from './Tones'

const THEMES: Theme[] = ['dark', 'light', 'system']

export function SettingsView(): ReactNode {
  const { t, state, applyState, fail, go, pages, notify } = useApp()
  const { settings } = state
  const [editingKey, setEditingKey] = useState(false)
  useScreenTitle(t('settings.title'))

  const update = async (patch: Partial<Settings>): Promise<void> => {
    try {
      applyState(await call(hx.updateSettings(patch)))
    } catch (err) {
      fail(err)
    }
  }

  const chooseFolder = async (): Promise<void> => {
    try {
      applyState(await call(hx.chooseOutputDir()))
    } catch (err) {
      fail(err)
    }
  }

  const signOut = async (): Promise<void> => {
    try {
      pages.clear()
      applyState(await call(hx.signOut()))
    } catch (err) {
      fail(err)
    }
  }

  return (
    <div className="page page-narrow">
      <div className="page-head">
        <h1 id={SCREEN_TITLE_ID}>{t('settings.title')}</h1>
      </div>

      <section className="section">
        <h2>{t('settings.output')}</h2>
        <div className="card">
          <div className="setting">
            <div className="setting-text">
              <strong className="mono selectable path">
                {settings.outputDir}
              </strong>
              <span>{t('settings.output.help')}</span>
            </div>
            <div className="actions">
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => void hx.openOutputDir()}>
                <Icon name="folder" />
                {t('common.openFolder')}
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => void chooseFolder()}>
                {t('settings.choose')}
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <h2>{t('settings.conversion')}</h2>
        <div className="card">
          <div className="setting">
            <div className="setting-text">
              <strong>{t('settings.level')}</strong>
              <span>{t('settings.level.help')}</span>
            </div>
            <Toggle checked={settings.includeLevel} onChange={(v) => void update({ includeLevel: v })} label={t('settings.level')} />
          </div>
          <div className="setting">
            <div className="setting-text">
              <strong>{t('settings.loudness')}</strong>
              <span>{t('settings.loudness.help')}</span>
            </div>
            <Toggle checked={settings.includeLoudness} onChange={(v) => void update({ includeLoudness: v })} label={t('settings.loudness')} />
          </div>
        </div>
      </section>

      <section className="section">
        <h2>{t('settings.device')}</h2>
        <div className="card">
          <div className="setting">
            <div className="setting-text">
              <strong>{t('settings.autoSend')}</strong>
              <span>{t('settings.autoSend.help')}</span>
            </div>
            <Toggle checked={settings.sendAfterConvert} onChange={(v) => void update({ sendAfterConvert: v })} label={t('settings.autoSend')} />
          </div>
          <div className="setting">
            <div className="setting-text">
              <strong>{t('settings.point')}</strong>
              <span>{t('settings.point.help')}</span>
            </div>
            <Toggle checked={settings.pointBlock} onChange={(v) => void update({ pointBlock: v })} label={t('settings.point')} />
          </div>
        </div>
      </section>

      <section className="section">
        <h2>{t('settings.appearance')}</h2>
        <div className="card">
          <div className="setting">
            <div className="setting-text">
              <strong>
                <label htmlFor="language">{t('settings.language')}</label>
              </strong>
            </div>
            <span className="select-wrap">
              <select id="language" className="select" value={settings.language} onChange={(e) => void update({ language: e.target.value as Language })}>
                <option value="system">{t('settings.language.system')}</option>
                <option value="en">English</option>
                <option value="pt-BR">Português (Brasil)</option>
              </select>
            </span>
          </div>
          <div className="setting">
            <div className="setting-text">
              <strong>{t('settings.theme')}</strong>
            </div>
            <div className="segmented" role="group" aria-label={t('settings.theme')}>
              {THEMES.map((theme) => (
                <button key={theme} type="button" aria-pressed={settings.theme === theme} onClick={() => void update({ theme })}>
                  {t(`settings.theme.${theme}` as Key)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <h2>{t('settings.account')}</h2>
        <div className="card">
          <div className="setting">
            <div className="setting-text setting-text-row">
              <Tone3000Logo />
              {state.connected ? (
                <span className="account">
                  {state.user && <Avatar name={state.user.username} src={state.user.avatar_url} size={22} />}
                  {state.user ? t('settings.connectedAs', { user: state.user.username }) : t('settings.connected')}
                </span>
              ) : (
                <span>{t('nav.notConnected')}</span>
              )}
            </div>
            {state.connected ? (
              <button type="button" className="btn btn-outline btn-sm" onClick={() => void signOut()}>
                {t('settings.signOut')}
              </button>
            ) : (
              <button type="button" className="btn btn-primary btn-sm" disabled={!state.hasClientId} onClick={() => go({ name: 'tone3000', start: true })}>
                {t('settings.connect')}
              </button>
            )}
          </div>

          {!state.mock && (
            <div className={editingKey ? 'setting setting-top' : 'setting'}>
              {state.clientIdFromBuild ? (
                <div className="setting-text">
                  <strong>{t('settings.key')}</strong>
                  <span>{t('settings.key.build')}</span>
                </div>
              ) : editingKey || !state.hasClientId ? (
                <div className="setting-form">
                  <KeyForm
                    onSaved={() => {
                      setEditingKey(false)
                      pages.clear()
                      notify('ok', t('setup.save'))
                    }}
                  />
                  <span className="muted small">
                    {t('setup.secret')} {state.connected && t('settings.key.changeNote')}
                  </span>
                </div>
              ) : (
                <>
                  <div className="setting-text">
                    <strong>{t('settings.key')}</strong>
                    <span className="mono">{`${settings.clientId.slice(0, 12)}…`}</span>
                  </div>
                  <button type="button" className="btn btn-quiet btn-sm" onClick={() => setEditingKey(true)}>
                    {t('settings.key.change')}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </section>

      <AiSettings />

      <section className="section">
        <h2>{t('settings.about')}</h2>
        <div className="card about">
          <strong className="about-title">HX3K · {t('settings.version', { v: state.version })}</strong>
          <p>{t('settings.about.text')}</p>
          <p>{t('settings.about.creators')}</p>
          <p>
            {t('settings.about.license')} <ExternalLink href={LINKS.gpl}>GPL-3.0-or-later</ExternalLink>
          </p>
          <p className="actions actions-loose">
            <ExternalLink href={LINKS.tone3000}>TONE3000</ExternalLink>
            <ExternalLink href={LINKS.hxtra}>HXtra</ExternalLink>
            <ExternalLink href={LINKS.nam}>Neural Amp Modeler</ExternalLink>
            <ExternalLink href={LINKS.apiTerms}>TONE3000 API Terms</ExternalLink>
          </p>
          <small>{t('settings.about.marks')}</small>
        </div>
      </section>
    </div>
  )
}

// ─── The AI that surveys rigs ───────────────────────────────────────────────

/** The provider, the user's key for it (never shown back), the model and, for a compatible server, its address. */
function AiSettings(): ReactNode {
  const { t, state, applyState, fail, notify } = useApp()
  const { aiProvider: provider, aiModels, aiBaseUrl } = state.settings
  const info = AI_INFO[provider]
  const hint = state.aiKeys[provider]
  const [editingKey, setEditingKey] = useState(false)

  /** Saves a change; the error to show beside the field, or null. */
  const save = async (patch: Partial<Settings>): Promise<string | null> => {
    try {
      applyState(await call(hx.updateSettings(patch)))
      return null
    } catch (err) {
      return errorText(err, t)
    }
  }

  const removeKey = async (): Promise<void> => {
    try {
      applyState(await call(hx.aiClearKey(provider)))
      notify('ok', t('settings.ai.key.removed'))
    } catch (err) {
      fail(err)
    }
  }

  const showForm = editingKey || !hint

  return (
    <section className="section">
      <h2>{t('settings.ai')}</h2>
      <div className="card">
        <div className="setting">
          <div className="setting-text">
            <strong>
              <label htmlFor="ai-provider">{t('settings.ai.provider')}</label>
            </strong>
            <span>{t(`settings.ai.provider.${provider}.help` as Key)}</span>
          </div>
          <span className="select-wrap">
            <select
              id="ai-provider"
              className="select"
              value={provider}
              onChange={(e) => {
                setEditingKey(false)
                void save({ aiProvider: e.target.value as AiProvider }).then((error) => error && notify('error', error))
              }}
            >
              {AI_PROVIDERS.map((p) => (
                <option key={p} value={p}>
                  {p === 'compatible' ? t('settings.ai.compatible') : AI_INFO[p].name}
                </option>
              ))}
            </select>
          </span>
        </div>

        {provider === 'compatible' && (
          <TextSetting
            key="ai-base-url"
            id="ai-base-url"
            label={t('settings.ai.baseUrl')}
            help={t('settings.ai.baseUrl.help')}
            value={aiBaseUrl}
            placeholder="https://openrouter.ai/api/v1"
            onSave={(v) => save({ aiBaseUrl: v })}
          />
        )}

        <div className={showForm ? 'setting setting-top' : 'setting'}>
          {showForm ? (
            <AiKeyForm key={provider} provider={provider} onDone={() => setEditingKey(false)} canCancel={hint !== null} />
          ) : (
            <>
              <div className="setting-text">
                <strong>{t('settings.ai.key')}</strong>
                <span className="mono">{hint}</span>
              </div>
              <div className="actions">
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => setEditingKey(true)}>
                  {t('settings.key.change')}
                </button>
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => void removeKey()}>
                  {t('settings.ai.key.remove')}
                </button>
              </div>
            </>
          )}
        </div>

        <TextSetting
          // Each provider has its own model: switching shows the other one.
          key={`ai-model:${provider}`}
          id="ai-model"
          label={t('settings.ai.model')}
          help={info.defaultModel ? t('settings.ai.model.help', { model: info.defaultModel }) : t('settings.ai.model.helpCompatible')}
          value={aiModels[provider]}
          placeholder={info.defaultModel || 'openai/gpt-oss-120b:online'}
          mono
          onSave={(v) => save({ aiModels: { ...aiModels, [provider]: v } })}
        />
      </div>
      <p className="muted small">
        {t('settings.ai.privacy')} {!state.aiKeysKept && t('settings.ai.notKept')}
      </p>
    </section>
  )
}

function AiKeyForm({ provider, onDone, canCancel }: { provider: AiProvider; onDone(): void; canCancel: boolean }): ReactNode {
  const { t, applyState, notify } = useApp()
  const info = AI_INFO[provider]
  const [key, setKey] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      applyState(await call(hx.aiSetKey(provider, key.trim())))
      setKey('')
      notify('ok', t('settings.ai.key.saved'))
      onDone()
    } catch (err) {
      setError(errorText(err, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="setting-form" onSubmit={(e) => void submit(e)}>
      <div className="field">
        <label htmlFor="ai-key">{provider === 'compatible' ? t('settings.ai.key.optional') : t('settings.ai.key')}</label>
        <div className="input-row">
          <input
            id="ai-key"
            type="password"
            className="input mono"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder={info.keyHint}
            spellCheck={false}
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'ai-key-error' : undefined}
          />
          <button type="submit" className="btn btn-outline" disabled={busy || key.trim() === ''}>
            {t('settings.ai.key.save')}
          </button>
          {canCancel && (
            <button type="button" className="btn btn-quiet" onClick={onDone}>
              {t('common.cancel')}
            </button>
          )}
        </div>
        {error && (
          <p id="ai-key-error" className="field-error" role="alert">
            {error}
          </p>
        )}
      </div>
      {info.keysUrl && (
        <span className="small">
          <ExternalLink href={info.keysUrl}>{t('settings.ai.key.get', { name: info.name })}</ExternalLink>
        </span>
      )}
    </form>
  )
}

/** A text setting saved when the field is left or Enter is pressed. */
function TextSetting({
  id,
  label,
  help,
  value,
  placeholder,
  mono,
  onSave,
}: {
  id: string
  label: string
  help: string
  value: string
  placeholder: string
  mono?: boolean
  onSave(value: string): Promise<string | null>
}): ReactNode {
  const [text, setText] = useState(value)
  const [error, setError] = useState('')
  // Saved, the value may come back tidied (a trailing slash dropped): the field shows it so.
  useEffect(() => setText(value), [value])

  const commit = async (): Promise<void> => {
    if (text.trim() === value) {
      setError('')
      return
    }
    setError((await onSave(text.trim())) ?? '')
  }

  return (
    <div className="setting setting-top">
      <div className="setting-text">
        <strong>
          <label htmlFor={id}>{label}</label>
        </strong>
        <span>{help}</span>
      </div>
      <div className="setting-field">
        <input
          id={id}
          className={mono ? 'input mono' : 'input'}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => void commit()}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            void commit()
          }}
          placeholder={placeholder}
          spellCheck={false}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        {error && (
          <p id={`${id}-error`} className="field-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
