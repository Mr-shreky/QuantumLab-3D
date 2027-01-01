import { Ajv2020 } from 'ajv/dist/2020.js'
import sceneSchema from '../../schemas/scene.schema.json'
import datasetSchema from '../../schemas/daq.schema.json'
import type { Dataset } from './daq'
import { SOURCE_RETURN, type SceneDocument } from './scene'

// Регистрация локальной схемы разрешает $ref из DAQ без сети.
const ajv = new Ajv2020({ ownProperties: true, strict: true })
const matchesScene = ajv.compile<SceneDocument>(sceneSchema)
const matchesDataset = ajv.compile<Dataset>(datasetSchema)

function validSceneFields({ camera, objects }: SceneDocument): boolean {
  const ids = new Set(objects.map(({ id }) => id))
  return ids.size === objects.length && !ids.has(SOURCE_RETURN)
    && camera.positionM.some((value, index) => value !== camera.targetM[index])
}

// Проверяем уже разобранный JSON. Лимит размера файла проверяется до разбора.
export function validateScene(value: unknown): value is SceneDocument {
  return matchesScene(value) && validSceneFields(value)
}

export function validateDataset(value: unknown): value is Dataset {
  if (!matchesDataset(value)) return false
  const { metadata: meta, rows, columns } = value
  const { scan } = meta
  if (!validSceneFields(meta.scene)) return false
  if ((meta.mode === 'scan') !== (scan !== null)) return false
  if (scan && scan.unit !== (scan.parameter === 'phaseRad' ? 'rad' : 'm')) return false
  if ((meta.source_mode === 'laser') !== (meta.photons_per_sample === null)) return false
  if (meta.shot_noise !== (meta.measurement_kind === 'sampled')) return false
  if (rows.length !== meta.n_rows || rows.length > meta.n_samples) return false
  if (meta.completed && rows.length !== meta.n_samples) return false
  const expected = new Map([['time_s', 's'], ['emitted_count', 'counts'], ['unregistered_count', 'counts']])
  if (scan) expected.set('scan_value', scan.unit)
  const ids = meta.scene.objects.filter(o => o.type === 'detector').map(o => o.id)
  if (columns.includes(SOURCE_RETURN + '_counts')) ids.push(SOURCE_RETURN)
  if (meta.detector_ids.length !== ids.length || !ids.every(id => meta.detector_ids.includes(id))) return false
  for (const id of ids) {
    for (const suffix of ['expected_counts', 'counts', 'signal']) {
      if (expected.has(id + '_' + suffix)) return false
      expected.set(id + '_' + suffix, 'counts')
    }
  }
  return columns.length === expected.size && new Set(columns).size === columns.length
    && rows.every(row => row.length === columns.length)
    && Object.keys(meta.units).length === columns.length
    && columns.every(name => Object.hasOwn(meta.units, name) && expected.get(name) === meta.units[name])
}
