import {
  DEFAULT_SOLVER_OPTIONS, SOURCE_RETURN, validateScene, type Complex,
  type Solve, type SolveResult, type SolverOptions, type TraceSegment,
} from '../contracts'
import { multiply, phase, propagation, splitter } from './complex'
import { nearest, offset, reflect, sameRay, surface, type Ray } from './geometry'
import { measure, type Terminal } from './modes'

interface Visit extends Ray {
  id: string
}

interface Path extends Ray {
  pathId: string
  portId: string
  amplitude: Complex
  opticalLengthM: number
  visits: Visit[]
}

function validOptions(o: SolverOptions) {
  return Number.isSafeInteger(o.maxPaths) && o.maxPaths > 0
    && Number.isSafeInteger(o.maxInteractions) && o.maxInteractions > 0
    && Number.isFinite(o.positionToleranceM) && o.positionToleranceM > 0
    && o.angularToleranceRad > 0 && o.angularToleranceRad <= Math.PI
}

export const solve: Solve = (scene, revision, options = DEFAULT_SOLVER_OPTIONS) => {
  const segments: TraceSegment[] = []
  function stop(status: 'invalid' | 'unsupported' | 'truncated', code: string, message: string,
    elementId?: string): SolveResult {
    return { status, revision, segments, contributions: [], diagnostics: [{ code, message, elementId }] }
  }
  if (!validOptions(options)) return stop('invalid', 'options', 'Некорректные параметры трассировки.')
  if (!validateScene(scene)) return stop('invalid', 'scene', 'Сцена не соответствует формату v1.')
  const sources = scene.objects.filter(o => o.type === 'laser' || o.type === 'singlePhoton')
  if (!sources.length) return stop('invalid', 'no_source', 'Добавьте источник света.')
  if (sources.length > 1) return stop('unsupported', 'many_sources', 'Поддерживается один источник.')

  const source = sources[0]
  const { wavelengthM } = source.params
  const surfaces = scene.objects.map(surface)
  const pending: Path[] = [{
    pathId: '0', portId: 'source', visits: [], opticalLengthM: 0, amplitude: { re: 1, im: 0 },
    origin: source.positionM, direction: surface(source).normal,
  }]
  const paths: Terminal[] = []
  let pathCount = 1

  while (pending.length) {
    const path = pending.pop()!
    const { pathId, portId, origin, direction, visits } = path
    const depth = visits.length
    const hit = nearest(path, surfaces, visits.at(-1)?.id ?? source.id)
    if (hit === 'ambiguous') return stop('unsupported', 'coincident', 'Поверхности совпадают в точке пересечения.')
    // amp у начала сегмента. Для ушедшего луча 1 м только для отображения.
    segments.push({
      pathId, portId, depth, wavelengthM, sourceId: source.id, amp: path.amplitude,
      fromM: origin, toM: hit?.point ?? offset(origin, direction, 1), elementId: hit?.surface.object.id ?? null,
    })
    if (!hit) {
      paths.push({ ...path, detectorId: null, elementIds: [source.id, ...visits.map(v => v.id)] })
      continue
    }

    const { point, distance } = hit
    const { object, normal } = hit.surface
    const { id } = object
    if (depth >= options.maxInteractions) {
      return stop('truncated', 'max_interactions', 'Превышен предел числа взаимодействий.', id)
    }
    const visit = { id, origin: point, direction }
    if (visits.some(v => v.id === id && sameRay(v, visit, options))) {
      return stop('unsupported', 'cycle', 'Луч повторно вошёл в тот же порт. Обнаружен цикл.', id)
    }

    const amplitude = multiply(path.amplitude, propagation(distance, wavelengthM, hit.distanceError))
    const opticalLengthM = path.opticalLengthM + distance
    const next = { pathId, origin: point, direction, opticalLengthM, visits: [...visits, visit] }
    switch (object.type) {
      case 'laser':
      case 'singlePhoton':
      case 'detector':
        paths.push({
          origin: point, direction, amplitude, opticalLengthM,
          detectorId: object.type === 'detector' ? id : SOURCE_RETURN,
          elementIds: [source.id, ...next.visits.map(v => v.id)],
        })
        break
      case 'phasePlate':
        pending.push({ ...next, portId: 't', amplitude: multiply(amplitude, phase(object.params.phaseRad)) })
        break
      case 'mirror':
        pending.push({
          ...next, portId: 'r', direction: reflect(direction, normal),
          amplitude: { re: -amplitude.re, im: -amplitude.im },
        })
        break
      case 'plateSplitter':
      case 'cubeSplitter': {
        const { reflectance } = object.params
        const { t, r } = splitter(reflectance)
        // Нулевые ветви не засчитываются в лимит и не создают ложных циклов.
        if (reflectance > 0 && reflectance < 1 && ++pathCount > options.maxPaths) {
          return stop('truncated', 'max_paths', 'Превышен предел числа путей.', id)
        }
        if (reflectance > 0) {
          pending.push({
            ...next, pathId: pathId + 'r', portId: 'r',
            direction: reflect(direction, normal), amplitude: multiply(amplitude, r),
          })
        }
        if (reflectance < 1) {
          pending.push({ ...next, pathId: pathId + 't', portId: 't', amplitude: multiply(amplitude, t) })
        }
        break
      }
    }
  }

  const result = measure(paths, scene, options)
  if (!result) return stop('unsupported', 'ambiguous_modes', 'Нельзя однозначно разделить конечные моды.')
  const total = result.outcomes.reduce((sum, o) => sum + o.probability, 0)
  if (!Number.isFinite(total) || Math.abs(total - 1) > 1e-8) {
    return stop('invalid', 'normalization', 'Сумма вероятностей вне допуска. Проверьте совмещение лучей.')
  }
  return { status: 'ok', revision, segments, diagnostics: [], ...result }
}
