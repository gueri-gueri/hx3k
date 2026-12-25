// Development only (HX3K_MOCK=1): a made-up HX Stomp, so the screens can be worked
// on and tested with no unit. It holds an IR and a capture that came from elsewhere,
// and its preset has one NAM A2 Lite block.

import { convertNam } from './convert'
import type { Unit } from './device'
import { IMPULSE_BYTES, impulseHash, wavSamples } from './hx/impulse'
import { sleep } from './hx/link'
import { NAM_MODEL_ID, NAM_MODEL_KNOB } from './hx/preset'
import { sampleNam } from './sampleNam'

/** A short decaying noise, as a cabinet's IR looks. */
function cabinet(): Uint8Array {
  const samples = new Float32Array(IMPULSE_BYTES / 4).map((_, i) => Math.sin(i * i) * Math.exp(-i / 120))
  return new Uint8Array(samples.buffer)
}

const slots = new Map<number, { name: string; data: Uint8Array }>([
  [2, { name: 'V30 4x12 SM57', data: cabinet() }],
  [4, { name: "Friend's Deluxe NAM", data: wavSamples(convertNam(sampleNam({ seed: 77 }), { includeLevel: true, includeLoudness: true }).wav) }],
])
const at = (index: number): { name: string; data: Uint8Array } => {
  const slot = slots.get(index)
  if (!slot) throw new Error(`Slot ${index + 1} of the sample unit is free.`)
  return slot
}
const PLACE = 2
let pointed = 0

export const sampleUnit: Unit = {
  async impulses() {
    await sleep(150)
    return [...slots].map(([index, s]) => ({ index, name: s.name, hash: impulseHash(s.data) })).sort((a, b) => a.index - b.index)
  },
  impulseData: async (index) => at(index).data,
  impulseCopy: async (entry) => at(entry.index).data,
  async storeImpulse(index, name, data) {
    await sleep(150)
    slots.set(index, { name, data })
    return { index, name, hash: impulseHash(data) }
  },
  async pointNam(slot) {
    if (pointed === slot) return 'already'
    pointed = slot
    return 'set'
  },
  async blocks() {
    const values = Array.from({ length: 10 }, (_, i) => (i === NAM_MODEL_KNOB ? pointed : 0.5))
    return [{ path: 'A', position: PLACE - 1, place: PLACE, modelId: NAM_MODEL_ID, enabled: true, values }]
  },
  current: async () => ({ setlist: 1, preset: 2, name: 'Sample preset' }),
  close: async () => undefined,
}
