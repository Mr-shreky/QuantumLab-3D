import {
  SOURCE_RETURN, type Complex, type PathContribution, type SceneDocument,
  type SolverOptions, type TerminalOutcome,
} from '../contracts'
import { add, intensity } from './complex'
import { difference, dot, offset, sameRay, type Ray } from './geometry'

export interface Terminal extends Ray {
  detectorId: string | null
  opticalLengthM: number
  amplitude: Complex
  elementIds: string[]
}

// В одном запуске источник и длина волны общие. Сравнение попарное:
// если A≈B и B≈C, но A≉C, результат зависел бы от порядка обхода.
function group(paths: Terminal[], options: SolverOptions) {
  const groups: Terminal[][] = []
  for (const path of paths) {
    let match: Terminal[] | undefined
    for (const mode of groups) {
      if (mode[0].detectorId !== path.detectorId) continue
      let count = 0
      for (const other of mode) {
        if (sameRay(path, other, options)) {
          count++
        } else if (path.detectorId === null) {
          // Коллинеарные открытые лучи с разными последними поверхностями
          // не имеют однозначной общей плоскости отсчёта фазы в этой модели.
          const t = dot(difference(other.origin, path.origin), path.direction)
          const projected = offset(path.origin, path.direction, t)
          if (sameRay({ origin: projected, direction: path.direction }, other, options)) return
        }
      }
      if (!count) continue
      if (match || count !== mode.length) return
      match = mode
    }
    if (match) match.push(path)
    else groups.push([path])
  }
  return groups
}

export function measure(paths: Terminal[], scene: SceneDocument, options: SolverOptions) {
  const groups = group(paths, options)
  if (!groups) return
  const contributions: PathContribution[] = []
  const efficiencies = new Map<string, number>()
  for (const o of scene.objects) {
    if (o.type === 'detector') efficiencies.set(o.id, o.params.efficiency)
  }
  const incident = new Map<string, number>()
  let escaped = 0
  for (const [index, mode] of groups.entries()) {
    const { detectorId } = mode[0]
    const amplitude = mode.reduce((sum, p) => add(sum, p.amplitude), { re: 0, im: 0 })
    if (detectorId === null) {
      escaped += intensity(amplitude)
      continue
    }
    if (detectorId === SOURCE_RETURN) efficiencies.set(SOURCE_RETURN, 1)
    incident.set(detectorId, (incident.get(detectorId) ?? 0) + intensity(amplitude))
    for (const { opticalLengthM, amplitude, elementIds } of mode) {
      contributions.push({ detectorId, modeId: String(index), opticalLengthM, amplitude, elementIds })
    }
  }

  const outcomes: TerminalOutcome[] = []
  const detectorProbabilities: Record<string, number> = {}
  let unregisteredProbability = escaped
  if (escaped > 0) outcomes.push({ kind: 'escaped', probability: escaped })
  for (const detectorId of [...efficiencies.keys()].sort()) {
    const eta = efficiencies.get(detectorId)!
    const power = incident.get(detectorId) ?? 0
    const lost = (1 - eta) * power
    detectorProbabilities[detectorId] = eta * power
    outcomes.push({ kind: 'detection', detectorId, probability: eta * power })
    if (lost > 0) outcomes.push({ kind: 'unregistered', detectorId, probability: lost })
    unregisteredProbability += lost
  }
  return { contributions, outcomes, detectorProbabilities, unregisteredProbability }
}
