import { validateScene, type SceneDocument } from '../contracts'

const limit = 2 * 1024 * 1024
const tooLarge = 'Файл превышает лимит 2 МиБ.'
const forbidden = new Set(['__proto__', 'prototype', 'constructor'])

function checked(data: unknown): SceneDocument {
  if (data && typeof data === 'object' && 'version' in data && data.version !== 1)
    throw new Error('Поддерживается только версия 1 формата QuantumLab.')
  // Walk iteratively so a deeply nested input cannot overflow the call stack.
  const pending = [data]
  while (pending.length) {
    const node = pending.pop()
    if (node && typeof node === 'object') {
      for (const [key,value] of Object.entries(node)) {
        if (forbidden.has(key)) throw new Error('Обнаружен запрещённый ключ.')
        pending.push(value)
      }
    }
  }
  if (!validateScene(data))
    throw new Error('Неверный формат сцены. Проверьте ID, типы приборов, параметры и камеру.')
  return data
}

export function parseScene(text: string): SceneDocument {
  if (text.length > limit || new TextEncoder().encode(text).length > limit) throw new Error(tooLarge)
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Не удалось разобрать JSON. Проверьте содержимое файла.')
  }
  return checked(data)
}

export async function readScene(file: Blob): Promise<SceneDocument> {
  if (file.size > limit) throw new Error(tooLarge)
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
  } catch {
    throw new Error('Не удалось прочитать файл в кодировке UTF-8.')
  }
  return parseScene(text)
}

export function serializeScene(scene: SceneDocument): string {
  return JSON.stringify(checked(scene), null, 2) + '\n'
}

export function downloadScene(scene: SceneDocument) {
  const blob = new Blob([serializeScene(scene)], { type: 'application/json;charset=utf-8' })
  const link = document.createElement('a')
  link.download = 'QuantumLab-' + (scene.title.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0,60) || 'scene') + '.qlab'
  link.href = URL.createObjectURL(blob)
  try {
    link.click()
  } finally {
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }
}
