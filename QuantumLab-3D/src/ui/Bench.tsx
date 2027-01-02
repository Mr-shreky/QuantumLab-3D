import { Loops } from './Loops'
import { loopDefaults } from '../physics/loops'
import { Fringes } from './Fringes'
import { useRef, useState } from 'react'
import type { Bench } from '../contracts'
import { defaults, measureBench } from '../physics/bench'
import type { EditorProps } from '../state/types'
import './bench.css'

const fields: [Exclude<keyof Bench,'loop'>,string,number,number,number][] = [
  ['lambdaM','λ, нм',1000000000.0,400,900],
  ['polarRad','Поляризатор, °',57.29577951308232,-180,180],
  ['axisRad','Ось пластинки, °',57.29577951308232,-180,180],
  ['delayRad','Задержка, °',57.29577951308232,0,360],
  ['analyzerRad','Анализатор, °',57.29577951308232,-180,180],
  ['r','Отражение, %',100,0,100],
  ['volts','Пьезопривод, В',1,-10,10],
  ['gain','Ход, нм/В',1000000000.0,0,200],
  ['focusM','Фокус, мм',1000,20,500],
  ['distanceM','До датчика, мм',1000,10,500],
  ['radiusM','Радиус датчика, мкм',1000000.0,1,1000],
  ['eta','Эффективность, %',100,0,100],
]

export function OpticalBench({scene,onBench}: EditorProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [reset,setReset]=useState(0)
  const b = scene.bench ?? defaults
  const m = measureBench(b)
  return <>
    <button className="benchOpen" onClick={()=>dialog.current?.showModal()}>Стенд НТО</button>
    <dialog ref={dialog} className="bench" aria-label="Стенд НТО">
      <h2>Стенд НТО<button className="end" onClick={()=>dialog.current?.close()}>Закрыть</button></h2>
      <div className="fields loopTabs">
        <button aria-pressed={!b.loop||b.loop.kind==='michelson'} onClick={()=>{if(b.loop)onBench({...b,loop:{...b.loop,kind:'michelson'}})}}>Майкельсон</button>
        <button aria-pressed={b.loop?.kind==='sagnac'} onClick={()=>onBench({...b,loop:{...b.loop??loopDefaults,kind:'sagnac'}})}>Саньяк</button>
        <button aria-pressed={b.loop?.kind==='fabry'} onClick={()=>onBench({...b,loop:{...b.loop??loopDefaults,kind:'fabry'}})}>Фабри — Перо</button>
      </div>
      <p>Отдельный расчёт · synthetic · настройки сохраняются в .qlab. Сцена 3D и DAQ работают независимо.</p>
      {b.loop&&b.loop.kind!=='michelson'?<Loops key={b.loop.kind} p={b.loop} lambda={b.lambdaM}
        change={(loop,lambdaM)=>onBench({...b,loop,lambdaM})}/>:<>
      <p>Поляризатор → пластинка → анализатор → интерферометр → линза → фотодетектор</p>
      <div className="benchGrid">{fields.map(([k,label,scale,min,max])=>{
        const value = Number((b[k]*scale).toPrecision(12))
        return <label key={k}>{label}
          <input key={value} type="number" step="any" min={min} max={max} defaultValue={value}
            onKeyDown={e=>{if(e.key==='Enter') e.currentTarget.blur()}}
            onBlur={e=>{
              const input=e.currentTarget
              const n=input.valueAsNumber
              if(Number.isFinite(n)&&input.validity.valid&&n!==value) onBench({...b,[k]:n/scale})
              else input.value=String(value)
            }}/>
        </label>
      })}</div>
      <p>Задержка 90° — λ/4, 180° — λ/2. Гауссова перетяжка на линзе 0,5 мм. Плечи равны при 0 В.</p>
      <output>После анализатора {(100*m.transmission).toFixed(2)} % · Сдвиг {(1e9*m.shift).toFixed(2)} нм · Радиус 1/e² {(1e6*m.w).toFixed(1)} мкм</output>
      <h3>Сигнал d0 · {(100*m.signal).toFixed(3)} % от потока после поляризатора</h3>
      <progress max={1} value={m.signal}/>
      <button onClick={()=>{onBench(defaults);setReset(reset+1)}}>Сбросить стенд</button>
      <Fringes key={reset} b={b}/>
      </>}
    </dialog>
  </>
}
