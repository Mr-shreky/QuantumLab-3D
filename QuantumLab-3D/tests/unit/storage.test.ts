import { describe, expect, it, vi } from 'vitest'
import mziText from '../../examples/mach_zehnder.qlab?raw'
import michelsonText from '../../examples/michelson.qlab?raw'
import { validateScene } from '../../src/contracts'
import { solve } from '../../src/physics'
import { parseScene, readScene, serializeScene } from '../../src/storage'

function reference(text: string) {
  const value: unknown = JSON.parse(text)
  if (!validateScene(value)) throw new Error('Повреждён эталон сцены')
  return value
}

const scene = reference(mziText)
const [source, splitter, mirror] = scene.objects

describe('S01 — сохранение и загрузка', () => {
  it.each([
    ['Мах — Цендер', mziText],
    ['Майкельсон', michelsonText],
  ])('%s сохраняет модель и результат solve', async (_, text) => {
    const original = reference(text)
    const result = solve(original, 1)
    expect(result.status).toBe('ok')
    const saved = serializeScene(original)
    expect(JSON.parse(saved)).toStrictEqual(reference(text))
    const loaded = await readScene(new Blob([saved]))
    expect(loaded).toStrictEqual(reference(text))
    expect(solve(loaded, 1)).toStrictEqual(result)
    expect(JSON.parse(serializeScene(loaded))).toStrictEqual(reference(text))
  })

  it('сохраняет пустой стол и текстовые поля без интерпретации', () => {
    const empty = { ...scene, title: '<b>Опыт</b>', author: '__proto__', objects: [] }
    expect(parseScene(serializeScene(empty))).toStrictEqual(empty)
  })
})

describe('S02 — отказ в импорте', () => {
  it.each(['', '{', 'null', '[]', mziText + '{}'])('отклоняет неверный документ №%#', text => {
    expect(() => parseScene(text)).toThrow()
  })

  it.each([
    { version: 2 },
    { url: 'https://example.invalid' },
    { objects: [source, source] },
    { objects: [{ ...source, id: 'source_return' }] },
    { objects: [{ ...source, id: 'bad-id' }] },
    { objects: [{ ...source, type: 'unknown' }] },
    { objects: [{ ...source, positionM: [0, 0, -10.01] }] },
    { objects: [{ ...source, apertureM: [0, 1] }] },
    { objects: [{ ...source, params: { wavelengthM: 1e-9 } }] },
    { objects: [{ ...mirror, params: { phaseRad: 0 } }] },
    { camera: { ...scene.camera, targetM: scene.camera.positionM } },
    { camera: { ...scene.camera, targetM: [] } },
    { layers: { ...scene.layers, rays: 'true' } },
  ])('проверяет поля и семантику №%#', patch => {
    expect(() => parseScene(JSON.stringify({ ...scene, ...patch }))).toThrow()
  })

  it.each(['-0.01', '1.01', '"0.5"', 'null', '1e999'])('отклоняет R = %s', token => {
    const text = JSON.stringify({ ...scene, objects: [splitter] })
    const invalid = text.replace('"reflectance":0.5', '"reflectance":' + token)
    expect(() => parseScene(invalid)).toThrow()
  })

  it.each(['__proto__', 'constructor', 'prototype'])('отклоняет ключ %s на разных уровнях', key => {
    const extra = { [key]: { polluted: true } }
    expect(() => parseScene(JSON.stringify({ ...scene, ...extra }))).toThrow()
    const objects = [{ ...mirror, params: extra }]
    expect(() => parseScene(JSON.stringify({ ...scene, objects }))).toThrow()
    expect(Object.hasOwn(Object.prototype, 'polluted')).toBe(false)
  })

  it('принимает до 100 объектов и 120 символов включительно', () => {
    const objects = Array.from({ length: 100 }, (_, i) => ({ ...mirror, id: 'm' + i }))
    const limit = { ...scene, objects, title: 'Я'.repeat(120) }
    expect(parseScene(JSON.stringify(limit))).toStrictEqual(limit)
    expect(() => parseScene(JSON.stringify({ ...limit, objects: [...objects, source] }))).toThrow()
    expect(() => parseScene(JSON.stringify({ ...limit, title: limit.title + 'Я' }))).toThrow()
  })

  it('отклоняет повреждённый UTF-8 внутри допустимой JSON-строки', async () => {
    const [before, after] = JSON.stringify({ ...scene, title: 'TOKEN' }).split('TOKEN')
    const file = new Blob([before, new Uint8Array([0xff]), after])
    await expect(readScene(file)).rejects.toThrow()
  })

  it('считает 2 МиБ в байтах UTF-8 и отказывает до чтения лишнего байта', async () => {
    const bytes = 2 * 1024 * 1024
    const text = mziText + ' '.repeat(bytes - new Blob([mziText]).size)
    expect(parseScene(text)).toStrictEqual(scene)
    await expect(readScene(new Blob([text]))).resolves.toStrictEqual(scene)
    expect(() => parseScene(text + ' ')).toThrow()
    const file = new Blob([text, ' '])
    const readText = vi.spyOn(file, 'text')
    const readBuffer = vi.spyOn(file, 'arrayBuffer')
    await expect(readScene(file)).rejects.toThrow()
    expect(readText).not.toHaveBeenCalled()
    expect(readBuffer).not.toHaveBeenCalled()
  })
})
