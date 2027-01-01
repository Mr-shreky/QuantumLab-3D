import { Scope } from "./Scope"
import { useRef, useState, type FormEvent } from 'react'
import { ChartLine, Play, Square, X } from 'lucide-react'
import type { DAQConfig, Dataset, SceneDocument } from '../contracts'
import { acquire, serialize } from '../daq'
import { TracePlot } from './TracePlot'
import './daq.css'

function download(data: Dataset, format:'txt'|'csv'|'json'|'meta') {
  const suffix=format==='meta'?'meta.json':format
  const link=document.createElement('a')
  link.download='quantumlab-'+data.metadata.seed+(data.metadata.completed?'':'-partial')+'.'+suffix
  link.href=URL.createObjectURL(new Blob([serialize(data,format)],{type:'application/octet-stream'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}

export function Acquisition({scene,ok,revision}:{scene:SceneDocument,ok:boolean,revision:number}) {
  const [scope,setScope]=useState(false)
  const dialog=useRef<HTMLDialogElement>(null)
  const controller=useRef<AbortController|null>(null)
  const source=scene.objects.find(o=>o.type==='laser'||o.type==='singlePhoton')
  const plates=scene.objects.filter(o=>o.type==='phasePlate')
  const [mode,setMode]=useState(plates.length?'phase':'time')
  const selected=mode==='phase'&&!plates.length?'time':mode
  const [recordedRevision,setRecordedRevision]=useState<number>()
  const [data,setData]=useState<Dataset>()
  const [error,setError]=useState('')
  const [progress,setProgress]=useState<number>()
  const [total,setTotal]=useState(0)
  const running=progress!==undefined
  const [shot,setShot]=useState(true)
  async function run(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if(!ok||!source||controller.current) return
    const values=new FormData(event.currentTarget)
    const num=(key:string)=>Number(values.get(key))
    const config: DAQConfig={
      nSamples:num('n'), dtS:num('dt')/1000, seed:num('seed'), shotNoise:shot,
      electronicSigmaCounts:num('sigma'),
      ...(source.type==='laser'?{sourceMode:'laser',rateHz:source.params.rateHz}
        :{sourceMode:'single_photon',photonsPerSample:num('photons')}),
      ...(selected==='time'?{mode:'time',scan:null}:{mode:'scan',scan:selected==='phase'
        ?{elementId:String(values.get('plate')),parameter:'phaseRad',unit:'rad',
          start:num('start')*Math.PI/180,end:num('end')*Math.PI/180}
        :{elementId:source.id,parameter:'wavelengthM',unit:'m',start:num('start')/1e9,end:num('end')/1e9}}),
    }
    controller.current=new AbortController()
    setProgress(0)
    setTotal(config.nSamples)
    setError('')
    try{
      const next = await acquire(scene,config,{signal:controller.current.signal,onProgress:setProgress,revision})
      if(next.rows.length){
        setRecordedRevision(revision)
        setData(next)
      } else setError('Серия отменена до первой точки.')
    }catch(e){
      setError(e instanceof Error?e.message:'Ошибка записи')
    }finally{
      controller.current=null
      setProgress(undefined)
    }
  }
  const phase=selected==='phase'
  const bounds=phase?{}:{min:200,max:2000}
  return <>
    <button className="daq-open" onClick={()=>dialog.current?.showModal()}><ChartLine/>DAQ</button>
    <dialog className="daq" ref={dialog} aria-label="Сбор данных" onCancel={()=>controller.current?.abort()}>
      <h2><ChartLine/>Сбор данных <small>Синтетические данные</small>
        <button disabled={running} aria-pressed={scope} onClick={()=>setScope(!scope)}>{scope?"К счётчикам":"Осциллограф"}</button>
        <button className="end" title="Закрыть" onClick={()=>{controller.current?.abort();dialog.current?.close()}}><X/></button>
      </h2>
      {scope && <Scope key={revision} scene={scene}/>}
      <div className="daq-grid" style={scope?{display:"none"}:undefined}>
        <form onSubmit={run}>
          <fieldset disabled={running}>
            <label>Режим<select value={selected} onChange={e=>setMode(e.target.value)}>
              <option value="time">По времени</option>
              {plates.length>0&&<option value="phase">Сканирование фазы</option>}
              <option value="wave">Длина волны</option>
            </select></label>
            {phase&&<label>Фазовращатель<select name="plate">{plates.map(o=><option key={o.id}>{o.id}</option>)}</select></label>}
            {selected!=='time'&&<div className="daq-pair" key={selected}>
              <label>Начало, {phase?'°':'нм'}<input name="start" type="number" step="any" {...bounds} required defaultValue={phase?0:400}/></label>
              <label>Конец, {phase?'°':'нм'}<input name="end" type="number" step="any" {...bounds} required defaultValue={phase?360:800}/></label>
            </div>}
            <div className="daq-pair">
              <label>Точек<input name="n" type="number" min="2" max="100000" required defaultValue="101"/></label>
              <label>Шаг, мс<input name="dt" type="number" step="any" min="0" required defaultValue="10"/></label>
            </div>
            {source?.type==='laser'?<div>Поток лазера {source.params.rateHz} Гц · настройте в инспекторе</div>:
              <label>Фотонов на точку<input name="photons" type="number" min="1" max="100000" required defaultValue="1000"/></label>}
            <label>Seed<input name="seed" type="number" min="0" max="4294967295" required defaultValue="42"/></label>
            <label className="daq-line"><input type="checkbox" checked={shot} onChange={e=>setShot(e.target.checked)}/>Дробовой шум</label>
            <label>Электронный шум σ, отсчёты<input name="sigma" type="number" min="0" step="any" required defaultValue="0"/></label>
          </fieldset>
          {running?<button type="button" onClick={()=>controller.current?.abort()}><Square/>Остановить</button>:
            <button type="submit" disabled={!ok}><Play/>Запустить</button>}
        </form>
        <div className="measurement">
          {!ok&&<p role="alert">Исправьте ошибки сцены перед записью.</p>}
          {error&&<p role="alert">{error}</p>}
          {running&&<div>Запись {progress} / {total}<progress value={progress} max={total}/></div>}
          {!running&&!data&&!error&&ok&&<div className="daq-empty"><ChartLine size={42}/>
            <h3>{scene.title}</h3>Задайте параметры серии и нажмите «Запустить».<p>До 100 000 точек и 10 млн событий. При сканировании исходная сцена останется без изменений.</p></div>}
          {data&&!running&&<>
            <div className="daq-line"><b>{data.metadata.completed?'Завершено':'Прервано'} · {data.rows.length} / {data.metadata.n_samples}</b>
              <span>{data.metadata.scene.title} · Seed {data.metadata.seed} · {data.metadata.shot_noise?'Выборка':'Ожидаемые значения'}</span></div>
            {(error || revision!==recordedRevision)&&<p>Показаны данные предыдущей записи.</p>}
            <TracePlot data={data}/>
            {data.rows.length>0&&<div className="daq-line exports">
              {(['txt','json','csv','meta'] as const).map(f=><button key={f} onClick={()=>{
                try { download(data,f) } catch(e) { setError(String(e)) }
              }}>{f==='meta'?'META.JSON':f.toUpperCase()}</button>)}
              <span>Для CSV скачайте также META.JSON</span>
            </div>}
          </>}
        </div>
      </div>
    </dialog>
  </>
}
