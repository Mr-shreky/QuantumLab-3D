import type { SceneDocument } from '../contracts'
import { mulberry32 } from '../daq/random'
import { defaults,simulateScope } from '../daq/scope'

export function challenge(seed:number,kind:'gain'|'wave'){
  const random=mulberry32(seed)
  const gain=kind==='gain'?30+Math.floor(random()*51):50
  const wavelength=kind==='wave'?450+Math.floor(random()*251):632.8
  const truth=kind==='gain'?gain:wavelength
  return {
    accepts:(answer:number)=>answer>=truth*98/100&&answer<=truth*102/100,
    measure(scene:SceneDocument,volts:number){
      if(!Number.isFinite(volts)||volts<0||volts>30) throw Error('Введите напряжение от 0 до 30 В.')
      const config={...defaults,wavelengthM:wavelength*1e-9,amplitudeM:0,nSamples:2,fullScaleV:1,
        biasRad:4*Math.PI*gain*volts/wavelength}
      const u=simulateScope(scene,config)[0]
      const opposite=simulateScope(scene,{...config,biasRad:config.biasRad+Math.PI})[0]
      if(u+opposite<0.01)throw Error('Сигнал слишком мал. Проверьте делитель и эффективность детектора.')
      return u
    }
  }
}
