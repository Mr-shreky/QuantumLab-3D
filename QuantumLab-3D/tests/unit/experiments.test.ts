import { acquire } from '../../src/daq'
import {expect,it} from 'vitest'
import {experiments} from '../../src/state/experiments'
import {solve} from '../../src/physics'
import {parseScene,serializeScene} from '../../src/storage'

it.each(experiments)('$id — трассировка и сохранение',({scene})=>{
  const loaded=parseScene(serializeScene(scene))
  expect(loaded).toEqual(scene)
  const res=solve(loaded,0)
  if(res.status!=='ok') throw Error(JSON.stringify(res.diagnostics))
  expect(res.unregisteredProbability).toBeCloseTo(0,8)
})

it.each(experiments.slice(0,2))('$id — встречные лучи обходят те же зеркала в обратном порядке',({scene})=>{
  const res=solve(scene,0)
  if(res.status!=='ok') throw Error(res.status)
  const paths=res.contributions.filter(p=>p.detectorId==='d0')
  expect(paths).toHaveLength(2)
  expect(paths[0].elementIds.slice(2,-2)).toEqual(paths[1].elementIds.slice(2,-2).reverse())
  expect(paths[0].opticalLengthM).toBeCloseTo(paths[1].opticalLengthM,12)
  expect(res.detectorProbabilities.d0).toBeCloseTo(0,8)
  expect(res.detectorProbabilities.source_return).toBeCloseTo(1,8)
})

it.each([0,Math.PI/4,Math.PI/2,3*Math.PI/2])('Двойной проход и каскад при φ=%s',phi=>{
  for(const {id,scene} of experiments.slice(2)){
    const objects=scene.objects.map(o=>o.type==='phasePlate'&&o.id==='phase'?{...o,params:{phaseRad:phi}}:o)
    const result=solve({...scene,objects},0)
    if(result.status!=='ok') throw Error(result.status)
    const expected=id==='michelson_folded'?Math.cos(phi)**2:(1+Math.sin(phi))/2
    expect(result.detectorProbabilities.d0).toBeCloseTo(expected,8)
    const other=id==="michelson_folded"?"source_return":"d1"
    expect(result.detectorProbabilities[other]).toBeCloseTo(1-expected,8)
  }
})

it.each(experiments)('$id — измерения DAQ без шума',async({id,scene})=>{
  const base={sourceMode:'single_photon',photonsPerSample:100,dtS:.01,nSamples:5,
    seed:42,shotNoise:false,electronicSigmaCounts:0} as const
  const ring=id.startsWith('sagnac')
  const data=await acquire(scene,ring?{...base,mode:'time',scan:null}:{...base,mode:'scan',
    scan:{elementId:'phase',parameter:'phaseRad',unit:'rad',start:0,end:2*Math.PI}})
  const expected=ring?[0,0,0,0,0]:id==='michelson_folded'?[100,0,100,0,100]:[50,100,50,0,50]
  expect(data.rows).toHaveLength(5)
  data.rows.forEach((row,i)=>expect(row[data.columns.indexOf('d0_counts')]).toBeCloseTo(expected[i],6))
})
