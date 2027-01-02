import { useState } from 'react'
import type { SceneObject } from '../contracts'
import type { EditorProps } from '../state/types'
import { nudge, overlap, ruler } from '../physics/alignment'

export function Alignment({obj,scene,onChange,result}:Pick<EditorProps,'scene'|'onChange'|'result'> & {obj:SceneObject}){
  const [base,setBase]=useState(obj)
  const [target,setTarget]=useState('')
  const [axis,setAxis]=useState(0)
  const [step,setStep]=useState(10)
  const others=scene.objects.filter(o=>o.id!==obj.id)
  const other=others.find(o=>o.id===target)??others[0]
  const r=other&&ruler(obj,other)
  return <details className="align">
    <summary>Юстировка и линейка</summary>
    {other&&<><select aria-label="Измерить до" value={other.id} onChange={e=>setTarget(e.target.value)}>
      {others.map(o=><option key={o.id} value={o.id}>{o.name} · {o.id}</option>)}
    </select>
    <p>Центры {(r.distance*1000).toFixed(6)} мм<br/>Нормали {(r.angle*180/Math.PI).toFixed(5)}°</p></>}
    {obj.type==='mirror'&&<>
      <p>Сдвиг по мировой оси. Поворот по углам Эйлера XYZ, Z вращает апертуру.</p>
      <div className="fields">{['X','Y','Z'].map((a,i)=><button key={a} aria-pressed={i===axis} onClick={()=>setAxis(i)}>{a}</button>)}
      <select aria-label="Шаг юстировки" value={step} onChange={e=>setStep(Number(e.target.value))}>
        {[1,10,100,1000,10000].map(n=><option key={n}>{n}</option>)}
      </select></div>
      {(['positionM','rotationRad'] as const).map(key=><div className="fields" key={key}>
        {[-1,1].map(sign=><button key={sign} onClick={()=>onChange(nudge(obj,key,axis,sign*step*(key==='positionM'?1e-9:1e-6)))}>
          {sign>0?'+':'−'} {step} {key==='positionM'?'нм':'мкрад'}</button>)}
      </div>)}
      <div className="fields"><button onClick={()=>setBase(obj)}>Запомнить</button>
        <button onClick={()=>onChange({...obj,positionM:base.positionM,rotationRad:base.rotationRad})}>Вернуть</button></div>
      <small>Опора до смены выбора</small>
    </>}
    {result.status==='ok'&&scene.objects.filter(o=>o.type==='detector').map(d=>{
      const hit=overlap(result,d.id)
      return <p key={d.id}>{d.id} · {hit.offset===undefined||hit.angle===undefined?'лучей '+hit.count:
        <>{hit.matched?'совмещены':'расхождение'}<br/>{(hit.offset*1e6).toFixed(3)} мкм · {(hit.angle*1e6).toFixed(2)} мкрад</>}</p>
    })}
  </details>
}
