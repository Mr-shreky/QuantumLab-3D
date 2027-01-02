import { expect,it } from 'vitest'
import { challenge } from '../../src/physics/training'
import { parseScene } from '../../src/storage'
import raw from '../../examples/michelson.qlab?raw'
import other from '../../examples/mach_zehnder.qlab?raw'

it.each(['gain','wave'] as const)('Определить %s по периодичности сигнала',kind=>{
  const task=challenge(1,kind)
  const scene=parseScene(raw)
  expect(()=>task.measure(parseScene(other),1)).toThrow()
  expect(()=>task.measure(scene,31)).toThrow()
  const truth=kind==='gain'?61:607
  const period=kind==='gain'?632.8/(2*truth):truth/100
  expect(task.measure(scene,0)).toBeCloseTo(1,7)
  expect(task.measure(scene,period/2)).toBeCloseTo(0,7)
  expect(task.measure(scene,period)).toBeCloseTo(1,7)
  expect(task.accepts(truth*1.019)).toBe(true)
  expect(task.accepts(truth*1.021)).toBe(false)
})

it('Границы допуска включены',()=>{
  const task=challenge(2,'gain')
  expect(task.accepts(65.66)).toBe(true)
  expect(task.accepts(68.34)).toBe(true)
})
