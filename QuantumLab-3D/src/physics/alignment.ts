import { type SceneObject, type SolveResult, type TraceSegment, type Vec3 } from '../contracts'
import { difference, surface } from './geometry'

function angle(a:Vec3,b:Vec3){
  return 2*Math.asin(Math.min(1,Math.hypot(...difference(a,b))/2))
}

export function ruler(a:SceneObject,b:SceneObject){
  return {distance:Math.hypot(...difference(a.positionM,b.positionM)),
    angle:angle(surface(a).normal,surface(b).normal)}
}

function incoming(s:TraceSegment){
  const [x,y,z]=difference(s.toM,s.fromM)
  const n=Math.hypot(x,y,z)
  return {origin:s.toM,direction:[x/n,y/n,z/n] as Vec3}
}

export function overlap(result:Extract<SolveResult,{status:'ok'}>,id:string){
  const paths=result.contributions.filter(p=>p.detectorId===id)
  const hits=result.segments.filter(s=>s.elementId===id)
  if(hits.length!==2) return {count:hits.length}
  const [a,b]=hits.map(incoming)
  return {count:2,offset:Math.hypot(...difference(a.origin,b.origin)),
    angle:angle(a.direction,b.direction), matched:paths.length===2&&paths[0].modeId===paths[1].modeId}
}

export function nudge(o:SceneObject,key:'positionM'|'rotationRad',axis:number,step:number):SceneObject{
  const v:[number,number,number]=[...o[key]]
  v[axis]+=step
  return {...o,[key]:v}
}
