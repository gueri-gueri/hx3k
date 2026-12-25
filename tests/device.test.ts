import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { convertNam } from '../src/main/convert'
import { HxError } from '../src/main/hx/errors'
import { type ImpulseEntry, impulseHash, wavSamples } from '../src/main/hx/impulse'
import { NAM_MODEL_KNOB, presetBlocks } from '../src/main/hx/preset'
import { sampleNam } from '../src/main/sampleNam'
import type { ConversionInfo } from '../src/shared/types'
import { EDITOR, FAST, type FakeStomp, LIBRARIAN, capture, presetBlob, unit } from './fakeStomp'

// Sending a converted capture to the unit: which slot it goes to, what is
// remembered about it, and what the user is told when it cannot go.

const work = mkdtempSync(join(tmpdir(), 'hx3k-device-'))
const outputDir = join(work, 'out')

vi.mock('electron', () => ({
  app: { isPackaged: false, getPath: () => join(work, 'user-data') },
  shell: { trashItem: async (path: string) => rmSync(path) },
}))
const settings = vi.hoisted(() => ({ pointBlock: false }))
vi.mock('../src/main/settings', () => ({ getSettings: () => ({ outputDir, ...settings }) }))

const { chooseSlot, inspectDevice, loadSlot, playSlot, readDevice, sendToDevice, undoLoad, useDevicePort } = await import('../src/main/device')
const { listConversions, saveConversion } = await import('../src/main/library')

afterAll(() => rmSync(work, { recursive: true, force: true }))

const info: ConversionInfo = { name: 'n', modeledBy: '', gear: '', slimmable: false, exponent: 0, inputDbu: null, trimDb: null, loudness: null, loudDb: null }
const wav = (seed: number): Uint8Array => convertNam(sampleNam({ seed }), { includeLevel: true, includeLoudness: true }).wav
const converted = (name: string, seed: number) => saveConversion({ baseName: name, wav: wav(seed), info, source: 'local', sourceName: `${name}.nam` })
const entry = (index: number, hash: string): ImpulseEntry => ({ index, name: 'x', hash })

describe('The slot a capture goes to', () => {
  it('is where the unit already has it', () => {
    expect(chooseSlot([entry(0, 'a'), entry(7, 'b')], 'b')).toEqual({ index: 7, already: true })
  })

  it('is the first free one for a capture never sent', () => {
    expect(chooseSlot([], 'a')).toEqual({ index: 0, already: false })
    expect(chooseSlot([entry(0, 'x'), entry(1, 'y'), entry(3, 'z')], 'a')).toEqual({ index: 2, already: false })
  })

  it('is its earlier slot while that slot is empty or still holds what was sent', () => {
    const earlier = { slot: 6, hash: 'old', sentAt: '' }
    expect(chooseSlot([entry(0, 'x')], 'new', earlier)).toEqual({ index: 5, already: false })
    expect(chooseSlot([entry(0, 'x'), entry(5, 'old')], 'new', earlier)).toEqual({ index: 5, already: false })
  })

  it('is never a slot that now holds something else', () => {
    const earlier = { slot: 1, hash: 'old', sentAt: '' }
    expect(chooseSlot([entry(0, 'theirs')], 'new', earlier)).toEqual({ index: 1, already: false })
  })

  it('is none when all 128 are taken', () => {
    expect(chooseSlot(Array.from({ length: 128 }, (_, i) => entry(i, `h${i}`)), 'a')).toBeNull()
  })
})

describe('Sending a capture to the unit', () => {
  let fake: FakeStomp
  beforeEach(() => {
    fake = unit()
    useDevicePort(() => fake, FAST)
    settings.pointBlock = false
  })
  const model = (): unknown => presetBlocks(fake.preset).find((b) => b.modelId === 555)?.values[NAM_MODEL_KNOB]

  it('leaves the preset on the unit alone unless Settings asks', async () => {
    const record = await converted('Not pointed', 30)
    expect((await sendToDevice(record.id)).block).toBeUndefined()
    expect(model()).toBe(5)
  })

  it('points the NAM A2 Lite block at the slot when Settings asks, also for a capture already there', async () => {
    settings.pointBlock = true
    fake.slots.set(0, { name: 'Theirs NAM', data: capture(9) })
    const record = await converted('Pointed', 31)
    expect(await sendToDevice(record.id)).toMatchObject({ slot: 2, already: false, block: 'set' })
    expect(model()).toBe(2)
    expect(fake.did).toEqual(['lock', 'set', 'unlock', 'preset'])
    expect(await sendToDevice(record.id)).toMatchObject({ slot: 2, already: true, block: 'already' })
    fake.preset = presetBlob([7])
    expect(await sendToDevice(record.id)).toMatchObject({ slot: 2, already: true, block: 'set' })
    expect(model()).toBe(2)
  })

  it('still sends the capture when the block cannot be pointed, and says which', async () => {
    settings.pointBlock = true
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    fake.preset = presetBlob([])
    const none = await converted('No block', 32)
    expect(await sendToDevice(none.id)).toMatchObject({ slot: 1, block: 'none' })
    fake.preset = presetBlob([1, 1])
    expect(await sendToDevice(none.id)).toMatchObject({ slot: 1, already: true, block: 'several' })
    fake.preset = presetBlob([9])
    const editor = fake.handlers.get(EDITOR)
    fake.handlers.set(EDITOR, (command, params) => (command === 0x15 ? { status: 255 } : editor?.(command, params)) as never)
    expect(await sendToDevice(none.id)).toMatchObject({ slot: 1, already: true, block: 'failed' })
    expect(warn).toHaveBeenCalledOnce()
    warn.mockRestore()
  })

  it('puts it in the first free slot, under its file name, and remembers the slot', async () => {
    fake.slots.set(0, { name: 'Theirs NAM', data: capture(9) })
    const record = await converted('Plexi - Crunch', 11)
    const sent = await sendToDevice(record.id)
    expect(sent).toMatchObject({ slot: 2, already: false })
    expect(sent.record.device).toMatchObject({ slot: 2, hash: impulseHash(wavSamples(wav(11))) })
    expect(fake.slots.get(1)).toEqual({ name: 'Plexi - Crunch NAM', data: wavSamples(wav(11)) })
    expect(listConversions().find((r) => r.id === record.id)?.device?.slot).toBe(2)
    expect(fake.closed).toBe(true)
    expect(fake.problems).toEqual([])
  })

  it('writes nothing when the unit already has it, wherever it is', async () => {
    const record = await converted('Already there', 12)
    fake.slots.set(40, { name: 'Renamed in HX Edit', data: wavSamples(wav(12)) })
    expect(await sendToDevice(record.id)).toMatchObject({ slot: 41, already: true })
    expect(fake.did).toEqual([])
  })

  it('sends a capture converted again back to its own slot', async () => {
    const first = await converted('Twice', 13)
    fake.slots.set(0, { name: 'Theirs NAM', data: capture(9) })
    expect((await sendToDevice(first.id)).slot).toBe(2)
    writeFileSync(first.filePath, wav(14))
    const again = await sendToDevice(first.id)
    expect(again).toMatchObject({ slot: 2, already: false })
    expect(fake.slots.get(1)?.data).toEqual(wavSamples(wav(14)))
    expect(fake.slots.size).toBe(2)
  })

  it('keeps the slot of a capture that is converted again', async () => {
    const first = await converted('Kept', 15)
    await sendToDevice(first.id)
    const second = await converted('Kept', 16)
    expect(second.id).toBe(first.id)
    expect(second.device?.slot).toBe(1)
  })

  it('says when no slot is free, and leaves the unit as it was', async () => {
    for (let i = 0; i < 128; i++) fake.slots.set(i, { name: `IR ${i}`, data: capture(1) })
    fake.slots.forEach((slot, i) => (slot.data = Uint8Array.from(slot.data, (b, at) => (at === 4 ? i : b))))
    const record = await converted('No room', 17)
    await expect(sendToDevice(record.id)).rejects.toMatchObject({ code: 'device_full' })
    expect(fake.did).toEqual([])
  })

  it('tells apart no unit, a unit someone else holds, and a unit that fails', async () => {
    const record = await converted('Errors', 18)
    useDevicePort(() => {
      throw new HxError('not_found', 'none')
    }, FAST)
    await expect(sendToDevice(record.id)).rejects.toMatchObject({ code: 'device_not_found' })
    useDevicePort(() => {
      throw new HxError('busy', 'held')
    }, FAST)
    await expect(sendToDevice(record.id)).rejects.toMatchObject({ code: process.platform === 'win32' ? 'device_unsupported' : 'device_busy' })
    const silent = unit()
    silent.ignoreSyns = 99
    useDevicePort(() => silent, { ...FAST, timeoutMs: 20 })
    await expect(sendToDevice(record.id)).rejects.toMatchObject({ code: 'device_failed' })
    expect(silent.closed).toBe(true)
  })

  it('refuses a file that is not a converted capture, and one that is gone', async () => {
    const record = await converted('Broken', 19)
    writeFileSync(record.filePath, 'not a wav')
    await expect(sendToDevice(record.id)).rejects.toMatchObject({ code: 'device_failed', message: expect.stringContaining('not a capture') })
    rmSync(record.filePath)
    await expect(sendToDevice(record.id)).rejects.toMatchObject({ code: 'device_failed' })
    await expect(sendToDevice('no-such-id')).rejects.toMatchObject({ code: 'not_found' })
    expect(fake.heard).toEqual([])
  })

  it('takes one capture at a time', async () => {
    const a = await converted('First of two', 20)
    const b = await converted('Second of two', 21)
    const [one, two] = await Promise.all([sendToDevice(a.id), sendToDevice(b.id)])
    expect([one.slot, two.slot]).toEqual([1, 2])
  })
})

describe('The HX Stomp screen', () => {
  let fake: FakeStomp
  /** An ordinary IR: 2,048 samples that are not a capture's. */
  const cab = (seed: number): Uint8Array => new Uint8Array(new Float32Array(2048).map((_, i) => Math.sin(seed + i) / (1 + i)).buffer)
  beforeEach(() => {
    fake = unit()
    useDevicePort(() => fake, FAST)
    settings.pointBlock = false
  })
  const model = (): unknown => presetBlocks(fake.preset).find((b) => b.modelId === 555)?.values[NAM_MODEL_KNOB]

  it('lists the slots, knows its own captures at once, and reads the others to tell NAM from IR', async () => {
    const record = await converted('Mine', 50)
    fake.slots.set(0, { name: 'Mine NAM', data: wavSamples(wav(50)) })
    fake.slots.set(4, { name: 'Not named so', data: capture(51) })
    fake.slots.set(9, { name: 'Cab NAM', data: cab(1) })
    const first = await readDevice()
    expect(first.slots.map((s) => [s.slot, s.kind])).toEqual([[1, 'nam'], [5, 'unread'], [10, 'unread']])
    expect(first.slots[0].recordId).toBe(record.id)
    expect(first).toMatchObject({ preset: 'Clean NAM', blocks: [{ path: 'A', position: 2, slot: 5 }], undo: [] })
    expect((await inspectDevice()).slots.map((s) => s.kind)).toEqual(['nam', 'nam', 'ir'])
    // Known from now on.
    expect((await readDevice()).slots.map((s) => s.kind)).toEqual(['nam', 'nam', 'ir'])
    expect(fake.did).toEqual([])
    expect(fake.problems).toEqual([])
  })

  it('reads many unknown slots a few at a time, until none is left', async () => {
    for (let i = 0; i < 20; i++) fake.slots.set(i, { name: `IR ${i}`, data: cab(100 + i) })
    const left: number[] = []
    for (let i = 0; i < 3; i++) left.push((await inspectDevice()).slots.filter((s) => s.kind === 'unread').length)
    expect(left).toEqual([12, 4, 0])
  })

  it('still lists the slots when the preset cannot be read', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    fake.slots.set(0, { name: 'IR', data: cab(2) })
    fake.handlers.set(EDITOR, () => ({ status: 255 }) as never)
    expect(await readDevice()).toMatchObject({ preset: null, blocks: [], slots: [{ slot: 1 }] })
    warn.mockRestore()
  })

  it('loads into the slot picked, also over an ordinary IR, and puts that IR back', async () => {
    const ir = cab(3)
    fake.slots.set(6, { name: 'My cab', data: ir })
    const record = await converted('Over an IR', 52)
    const done = await loadSlot({ recordId: record.id, slot: 7, expected: impulseHash(ir) })
    expect(fake.slots.get(6)).toEqual({ name: 'Over an IR NAM', data: wavSamples(wav(52)) })
    expect(done.block).toBeUndefined()
    expect(done.state.undo).toEqual([{ slot: 7, name: 'My cab' }])
    expect(listConversions().find((r) => r.id === record.id)?.device?.slot).toBe(7)

    const back = await undoLoad(7)
    expect(fake.slots.get(6)).toEqual({ name: 'My cab', data: ir })
    expect(back.undo).toEqual([])
    expect(listConversions().find((r) => r.id === record.id)?.device).toBeUndefined()
    await expect(undoLoad(7)).rejects.toMatchObject({ code: 'device_changed' })
  })

  it('loads into a free slot, and points the block there when Settings asks', async () => {
    settings.pointBlock = true
    const record = await converted('Into a free one', 53)
    const done = await loadSlot({ recordId: record.id, slot: 100, expected: null })
    expect(done).toMatchObject({ block: 'set', state: { undo: [], blocks: [{ slot: 100 }] } })
    expect(model()).toBe(100)
  })

  it('writes nothing when the slot is not what the user saw', async () => {
    fake.slots.set(2, { name: 'Changed since', data: cab(4) })
    const record = await converted('Too late', 54)
    await expect(loadSlot({ recordId: record.id, slot: 3, expected: null })).rejects.toMatchObject({ code: 'device_changed' })
    await expect(loadSlot({ recordId: record.id, slot: 3, expected: 'other' })).rejects.toMatchObject({ code: 'device_changed' })
    await expect(loadSlot({ recordId: record.id, slot: 129, expected: null })).rejects.toMatchObject({ code: 'invalid' })
    expect(fake.did).toEqual([])
  })

  it('asks before writing over an IR it could not put back as it was', async () => {
    const short = cab(5).slice(0, 4096)
    fake.slots.set(1, { name: 'Short IR', data: short })
    const record = await converted('Over a short one', 55)
    const request = { recordId: record.id, slot: 2, expected: impulseHash(short) }
    await expect(loadSlot(request)).rejects.toMatchObject({ code: 'device_no_undo' })
    expect(fake.did).toEqual([])
    expect((await loadSlot({ ...request, withoutUndo: true })).state.undo).toEqual([])
    expect(fake.slots.get(1)?.name).toBe('Over a short one NAM')
  })

  it('keeps the copy of what was there when a write is cut short, also through a second try', async () => {
    const ir = cab(6)
    fake.slots.set(3, { name: 'Precious', data: ir })
    const record = await converted('Cut short', 56)
    const librarian = fake.handlers.get(LIBRARIAN)
    fake.handlers.set(LIBRARIAN, (command, params) => {
      if (command !== 0x09) return librarian?.(command, params) as never
      fake.slots.set(3, { name: 'Half written', data: cab(7) })
      return { status: 255 } as never
    })
    await expect(loadSlot({ recordId: record.id, slot: 4, expected: impulseHash(ir) })).rejects.toMatchObject({ code: 'device_failed' })
    fake.handlers.set(LIBRARIAN, librarian as never)
    expect((await readDevice()).undo).toEqual([{ slot: 4, name: 'Precious' }])
    await loadSlot({ recordId: record.id, slot: 4, expected: impulseHash(cab(7)) })
    await undoLoad(4)
    expect(fake.slots.get(3)).toEqual({ name: 'Precious', data: ir })
  })

  it('forgets the copy of a write that never touched the slot', async () => {
    const ir = cab(10)
    fake.slots.set(7, { name: 'Untouched', data: ir })
    const record = await converted('Refused', 59)
    const librarian = fake.handlers.get(LIBRARIAN)
    fake.handlers.set(LIBRARIAN, (command, params) => (command === 0x09 ? { status: 255 } : librarian?.(command, params)) as never)
    await expect(loadSlot({ recordId: record.id, slot: 8, expected: impulseHash(ir) })).rejects.toMatchObject({ code: 'device_failed' })
    fake.handlers.set(LIBRARIAN, librarian as never)
    // What HX Edit puts there next is the user's own, and is what a later load keeps.
    const later = cab(11)
    fake.slots.set(7, { name: 'From HX Edit', data: later })
    expect((await readDevice()).undo).toEqual([])
    await loadSlot({ recordId: record.id, slot: 8, expected: impulseHash(later) })
    await undoLoad(8)
    expect(fake.slots.get(7)).toEqual({ name: 'From HX Edit', data: later })
  })

  it('does not offer to undo once something else was put in the slot', async () => {
    const ir = cab(8)
    fake.slots.set(5, { name: 'Old', data: ir })
    const record = await converted('Then replaced', 57)
    await loadSlot({ recordId: record.id, slot: 6, expected: impulseHash(ir) })
    fake.slots.set(5, { name: 'From HX Edit', data: cab(9) })
    expect((await readDevice()).undo).toEqual([])
    await expect(undoLoad(6)).rejects.toMatchObject({ code: 'device_changed' })
  })

  it('plays a slot on the block the user picks when the preset has several', async () => {
    fake.slots.set(0, { name: 'A', data: capture(58) })
    fake.preset = presetBlob([9, 9])
    const request = { slot: 1, expected: impulseHash(capture(58)) }
    const asked = await playSlot(request)
    expect(asked.block).toBe('several')
    const done = await playSlot({ ...request, place: asked.state.blocks[1].place })
    expect(done.block).toBe('set')
    expect(done.state.blocks.map((b) => b.slot)).toEqual([9, 1])
    await expect(playSlot({ ...request, place: 8 })).rejects.toMatchObject({ code: 'device_changed' })
  })
})

// Against a real HX Stomp, with the real USB port (npm run hx:probe). It writes
// nothing: the capture it sends is one the unit already holds, read back from it.
describe.skipIf(!process.env.HX3K_STOMP)('A real HX Stomp, through the app', () => {
  it('lists the slots and tells captures from IRs, and writes nothing', { timeout: 300_000 }, async () => {
    useDevicePort(async () => (await import('../src/main/hx/usb')).openStomp())
    const started = Date.now()
    let state = await readDevice()
    console.log(`${state.slots.length} slots listed in ${Date.now() - started} ms`)
    for (let left = Infinity; ; ) {
      const now = state.slots.filter((s) => s.kind === 'unread').length
      if (now === 0 || now >= left) break
      left = now
      state = await inspectDevice()
    }
    console.log(`all read after ${Date.now() - started} ms; preset "${state.preset}", NAM blocks:`, state.blocks)
    console.table(state.slots.map(({ slot, name, kind }) => ({ slot, name, kind })))
    expect(state.slots.every((s) => s.kind !== 'unread')).toBe(true)
  })

  it('finds a capture the unit already has, and writes nothing', { timeout: 60_000 }, async () => {
    const { Stomp } = await import('../src/main/hx/stomp')
    const { openStomp } = await import('../src/main/hx/usb')
    const look = await Stomp.connect(openStomp())
    let before: ImpulseEntry[]
    let data: Uint8Array
    try {
      before = await look.impulses()
      expect(before.length, 'the unit holds at least one IR').toBeGreaterThan(0)
      data = await look.impulseData(before[0].index)
    } finally {
      await look.close()
    }

    const file = new Uint8Array(44 + data.length)
    file.set(wav(1).subarray(0, 44))
    file.set(data, 44)
    const record = await saveConversion({ baseName: 'Read back from the unit', wav: file, info, source: 'local', sourceName: 'unit.nam' })
    useDevicePort(async () => (await import('../src/main/hx/usb')).openStomp())
    const sent = await sendToDevice(record.id)
    console.log(`"${before[0].name}" is in slot ${sent.slot}; already there: ${sent.already}`)
    expect(sent).toMatchObject({ slot: before[0].index + 1, already: true })
    expect(sent.record.device).toMatchObject({ slot: before[0].index + 1, hash: before[0].hash })

    const after = await Stomp.connect(openStomp())
    try {
      expect(await after.impulses()).toEqual(before)
    } finally {
      await after.close()
    }
  })
})
