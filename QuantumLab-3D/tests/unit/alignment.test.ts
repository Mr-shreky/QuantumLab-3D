import { expect,it } from 'vitest'
import raw from '../../examples/mach_zehnder.qlab?raw'
import { parseScene } from '../../src/storage'
import { solve } from '../../src/physics'
import { nudge, overlap, ruler } from '../../src/physics/alignment'

it('Юстировка m1 восстанавливает совпадение и сигнал d0',()=>{
  const scene=parseScene(raw)
  const m=scene.objects[2]
  expect(ruler(m,scene.objects[1]).distance).toBeCloseTo(0.2)
  const tilted=nudge(m,'rotationRad',1,1e-4)
  expect(ruler(m,tilted).angle).toBeCloseTo(1e-4,9)
  for(const [mirror,matched] of [[tilted,false],[nudge(tilted,'rotationRad',1,-1e-4),true]] as const){
    const res=solve({...scene,objects:scene.objects.map(o=>o===m?mirror:o)},1)
    if(res.status!=='ok') throw Error(res.status)
    expect(overlap(res,'d0').matched).toBe(matched)
    expect(res.detectorProbabilities.d0).toBeCloseTo(matched?0:0.5,8)
  }
})
