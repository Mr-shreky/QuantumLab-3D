import { useState } from 'react'
import { fitTone } from '../daq/fit'
import type { Point } from '../daq/voltage'

export function Fit({points}:{points:Point[]}){
  const [result,setResult]=useState<{source:Point[],text:string}>()
  function run(){
    try{
      const {freq,dc,amplitude,phase,rms,se}=fitTone(points)
      const details=[
        'Частота '+freq.toPrecision(6)+' Гц',
        'амплитуда '+amplitude.toPrecision(5)+' В',
        'фаза '+phase.toFixed(4)+' рад',
        'смещение '+dc.toPrecision(5)+' В',
        'СКО остатков '+rms.toPrecision(4)+' В',
        rms>0.15*amplitude?'Большой остаток, проверьте наличие других гармоник.':
          'При белом шуме стандартная ошибка амплитуды ≈ '+se.toPrecision(3)+' В',
      ]
      setResult({source:points,text:details.join(' · ')})
    }catch(error){setResult({source:points,text:String(error)})}
  }
  return <section>
    <button onClick={run}>Оценить гармонику файла</button>
    {result?.source===points&&<p>{result.text}</p>}
    <p>U = U₀ + A cos(2πf Δt + φ) от первого отсчёта файла. Частота напряжения может отличаться от частоты зеркала.</p>
  </section>
}
