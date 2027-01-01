import {
  type DAQConfig, type Dataset, type DatasetMetadata, type Generate, type Scan,
  type SceneDocument, type SceneObject, type SolveResult, validateScene,
} from '../contracts'
import { solve } from '../physics'
import { categorical, gaussian, mulberry32, poisson } from './random'

const EVENT_LIMIT = 10_000_000

interface Options {
  revision?: number
  signal?: AbortSignal
  onProgress?: (rows: number) => void
}

type Success = Extract<SolveResult, { status: 'ok' }>

function checkConfig(scene: SceneDocument, config: DAQConfig) {
  const { nSamples, dtS, seed, electronicSigmaCounts, scan } = config
  if (!Number.isInteger(nSamples) || nSamples < 2 || nSamples > 100_000)
    throw new RangeError('Число точек должно быть целым от 2 до 100000.')
  if (!(dtS > 0) || !Number.isFinite((nSamples - 1) * dtS))
    throw new RangeError('Нужны положительный шаг времени и конечная длительность.')
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff)
    throw new RangeError('Seed должен быть целым от 0 до 4294967295.')
  if (!Number.isFinite(electronicSigmaCounts) || electronicSigmaCounts < 0)
    throw new RangeError('Укажите конечное σ ≥ 0.')
  if (scan) {
    const target = scene.objects.find(o => o.id === scan.elementId)
    const valid = scan.parameter === 'phaseRad'
      ? target?.type === 'phasePlate' && scan.unit === 'rad'
      : (target?.type === 'laser' || target?.type === 'singlePhoton') && scan.unit === 'm'
    if (!valid || !Number.isFinite(scan.end - scan.start))
      throw new RangeError('Проверьте элемент, единицы и границы сканирования.')
  }
  const mean = config.sourceMode === 'laser' ? config.rateHz * dtS : config.photonsPerSample
  if (!(mean > 0 && mean <= 100_000)
    || (config.sourceMode === 'single_photon' && !Number.isInteger(mean)))
    throw new RangeError('Нужно положительное число фотонов на точку до 100000, для одиночных фотонов — целое.')
  if (mean * nSamples > EVENT_LIMIT) throw new RangeError('Бюджет серии — до 10⁷ фотонов.')
  return mean
}

function scanObject(o: SceneObject, scan: Scan, value: number): SceneObject {
  if (o.id !== scan.elementId) return o
  switch (o.type) {
    case 'phasePlate': return { ...o, params: { phaseRad: value } }
    case 'laser': return { ...o, params: { ...o.params, wavelengthM: value } }
    case 'singlePhoton': return { ...o, params: { wavelengthM: value } }
    default: throw new Error('Параметр сканирования недоступен.')
  }
}

function columnUnits(ids: string[], scan: Scan | null) {
  const units: Record<string, DatasetMetadata['units'][string]> = { time_s: 's' }
  if (scan) units.scan_value = scan.unit
  for (const id of ids) {
    for (const suffix of ['expected_counts', 'counts', 'signal']) {
      const column = id + '_' + suffix
      if (Object.hasOwn(units, column)) throw new Error('Совпадают имена столбцов DAQ: ' + column + '. Измените ID одного из детекторов в инспекторе.')
      units[column] = 'counts'
    }
  }
  units.emitted_count = 'counts'
  units.unregistered_count = 'counts'
  return units
}

export const generate: Generate = ({ scene, revision, config }) => acquire(scene, config, { revision })

export async function acquire(input: SceneDocument, settings: DAQConfig, options: Options = {}): Promise<Dataset> {
  const { signal, onProgress, revision = 0 } = options
  const scene = structuredClone(input)
  const config = structuredClone(settings)
  const { nSamples, dtS, scan, seed, shotNoise, electronicSigmaCounts } = config
  if (!validateScene(scene)) throw new Error('Точка 0: сцена не соответствует формату v1.')
  const mean = checkConfig(scene, config)
  const photons = mulberry32(seed)
  // Сдвиг на полпериода: изменение σ не меняет последовательность событий.
  const electronics = mulberry32(seed ^ 0x80000000)
  let budget = EVENT_LIMIT

  function point(i: number) {
    const row = [i * dtS]
    let current = scene
    if (scan) {
      const x = i === nSamples - 1 ? scan.end : scan.start + (scan.end - scan.start) * i / (nSamples - 1)
      row.push(x)
      current = { ...scene, objects: scene.objects.map(o => scanObject(o, scan, x)) }
    }
    const result = solve(current, revision)
    if (result.status !== 'ok')
      throw new Error(`Точка ${i} (${result.status}): ${result.diagnostics[0]?.message}`)
    return { row, result }
  }

  let deadline = performance.now() + 12
  const first = point(0)
  const source = scene.objects.find(o => o.type === 'laser' || o.type === 'singlePhoton')
  if (config.sourceMode === 'laser'
    ? source?.type !== 'laser' || config.rateHz !== source.params.rateHz
    : source?.type !== 'singlePhoton')
    throw new Error('Параметры источника DAQ не совпадают со сценой.')
  const ids = Object.keys(first.result.detectorProbabilities).sort()
  if (!ids.length) throw new Error('В сцене нет каналов регистрации.')
  const units = columnUnits(ids, scan)

  function measure(row: number[], result: Success) {
    const probabilities = ids.map(id => result.detectorProbabilities[id])
    if (Object.keys(result.detectorProbabilities).length !== ids.length || !probabilities.every(Number.isFinite))
      throw new Error('При сканировании изменились каналы регистрации.')
    const emitted = shotNoise && config.sourceMode === 'laser' ? poisson(mean, photons, budget) : mean
    budget -= emitted
    const counts = shotNoise ? categorical(probabilities, emitted, photons) : null
    for (const [j, p] of probabilities.entries()) {
      const expected = mean * p
      const count = counts ? counts[j] : expected
      const signal = electronicSigmaCounts ? count + electronicSigmaCounts * gaussian(electronics) : count
      row.push(expected, count, signal)
    }
    row.push(emitted, counts ? counts[ids.length] : mean * result.unregisteredProbability)
    if (!row.every(Number.isFinite)) throw new RangeError('Переполнение чисел при измерении.')
    return row
  }

  const rows: number[][] = []
  for (let i = 0; i < nSamples && !signal?.aborted; i++) {
    const { row, result } = i ? point(i) : first
    rows.push(measure(row, result))
    if (rows.length === nSamples || rows.length % 256 === 0 || performance.now() >= deadline) {
      onProgress?.(rows.length)
      if (rows.length < nSamples && !signal?.aborted) {
        await new Promise(resolve => setTimeout(resolve, 0))
        deadline = performance.now() + 12
      }
    }
  }

  const metadata: DatasetMetadata = {
    format: 'quantumlab-daq', version: 1, synthetic: true, scene,
    ...(scan ? { mode: 'scan', scan } : { mode: 'time', scan: null }),
    ...(config.sourceMode === 'laser'
      ? { source_mode: 'laser', photons_per_sample: null }
      : { source_mode: 'single_photon', photons_per_sample: config.photonsPerSample }),
    dt_s: dtS, n_samples: nSamples, n_rows: rows.length, completed: rows.length === nSamples,
    seed, rng_version: 'mulberry32-v1', shot_noise: shotNoise, electronic_sigma_counts: electronicSigmaCounts,
    measurement_kind: shotNoise ? 'sampled' : 'expected', detector_ids: ids, units,
  }
  return { metadata, columns: Object.keys(units), rows }
}

export function serialize(data: Dataset, format: 'txt' | 'csv' | 'json' | 'meta'): string {
  if (format === 'json') return JSON.stringify(data) + '\n'
  if (format === 'meta') return JSON.stringify(data.metadata) + '\n'
  const separator = format === 'txt' ? '\t' : ','
  const lines = format === 'txt'
    ? ['# QuantumLab-DAQ v1', '# metadata: ' + JSON.stringify(data.metadata)] : []
  lines.push(data.columns.join(separator))
  for (const row of data.rows) lines.push(row.join(separator))
  return lines.join('\n') + '\n'
}
