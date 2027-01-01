import { expect, it } from 'vitest'
import mzi from '../../examples/mach_zehnder.qlab?raw'
import michelson from '../../examples/michelson.qlab?raw'
import { validateScene } from '../../src/contracts'
import { solve } from '../../src/physics'

// Only the public solver and serialized scenes are shared with the implementation.
function check(scene: unknown) {
  if (!validateScene(scene)) throw new Error('Invalid fixture')
  const snapshot = structuredClone(scene)
  const result = solve(scene, 42)
  expect(scene).toEqual(snapshot)
  expect(result).toEqual(solve(scene, 42))
  expect(result.revision).toBe(42)
  if (result.status !== 'ok') throw new Error(JSON.stringify(result.diagnostics))
  const registered = Object.values(result.detectorProbabilities).reduce((a,b) => a+b, 0)
  expect(Math.abs(registered + result.unregisteredProbability - 1)).toBeLessThan(1e-8)
  return result
}

it.each([0.00001, 0.63, Math.PI, 5.71])('P05/P08 unequal splitters, open output, φ=%d', phaseRad => {
  const scene: unknown = JSON.parse(mzi)
  if (!validateScene(scene)) throw new Error('Invalid fixture')
  const r = 0.18, s = 0.73
  const objects = scene.objects.filter(o => o.id !== 'd1').reverse().map(o => {
    switch (o.type) {
      case 'plateSplitter': return { ...o, params: { reflectance: r } }
      case 'cubeSplitter': return { ...o, params: { reflectance: s } }
      case 'phasePlate': return { ...o, params: { phaseRad } }
      case 'detector': return { ...o, params: { efficiency: 0.7 } }
      default: return o
    }
  })
  const result = check({ ...scene, objects })
  const tt = (1-r)*(1-s), rr = r*s
  const p = tt + rr - 2*Math.sqrt(tt*rr)*Math.cos(phaseRad)
  const escaped = result.outcomes.reduce((sum,o) => sum + (o.kind === 'escaped' ? o.probability : 0), 0)
  expect(Math.abs(result.detectorProbabilities.d0 - 0.7*p)).toBeLessThan(1e-8)
  expect(Math.abs(escaped - (1-p))).toBeLessThan(1e-8)
})

it.each([405e-9, 632.8e-9, 1550e-9])('P06/P10 laser, non-balanced Michelson at %d m', wavelengthM => {
  const scene: unknown = JSON.parse(michelson)
  if (!validateScene(scene)) throw new Error('Invalid fixture')
  const r = 0.27, shift = 83e-9
  const objects = scene.objects.map(o => {
    switch (o.id) {
      case 'source': return { ...o, type: 'laser', params: { wavelengthM, rateHz: 5000 } }
      case 'bs': return { ...o, params: { reflectance: r } }
      case 'mx': return { ...o, positionM: [0.2+shift, 0, 0.05] }
      default: return o
    }
  })
  const result = check({ ...scene, objects })
  const p = 4*r*(1-r)*Math.cos(2*Math.PI*shift/wavelengthM)**2
  expect(Math.abs(result.detectorProbabilities.d0 - p)).toBeLessThan(1e-8)
  expect(Math.abs(result.detectorProbabilities.source_return - (1-p))).toBeLessThan(1e-8)
})

it('P04 physical ports survive object reordering, new IDs and hidden layers', () => {
  const scene: unknown = JSON.parse(mzi)
  if (!validateScene(scene)) throw new Error('Invalid fixture')
  const objects = scene.objects.map((o, i) => ({ ...o, id: 'item_' + i })).reverse()
  const layers = Object.fromEntries(Object.keys(scene.layers).map(key => [key, false]))
  const result = check({ ...scene, objects, layers })
  for (const [i, o] of scene.objects.entries()) {
    if (o.type !== 'detector') continue
    const expected = o.id === 'd0' ? 0 : 1
    expect(Math.abs(result.detectorProbabilities['item_' + i] - expected)).toBeLessThan(1e-8)
  }
})

it.each([
  { name: 'MZI', text: mzi, returnArm: false },
  { name: 'Michelson', text: michelson, returnArm: true },
])('P05/P10 $name — 1110 combinations of wavelength, R and phase', ({ text, returnArm }) => {
  const base: unknown = JSON.parse(text)
  if (!validateScene(base)) throw new Error('Invalid fixture')
  for (const r of [0, 0.01, 0.2, 0.5, 0.75, 1]) {
    for (const nm of [201, 450, 632.8, 1550, 1999]) {
      const wavelengthM = nm * 1e-9
      for (let i = 0; i < 37; i++) {
        const phaseRad = i * 0.19
        const objects = base.objects.map(o => {
          switch (o.type) {
            case 'plateSplitter':
            case 'cubeSplitter': return { ...o, params: { reflectance: r } }
            case 'singlePhoton': return { ...o, params: { wavelengthM } }
            case 'phasePlate': return { ...o, params: { phaseRad } }
            case 'mirror': {
              const shift = wavelengthM * phaseRad / (4*Math.PI)
              return o.id === 'mx' ? { ...o, positionM: [0.2+shift, 0, 0.05] as const } : o
            }
            default: return o
          }
        })
        const result = solve({ ...base, objects }, i)
        const context = JSON.stringify({ r, nm, phaseRad })
        if (result.status !== 'ok') throw new Error(context + JSON.stringify(result.diagnostics))
        const bright = 4*r*(1-r)*Math.cos(phaseRad/2)**2
        const expected = returnArm ? bright : 1-bright
        expect(Math.abs(result.detectorProbabilities.d0 - expected), context).toBeLessThan(1e-8)
      }
    }
  }
})

it('P03/P04 long arms at the shortest supported wavelength', () => {
  const base: unknown = JSON.parse(mzi)
  if (!validateScene(base)) throw new Error('Invalid fixture')
  const xy: Record<string, [number, number]> = {
    source: [-7,0], bs1: [0,0], m1: [0,8], m2: [7,0],
    phase: [3.5,8], bs2: [7,8], d0: [7,9], d1: [8,8],
  }
  const objects = base.objects.map(o => {
    const positionM = [...xy[o.id], 0.05]
    if (o.type === 'singlePhoton') return { ...o, positionM, params: { wavelengthM: 2e-7 } }
    if (o.type === 'phasePlate') return { ...o, positionM, params: { phaseRad: Math.PI/2 } }
    return { ...o, positionM }
  })
  const { d0, d1 } = check({ ...base, objects }).detectorProbabilities
  expect(Math.abs(d0 - 0.5)).toBeLessThan(1e-8)
  expect(Math.abs(d1 - 0.5)).toBeLessThan(1e-8)
})

it('P09 overlapping nearest detectors are ambiguous in either order', () => {
  const base: unknown = JSON.parse(mzi)
  if (!validateScene(base)) throw new Error('Invalid fixture')
  const detector = base.objects.find(o => o.id === 'd1')!
  const source = base.objects.find(o => o.id === 'source')!
  const detectors = [1.6e-12, 0.8e-12, 0].map((x,i) => ({
    ...detector, id: 'hit_' + i, positionM: [x, 0, 0.05] as const,
  }))
  for (const order of [detectors, [...detectors].reverse()]) {
    const result = solve({ ...base, objects: [source, ...order] }, 1)
    expect(result.status).toBe('unsupported')
    expect(result.diagnostics[0].code).toBe('coincident')
    expect(result).not.toHaveProperty('detectorProbabilities')
  }
})

it('P08 includes the open bright mode in the pre-detection state', () => {
  const base: unknown = JSON.parse(mzi)
  if (!validateScene(base)) throw new Error('Invalid fixture')
  const result = check({...base,objects:base.objects.filter(o=>o.id!=='d1')})
  const paths = result.contributions.filter(p=>p.detectorId===null)
  expect(paths).toHaveLength(2)
  expect(paths[0].modeId).toBe(paths[1].modeId)
  const [a,b] = paths.map(p=>p.amplitude)
  expect((a.re+b.re)**2+(a.im+b.im)**2).toBeCloseTo(1,8)
  for(const path of paths) expect(path.elementIds.at(-1)).toBe('bs2')
})
