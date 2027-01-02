import { useRef, useState } from 'react'
import type { SceneDocument } from '../contracts'
import { challenge } from '../physics/training'

export function Training({scene,revision}:{scene:SceneDocument,revision:number}){
  const dialog=useRef<HTMLDialogElement>(null)
  const [kind,setKind]=useState<'wave'|'gain'>('gain')
  const [seed,setSeed]=useState(1)
  const [volts,setVolts]=useState('0')
  const [answer,setAnswer]=useState('')
  const [message,setMessage]=useState('')
  const [rows,setRows]=useState<[number,number][]>([])
  const task=challenge(seed,kind)
  function reset(){
    setMessage('');setRows([]);setAnswer('');setVolts('0')
  }
  const [lastRevision,setLastRevision]=useState(revision)
  if(lastRevision!==revision){setLastRevision(revision);reset()}
  function record(){
    try{
      if(!volts.trim())throw Error('Введите напряжение')
      const v=Number(volts)
      const u=task.measure(scene,v)
      setRows([...rows.filter(([x])=>x!==v),[v,u] as [number,number]].sort(([a],[b])=>a-b))
      setMessage('')
    }catch(e){setMessage(String(e))}
  }
  return <>
    <button className="benchOpen" onClick={()=>dialog.current?.showModal()}>Тренировка</button>
    <dialog className="bench" ref={dialog} aria-label="Практикум Майкельсона">
      <h2>Практикум · вариант {seed}<button onClick={()=>dialog.current?.close()}>Закрыть</button></h2>
      <p>Авторская тренировка · synthetic. Соберите Майкельсона на столе или откройте готовую сцену. Используйте один источник, делитель 50/50, два зеркала и один детектор. После изменения оптики журнал начинается заново.</p>
      <div className="fields">
        <button aria-pressed={kind==='gain'} onClick={()=>{reset();setKind('gain')}}>Пьезопривод</button>
        <button aria-pressed={kind==='wave'} onClick={()=>{reset();setKind('wave')}}>Длина волны</button>
        <button onClick={()=>{reset();setSeed(seed+1)}}>Новый вариант</button>
      </div>
      <p>{kind==='gain'?'При λ = 632,8 нм найдите чувствительность привода (30–80 нм/В).':'При чувствительности 50 нм/В определите λ (450–700 нм).'}</p>
      <p>В опыте источник заменён на учебный. Напряжение перемещает зеркало прошедшего плеча. Найдите период сигнала, меняя напряжение от 0 до 30 В. Полная шкала 1 В.</p>
      <div className="benchGrid">
        <label>Привод, В<input type="number" min="0" max="30" step="any" value={volts} onChange={e=>setVolts(e.target.value)}/></label>
        <button onClick={record}>Измерить</button>
        <label>Ответ, {kind==='gain'?'нм/В':'нм'}<input type="number" value={answer} onChange={e=>{setAnswer(e.target.value);setMessage('')}}/></label>
        <button disabled={rows.length<3||!answer} onClick={()=>setMessage(task.accepts(Number(answer))?'Верно, допуск 2%.':'Проверьте период и двойной проход.')}>Проверить</button>
      </div>
      <p>Для проверки ответа запишите минимум три разные точки. Допуск ±2%.</p>
      <output>{message}</output>
      <details><summary>Подсказка</summary>За период ΔU зеркало проходит λ/2. Поэтому 2kΔU = λ.</details>
      <div style={{maxHeight:190,overflow:'auto'}}>
        <table style={{width:'100%'}}><thead><tr><th>Привод, В</th><th>Детектор, В</th><th>Сигнал</th></tr></thead>
          <tbody>{rows.map(([v,u])=><tr key={v}><td>{v}</td><td>{u.toFixed(5)}</td><td><progress value={u} max={1}/></td></tr>)}</tbody>
        </table>
      </div>
    </dialog>
  </>
}
