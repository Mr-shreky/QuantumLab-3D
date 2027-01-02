import { Fit } from './Fit'
import { noisy } from '../daq/spectrum'
import { Spectrum } from './Spectrum'
import { ScopeScreen } from "./ScopeScreen"
import { useMemo, useState } from 'react'
import type { SceneDocument } from '../contracts'
import { defaults, displacement, simulateScope, undersampled } from '../daq/scope'
import { parseVoltage, type Point } from '../daq/voltage'

const fields: [keyof typeof defaults,string,number][] = [
  ['amplitudeM','Амплитуда, мкм',1e6], ['frequencyHz','Частота, Гц',1],
  ['phaseRad','Фаза хода, рад',1], ['biasRad','Смещение, рад',1],
  ['wavelengthM','Локальная λ, нм',1e9], ['fullScaleV','Полная шкала, В',1],
  ['dtS','Шаг, мкс',1e6], ['nSamples','Точек',1],
]

function plot(points:Point[], reference:Point[],config:typeof defaults) {
  const end = points[points.length-1][0]
  const visible = reference.filter(([t])=>t<=end*(1+1e-12))
  const same=reference.length===points.length && reference.every(([t],i)=>Math.abs(t-points[i][0])<points[1][0]*1e-6)
  const rms=same?Math.sqrt(reference.reduce((s,[,u],i)=>s+(u-points[i][1])**2,0)/points.length):null
  return <>
    <div className="daq-line"><b style={{color:'#65e5d1'}}>Модель · {points.length} точек</b>
      {!!reference.length&&<b style={{color:'#ffb36b'}}>Файл · {visible.length} в серии</b>}</div>
    <ScopeScreen motion={t=>displacement(config,t)} unit="В" channels={[{name:"CH1",color:"#65e5d1",samples:points},
      ...(visible.length?[{name:"CH2",color:"#ffb36b",samples:visible}]:[])]}/>
    {!!reference.length&&<p>{rms===null?'Сетки времени различаются. Для СКО задайте совпадающие отсчёты.':
      'СКО по всем точкам · '+(1000*rms).toFixed(3)+' мВ'}</p>}
  </>
}

export function Scope({scene}:{scene:SceneDocument}) {
  const [sigma,setSigma]=useState(0)
  const [seed,setSeed]=useState(42)
  const [config,setConfig]=useState(defaults)
  const [reference,setReference]=useState<Point[]>([])
  const [error,setError]=useState('')
  const result=useMemo(()=>{
    try {
      return {points:noisy(simulateScope(scene,config),sigma,seed).map((u,i):Point=>[i*config.dtS,u])}
    } catch(e) { return {error:String(e)} }
  },[scene,config,sigma,seed])
  const points=result.points
  function save() {
    if(!points) return
    const header='# synthetic Michelson SI '+JSON.stringify({config,scene,sigma,seed,prng:'mulberry32-v1'})+'\n# t, s    U, V\n'
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([header,points.map(p=>p.join(' ')).join('\n')],{type:'text/plain'}))
    a.download='michelson-synthetic.txt'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  return <div className="daq-grid">
    <form onSubmit={e=>e.preventDefault()}>
      <fieldset><strong>Майкельсон · осциллограф</strong>
        <div className="daq-pair">{fields.map(([key,label,scale])=>
          <label key={key}>{label}<input type="number" step="any" required
            defaultValue={+(defaults[key]*scale).toPrecision(12)}
            onChange={e=>setConfig({...config,[key]:e.target.valueAsNumber/scale})}/></label>)}</div>
        <span>Гармонический ход зеркала. Белый гауссов шум добавляется после регистрации. Настройки действуют только здесь.</span>
        <div className="daq-pair">
          <label>Шум σ, мВ<input type="number" defaultValue="0" min="0" step="any" onChange={e=>setSigma(e.target.valueAsNumber/1000)}/></label>
          <label>Seed шума<input type="number" defaultValue="42" min="0" onChange={e=>setSeed(e.target.valueAsNumber)}/></label>
        </div>
        <label>Сравнить с TXT / CSV (с, В)
          <input type="file" accept=".txt,.csv" onChange={async e=>{
            const input=e.currentTarget
            const file=input.files?.[0]
            if(!file) return
            input.disabled=true
            setReference([])
            setError('')
            try {
              if(file.size>5_000_000) throw Error('Файл больше 5 МБ.')
              setReference(parseVoltage(await file.text()))
            } catch(e) {setError(String(e))}
            finally {input.disabled=false; input.value=''}
          }}/>
        </label>
      </fieldset>
    </form>
    <div className="measurement">
      {result.error&&<p role="alert">{result.error}</p>}
      {error&&<p role="alert">{error}</p>}
      {points&&undersampled(config)&&<p role="alert">Шаг слишком велик для оценки формы сигнала. Уменьшите шаг, иначе колебания могут исчезнуть или исказиться.</p>}
      {points&&plot(points,reference,config)}
      {!!reference.length&&<Fit key={reference.length} points={reference}/>}
      {points&&<Spectrum points={points}/>}
      <div className="daq-line exports">
        {points&&<button onClick={save}>Скачать модель TXT</button>}
        {!!reference.length&&<button onClick={()=>setReference([])}>Убрать запись</button>}
      </div>
    </div>
  </div>
}
