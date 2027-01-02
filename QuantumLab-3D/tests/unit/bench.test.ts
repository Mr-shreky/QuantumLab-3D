import { initial, reduce } from '../../src/state/editor'
import { expect, it } from 'vitest'
import { defaults as b, measureBench } from '../../src/physics/bench'
import { parseScene, serializeScene } from '../../src/storage'
import raw from '../../examples/michelson.qlab?raw'

it('Стенд сохраняется вместе со сценой, некорректная оптика отклоняется',()=>{
  const scene={...parseScene(raw),bench:{...b,volts:3}}
  expect(parseScene(serializeScene(scene))).toEqual(scene)
  for(const field of [{focusM:0},{eta:2},{volts:11},{bad:true}])
    expect(()=>parseScene(JSON.stringify({...scene,bench:{...b,...field}}))).toThrow()
})

it('Фокус, привод, делитель и эффективность меняют измеренный сигнал',()=>{
  const m=measureBench(b)
  expect(m.w).toBeCloseTo(40.285e-6,8)
  expect(m.signal).toBeCloseTo(0.9,4)
  expect(measureBench({...b,volts:b.lambdaM/(4*b.gain)}).signal).toBeCloseTo(0,12)
  expect(measureBench({...b,r:0.25}).signal).toBeCloseTo(0.75*m.signal,12)
  expect(measureBench({...b,eta:0}).signal).toBe(0)
  expect(measureBench({...b,distanceM:0.2}).signal).toBeLessThan(0.1)
})

it('Настройки стенда не меняют ревизию 3D и DAQ',()=>{
  const edited=reduce(initial,{kind:'bench',bench:b})
  const undo=reduce(edited,{kind:'undo'})
  const redo=reduce(undo,{kind:'redo'})
  expect(undo.scene.bench).toBeUndefined()
  expect(redo.scene.bench).toEqual(b)
  for(const s of [edited,undo,redo]) expect(s.revision).toBe(initial.revision)
})
