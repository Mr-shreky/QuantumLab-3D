import type { LoopSettings } from '../contracts'

export const loopDefaults: LoopSettings = {
  kind:'sagnac', areaM2:0.1, turns:100, omega:1, gapM:0.001, index:1, reflectivity:0.85,
}
const c=299792458

// The scan covers two periods centred on zero rotation or the nearest resonance.
export function loopResponse(p:LoopSettings,lambda:number){
  if(p.kind==='michelson')throw Error('Для Майкельсона используйте measureBench.')
  if(p.kind==='sagnac'){
    const period=lambda*c/(4*p.areaM2*p.turns)
    const phase=2*Math.PI*p.omega/period
    const response=(omega:number)=>Math.sin(Math.PI*omega/period)**2
    return {period,phase,center:0,value:p.omega,response}
  }
  const period=lambda/(2*p.index)
  const order=Math.max(Math.ceil(.0001/period),Math.min(Math.floor(.1/period),Math.round(p.gapM/period)))
  const center=order*period
  const factor=4*p.reflectivity/(1-p.reflectivity)**2
  const response=(gap:number)=>1/(1+factor*Math.sin(Math.PI*(gap-center)/period)**2)
  return {period,phase:2*Math.PI*(p.gapM-center)/period,center,value:p.gapM,response}
}
