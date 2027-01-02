import { expect,it } from 'vitest'
import { loopDefaults,loopResponse } from '../../src/physics/loops'
import { parseScene,serializeScene } from '../../src/storage'
import ring from '../../examples/sagnac.qlab?raw'
import cavity from '../../examples/fabry_perot.qlab?raw'

it('Саньяк: нулевое вращение, смена направления и полпериода',()=>{
  const lambda=632.8e-9
  const m=loopResponse(loopDefaults,lambda)
  expect(m.response(0)).toBe(0)
  expect(m.phase).toBeCloseTo(8*Math.PI*10/(lambda*299792458),12)
  expect(m.response(-1)).toBeCloseTo(m.response(1),12)
  expect(m.response(lambda*299792458/80)).toBeCloseTo(1,12)
  expect(loopResponse({...loopDefaults,turns:200},lambda).period).toBe(m.period/2)
})

it.each([0,0.5,0.98])('Фабри — Перо: резонанс, минимум и период при R=%d',reflectivity=>{
  const m=loopResponse({...loopDefaults,kind:'fabry',reflectivity,index:1.5},600e-9)
  expect(m.response(.001)).toBeCloseTo(1,10)
  expect(m.response(.0010001)).toBeCloseTo(((1-reflectivity)/(1+reflectivity))**2,10)
  expect(m.response(.0010002)).toBeCloseTo(1,10)
  expect(m.period).toBeCloseTo(200e-9,15)
})
it.each([['sagnac',ring],['fabry',cavity]])('Пример %s открывается и сохраняется', (kind,text)=>{
  const scene=parseScene(text)
  expect(scene.bench?.loop?.kind).toBe(kind)
  expect(parseScene(serializeScene(scene))).toEqual(scene)
  for(const params of [{turns:1.2},{index:0},{reflectivity:1},{kind:'other'}]){
    expect(()=>parseScene(JSON.stringify({...scene,bench:{...scene.bench,loop:{...loopDefaults,...params}}}))).toThrow()
  }
})
it.each([.0001,.1])('Доступный резонанс на границе зазора %s',gapM=>{
  const m=loopResponse({...loopDefaults,kind:'fabry',gapM},632.8e-9)
  expect(m.center).toBeGreaterThanOrEqual(.0001)
  expect(m.center).toBeLessThanOrEqual(.1)
  expect(m.response(m.center)).toBe(1)
})
