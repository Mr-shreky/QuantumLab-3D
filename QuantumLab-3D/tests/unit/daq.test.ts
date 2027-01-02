import { expect, it } from 'vitest'
import mziText from '../../examples/mach_zehnder.qlab?raw'
import michelsonText from '../../examples/michelson.qlab?raw'
import { validateDataset, type Dataset, type SceneDocument, type SceneObject } from '../../src/contracts'
import { acquire, serialize } from '../../src/daq'
import { gaussian, mulberry32, poisson } from '../../src/daq/random'

const mzi: SceneDocument = JSON.parse(mziText)
const michelson: SceneDocument = JSON.parse(michelsonText)
const [source, splitter, , , , , d0, d1] = mzi.objects
const laser: SceneObject = { ...source, type: 'laser', params: { wavelengthM: 632.8e-9, rateHz: 10_000 } }
const bench: SceneDocument = { ...mzi, objects: [
  source,
  { ...splitter, type: 'plateSplitter', params: { reflectance: 0.3 } },
  { ...d1, positionM: [0.1, 0, 0.05] },
  { ...d0, positionM: [0, 0.1, 0.05] },
] }
const fixed = {
  sourceMode: 'single_photon', photonsPerSample: 100, mode: 'time', scan: null,
  dtS: 0.01, nSamples: 10_000, seed: 42, shotNoise: true, electronicSigmaCounts: 0,
} as const
const scan = {
  ...fixed, mode: 'scan', shotNoise: false, nSamples: 5,
  scan: { elementId: 'phase', parameter: 'phaseRad', unit: 'rad', start: 0, end: 2 * Math.PI },
} as const

function column(data: Dataset, name: string) {
  const index = data.columns.indexOf(name)
  expect(index).toBeGreaterThanOrEqual(0)
  return data.rows.map(row => row[index])
}

function mean(values: number[]) {
  return values.reduce((a, b) => a + b, 0) / values.length
}

function covariance(a: number[], b = a) {
  const x = mean(a)
  const y = mean(b)
  return a.reduce((sum, v, i) => sum + (v - x) * (b[i] - y), 0) / (a.length - 1)
}

it('D01 mulberry32-v1, одинаковые наблюдения независимо от порядка объектов', async () => {
  const next = mulberry32(42)
  expect(Array.from({ length: 6 }, () => next() * 2 ** 32))
    .toEqual([2581720956, 1925393290, 3661312704, 2876485805, 750819978, 2261697747])
  const config = { ...fixed, nSamples: 10, electronicSigmaCounts: 5 }
  const data = await acquire(bench, config)
  expect(data.metadata.detector_ids).toEqual(['d0', 'd1'])
  expect((await acquire(bench, config)).rows).toEqual(data.rows)
  expect((await acquire({ ...bench, objects: [...bench.objects].reverse() }, config)).rows).toEqual(data.rows)
})

it('D02 фиксированное N, p=0.3, ковариация каналов', async () => {
  const data = await acquire(bench, fixed)
  const a = column(data, 'd0_counts')
  const b = column(data, 'd1_counts')
  expect(a).toHaveLength(10_000)
  expect(a.every((v, i) => Number.isInteger(v) && v >= 0 && v + b[i] === 100)).toBe(true)
  expect(Math.abs(mean(a) - 30)).toBeLessThan(5 * Math.sqrt(21 / a.length))
  expect(Math.abs(covariance(a) - 21)).toBeLessThan(2.1)
  expect(Math.abs(covariance(a, b) + 21)).toBeLessThan(2.1)
})

it('D03 пуассоновский источник, λ=100, p=0.3, независимые каналы', async () => {
  const scene = { ...bench, objects: [laser, ...bench.objects.slice(1)] }
  const config = { ...fixed, sourceMode: 'laser', rateHz: 10_000 } as const
  const data = await acquire(scene, config)
  expect(validateDataset(data)).toBe(true)
  const a = column(data, 'd0_counts')
  const b = column(data, 'd1_counts')
  const emitted = column(data, 'emitted_count')
  expect(a.every((v, i) => v + b[i] === emitted[i])).toBe(true)
  for (const [values, lambda] of [[a, 30], [b, 70], [emitted, 100]] as const) {
    expect(values.every(v => Number.isInteger(v) && v >= 0)).toBe(true)
    expect(Math.abs(mean(values) - lambda)).toBeLessThan(5 * Math.sqrt(lambda / values.length))
    expect(Math.abs(covariance(values) - lambda)).toBeLessThan(0.1 * lambda)
  }
  expect(Math.abs(covariance(a, b))).toBeLessThan(5 * Math.sqrt(30 * 70 / a.length))
  expect(() => poisson(10, () => 0.5, 1)).toThrow(/бюджет/)
  const dim = await acquire(scene, { ...config, dtS: 0.00005, nSamples: 2, shotNoise: false })
  expect(column(dim, 'emitted_count')).toEqual([0.5, 0.5])
})

it('D04 электроника σ=5 не изменяет counts, сигнал может быть отрицательным', async () => {
  const config = { ...fixed, photonsPerSample: 1 }
  const data = await acquire(bench, { ...config, electronicSigmaCounts: 5 })
  const counts = column(data, 'd0_counts')
  expect(counts).toEqual(column(await acquire(bench, config), 'd0_counts'))
  const signal = column(data, 'd0_signal')
  expect(Math.min(...signal)).toBeLessThan(0)
  const residual = signal.map((v, i) => v - counts[i])
  expect(Math.abs(mean(residual))).toBeLessThan(25 / Math.sqrt(signal.length))
  expect(Math.abs(Math.sqrt(covariance(residual)) - 5)).toBeLessThan(0.25)
  expect(Number.isFinite(gaussian(() => 0))).toBe(true)
})

it('D05 сканирование фазы, длины волны и возвратный порт', async () => {
  const before = structuredClone(mzi)
  const data = await acquire(mzi, scan)
  expect(mzi).toEqual(before)
  expect(data.metadata.scene).toEqual(before)
  expect(column(data, 'time_s')).toEqual([0, 0.01, 0.02, 0.03, 0.04])
  expect(column(data, 'scan_value')).toEqual([0, Math.PI / 2, Math.PI, 1.5 * Math.PI, 2 * Math.PI])
  column(data, 'd0_counts').forEach((v, i) => expect(v).toBeCloseTo([0, 50, 100, 50, 0][i], 6))
  column(data, 'd1_counts').forEach((v, i) => expect(v).toBeCloseTo([100, 50, 0, 50, 100][i], 6))
  const wavelength = await acquire(michelson, { ...scan, nSamples: 2,
    scan: { parameter: 'wavelengthM', unit: 'm', elementId: 'source', start: 700e-9, end: 400e-9 } })
  expect(column(wavelength, 'scan_value')).toEqual([700e-9, 400e-9])
  expect(wavelength.metadata.detector_ids).toEqual(['d0', 'source_return'])
  expect(validateDataset(wavelength)).toBe(true)
})

it('D05 потери и уход луча входят в число незарегистрированных событий', async () => {
  const scene: SceneDocument = { ...bench, objects: [
    source, bench.objects[1], { ...bench.objects[3], type: 'detector', params: { efficiency: 0.5 } },
  ] }
  for (const shotNoise of [true, false]) {
    const data = await acquire(scene, { ...fixed, nSamples: 50, photonsPerSample: 3, shotNoise })
    const missed = column(data, 'unregistered_count')
    const counts = column(data, 'd0_counts')
    expect(column(data, 'd0_expected_counts')[0]).toBeCloseTo(0.45, 10)
    counts.forEach((v, i) => expect(v + missed[i]).toBeCloseTo(3, 10))
    if (!shotNoise) expect(missed[0]).toBeCloseTo(2.55, 10)
  }
})

it('D05 прогресс, прерывание на границе пакета, снимок сцены и настроек', async () => {
  const controller = new AbortController()
  const scene = { ...bench }
  const config = { ...fixed, nSamples: 1000 }
  let progress = 0
  const pending = acquire(scene, config, {
    signal: controller.signal,
    onProgress(n) {
      progress = n
      if (n > 256) controller.abort()
    },
  })
  scene.title = 'Новая сцена'
  config.nSamples = 2
  const partial = await pending
  expect(validateDataset(partial)).toBe(true)
  expect(partial.metadata.scene).toEqual(bench)
  expect(partial.metadata).toMatchObject({ n_rows: progress, completed: false, n_samples: 1000 })
  expect(progress).toBeGreaterThan(256)
  expect(progress).toBeLessThan(1000)
  expect((await acquire(scene, config, { signal: controller.signal })).rows).toHaveLength(0)
})

it('D05 лимиты и отказ при ошибке решателя с индексом', async () => {
  for (const patch of [
    { nSamples: 1 }, { nSamples: 100001 }, { dtS: 0 }, { seed: -1 }, { seed: 2 ** 32 },
    { electronicSigmaCounts: -1 }, { photonsPerSample: 0 }, { photonsPerSample: 0.5 },
    { photonsPerSample: 100001, nSamples: 2 }, { photonsPerSample: 1001 },
  ]) await expect(acquire(bench, { ...fixed, ...patch })).rejects.toThrow(RangeError)
  await expect(acquire({ ...bench, objects: [...bench.objects, { ...source, id: 'other' }] }, fixed))
    .rejects.toThrow(/0 .*unsupported/)
  await expect(acquire(mzi, { ...scan, nSamples: 2,
    scan: { parameter: 'wavelengthM', unit: 'm', elementId: 'source', start: 700e-9, end: 1e-9 } }))
    .rejects.toThrow(/1 .*invalid/)
})

it('D06 точный числовой roundtrip, TXT, CSV с метаданными, JSON', async () => {
  const data = await acquire(mzi, { ...scan, electronicSigmaCounts: 0.25 })
  expect(validateDataset(data)).toBe(true)
  expect(JSON.parse(serialize(data, 'json'))).toEqual(data)
  expect(JSON.parse(serialize(data, 'meta'))).toEqual(data.metadata)
  for (const format of ['txt', 'csv'] as const) {
    const text = serialize(data, format)
    expect(text).not.toMatch(/[\r\uFEFF]/)
    expect(text.endsWith('\n')).toBe(true)
    const lines = text.trimEnd().split('\n')
    if (format === 'txt') {
      expect(lines.shift()).toBe('# QuantumLab-DAQ v1')
      expect(lines.shift()).toBe('# metadata: ' + JSON.stringify(data.metadata))
    }
    const delimiter = format === 'txt' ? '\t' : ','
    expect(lines.shift()?.split(delimiter)).toEqual(data.columns)
    expect(lines.map(line => line.split(delimiter).map(Number))).toEqual(data.rows)
  }
})

it('НТО-1 Майкельсон: отсчёты обоих выходов за период смещения зеркала', async () => {
  const wavelengthM = 632.8e-9
  const config = { ...fixed, shotNoise: false, nSamples: 2 }
  for (let i = 0; i <= 8; i++) {
    const shiftM = wavelengthM * i / 16
    const objects = michelson.objects.map((o): SceneObject => {
      if (o.id !== 'mx') return o
      const [x, y, z] = o.positionM
      return { ...o, positionM: [x + shiftM, y, z] }
    })
    const data = await acquire({ ...michelson, objects }, config)
    expect(data.rows).toHaveLength(config.nSamples)
    const bright = Math.cos(2 * Math.PI * shiftM / wavelengthM) ** 2
    for (const v of column(data, 'd0_counts')) expect(v).toBeCloseTo(100 * bright, 6)
    for (const v of column(data, 'source_return_counts')) expect(v).toBeCloseTo(100 * (1 - bright), 6)
  }
})
