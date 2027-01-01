import { useMemo, useState } from 'react'
import type { SceneDocument } from '../contracts'
import { defaults, simulateScope, undersampled } from '../daq/scope'
import { parseVoltage, type Point } from '../daq/voltage'

const fields: [keyof typeof defaults,string,number][] = [
  ['amplitudeM','Амплитуда, мкм',1e6], ['frequencyHz','Частота, Гц',1],
  ['phaseRad','Фаза хода, рад',1], ['biasRad','Смещение, рад',1],
  ['wavelengthM','Локальная λ, нм',1e9], ['fullScaleV','Полная шкала, В',1],
  ['dtS','Шаг, мкс',1e6], ['nSamples','Точек',1],
]

function plot(points:Point[], reference:Point[]) {
  const end = points[points.length-1][0]
  const visible = reference.filter(([t])=>t<=end*(1+1e-12))
  let low=0, high=0
  for (const [,u] of [...points,...visible]) {
    low=Math.min(low,u)
    high=Math.max(high,u)
  }
  if(high===low) high=1
  const path=(series:Point[])=>series.map(([t,u])=>
    (54+570*t/end).toFixed(2)+','+(245-220*(u-low)/(high-low)).toFixed(2)).join(' ')
  const same=reference.length===points.length && reference.every(([t],i)=>Math.abs(t-points[i][0])<points[1][0]*1e-6)
  const rms=same?Math.sqrt(reference.reduce((s,[,u],i)=>s+(u-points[i][1])**2,0)/points.length):null
  return <>
    <div className="daq-line"><b style={{color:'#65e5d1'}}>Модель · {points.length} точек</b>
      {!!reference.length&&<b style={{color:'#ffb36b'}}>Файл · {visible.length} в окне</b>}</div>
    <svg role="img" aria-label="Напряжение фотодетектора во времени" viewBox="0 0 640 290">
      <text x="12" y="13">U, В</text>
      {[0,1,2,3,4,5].map(i=><g key={i}>
        <path stroke="#303e4d" d={`M54 ${245-i*44}h570 M${54+i*114} 25v220`}/>
        <text textAnchor="end" x="48" y={249-i*44}>{+(low+i*(high-low)/5).toPrecision(3)}</text>
        <text textAnchor="middle" x={54+i*114} y="262">{+(end*200*i).toPrecision(4)}</text>
      </g>)}
      <text x="300" y="282">t, мс</text>
      <polyline fill="none" stroke="#65e5d1" strokeWidth="1.6" points={path(points)}/>
      <polyline fill="none" stroke="#ffb36b" strokeWidth=".9" points={path(visible)}/>
    </svg>
    {!!reference.length&&<p>{rms===null?'Сетки времени различаются. Для СКО задайте совпадающие отсчёты.':
      'СКО по всем точкам · '+(1000*rms).toFixed(3)+' мВ'}</p>}
  </>
}

export function Scope({scene}:{scene:SceneDocument}) {
  const [config,setConfig]=useState(defaults)
  const [reference,setReference]=useState<Point[]>([])
  const [error,setError]=useState('')
  const result=useMemo(()=>{
    try {
      return {points:simulateScope(scene,config).map((u,i):Point=>[i*config.dtS,u])}
    } catch(e) { return {error:String(e)} }
  },[scene,config])
  const points=result.points
  function save() {
    if(!points) return
    const header='# synthetic Michelson SI '+JSON.stringify({config,scene})+'\n# t, s    U, V\n'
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
        <span>Гармонический ход зеркала. Аналоговый отклик без шума. Настройки действуют только здесь.</span>
        <label>Сравнить с TXT (с, В)
          <input type="file" accept=".txt" onChange={async e=>{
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
      {points&&plot(points,reference)}
      <div className="daq-line exports">
        {points&&<button onClick={save}>Скачать модель TXT</button>}
        {!!reference.length&&<button onClick={()=>setReference([])}>Убрать запись</button>}
      </div>
    </div>
  </div>
}
