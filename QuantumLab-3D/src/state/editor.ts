import { validateScene, type ElementType, type SceneDocument, type SceneObject, type Vec3 } from '../contracts'
import mzi from '../../examples/mach_zehnder.qlab?raw'
import michelson from '../../examples/michelson.qlab?raw'
import type { EditorProps, Tool, View } from './types'

type Action = Parameters<EditorProps['onAction']>[0]
type Snapshot = { documentId: number, scene: SceneDocument, selected: string | null }
type State = Snapshot & {
  past: Snapshot[]
  future: Snapshot[]
  revision: number
  tool: Tool
  axis: EditorProps['axis']
  view: EditorProps['view']
  snap: boolean
  error: string
}

export type Command =
  | { kind: Action }
  | { kind: 'rename', id: string, next: string }
  | { kind: 'import', scene: SceneDocument }
  | { kind: 'add', type: ElementType }
  | { kind: 'select', id: string | null }
  | { kind: 'bench', bench: NonNullable<SceneDocument['bench']> }
  | { kind: 'change', object: SceneObject }
  | { kind: 'camera', camera: SceneDocument['camera'] }
  | { kind: 'layer', key: keyof SceneDocument['layers'] }
  | { kind: 'tool', tool: Tool }
  | { kind: 'axis', axis: EditorProps['axis'] }
  | { kind: 'view', view: View }
  | { kind: 'snap' }

const defaults = {
  laser: { wavelengthM: 632.8e-9, rateHz: 100000 },
  singlePhoton: { wavelengthM: 632.8e-9 },
  plateSplitter: { reflectance: 0.5 }, cubeSplitter: { reflectance: 0.5 },
  mirror: {}, detector: { efficiency: 1 }, phasePlate: { phaseRad: 0 },
} satisfies { [K in ElementType]: Extract<SceneObject,{type: K}>['params'] }

export const titles: Record<ElementType, string> = {
  laser: 'Лазер', singlePhoton: 'Источник фотонов', mirror: 'Зеркало',
  plateSplitter: 'Пластинчатый делитель', cubeSplitter: 'Кубический делитель',
  phasePlate: 'Фазовращатель', detector: 'Детектор',
}

function preset(kind: 'empty'|'mzi'|'michelson'): Snapshot {
  const data: unknown = JSON.parse(kind === 'michelson' ? michelson : mzi)
  if (!validateScene(data)) throw new Error('Ошибка встроенной сцены')
  const objects = kind === 'empty' ? [] : data.objects.map(o => ({...o, name: titles[o.type]}))
  const title = { empty: 'Новый стол', mzi: 'Маха — Цендера', michelson: 'Майкельсона' }[kind]
  return {
    documentId: 0, scene: { ...data, title, objects, camera: { ...data.camera, positionM: [-0.12,-0.5,0.57] } },
    selected: objects.find(o => o.type === 'plateSplitter')?.id ?? null,
  }
}

export const initial: State = {
  ...preset('mzi'), past: [], future: [], revision: 0, tool: 'select',
  axis: null, view: { kind: 'home', serial: 0 }, snap: true, error: '',
}

function insert(objects: readonly SceneObject[], type: ElementType, copy?: SceneObject): SceneObject {
  let index = 1
  const prefix = type.toLowerCase()
  while (objects.some(o => o.id === prefix + index)) index++
  const id = prefix + index
  let positionM: Vec3 = [0.1, 0.1, 0.05]
  // Search vacant posts in the table plane, keeping the height of a duplicate.
  const occupied = ([x,y]: Vec3) => objects.some(o => Math.hypot(o.positionM[0]-x,o.positionM[1]-y)<0.044)
  if (copy) {
    const [x,y,z] = copy.positionM
    positionM = [x + (x > 0.25 ? -0.05 : 0.05),y,z]
  }
  for (let n=0; occupied(positionM) && n<120; n++) {
    positionM = [((n%12)-4)*0.05, (Math.floor(n/12)-3)*0.05, positionM[2]]
  }
  if (copy) return { ...copy, id, positionM, name: copy.name.slice(0,110) + ' (копия)' }
  const rotationRad: Vec3 = type === 'mirror' || type.endsWith('Splitter')
    ? [Math.PI/2, Math.PI/4, 0] : [0, type === 'detector' ? -Math.PI/2 : Math.PI/2, 0]
  return { id, name: titles[type], positionM, rotationRad, apertureM: [0.035,0.035],
    type, params: defaults[type] } as SceneObject
}

export function reduce(state: State, command: Command): State {
  const { scene, selected, past, future } = state
  const { objects, layers } = scene
  const snapshot = { scene, selected, documentId: state.documentId }
  const next = { ...state, error: '' }
  const revision = state.revision + 1
  function commit(value: Omit<Snapshot,'documentId'>): State {
    if (!validateScene(value.scene)) return { ...state, error: 'Проверьте значения полей и лимит в 100 приборов.' }
    return { ...next, ...value, revision: command.kind === 'bench' ? state.revision : revision, past: [...past.slice(-99), snapshot], future: [] }
  }
  switch (command.kind) {
    case 'undo':
    case 'redo': {
      const undo = command.kind === 'undo'
      const previous = (undo ? past : future).at(-1)
      if (!previous) return state
      const switching = previous.documentId !== state.documentId
      return { ...next, ...previous, revision: !switching && previous.scene.objects === objects ? state.revision : revision, axis: null,
        scene: switching ? previous.scene : { ...previous.scene, camera: scene.camera, layers },
        view: switching ? { kind:'restore', serial:state.view.serial+1 } : state.view,
        past: undo ? past.slice(0,-1) : [...past,snapshot],
        future: undo ? [...future,snapshot] : future.slice(0,-1) }
    }
    case 'add':
    case 'duplicate': {
      const copy = command.kind === 'duplicate' ? objects.find(o => o.id === selected) : undefined
      const type = command.kind === 'add' ? command.type : copy?.type
      if (!type) return state
      const object = insert(objects, type, copy)
      return commit({ scene: { ...scene, objects: [...objects,object] }, selected: object.id })
    }
    case 'delete':
      return selected ? commit({ scene: { ...scene, objects: objects.filter(o => o.id !== selected) }, selected: null }) : state
    case 'rename': {
      const id = command.next
      if (id === command.id || !objects.some(o => o.type === 'detector' && o.id === command.id)) return state
      if (!/^[a-z][a-z0-9_]{0,31}$/.test(id) || id === 'source_return' || objects.some(o => o.id === id))
        return { ...state, error: 'Нужен уникальный ID до 32 символов. Начните с a–z, далее a–z, 0–9 или _.' }
      return commit({scene:{ ...scene, objects:objects.map(o=>o.id===command.id ? {...o,id} : o) }, selected:id})
    }
    case 'bench': return commit({scene:{...scene,bench:command.bench}, selected})
    case 'change': {
      if (!objects.some(o => o.id === command.object.id)) return state
      return commit({ scene: { ...scene, objects: objects.map(o => o.id === command.object.id ? command.object : o) }, selected })
    }
    case 'import': case 'empty': case 'mzi': case 'michelson': {
      const loaded = command.kind === 'import'
        ? { scene: command.scene, selected: null }
        : preset(command.kind)
      const committed = commit(loaded)
      if (committed.error) return committed
      return { ...committed, documentId: revision, axis: null, tool: 'select',
        view: { kind: 'restore', serial: state.view.serial+1 } }
    }
    case 'camera': {
      const updated = { ...scene, camera: command.camera }
      // A far pan or zoom must not make the entire document unsaveable.
      if (!validateScene(updated)) return { ...state,
        error: 'Камера вышла за пределы сцены (±10 м). Восстановлен предыдущий вид.',
        view: { kind: 'restore', serial: state.view.serial+1 } }
      return { ...next, scene: updated }
    }
    case 'layer': return { ...state, scene: { ...scene, layers: { ...layers, [command.key]: !layers[command.key] } } }
    case 'select': return { ...next, selected: command.id, axis: null }
    case 'tool': return { ...next, tool: command.tool, axis: null }
    case 'axis': return { ...state, axis: command.axis === state.axis ? null : command.axis }
    case 'snap': return { ...state, snap: !state.snap }
    case 'view': return { ...state, view: { kind: command.view, serial: state.view.serial+1 } }
  }
}
