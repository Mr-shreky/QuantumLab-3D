import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import text from '../../examples/michelson.qlab?raw'
import mzi from '../../examples/mach_zehnder.qlab?raw'
import type { SceneDocument } from '../../src/contracts'
import { defaults, simulateScope } from '../../src/daq/scope'

const scene: SceneDocument = JSON.parse(text)
const [source, bs, mx, my, detector] = scene.objects

it('matches the 633 nm voltage recording without changing the source', () => {
  const rows = readFileSync(new URL('../../../primer.txt', import.meta.url), 'utf8')
    .trim().split(/\r?\n/).filter(line => !line.startsWith('#')).map(line => line.split(/\s+/).map(Number))
  const volts = simulateScope(scene, defaults)
  expect(volts).toHaveLength(rows.length)
  expect(Math.max(...rows.map(([t], i) => Math.abs(t - defaults.dtS * i)))).toBeLessThan(1e-15)
  const mse = rows.reduce((sum, [, u], i) => sum + (u - volts[i]) ** 2, 0) / rows.length
  expect(Math.sqrt(mse)).toBeLessThan(0.002)
  expect(scene).toEqual(JSON.parse(text))
})

it.each([0, 0.2, 0.5, 1])('uses actual arm length, efficiency and R=%s', reflectance => {
  const config = { ...defaults, phaseRad: 0, biasRad: 0, amplitudeM: defaults.wavelengthM / 8,
    dtS: 0.0005, nSamples: 2 }
  const volts = simulateScope({ ...scene, objects: [
    source, { ...bs, type: 'plateSplitter', params: { reflectance } },
    { ...mx, positionM: [0.2 + config.amplitudeM, 0, 0.05] }, my,
    { ...detector, type: 'detector', params: { efficiency: 0.7 } },
  ] }, config)
  expect(volts[0]).toBeCloseTo(0, 9)
  expect(volts[1]).toBeCloseTo(1.8 * 0.7 * 4 * reflectance * (1 - reflectance), 9)
})

it('rejects other layouts, misalignment and invalid sampling', () => {
  expect(() => simulateScope(JSON.parse(mzi), defaults)).toThrow()
  expect(() => simulateScope({ ...scene, objects: [source, bs, { ...mx, rotationRad: [0, -1.57, 0] },
    my, detector] }, defaults)).toThrow()
  expect(() => simulateScope(scene, { ...defaults, dtS: 0 })).toThrow()
})
