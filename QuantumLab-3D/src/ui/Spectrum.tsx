import { useMemo } from 'react'
import { spectrum } from '../daq/spectrum'
import type { Point } from '../daq/voltage'

export function Spectrum({points}:{points:Point[]}){
  const fft=useMemo(()=>spectrum(points.map(p=>p[1]),points[1][0]-points[0][0]),[points])
  if(!fft)return <p>Для спектра нужны хотя бы 8 отсчётов и конечная частота выборки.</p>
  const {amps,peak,spacing}=fft
  if(!peak)return <p>Переменная составляющая отсутствует.</p>
  const bars=Array<number>(360).fill(0)
  amps.forEach((v,i)=>{
    const x=Math.floor(i*360/amps.length)
    bars[x]=Math.max(v,bars[x])
  })
  return <details>
    <summary>Спектр напряжения · пик {(peak*spacing).toPrecision(5)} Гц</summary>
    <svg viewBox="0 0 360 70" width="100%" aria-label="Спектр напряжения">
      {bars.map((a,i)=><path key={i} d={'M'+i+' 70v-'+65*a/amps[peak]} stroke="#65e5d1"/>)}
    </svg>
    <p>0 … {((amps.length-1)*spacing).toPrecision(5)} Гц · шаг {spacing.toPrecision(4)} Гц · амплитуда пика ≈ {amps[peak].toPrecision(4)} В. БПФ с окном Ханна без постоянной составляющей. Пик может быть гармоникой привода.</p>
  </details>
}
