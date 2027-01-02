import { SOURCE_RETURN, validateScene, type SceneDocument, type SceneObject } from '../contracts'
import { solve } from '../physics'
import { add, intensity, multiply, phase } from '../physics/complex'

// Подгонка гармонического движения к primer.txt. Фаза привода задана для косинуса.
export const defaults = {
  amplitudeM: 1.6e-6, frequencyHz: 1000, phaseRad: 0.353869, biasRad: -1.378261,
  wavelengthM: 633e-9, fullScaleV: 1.8, dtS: 1e-6, nSamples: 5000,
}

export function displacement(c:typeof defaults,t:number){
  return c.amplitudeM*Math.cos(2*Math.PI*c.frequencyHz*t+c.phaseRad)
}

export function simulateScope(scene: SceneDocument, config: typeof defaults): number[] {
  const { amplitudeM, frequencyHz, phaseRad, biasRad, wavelengthM, fullScaleV, dtS, nSamples } = config
  const depth = 4 * Math.PI * amplitudeM / wavelengthM
  const step = 2 * Math.PI * frequencyHz * dtS
  if (![depth, step * nSamples, phaseRad, biasRad, wavelengthM, fullScaleV, dtS].every(Number.isFinite)
    || amplitudeM < 0 || frequencyHz < 0 || dtS <= 0 || wavelengthM <= 0 || fullScaleV <= 0
    || dtS * (nSamples - 1) > 1e6 || fullScaleV > 1e6
    || !Number.isInteger(nSamples) || nSamples < 2 || nSamples > 100_000)
    throw new Error('Проверьте параметры движения, масштаб напряжения и выборку (2–100000 точек).')

  if (!validateScene(scene)) throw new Error('Некорректная сцена.')
  const detector = scene.objects.find(o => o.type === 'detector')
  const bs = scene.objects.find(o => o.type === 'cubeSplitter' || o.type === 'plateSplitter')
  const mirrors = scene.objects.filter(o => o.type === 'mirror')
  const message = 'Нужна совмещённая схема Майкельсона с одним источником, светоделителем, двумя зеркалами и детектором.'
  if (scene.objects.length !== 5 || !detector || !bs || mirrors.length !== 2) throw new Error(message)

  // При R=0 или 1 solve пропускает нулевые ветви. Проверяем геометрию обеих
  // ветвей при R=1/2, а действительный тёмный выход учитываем в масштабе.
  const dark = bs.params.reflectance === 0 || bs.params.reflectance === 1
  const objects = scene.objects.map((o): SceneObject => {
    if (o.type === 'laser') return { ...o, params: { ...o.params, wavelengthM } }
    if (o.type === 'singlePhoton') return { ...o, params: { wavelengthM } }
    if (o === bs && dark) return { ...bs, params: { reflectance: 0.5 } }
    return o
  })
  const result = solve({ ...scene, objects }, 0)
  if (result.status !== 'ok') throw new Error(result.diagnostics[0]?.message ?? message)
  const arm = result.segments.find(s => s.depth === 1 && s.portId === 't')
  if (!arm || amplitudeM >= Math.hypot(...arm.toM.map((v, i) => v - arm.fromM[i])))
    throw new Error('Амплитуда должна быть меньше длины прошедшего плеча.')
  function arms(id: string) {
    const paths = result.contributions.filter(p => p.detectorId === id)
    if (paths.length !== 2 || paths[0].modeId !== paths[1].modeId ||
      !mirrors.every(m => paths.some(({ elementIds: ids }) =>
        ids.length === 5 && ids[1] === bs?.id && ids[2] === m.id && ids[3] === bs?.id)))
      throw new Error(message)
    return paths
  }
  arms(SOURCE_RETURN)
  const paths = arms(detector.id)
  const signal = paths.find(p => p.elementIds[2] === arm.elementId)
  const reference = paths.find(p => p !== signal)
  if (!signal || !reference) throw new Error(message)

  // Смещение вдоль прошедшего луча меняет только фазу двойного прохода.
  const gain = dark ? 0 : fullScaleV * detector.params.efficiency
  return Array.from({ length: nSamples }, (_, i) => {
    const shift = biasRad + 4*Math.PI*displacement(config,i*dtS)/wavelengthM
    return gain * intensity(add(reference.amplitude, multiply(signal.amplitude, phase(shift))))
  })
}

// Оценка по пиковой скорости изменения фазы, без жёсткой отсечки гармоник.
export function undersampled(c: typeof defaults) {
  const depth = 4 * Math.PI * c.amplitudeM / c.wavelengthM
  return depth > 0 && 2 * c.frequencyHz * Math.max(1, depth) * c.dtS >= 1
}
