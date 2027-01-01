import { describe, expect, it } from 'vitest'
import sceneText from '../../examples/mach_zehnder.qlab?raw'
import dataset from '../../examples/phase_scan.json'
import { validateDataset, validateScene } from '../../src/contracts'

const { scene, scan } = dataset.metadata
const [source, splitter] = scene.objects

describe('SceneDocument v1', () => {
  it('принимает пример .qlab и пустой стол', () => {
    const example: unknown = JSON.parse(sceneText)
    expect(validateScene(example)).toBe(true)
    expect(example).toEqual(scene)
    expect(validateScene({ ...scene, objects: [] })).toBe(true)
  })

  it.each([
    { version: 2 },
    { extra: 'unknown' },
    { objects: [source, source] },
    { objects: [{ ...source, id: 'source_return' }] },
    { objects: [{ ...source, type: 'unknown' }] },
    { objects: [{ ...source, positionM: [NaN, 0, 0] }] },
    { objects: [{ ...splitter, params: { reflectance: 1.1 } }] },
    { objects: [{ ...splitter, params: { reflectance: '0.5' } }] },
    { camera: { ...scene.camera, targetM: scene.camera.positionM } },
  ])('отклоняет некорректную сцену №%#', patch => {
    expect(validateScene({ ...scene, ...patch })).toBe(false)
  })
})

describe('Dataset v1', () => {
  it('принимает эталонный скан и прерванную серию', () => {
    expect(validateDataset(dataset)).toBe(true)
    const metadata = { ...dataset.metadata, completed: false, n_rows: 1 }
    expect(validateDataset({ ...dataset, metadata, rows: dataset.rows.slice(0, 1) })).toBe(true)
  })

  it.each([
    { synthetic: false },
    { scene: { ...scene, version: 2 } },
    { scene: { ...scene, objects: [source, source] } },
    { seed: 2 ** 32 },
    { n_rows: 3 },
    { scan: null },
    { scan: { ...scan, unit: 'm' } },
    { photons_per_sample: null },
    { measurement_kind: 'sampled' },
    { units: {} },
  ])('отклоняет некорректные метаданные №%#', patch => {
    const metadata = { ...dataset.metadata, ...patch }
    expect(validateDataset({ ...dataset, metadata })).toBe(false)
  })

  it('требует полную строку чисел для каждого отсчёта', () => {
    const rows = dataset.rows.map(row => row.slice(1))
    expect(validateDataset({ ...dataset, rows })).toBe(false)
  })
})

it.each(['time_s', 'd0_counts', 'scan_value'])('требует столбец %s даже при замене ключа в units', name => {
  const units: Record<string, string> = { ...dataset.metadata.units }
  units.foo = units[name]
  delete units[name]
  const columns = dataset.columns.map(key => key === name ? 'foo' : key)
  expect(validateDataset({ ...dataset, columns, metadata: { ...dataset.metadata, units } })).toBe(false)
})

it('проверяет единицы времени', () => {
  const units = { ...dataset.metadata.units, time_s: 'ms' }
  expect(validateDataset({ ...dataset, metadata: { ...dataset.metadata, units } })).toBe(false)
})
