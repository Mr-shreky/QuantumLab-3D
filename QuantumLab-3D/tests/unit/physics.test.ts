import { expect, it } from 'vitest'
import mziText from '../../examples/mach_zehnder.qlab?raw'
import michelsonText from '../../examples/michelson.qlab?raw'
import {
  DEFAULT_SOLVER_OPTIONS, validateScene, type SceneDocument, type SceneObject,
} from '../../src/contracts'
import { solve } from '../../src/physics'
import { add, multiply, splitter, intensity } from '../../src/physics/complex'
import { reflect } from '../../src/physics/geometry'

const { PI, sin, cos } = Math
const lambda = 632.8e-9

function fixture(text: string) {
  const scene: unknown = JSON.parse(text)
  if (!validateScene(scene)) throw new Error('Неверный формат эталонной сцены')
  return scene
}

const mzi = fixture(mziText)
const michelson = fixture(michelsonText)
const [source, bs, mx, , detector] = michelson.objects

function check(objects: readonly SceneObject[]) {
  const result = solve({ ...mzi, objects }, 5)
  if (result.status !== 'ok') throw new Error(JSON.stringify(result.diagnostics))
  const registered = Object.values(result.detectorProbabilities).reduce((a, b) => a + b, 0)
  expect(Math.abs(registered + result.unregisteredProbability - 1)).toBeLessThan(1e-8)
  const total = result.outcomes.reduce((sum, o) => sum + o.probability, 0)
  expect(Math.abs(total - 1)).toBeLessThan(1e-8)
  return result
}

function configure(scene: SceneDocument, phaseRad: number, reflectance = 0.5) {
  return scene.objects.map(o => {
    switch (o.type) {
      case 'phasePlate': return { ...o, params: { phaseRad } }
      case 'plateSplitter':
      case 'cubeSplitter': return { ...o, params: { reflectance } }
      default: return o
    }
  })
}

it.each([0, 0.2, 0.5, 1])('P01 B†B = I для R=%d', r => {
  const { t, r: reflection } = splitter(r)
  expect(t.re).toBeCloseTo(Math.sqrt(1 - r), 13)
  expect(reflection.im).toBeCloseTo(Math.sqrt(r), 13)
  expect(intensity(t) + intensity(reflection)).toBeCloseTo(1, 13)
  const cross = add(
    multiply({ re: t.re, im: -t.im }, reflection),
    multiply({ re: reflection.re, im: -reflection.im }, t),
  )
  expect(Math.sqrt(intensity(cross))).toBeLessThan(1e-12)
  expect(multiply({ re: 2, im: 3 }, { re: 1, im: 4 })).toEqual({ re: -10, im: 11 })
})

it('P02 ближайшая конечная апертура, параллельность, обратная сторона, поворот в плоскости', () => {
  const front: SceneObject = { ...detector, positionM: [0.4, 0, 0.05], rotationRad: [0, -PI / 2, 0] }
  const corner: SceneObject = {
    ...front, id: 'near', positionM: [0, 0.009, 0.069], apertureM: [0.04, 0.02],
  }
  const back: SceneObject = { ...front, id: 'back', rotationRad: [0, PI / 2, 0], positionM: [-0.05, 0, 0.05] }
  const parallel: SceneObject = { ...front, id: 'parallel', rotationRad: [0, 0, 0], positionM: [0.2, 0, 0.05] }
  for (const z of [0, PI / 2]) {
    const near: SceneObject = { ...corner, rotationRad: [0, -PI / 2, z] }
    const result = check([source, front, parallel, back, near])
    expect(result.detectorProbabilities.near).toBe(z === 0 ? 1 : 0)
    expect(result.detectorProbabilities.d0).toBe(z === 0 ? 0 : 1)
    expect(result.contributions[0].opticalLengthM).toBeCloseTo(z === 0 ? 0.1 : 0.5, 12)
  }
})

it('P03 векторное отражение в 3D сохраняет норму', () => {
  const h = 1 / Math.sqrt(3)
  const reflected = reflect([0, 0, 1], [h, h, h])
  expect(Math.hypot(...reflected)).toBeCloseTo(1, 14)
  for (const [i, expected] of [-2 / 3, -2 / 3, 1 / 3].entries()) {
    expect(reflected[i]).toBeCloseTo(expected, 14)
  }
})

it('P03 поворот и перенос всей схемы, нет self-hit или сдвига длины трассы', () => {
  const a = 0.864
  const rotate = (o: SceneObject): SceneObject => {
    const [x, y, z] = o.positionM
    const [rx, ry, rz] = o.rotationRad
    return {
      ...o, rotationRad: [a + rx, ry, rz],
      positionM: [x + 0.17, y * cos(a) - z * sin(a), y * sin(a) + z * cos(a)],
    }
  }
  const thin: SceneObject = {
    ...source, type: 'phasePlate', id: 'thin', params: { phaseRad: 0 },
    positionM: [-0.1 + 4e-8, 0, 0.05],
  }
  const result = check([...configure(mzi, PI / 2), thin].map(rotate))
  expect(result.detectorProbabilities.d0).toBeCloseTo(0.5, 8)
  expect(result.contributions).toHaveLength(4)
  for (const path of result.contributions) {
    expect(path.opticalLengthM).toBeCloseTo(0.6, 14)
    expect(path.elementIds.filter(id => id === 'thin')).toHaveLength(1)
  }
})

it.each([
  [0, 0, 1], [PI / 2, 0.5, 0.5], [PI, 1, 0], [2 * PI, 0, 1],
])('P04 MZI при φ=%d', (phi, d0, d1) => {
  const result = check(configure(mzi, phi))
  expect(result.detectorProbabilities.d0).toBeCloseTo(d0, 8)
  expect(result.detectorProbabilities.d1).toBeCloseTo(d1, 8)
  expect(result.detectorProbabilities).not.toHaveProperty('source_return')
})

it.each([0, 0.2, 0.5, 1])('P05 полный период при одинаковых R=%d', r => {
  for (let i = 0; i <= 32; i++) {
    const phi = 2 * PI * i / 32
    const result = check(configure(mzi, phi, r))
    const bright = 4 * (1 - r) * r * cos(phi / 2) ** 2
    expect(result.detectorProbabilities.d0).toBeCloseTo(1 - bright, 8)
    expect(result.detectorProbabilities.d1).toBeCloseTo(bright, 8)
  }
})

it.each([0, lambda / 4])('P06 возвращённая мода при смещении зеркала на %d м', shift => {
  const objects = michelson.objects.map((o): SceneObject =>
    o.id === 'mx' ? { ...o, positionM: [0.2 + shift, 0, 0.05] } : o)
  const result = check(objects)
  expect(result.detectorProbabilities.source_return).toBeCloseTo(shift ? 1 : 0, 8)
  expect(result.detectorProbabilities.d0).toBeCloseTo(shift ? 0 : 1, 8)
  expect(result.contributions.filter(p => p.detectorId === 'source_return')).toHaveLength(2)
})

it('P07 лучи в одну точку с разными направлениями образуют две моды', () => {
  const objects = configure(mzi, PI / 2).filter(o => o.id !== 'bs2' && o.type !== 'detector')
  const diagonal: SceneObject = {
    ...detector, rotationRad: [PI / 2, -PI / 4, 0], positionM: [0.2, 0.2, 0.05],
  }
  const separate = check([...objects, diagonal])
  expect(separate.detectorProbabilities.d0).toBeCloseTo(1, 12)
  expect(new Set(separate.contributions.map(p => p.modeId)).size).toBe(2)
  const aligned = check(mzi.objects).contributions.filter(p => p.detectorId === 'd0')
  expect(aligned).toHaveLength(2)
  expect(aligned[0].modeId).toBe(aligned[1].modeId)
})

it.each([0, 0.7, 1])('P08 отсутствие зеркала и эффективность %d', efficiency => {
  const objects = mzi.objects.filter(o => o.id !== 'm1')
    .map(o => o.type === 'detector' ? { ...o, params: { efficiency } } : o)
  const result = check(objects)
  expect(result.outcomes.find(o => o.kind === 'escaped')?.probability).toBeCloseTo(0.5, 12)
  expect(result.detectorProbabilities.d0).toBeCloseTo(0.25 * efficiency, 12)
  expect(result.detectorProbabilities.d1).toBeCloseTo(0.25 * efficiency, 12)
  expect(result.unregisteredProbability).toBeCloseTo(1 - 0.5 * efficiency, 12)
})

it('P08 амплитуды открытых выходов складываются когерентно', () => {
  const result = check(mzi.objects.filter(o => o.id !== 'd1'))
  expect(result.unregisteredProbability).toBeCloseTo(1, 12)
  expect(result.detectorProbabilities.d0).toBeCloseTo(0, 12)
})

it('P09 неоднозначность, цикл и лимиты не дают вероятностей', () => {
  const duplicate = { ...bs, id: 'duplicate' }
  const cavity: SceneObject = { ...bs, rotationRad: [0, PI / 2, 0] }
  const cases = [
    [solve({ ...michelson, objects: [source, cavity, mx] }, 1), 'unsupported', 'cycle'],
    [solve({ ...mzi, objects: [...mzi.objects, duplicate] }, 1), 'unsupported', 'coincident'],
    [solve({ ...mzi, objects: [...mzi.objects, { ...source, id: 'extra' }] }, 1), 'unsupported', 'many_sources'],
    [solve({ ...mzi, objects: [] }, 1), 'invalid', 'no_source'],
    [solve(mzi, 1, { ...DEFAULT_SOLVER_OPTIONS, maxPaths: 3 }), 'truncated', 'max_paths'],
    [solve(mzi, 1, { ...DEFAULT_SOLVER_OPTIONS, maxInteractions: 2 }), 'truncated', 'max_interactions'],
  ] as const
  for (const [result, status, code] of cases) {
    expect(result.status).toBe(status)
    expect(result.diagnostics[0].code).toBe(code)
    expect(result).not.toHaveProperty('outcomes')
    expect(result).not.toHaveProperty('detectorProbabilities')
  }
})

it.each([405e-9, lambda, 1064e-9])('P10 двойной проход пластины, изменение плеча и λ=%d', wavelengthM => {
  const shift = 49e-9, phaseRad = 0.27
  const plate: SceneObject = {
    ...source, id: 'plate', type: 'phasePlate', positionM: [0.1, 0, 0.05], params: { phaseRad },
  }
  const objects = michelson.objects.map((o): SceneObject => {
    if (o.id === 'mx') return { ...o, positionM: [0.2 + shift, 0, 0.05] }
    if (o.type === 'singlePhoton') return { ...o, params: { wavelengthM } }
    return o
  })
  const result = check([...objects, plate])
  const p = sin(2 * PI * shift / wavelengthM + phaseRad) ** 2
  expect(result.detectorProbabilities.source_return).toBeCloseTo(p, 8)
  expect(result.detectorProbabilities.d0).toBeCloseTo(1 - p, 8)
})
