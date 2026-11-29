import { type FormEvent, type ReactNode, type RefObject, useEffect, useRef, useState } from 'react'
import { AI_INFO, aiLabel, aiModel, aiReady } from '@shared/ai'
import { CAPTURE_GEARS } from '@shared/rig'
import type { Rig, RigItem } from '@shared/types'
import { HxError, call, hx } from '../api'
import { T3KMark } from '../components/Brand'
import { Icon } from '../components/Icon'
import { ExternalLink, Notice, Spinner } from '../components/ui'
import { SCREEN_TITLE_ID, useApp, useScreenTitle } from '../context'
import { type Key, errorText } from '../i18n'

const rigTitle = (rig: Rig): string => (rig.song ? `${rig.artist} — ${rig.song}` : rig.artist)

/**
 * Copying a rig: an AI the user picked (with their own key) looks up the gear
 * of an artist's tone, and each amp and drive opens TONE3000's catalog locked
 * to that gear, with the words to search for copied. The search itself is
 * TONE3000's own: the app may not search its API.
 */
export function RigView({ id }: { id?: string }): ReactNode {
  const { t, state, lang, go, notify, fail, announce } = useApp()
  useScreenTitle(t('rig.title'))
  const [rigs, setRigs] = useState<Rig[] | null>(null)
  const [artist, setArtist] = useState('')
  const [song, setSong] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)

  const { aiProvider: provider, aiModels, aiBaseUrl } = state.settings
  const ready = state.mock || aiReady(provider, aiModels, aiBaseUrl, state.aiKeys[provider] !== null)
  const shown = rigs?.find((r) => r.id === id) ?? null

  useEffect(() => {
    call(hx.rigs())
      .then(setRigs)
      .catch((err: unknown) => {
        setRigs([])
        fail(err)
      })
  }, [fail])

  // Leaving the screen stops a survey still running: its answer would have nowhere to go.
  const running = useRef(false)
  running.current = busy
  useEffect(
    () => () => {
      if (running.current) void hx.rigCancel()
    },
    [],
  )

  const survey = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    if (busy || !artist.trim()) return
    setBusy(true)
    setError('')
    try {
      const rig = await call(hx.rigSurvey({ artist, song, lang }))
      setRigs(await call(hx.rigs()))
      go({ name: 'rig', id: rig.id })
      announce(t('rig.done', { n: rig.items.length }))
      requestAnimationFrame(() => heading.current?.focus())
    } catch (err) {
      if (err instanceof HxError && err.code === 'canceled') return
      setError(errorText(err, t))
    } finally {
      setBusy(false)
    }
  }

  const find = async (item: RigItem): Promise<void> => {
    const gears = CAPTURE_GEARS[item.role]
    if (!item.search || !gears) return
    let copied = false
    try {
      await navigator.clipboard.writeText(item.search)
      copied = true
    } catch {
      /* the menu still shows the words while TONE3000 is open */
    }
    notify('ok', t(copied ? 'rig.copied' : 'rig.searchFor', { term: item.search }))
    go({ name: 'tone3000', gears, search: item.search })
  }

  const remove = async (rig: Rig): Promise<void> => {
    try {
      setRigs(await call(hx.rigRemove(rig.id)))
      if (rig.id === id) go({ name: 'rig' })
    } catch (err) {
      fail(err)
    }
  }

  const who = state.mock ? null : aiLabel(provider, aiModel(provider, aiModels), aiBaseUrl)
  const date = new Intl.DateTimeFormat(lang, { dateStyle: 'medium' })

  return (
    <div className="page page-narrow">
      <div className="page-head">
        <div>
          <h1 id={SCREEN_TITLE_ID}>{t('rig.title')}</h1>
          <p>{t('rig.lead')}</p>
        </div>
      </div>

      {ready ? (
        <form className="card rig-form" onSubmit={(e) => void survey(e)} aria-busy={busy}>
          <div className="rig-fields">
            <div className="field">
              <label htmlFor="rig-artist">{t('rig.artist')}</label>
              <input
                id="rig-artist"
                className="input"
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                placeholder="David Gilmour"
                maxLength={120}
                autoComplete="off"
                spellCheck={false}
                disabled={busy}
              />
            </div>
            <div className="field">
              <label htmlFor="rig-song">{t('rig.song')}</label>
              <input
                id="rig-song"
                className="input"
                value={song}
                onChange={(e) => setSong(e.target.value)}
                placeholder="Time"
                maxLength={160}
                autoComplete="off"
                spellCheck={false}
                disabled={busy}
              />
            </div>
          </div>
          <div className="rig-form-foot">
            <p className="muted small">
              {who ? (
                <>
                  {t('rig.by', { who })} {t(AI_INFO[provider].web ? 'rig.web' : 'rig.noWeb')}{' '}
                  <button type="button" className="link" onClick={() => go({ name: 'settings' })}>
                    {t('rig.change')}
                  </button>
                </>
              ) : (
                t('rig.sample')
              )}
            </p>
            <div className="actions">
              {busy && (
                <button type="button" className="btn btn-quiet" onClick={() => void hx.rigCancel()}>
                  {t('common.cancel')}
                </button>
              )}
              <button type="submit" className="btn btn-primary" disabled={busy || !artist.trim()}>
                {busy && <Spinner />}
                {busy ? t('rig.surveying') : t('rig.survey')}
              </button>
            </div>
          </div>
          {busy && (
            <p className="muted small" role="status">
              {t('rig.wait')}
            </p>
          )}
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
        </form>
      ) : (
        <div className="empty">
          <h2 className="empty-title">{t('rig.setup.title')}</h2>
          <p>{t('rig.setup.text')}</p>
          <div className="actions">
            <button type="button" className="btn btn-primary" onClick={() => go({ name: 'settings' })}>
              {t('rig.setup.button')}
            </button>
          </div>
        </div>
      )}

      {shown && <RigResult rig={shown} heading={heading} onFind={(item) => void find(item)} />}

      {rigs && rigs.length > 0 && (
        <section className="section">
          <h2>{t('rig.recent')}</h2>
          <div className="rows">
            {rigs.map((r) => (
              <div className="row" key={r.id}>
                <div className="row-main">
                  <button type="button" className="row-link" aria-current={r.id === id ? 'true' : undefined} onClick={() => go({ name: 'rig', id: r.id })}>
                    {rigTitle(r)}
                  </button>
                  <div className="row-sub">
                    {date.format(new Date(r.createdAt))} · {r.by}
                  </div>
                </div>
                <button type="button" className="btn btn-quiet btn-sm" aria-label={t('rig.remove', { name: rigTitle(r) })} title={t('rig.remove', { name: rigTitle(r) })} onClick={() => void remove(r)}>
                  <Icon name="trash" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function RigResult({ rig, heading, onFind }: { rig: Rig; heading: RefObject<HTMLHeadingElement | null>; onFind(item: RigItem): void }): ReactNode {
  const { t } = useApp()
  return (
    <section className="section rig-result" aria-labelledby="rig-result-title">
      <div className="stack-sm">
        <h2 id="rig-result-title" className="rig-title selectable" ref={heading} tabIndex={-1}>
          {rigTitle(rig)}
        </h2>
        {rig.context && <p className="muted selectable">{rig.context}</p>}
        {rig.summary && <p className="selectable">{rig.summary}</p>}
      </div>

      {!rig.searched && <Notice>{t('rig.unsearched')}</Notice>}

      {rig.items.length === 0 ? (
        <p className="muted">{t('rig.empty')}</p>
      ) : (
        // In the order of the signal chain, as the answer gives it.
        <ol className="rows rig-chain">
          {rig.items.map((item, i) => (
            <li className="row" key={`${item.role}:${item.name}:${i}`}>
              <div className="row-main">
                <div className="chips">
                  <span className="chip">{t(`role.${item.role}` as Key)}</span>
                  <span className={item.certainty === 'documented' ? 'chip chip-ready' : 'chip chip-line chip-off'} title={t(`rig.${item.certainty}.title` as Key)}>
                    {item.certainty === 'documented' && <span className="dot" />}
                    {t(`rig.${item.certainty}` as Key)}
                  </span>
                </div>
                <div className="row-title selectable">{item.name}</div>
                {item.notes && <div className="row-sub selectable">{item.notes}</div>}
                {item.settings && (
                  <div className="row-sub selectable">
                    <strong>{t('rig.settings')}</strong> {item.settings}
                  </div>
                )}
                {item.helix && (
                  <div className="row-sub selectable">
                    <strong>{t('rig.helix')}</strong> {item.helix}
                  </div>
                )}
              </div>
              {item.search && CAPTURE_GEARS[item.role] && (
                <button type="button" className="btn btn-outline btn-sm" title={t('rig.find.title', { term: item.search })} onClick={() => onFind(item)}>
                  <T3KMark decorative />
                  {t('rig.find')}
                </button>
              )}
            </li>
          ))}
        </ol>
      )}

      <Notice>{t('rig.tip')}</Notice>

      {rig.sources.length > 0 && (
        <div className="stack-sm">
          <h3 className="label">{t('rig.sources')}</h3>
          <ul className="rig-sources">
            {rig.sources.map((s) => (
              <li key={s.url}>
                <ExternalLink href={s.url}>{s.title}</ExternalLink> <span className="muted small">{new URL(s.url).hostname.replace(/^www\./, '')}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="muted small">{t('rig.caveat', { by: rig.by })}</p>
    </section>
  )
}
