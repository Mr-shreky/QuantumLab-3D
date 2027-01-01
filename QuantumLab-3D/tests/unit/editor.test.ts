import { it, expect } from 'vitest'
import { initial, reduce, titles } from '../../src/state/editor'
import { solve } from '../../src/physics'
import { validateScene, type ElementType } from '../../src/contracts'

it('U01 empty table accepts every catalog entry and preserves history', () => {
  let state = reduce(initial, { kind:'empty' })
  for (const type of Object.keys(titles) as ElementType[]) {
    state = reduce(state, { kind:'add', type })
    expect(state.scene.objects.at(-1)?.type).toBe(type)
    expect(state.selected).toBe(state.scene.objects.at(-1)?.id)
    expect(validateScene(state.scene)).toBe(true)
  }
  const duplicated = reduce(state, { kind:'duplicate' })
  expect(duplicated.selected).not.toBe(state.selected)
  const deleted = reduce(duplicated, { kind:'delete' })
  expect(deleted.scene.objects).toEqual(state.scene.objects)
  const restored = reduce(deleted, { kind:'undo' })
  expect(restored.selected).toBe(duplicated.selected)
  expect(reduce(restored, { kind:'redo' }).scene).toEqual(deleted.scene)
  expect(reduce(restored, { kind:'add', type:'mirror' }).future).toHaveLength(0)
})

it('U01 moving and rotating an optic changes the trace and undo restores it', () => {
  const optic = initial.scene.objects.find(o => o.id === 'm1')!
  const start = solve(initial.scene,0)
  const moved = reduce(initial, { kind:'change', object:{ ...optic, positionM:[0,0.3,0.05], rotationRad:[0,0,0] } })
  expect(solve(moved.scene,1).segments).not.toEqual(start.segments)
  const back = reduce(moved,{ kind:'undo' })
  expect(solve(back.scene,0)).toEqual(start)
  const bad = reduce(initial,{kind:'change',object:{...optic,positionM:[11,0,0]}})
  expect(bad.error).toBeTruthy()
  expect(bad.scene).toBe(initial.scene)
})

it('U02 camera and layers leave optics, undo and probabilities unchanged', () => {
  const hidden = reduce(initial, { kind:'layer', key:'rays' })
  const ortho = reduce(hidden, { kind:'camera', camera: { ...hidden.scene.camera, projection:'orthographic' } })
  expect(ortho.scene.layers.rays).toBe(false)
  expect(ortho.scene.objects).toBe(initial.scene.objects)
  expect(ortho.past).toHaveLength(0)
  expect(solve(ortho.scene, ortho.revision)).toEqual(solve(initial.scene,0))
})

it('S02 invalid scene cannot replace current work or change history', () => {
  const snapshot = reduce(initial, {kind:'duplicate'})
  const rejected = reduce(snapshot, {kind:'import', scene:{
    ...initial.scene, objects:[initial.scene.objects[0],initial.scene.objects[0]],
  }})
  expect(rejected.error).toBeTruthy()
  expect(rejected.scene).toBe(snapshot.scene)
  expect(rejected.past).toBe(snapshot.past)
  expect(rejected.revision).toBe(snapshot.revision)
})

it('S01 out-of-range camera does not prevent saving', () => {
  const state = reduce(initial, {kind:'camera', camera:{ ...initial.scene.camera, positionM:[12,0,1] }})
  expect(state.scene).toBe(initial.scene)
  expect(state.view.kind).toBe('restore')
  expect(validateScene(state.scene)).toBe(true)
})
