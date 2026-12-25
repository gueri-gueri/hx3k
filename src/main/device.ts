// Sending a converted capture to the HX Stomp, over USB: what HX Edit's
// Impulses list does when a .wav is dropped on a slot.
//
// The capture goes where the unit already has it, else back to the slot it was
// sent to before if that slot is still its own, else to the first free slot.
// A slot that holds anything else is never written over. The HX Stomp screen loads
// into the slot the user picks instead, and keeps what was there to put it back.
//
// When Settings asks, the NAM A2 Lite block of the preset on the unit is then
// pointed at that slot, so the capture plays at once.

import { app } from 'electron'
import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import type {
  BlockOutcome,
  ConversionRecord,
  DevicePlace,
  DeviceSlot,
  DeviceState,
  LoadOutcome,
  LoadRequest,
  PlayOutcome,
  PlayRequest,
  SendOutcome,
} from '@shared/types'
import { MOCK } from './config'
import { AppError } from './errors'
import { HxError } from './hx/errors'
import { IMPULSE_SLOTS, type ImpulseEntry, type ImpulseKind, impulseHash, impulseKind, wavSamples } from './hx/impulse'
import type { Timing, UsbPort } from './hx/link'
import { NAM_MODEL_ID, NAM_MODEL_KNOB } from './hx/preset'
import { Stomp } from './hx/stomp'
import { readJson, writeJson } from './jsonFile'
import { findConversion, listConversions, setDevicePlace, slotTaken } from './library'
import { getSettings } from './settings'

type OpenPort = () => UsbPort | Promise<UsbPort>

// libusb is loaded when a capture is first sent: the rest of the app runs without it.
let openPort: OpenPort = async () => (await import('./hx/usb')).openStomp()
let timing: Partial<Timing> = {}

/** For tests: a stand-in for the unit's USB port, and shorter waits. */
export function useDevicePort(open: OpenPort, waits: Partial<Timing> = {}): void {
  openPort = open
  timing = waits
}

export interface Choice {
  /** 0 for slot 1. */
  index: number
  /** The unit already holds these samples there. */
  already: boolean
}

/** The slot a capture goes to, or null when none is free. */
export function chooseSlot(list: ImpulseEntry[], hash: string, earlier?: DevicePlace): Choice | null {
  const same = list.find((i) => i.hash === hash)
  if (same) return { index: same.index, already: true }
  if (earlier) {
    const index = earlier.slot - 1
    const there = list.find((i) => i.index === index)
    // Empty again, or still what this capture was when it was sent: an older conversion of it.
    if (!there || there.hash === earlier.hash) return { index, already: false }
  }
  const taken = new Set(list.map((i) => i.index))
  for (let index = 0; index < IMPULSE_SLOTS; index++) if (!taken.has(index)) return { index, already: false }
  return null
}

function deviceError(err: unknown): AppError {
  if (err instanceof AppError) return err
  if (err instanceof HxError) {
    if (err.code === 'not_found') return new AppError('device_not_found', err.message)
    // Opening fails the same way when HX Edit holds the unit and when Windows gives it to Line 6's driver.
    if (err.code === 'busy') return new AppError(process.platform === 'win32' ? 'device_unsupported' : 'device_busy', err.message)
  }
  return new AppError('device_failed', err instanceof Error ? err.message : String(err))
}

/** What the app asks of a unit: a Stomp, or the made-up one of sample mode. */
export type Unit = Pick<Stomp, 'impulses' | 'impulseData' | 'impulseCopy' | 'storeImpulse' | 'pointNam' | 'blocks' | 'current' | 'close'>

const connect = async (): Promise<Unit> => (MOCK ? (await import('./sampleUnit')).sampleUnit : Stomp.connect(await openPort(), timing))

// One session with the unit at a time: it has one message interface.
let turn: Promise<unknown> = Promise.resolve()

function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const result = turn.then(work, work)
  turn = result.catch(() => undefined)
  return result
}

/** Opens a session for `work` alone, and closes it. */
async function session<T>(work: (unit: Unit) => Promise<T>): Promise<T> {
  let unit: Unit | null = null
  try {
    unit = await connect()
    return await work(unit)
  } catch (err) {
    throw deviceError(err)
  } finally {
    await unit?.close().catch(() => undefined)
  }
}

const withUnit = <T>(work: (unit: Unit) => Promise<T>): Promise<T> => inTurn(() => session(work))

/** When Settings asks: the capture is on the unit either way, so a block that will not be set does not undo that. */
async function pointIfAsked(unit: Unit, slot: number): Promise<{ block?: BlockOutcome }> {
  if (!getSettings().pointBlock) return {}
  const block = await unit.pointNam(slot).catch((err: unknown) => {
    console.warn('The NAM A2 Lite block could not be pointed at the capture.', err)
    return 'failed' as const
  })
  return { block }
}

/** A conversion as the unit takes it. HX Edit names an IR after its file. */
async function capture(id: string): Promise<{ record: ConversionRecord; name: string; data: Uint8Array; hash: string }> {
  const record = findConversion(id)
  if (!record) throw new AppError('not_found', 'This conversion is no longer listed.')
  try {
    const data = wavSamples(new Uint8Array(await readFile(record.filePath)))
    return { record, name: record.fileName.replace(/\.wav$/i, ''), data, hash: impulseHash(data) }
  } catch (err) {
    throw new AppError('device_failed', err instanceof HxError ? err.message : `The .wav could not be read: ${err instanceof Error ? err.message : String(err)}`)
  }
}

/** Puts a converted capture in a User IR slot of the HX Stomp connected by USB. */
export function sendToDevice(id: string): Promise<SendOutcome> {
  return inTurn(async () => {
    const { record, name, data, hash } = await capture(id)
    return session(async (unit) => {
      const choice = chooseSlot(await unit.impulses(), hash, record.device)
      if (!choice) throw new AppError('device_full', 'Every User IR slot of the HX Stomp is taken.')
      if (!choice.already) await unit.storeImpulse(choice.index, name, data)
      const slot = choice.index + 1
      const pointed = await pointIfAsked(unit, slot)
      slotTaken(slot, hash)
      return { record: setDevicePlace(id, { slot, hash, sentAt: new Date().toISOString() }), slot, already: choice.already, ...pointed }
    })
  })
}

// ─── The HX Stomp screen: every slot, and loading into the one the user picks ───

/** How many unread slots one session reads, so that nothing else waits long for the unit. */
const INSPECTED_AT_ONCE = 8

// What each content was found to be, by its hash: a slot is read once, not at every visit.
const kindsFile = (): string => join(app.getPath('userData'), 'device-kinds.json')
let kinds: Record<string, ImpulseKind> | null = null
const knownKinds = (): Record<string, ImpulseKind> => (kinds ??= readJson<Record<string, ImpulseKind>>(kindsFile(), {}))

/** What a load replaced: enough to put it back. One for each slot, the latest. */
interface Replaced {
  slot: number
  name: string
  hash: string
  /** The samples, in base64. */
  data: string
  /** The hash of what the slot held after the write, FREE for nothing; null until that is known. */
  by: string | null
  /** The write failed midway: what is in the slot is its leftovers, not something of the user's. */
  partial?: boolean
}
const FREE = 'free'
const replacedFile = (): string => join(app.getPath('userData'), 'device-replaced.json')
let replaced: Replaced[] | null = null
const allReplaced = (): Replaced[] => (replaced ??= readJson<Replaced[]>(replacedFile(), []))
function keepReplaced(slot: number, next: Replaced | null): void {
  replaced = [...allReplaced().filter((r) => r.slot !== slot), ...(next ? [next] : [])]
  writeJson(replacedFile(), replaced)
}

const heldIn = (list: ImpulseEntry[], slot: number): string => list.find((i) => i.index === slot - 1)?.hash ?? FREE

/** Whether what was replaced can still be put back: the slot holds what the app left there. */
const canUndo = (r: Replaced, list: ImpulseEntry[]): boolean => heldIn(list, r.slot) === r.by

/**
 * The unit's list. A write that failed is settled by the first list read after it: the slot
 * was not touched, and there is nothing to undo, or what it holds now is what the write left.
 */
async function slotsOf(unit: Unit): Promise<ImpulseEntry[]> {
  const list = await unit.impulses()
  for (const r of allReplaced().filter((x) => x.by === null)) {
    const now = heldIn(list, r.slot)
    keepReplaced(r.slot, now === r.hash ? null : { ...r, by: now, partial: true })
  }
  return list
}

/** The conversions by the hash of their samples, read again only when a file changes. */
const fileHashes = new Map<string, { stamp: string; hash: string | null }>()
async function libraryHashes(): Promise<Map<string, string>> {
  const byHash = new Map<string, string>()
  for (const record of listConversions()) {
    let hash: string | null = null
    try {
      const { mtimeMs, size } = await stat(record.filePath)
      const stamp = `${mtimeMs}:${size}`
      const known = fileHashes.get(record.filePath)
      if (known?.stamp === stamp) hash = known.hash
      else {
        const file = new Uint8Array(await readFile(record.filePath))
        try {
          hash = impulseHash(wavSamples(file))
        } catch {
          // Not a capture any more: it matches nothing.
        }
        fileHashes.set(record.filePath, { stamp, hash })
      }
    } catch {
      // The file is gone; what was sent from it is still known by its hash.
    }
    for (const h of [hash, record.device?.hash]) if (h && !byHash.has(h)) byHash.set(h, record.id)
  }
  return byHash
}

async function stateOf(unit: Unit, list?: ImpulseEntry[]): Promise<DeviceState> {
  const entries = list ?? (await slotsOf(unit))
  const mine = await libraryHashes()
  // The slots matter most: a preset that cannot be read does not hide them.
  const unread = (err: unknown): null => {
    console.warn('The preset on the HX Stomp could not be read.', err)
    return null
  }
  const current = await unit.current().catch(unread)
  const blocks = (await unit.blocks().catch(unread)) ?? []
  return {
    slots: entries.map((e): DeviceSlot => {
      const recordId = mine.get(e.hash)
      return { slot: e.index + 1, name: e.name, hash: e.hash, kind: recordId ? 'nam' : (knownKinds()[e.hash] ?? 'unread'), ...(recordId ? { recordId } : {}) }
    }),
    preset: current?.name ?? null,
    blocks: blocks
      .filter((b) => b.modelId === NAM_MODEL_ID)
      .map((b) => ({ place: b.place, path: b.path, position: b.position + 1, slot: Number(b.values[NAM_MODEL_KNOB]) })),
    undo: allReplaced()
      .filter((r) => canUndo(r, entries))
      .map(({ slot, name }) => ({ slot, name })),
  }
}

export function readDevice(): Promise<DeviceState> {
  return withUnit((unit) => stateOf(unit))
}

/** Reads some of the slots not met before, and says what they hold. */
export function inspectDevice(): Promise<DeviceState> {
  return withUnit(async (unit) => {
    const list = await slotsOf(unit)
    const mine = await libraryHashes()
    const next = { ...knownKinds() }
    for (const entry of list.filter((e) => !mine.has(e.hash) && !next[e.hash]).slice(0, INSPECTED_AT_ONCE)) {
      next[entry.hash] = impulseKind(await unit.impulseData(entry.index))
    }
    kinds = next
    writeJson(kindsFile(), next)
    return stateOf(unit, list)
  })
}

function slotNumber(value: unknown): number {
  if (!Number.isInteger(value) || (value as number) < 1 || (value as number) > IMPULSE_SLOTS) throw new AppError('invalid', 'There is no such slot.')
  return value as number
}

/** What the slot holds now, which must be what the user saw there. */
function seen(list: ImpulseEntry[], slot: number, expected: string | null): ImpulseEntry | undefined {
  const there = list.find((i) => i.index === slot - 1)
  if ((there?.hash ?? null) !== expected) throw new AppError('device_changed', `Slot ${slot} no longer holds what was shown.`)
  return there
}

/** Writes a converted capture into the slot the user picked, whatever it holds. */
export async function loadSlot(request: LoadRequest): Promise<LoadOutcome> {
  const slot = slotNumber(request?.slot)
  return inTurn(async () => {
    const { name, data, hash } = await capture(String(request.recordId))
    return session(async (unit) => {
      const list = await slotsOf(unit)
      const there = seen(list, slot, request.expected ?? null)
      if (there?.hash !== hash) {
        // After a write that failed midway, the copy to keep is still the one made before it.
        let copy = allReplaced().find((r) => r.slot === slot && r.partial && canUndo(r, list)) ?? null
        if (there && !copy) {
          const old = await unit.impulseCopy(there)
          if (old) copy = { slot, name: there.name, hash: there.hash, data: Buffer.from(old).toString('base64'), by: null }
          else if (request.withoutUndo !== true) throw new AppError('device_no_undo', `What is in slot ${slot} could not be put back.`)
        }
        // On disk before the write, so that nothing is lost if the write is cut short.
        keepReplaced(slot, copy && { ...copy, by: null })
        try {
          await unit.storeImpulse(slot - 1, name, data)
        } catch (err) {
          // Settled now when the unit still answers, else when it is next read.
          await slotsOf(unit).catch(() => undefined)
          throw err
        }
        if (copy) keepReplaced(slot, { ...copy, by: hash, partial: false })
      }
      slotTaken(slot, hash)
      setDevicePlace(String(request.recordId), { slot, hash, sentAt: new Date().toISOString() })
      const pointed = await pointIfAsked(unit, slot)
      return { state: await stateOf(unit), ...pointed }
    })
  })
}

/** Puts back what the last load into a slot replaced. */
export async function undoLoad(value: number): Promise<DeviceState> {
  const slot = slotNumber(value)
  return withUnit(async (unit) => {
    const old = allReplaced().find((r) => r.slot === slot)
    if (!old || !canUndo(old, await slotsOf(unit))) throw new AppError('device_changed', `Slot ${slot} no longer holds what the app put there.`)
    keepReplaced(slot, { ...old, by: null })
    await unit.storeImpulse(slot - 1, old.name, new Uint8Array(Buffer.from(old.data, 'base64')))
    keepReplaced(slot, null)
    slotTaken(slot, old.hash)
    const recordId = (await libraryHashes()).get(old.hash)
    if (recordId) setDevicePlace(recordId, { slot, hash: old.hash, sentAt: new Date().toISOString() })
    return stateOf(unit)
  })
}

/** Points a NAM A2 Lite block of the preset on the unit at a slot. */
export async function playSlot(request: PlayRequest): Promise<PlayOutcome> {
  const slot = slotNumber(request?.slot)
  return withUnit(async (unit) => {
    seen(await unit.impulses(), slot, String(request.expected))
    const block = await unit.pointNam(slot, request.place)
    if (block === 'none' && request.place !== undefined) throw new AppError('device_changed', 'That NAM A2 Lite block is no longer in the preset.')
    return { state: await stateOf(unit), block }
  })
}
