import { describe, expect, it } from 'vitest'
import { CAPTURE_GEARS, findRigJson, mergeSources, parseRig, rigInstructions, rigQuestion } from '../src/shared/rig'

// Reading a model's answer: the rig is found in the text, whatever is around
// it, and cut down to what the screen can trust.

const query = { artist: 'David Gilmour', song: 'Time' }

const answer = {
  artist: 'Pink Floyd (David Gilmour)',
  song: 'Time',
  context: 'The Dark Side of the Moon (1973)',
  summary: 'A clean, loud amp with a fuzz in front.',
  items: [
    { role: 'guitar', name: 'Fender Stratocaster', certainty: 'documented', notes: 'The Black Strat.', settings: null, search: null, helix: null },
    { role: 'fuzz pedal', name: 'Fuzz Face', certainty: 'likely', notes: 'For the solo.', settings: 'Volume 6', search: 'Fuzz Face', helix: 'Arbitrator Fuzz' },
    { role: 'amp', name: 'Hiwatt DR103', certainty: 'documented', notes: 'Clean headroom.', settings: null, search: null, helix: 'WhoWatt 100' },
    { role: 'delay', name: 'Binson Echorec', certainty: 'documented', notes: '', settings: null, search: 'Binson Echorec', helix: null },
  ],
  sources: [
    { title: 'Interview', url: 'https://example.com/a' },
    { title: 'Not https', url: 'http://example.com/b' },
    { title: 'Not a link', url: 'javascript:alert(1)' },
  ],
}

describe('finding the rig in the answer', () => {
  it('takes the object alone', () => {
    expect(findRigJson(JSON.stringify(answer))?.artist).toBe(answer.artist)
  })

  it('takes it from a code fence, or after some words', () => {
    expect(findRigJson('Here it is:\n```json\n' + JSON.stringify(answer) + '\n```')?.song).toBe('Time')
    expect(findRigJson('I searched {a few} sources. ' + JSON.stringify(answer) + ' Hope it helps.')?.song).toBe('Time')
  })

  it('is not fooled by braces inside strings', () => {
    const tricky = { ...answer, summary: 'Uses } and { in prose "quoted"' }
    expect(findRigJson(JSON.stringify(tricky))?.summary).toBe(tricky.summary)
  })

  it('finds nothing when there is no rig', () => {
    expect(findRigJson('Sorry, I do not know.')).toBeNull()
    expect(findRigJson('{"artist": "x"}')).toBeNull()
    expect(findRigJson('{"items": [')).toBeNull()
  })
})

describe('the rig read from it', () => {
  const rig = parseRig(JSON.stringify(answer), query)

  it('keeps the chain in its order, with the roles asked for', () => {
    expect(rig.items.map((i) => [i.role, i.name])).toEqual([
      ['guitar', 'Fender Stratocaster'],
      ['drive', 'Fuzz Face'],
      ['amp', 'Hiwatt DR103'],
      ['delay', 'Binson Echorec'],
    ])
  })

  it('searches TONE3000 only for an amp or a drive, by name when no words are given', () => {
    expect(rig.items.map((i) => i.search)).toEqual([null, 'Fuzz Face', 'Hiwatt DR103', null])
    expect(Object.keys(CAPTURE_GEARS).sort()).toEqual(['amp', 'drive'])
  })

  it('keeps only https sources', () => {
    expect(rig.sources).toEqual([{ title: 'Interview', url: 'https://example.com/a' }])
  })

  it('falls back to the question, and to "likely"', () => {
    const bare = parseRig('{"items": [{"name": "Some amp", "role": "combo"}]}', query)
    expect(bare).toMatchObject({ artist: 'David Gilmour', song: 'Time', context: null, summary: '' })
    expect(bare.items[0]).toMatchObject({ role: 'amp', certainty: 'likely', notes: '', search: 'Some amp' })
  })

  it('drops pieces with no name, and words that mean nothing', () => {
    const odd = parseRig('{"items": [{"role": "amp"}, {"name": "  "}, {"name": "X", "settings": "null", "helix": "unknown"}]}', query)
    expect(odd.items).toHaveLength(1)
    expect(odd.items[0]).toMatchObject({ name: 'X', role: 'other', settings: null, helix: null })
  })

  it('cuts what is too long', () => {
    const long = parseRig(JSON.stringify({ items: Array.from({ length: 40 }, (_, i) => ({ name: `P${i}`, notes: 'n'.repeat(2000) })) }), query)
    expect(long.items).toHaveLength(24)
    expect(long.items[0].notes.length).toBeLessThanOrEqual(600)
  })

  it('throws when the answer holds no rig', () => {
    expect(() => parseRig('No idea.', query)).toThrow()
  })
})

describe('sources', () => {
  it('are told apart by address, the first title kept, and named by their site when untitled', () => {
    expect(
      mergeSources([{ url: 'https://www.a.com/x', title: 'First' }], [{ url: 'https://www.a.com/x', title: 'Second' }, { url: 'https://b.org/y' }]),
    ).toEqual([
      { url: 'https://www.a.com/x', title: 'First' },
      { url: 'https://b.org/y', title: 'b.org' },
    ])
  })
})

describe('the question', () => {
  it('names the artist and the song, or says there is none', () => {
    expect(rigQuestion(query)).toBe('Artist: David Gilmour\nSong or record: Time')
    expect(rigQuestion({ artist: 'Slash', song: '' })).toContain('(none given)')
  })

  it('asks for the prose in the user’s language, and for sources only with a web search', () => {
    expect(rigInstructions('pt-BR', true)).toContain('in Brazilian Portuguese')
    expect(rigInstructions('en', true)).toContain('Search the web first')
    expect(rigInstructions('en', false)).toContain('cannot search the web')
  })
})
