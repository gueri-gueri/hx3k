import { type DragEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import type { ConversionRecord, DeviceSlot, DeviceState } from '@shared/types'
import { HxError, call, hx } from '../api'
import { T3KMark } from '../components/Brand'
import { Icon } from '../components/Icon'
import { Avatar, Notice, Spinner, ToneImage } from '../components/ui'
import { SCREEN_TITLE_ID, useApp, useScreenTitle } from '../context'
import { type Key, errorText } from '../i18n'
import { licenseLabel } from '../labels'

const SLOTS = 128
const FILTERS = ['all', 'nam', 'ir', 'free'] as const
type Filter = (typeof FILTERS)[number]

/** The User IR slots of the HX Stomp: what each holds, and loading captures into them. */
export function DeviceView(): ReactNode {
  const { t, library } = useApp()
  useScreenTitle(t('dev.title'))
  const [device, setDevice] = useState<DeviceState | null>(null)
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  /** The slot whose button is at work: the unit does one thing at a time. */
  const [busy, setBusy] = useState<number | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState<{ slot: number; panel: 'load' | 'play' } | null>(null)
  const tRef = useRef(t)
  tRef.current = t

  // Each reading replaces the one before it; leaving the screen ends it.
  const reads = useRef(0)
  const read = useCallback(async () => {
    const mine = ++reads.current
    const current = (): boolean => reads.current === mine
    setReading(true)
    setError('')
    try {
      let state = await call(hx.readDevice())
      if (current()) setDevice(state)
      // The list is on screen; what the unknown slots hold follows, a few at a time.
      for (let left = unread(state); left > 0 && current(); ) {
        state = await call(hx.inspectDevice())
        if (current()) setDevice(state)
        const now = unread(state)
        if (now >= left) break
        left = now
      }
    } catch (err) {
      if (current()) setError(errorText(err, tRef.current))
    } finally {
      if (current()) setReading(false)
    }
  }, [])
  useEffect(() => {
    void read()
    return () => {
      reads.current++
    }
  }, [read])

  const taken = new Map(device?.slots.map((s) => [s.slot, s]))
  const words = search.trim().toLowerCase()
  const count = (kind: DeviceSlot['kind']): number => device?.slots.filter((s) => s.kind === kind).length ?? 0
  const shown = Array.from({ length: SLOTS }, (_, i) => i + 1).filter((slot) => {
    const held = taken.get(slot)
    if (filter === 'free' ? held : filter !== 'all' && held?.kind !== filter) return false
    if (!words) return true
    const record = library.find((r) => r.id === held?.recordId)
    return [held?.name, record?.tone?.title, record?.tone?.creator.username].some((x) => x?.toLowerCase().includes(words))
  })

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 id={SCREEN_TITLE_ID}>{t('dev.title')}</h1>
          <p>{t('dev.lead')}</p>
        </div>
        <div className="actions">
          <button type="button" className="btn btn-outline" disabled={reading || busy !== null} onClick={() => void read()}>
            {reading ? <Spinner /> : <Icon name="refresh" />}
            {t('common.refresh')}
          </button>
        </div>
      </div>

      {error && (
        <Notice kind="error">
          {error}{' '}
          <button type="button" className="link" onClick={() => void read()}>
            {t('common.retry')}
          </button>
        </Notice>
      )}

      {!device && reading && (
        <div className="empty">
          <Spinner label={t('dev.reading')} />
          <p>{t('dev.reading')}</p>
        </div>
      )}

      {device && (
        <>
          <div className="slot-tools">
            <div className="segmented" role="group" aria-label={t('dev.filter')}>
              {FILTERS.map((f) => (
                <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                  {t(`dev.filter.${f}` as Key)}
                </button>
              ))}
            </div>
            <input
              type="search"
              className="input"
              value={search}
              placeholder={t('dev.search')}
              aria-label={t('dev.search')}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="chips">
            <span className="chip">{t('dev.count', { nam: count('nam'), ir: count('ir'), free: SLOTS - device.slots.length })}</span>
            {device.preset !== null && <span className="chip chip-line">{t('dev.preset', { name: device.preset })}</span>}
          </div>
          {shown.length === 0 ? (
            <div className="empty">
              <p>{t('dev.none')}</p>
            </div>
          ) : (
            <div className="rows">
              {shown.map((slot) => (
                <SlotRow
                  key={slot}
                  slot={slot}
                  held={taken.get(slot)}
                  device={device}
                  panel={open?.slot === slot ? open.panel : null}
                  setPanel={(panel) => setOpen(panel && { slot, panel })}
                  working={busy === slot}
                  disabled={busy !== null}
                  setWorking={(on) => setBusy(on ? slot : null)}
                  onDevice={setDevice}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

const unread = (state: DeviceState): number => state.slots.filter((s) => s.kind === 'unread').length

interface RowProps {
  slot: number
  /** What the slot holds; undefined when it is free. */
  held: DeviceSlot | undefined
  device: DeviceState
  panel: 'load' | 'play' | null
  setPanel(panel: 'load' | 'play' | null): void
  working: boolean
  disabled: boolean
  setWorking(on: boolean): void
  onDevice(state: DeviceState): void
}

function SlotRow({ slot, held, device, panel, setPanel, working, disabled, setWorking, onDevice }: RowProps): ReactNode {
  const { t, library, reloadLibrary, notify, fail } = useApp()
  const [over, setOver] = useState(false)
  const [pick, setPick] = useState('')
  /** The unit holds something here that the app cannot copy: asked about once more. */
  const [noUndo, setNoUndo] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const loadButton = useRef<HTMLButtonElement>(null)
  const playButton = useRef<HTMLButtonElement>(null)
  const select = useRef<HTMLSelectElement>(null)
  const firstBlock = useRef<HTMLButtonElement>(null)

  // The panel takes the keyboard when it opens, and gives it back to its button.
  const was = useRef<RowProps['panel']>(null)
  useEffect(() => {
    if (panel === 'load') select.current?.focus()
    else if (panel === 'play') firstBlock.current?.focus()
    else if (was.current && (document.activeElement === document.body || document.activeElement === null)) {
      ;(was.current === 'play' ? playButton : loadButton).current?.focus()
    }
    if (panel !== 'load') {
      setPick('')
      setNoUndo(false)
    }
    was.current = panel
  }, [panel])

  const record = held?.recordId ? library.find((r) => r.id === held.recordId) : undefined
  const tone = record?.tone
  const name = tone?.title ?? held?.name ?? ''
  const undo = device.undo.find((u) => u.slot === slot)
  const playing = device.blocks.some((b) => b.slot === slot)
  const at = t('dev.slot', { slot })

  const run = async (work: () => Promise<void>): Promise<void> => {
    setWorking(true)
    try {
      await work()
    } catch (err) {
      fail(err)
    } finally {
      setWorking(false)
    }
  }

  const load = (recordId: string): Promise<void> =>
    run(async () => {
      try {
        const done = await call(hx.loadSlot({ recordId, slot, expected: held?.hash ?? null, withoutUndo: noUndo }))
        onDevice(done.state)
        setPanel(null)
        notify('ok', `${t('dev.loaded', { slot })} ${done.block ? t(`send.block.${done.block}` as Key, { slot }) : ''}`.trim())
        await reloadLibrary()
      } catch (err) {
        if (!(err instanceof HxError && err.code === 'device_no_undo')) throw err
        setNoUndo(true)
      }
    })

  /** Converts a .nam of the user's; it goes into a free slot at once, and a taken one still asks. */
  const take = async (files: FileList | null): Promise<void> => {
    const nam = files?.[0]
    if (!nam || disabled) return
    let converted: ConversionRecord | null = null
    await run(async () => {
      const [outcome] = await call(hx.convertLocal([{ name: nam.name, text: await nam.text() }]))
      if (!outcome.ok) throw new HxError('not_convertible', outcome.message)
      converted = outcome.record
      await reloadLibrary()
    })
    if (!converted) return
    const { id } = converted as ConversionRecord
    if (!held) return load(id)
    setPanel('load')
    setPick(id)
    setNoUndo(false)
  }

  const play = (place?: number): Promise<void> =>
    run(async () => {
      if (!held) return
      const done = await call(hx.playSlot({ slot, expected: held.hash, place }))
      onDevice(done.state)
      if (done.block === 'several') {
        setPanel('play')
        return
      }
      setPanel(null)
      if (done.block === 'none') notify('error', t('send.block.none', { slot }))
      else notify('ok', t(done.block === 'set' ? 'dev.play.set' : 'send.block.already', { slot }))
    })

  const putBack = (): Promise<void> =>
    run(async () => {
      onDevice(await call(hx.undoLoad(slot)))
      notify('ok', t('dev.undone', { name: undo?.name ?? '', slot }))
      await reloadLibrary()
      loadButton.current?.focus()
    })

  const captures = library.filter((r) => !r.missing)

  return (
    <div
      className="row"
      data-over={over}
      onDragOver={(e: DragEvent) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e: DragEvent) => {
        e.preventDefault()
        setOver(false)
        void take(e.dataTransfer.files)
      }}
    >
      <span className="slot-number mono" role="img" aria-label={at}>
        {slot}
      </span>
      {held?.kind === 'nam' && (
        <div className="thumb">
          <ToneImage className="thumb-image" src={tone?.image} />
          {tone && (
            <span className="thumb-mark">
              <T3KMark />
            </span>
          )}
        </div>
      )}
      <div className="row-main">
        {held ? <div className="row-title selectable">{name}</div> : <div className="muted">{t('dev.free')}</div>}
        {held && tone && <div className="row-sub selectable">{held.name}</div>}
        {held && (
          <div className="chips">
            <span className={held.kind === 'nam' ? 'chip chip-ready' : 'chip chip-line'}>{t(`dev.kind.${held.kind}` as Key)}</span>
            {playing && <span className="chip">{t('dev.playing')}</span>}
            {tone && (
              <>
                <span className="chip chip-line">
                  <Avatar name={tone.creator.username} src={tone.creator.avatarUrl} size={14} />@{tone.creator.username}
                </span>
                <span className="chip chip-line">
                  {t('tone.license')}: {licenseLabel(tone.license)}
                </span>
              </>
            )}
          </div>
        )}
      </div>

      <div className="actions actions-end">
        {working && <Spinner label={t('common.loading')} />}
        {undo && (
          <button type="button" className="btn btn-quiet btn-sm" disabled={disabled} title={t('dev.undo.title', undo)} aria-label={`${t('dev.undo')}: ${at}`} onClick={() => void putBack()}>
            {t('dev.undo')}
          </button>
        )}
        {held?.kind === 'nam' && (
          <button
            ref={playButton}
            type="button"
            className="btn btn-accent btn-sm"
            disabled={disabled}
            aria-label={`${t('dev.play')}: ${at}`}
            onClick={() => (device.blocks.length > 1 ? setPanel('play') : void play())}
          >
            {t('dev.play')}
          </button>
        )}
        <button
          ref={loadButton}
          type="button"
          className="btn btn-outline btn-sm"
          disabled={disabled}
          aria-expanded={panel === 'load'}
          aria-label={`${t(held ? 'dev.replace' : 'dev.load')}: ${at}`}
          onClick={() => setPanel(panel === 'load' ? null : 'load')}
        >
          <Icon name="upload" />
          {t(held ? 'dev.replace' : 'dev.load')}
        </button>
      </div>

      {panel === 'play' && (
        <div className="slot-panel">
          <span className="muted">{t('dev.play.which')}</span>
          <div className="actions">
            {device.blocks.map((b, i) => (
              <button key={b.place} ref={i === 0 ? firstBlock : undefined} type="button" className="btn btn-outline btn-sm" disabled={disabled} onClick={() => void play(b.place)}>
                {t('dev.play.block', { path: b.path, position: b.position })}
              </button>
            ))}
            <button type="button" className="btn btn-quiet btn-sm" disabled={disabled} onClick={() => setPanel(null)}>
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}

      {panel === 'load' && (
        <div className="slot-panel">
          <div className="actions">
            <div className="select-wrap">
              <select ref={select} className="select" aria-label={t('dev.pick', { slot })} value={pick} disabled={disabled} onChange={(e) => setPick(e.target.value)}>
                <option value="">{t('dev.pick.none')}</option>
                {captures.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.fileName.replace(/\.wav$/i, '')}
                  </option>
                ))}
              </select>
            </div>
            <button type="button" className="btn btn-outline btn-sm" disabled={disabled} onClick={() => file.current?.click()}>
              <Icon name="file" />
              {t('dev.pick.file')}
            </button>
            <input
              ref={file}
              type="file"
              accept=".nam,application/json"
              hidden
              onChange={(e) => {
                void take(e.target.files)
                e.target.value = ''
              }}
            />
          </div>
          {held && <Notice>{t(held.kind === 'ir' ? 'dev.replace.warnIr' : 'dev.replace.warn', { name: held.name, slot })}</Notice>}
          {held && noUndo && <Notice kind="error">{t('dev.noUndo', { name: held.name })}</Notice>}
          <div className="actions">
            <button type="button" className={noUndo ? 'btn btn-danger btn-sm' : 'btn btn-accent btn-sm'} disabled={disabled || pick === ''} onClick={() => void load(pick)}>
              {t(noUndo ? 'dev.replace.anyway' : held ? 'dev.replace' : 'dev.load')}
            </button>
            <button type="button" className="btn btn-quiet btn-sm" disabled={disabled} onClick={() => setPanel(null)}>
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
