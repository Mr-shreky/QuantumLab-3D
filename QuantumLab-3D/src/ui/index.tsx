import { experiments } from '../state/experiments'
import { Training } from './Training'
import { Alignment } from './Alignment'
import { OpticalBench } from './Bench'
import { Acquisition } from './Acquisition'
import { Paths } from './Paths'
import { SceneFiles } from './SceneFiles'
import { useRef, useState } from 'react'
import { Atom, Box, Boxes, ChevronDown, CircleHelp, Copy, Focus, Home, Layers, Magnet, MousePointer2, Move, Plus, Redo2, Rotate3D, SlidersHorizontal, Tags, Trash2, Undo2, X, Activity, Zap, Diamond, Circle, SquareSplitHorizontal, ScanLine, Waves, Sun, type LucideIcon } from 'lucide-react'
import type { ElementType, SceneObject, SolveResult } from '../contracts'
import { titles } from '../state/editor'
import type { EditorProps } from '../state/types'
import { Instrument, Materials } from './Instrument'
import './editor.css'

const icons: Record<ElementType, [LucideIcon,string]> = {
  laser:[Zap,'#ff838a'], singlePhoton:[Sun,'#bc99ff'], mirror:[Circle,'#b3cde4'],
  plateSplitter:[Diamond,'#67dfdc'],cubeSplitter:[Box,'#75bfff'],
  phasePlate:[Waves,'#cd9bf7'], detector:[ScanLine,'#ffb479'],
}

function Header({scene,onImport,onAction,canUndo,canRedo}:EditorProps){
  const help = useRef<HTMLDialogElement>(null)
  return <header>
    <strong><Atom size={28}/>QuantumLab <small>3D</small></strong>
    <label className="menu"><Layers size={16}/><span className="scene-title" title={scene.title}>{scene.title || "Без названия"}</span><ChevronDown size={15}/>
      <select aria-label="Сцена" value="" onChange={e=>{
        const id=e.target.value
        if(id==='mzi'||id==='michelson'||id==='empty') return onAction(id)
        const preset=experiments.find(item=>item.id===id)
        if(preset) onImport(preset.scene)
      }}>
        <option value="" disabled>Выберите сцену</option>
        <option value="empty">Новый стол</option>
        <option value="mzi">Маха — Цендера</option>
        <option value="michelson">Майкельсона</option>
        <optgroup label="Дополнительные схемы 3D">
          {experiments.map(({id,scene})=><option key={id} value={id}>{scene.title}</option>)}
        </optgroup>
      </select>
    </label>
    <SceneFiles scene={scene} onImport={onImport}/>
    <button title="Отменить (Ctrl / ⌘ Z)" disabled={!canUndo} onClick={()=>onAction('undo')}><Undo2/></button>
    <button title="Повторить (Ctrl / ⌘ Shift Z)" disabled={!canRedo} onClick={()=>onAction('redo')}><Redo2/></button>
    <button title="Справка" className="end" onClick={()=>help.current?.showModal()}><CircleHelp/><span>Справка</span></button>
    <dialog ref={help}>
      <h2>Управление<button className="end" title="Закрыть" onClick={()=>help.current?.close()}><X/></button></h2>
      <p>«Сохранить» скачивает файл .qlab с приборами, камерой и слоями. «Открыть» принимает .qlab и .json до 2 МиБ. Открытие можно отменить.</p>
      <p>Нажмите на прибор в каталоге, чтобы добавить его на стол. Выберите прибор на столе или в списке сцены.</p>
      <p>Левая кнопка мыши вращает камеру, правая сдвигает её. Колесо меняет масштаб. F приближает выбранный прибор.</p>
      <p>V или Esc — выбор, G — перемещение, R — вращение. X, Y, Z ограничивают ось. Потяните за стрелку или кольцо. Привязка задаёт шаг 5 мм или 5°.</p>
      <p>Shift + D — дублировать, Delete — удалить. Ctrl или ⌘ + Z — отменить, с Shift — повторить. Enter применяет значение поля, Esc отменяет ввод.</p>
    </dialog>
  </header>
}

function Tools(p:EditorProps){
  const {scene,onView}=p
  const ortho=scene.camera.projection==='orthographic'
  return <div className="tools">
    {([['select','Выбор (V)',MousePointer2],['translate','Перемещение (G)',Move],['rotate','Вращение (R)',Rotate3D]] as const).map(([id,title,Icon])=>
      <button key={id} title={title} aria-pressed={p.tool===id} onClick={()=>p.onTool(id)}><Icon/></button>)}
    {p.axis}<i/>
    <button title="Привязка (5 мм / 5°)" aria-pressed={p.snap} onClick={p.onSnap}><Magnet/></button>
    <button className="end" title="Общий вид" onClick={()=>onView('home')}><Home/></button>
    <button title="Фокус (F)" disabled={!p.selected} onClick={()=>onView('focus')}><Focus/></button>
    {([['top','Сверху'],['front','Спереди'],['side','Сбоку']] as const).map(([id,name])=>
      <button key={id} onClick={()=>onView(id)}>{name}</button>)}
    <i/>
    <button title="Проекция" aria-pressed={ortho} onClick={()=>p.onCamera({...scene.camera,projection:ortho?'perspective':'orthographic'})}>
      <Box/>{ortho?'Ортография':'Перспектива'}
    </button>
  </div>
}

function Field({label,value,commit,axis}:{label:string,value:number,commit:(x:number)=>void,axis?:string}){
  const formatted=String(Number(value.toPrecision(12)))
  return <label className="field">{axis}<input type="number" step="any" aria-label={label}
    key={formatted} defaultValue={formatted} onFocus={e=>e.target.select()}
    onKeyDown={e=>{
      if(e.key==='Escape') e.currentTarget.value=formatted
      if(e.key==='Escape'||e.key==='Enter') e.currentTarget.blur()
    }}
    onBlur={e=>{
      const n=e.currentTarget.valueAsNumber
      e.currentTarget.value=formatted
      if(Number.isFinite(n)&&n!==Number(formatted)) commit(n)
    }}/></label>
}

function Inspector({obj,onChange,onAction,onRename,scene,result}:Pick<EditorProps,'scene'|'result'|'onChange'|'onAction'|'onRename'> & {obj?:SceneObject}){
  if(!obj) return <><h2><SlidersHorizontal/>Инспектор</h2><p>Выберите прибор на столе или в списке сцены.</p></>
  const degrees=180/Math.PI
  const units:Record<string,[string,number]>={
    wavelengthM:['Длина волны, нм',1e9], rateHz:['Частота, Гц',1], reflectance:['Отражение R, %',100],
    efficiency:['Эффективность, %',100], phaseRad:['Фаза, °',degrees]
  }
  return <>
    <h2><SlidersHorizontal/>Инспектор
      <button className="end" title="Дублировать (Shift + D)" onClick={()=>onAction('duplicate')}><Copy/></button>
      <button title="Удалить (Delete)" onClick={()=>onAction('delete')}><Trash2/></button>
    </h2>
    <section key={obj.id}>
      <b>{obj.name}</b>
      <Alignment obj={obj} scene={scene} result={result} onChange={onChange}/>
      {obj.type==='detector' && <label className="field">ID
        <input aria-label="ID детектора" defaultValue={obj.id} maxLength={32}
          onKeyDown={e=>{
            if(e.key==='Escape') e.currentTarget.value=obj.id
            if(e.key==='Enter'||e.key==='Escape') e.currentTarget.blur()
          }}
          onBlur={e=>{
            const id=e.currentTarget.value.trim()
            e.currentTarget.value=obj.id
            onRename(obj.id,id)
          }}/>
      </label>}
      {([['positionM','Положение, мм',1000],['rotationRad','Поворот, °',degrees],['apertureM','Апертура, мм',1000]] as const).map(([key,title,scale])=>
        <div key={key}><h3>{title}</h3><div className="fields">{obj[key].map((v,i)=>{
          const axis=(key==='apertureM'?'ШВ':'XYZ')[i]
          return <Field key={i} axis={axis} label={title+' '+axis} value={v*scale} commit={n=>{
            const vector=[...obj[key]]
            vector[i]=n/scale
            onChange({...obj,[key]:vector})
          }}/>
        })}</div></div>)}
      {Object.entries(obj.params).map(([key,v])=>{
        const [title,scale]=units[key]
        return <div className="param" key={key}>{title}
          <Field label={title} value={v*scale} commit={n=>onChange({...obj,params:{...obj.params,[key]:n/scale}} as SceneObject)}/>
        </div>
      })}
    </section>
  </>
}

function Results({result,scene}:{result:SolveResult,scene:EditorProps["scene"]}){
  const [detail,setDetail]=useState(false)
  const ok=result.status==='ok'
  return <footer>
    <div className="tabs"><Activity size={17}/>Расчёт
      <small className={ok?'':'warning'}>{ok?'Готово':result.status}</small>
      <Acquisition scene={scene} ok={ok} revision={result.revision}/>
      <Paths result={result} photon={scene.objects.some(o=>o.type==='singlePhoton')}/>
      <button className="end" aria-pressed={detail} onClick={()=>setDetail(!detail)}>Диагностика ({result.diagnostics.length})</button>
    </div>
    {ok&&!detail ? <div className="outcomes">
      {Object.entries({...result.detectorProbabilities,'Без регистрации':result.unregisteredProbability}).map(([key,v])=>
        <div key={key}>{key==='source_return'?'Возврат (идеальный)':key}<b>{(100*v).toFixed(2)} %</b><progress value={v} max={1}/></div>)}
    </div> : <div className="messages">{result.diagnostics.map(({message,elementId},i)=><div key={i}>{elementId} {message}</div>)}
      {!result.diagnostics.length && (ok?'Замечаний нет':'Расчёт недоступен')}</div>}
  </footer>
}

export function Editor(p:EditorProps){
  const {scene,selected}=p
  return <div className="editor">
    <Materials/><Header {...p}/>
    <aside className="catalog">
      <h2><Boxes/>Каталог</h2>
      <OpticalBench {...p}/>
      <Training revision={p.result.revision} scene={scene}/>
      {(Object.keys(icons) as ElementType[]).map((type,i)=><div key={type}>
        {(i===0||i===2||i===6)&&<h3>{i===0?'Источники':i===2?'Оптика':'Регистрация'}</h3>}
        <button aria-label={titles[type]} title={'Добавить: '+titles[type]} onClick={()=>p.onAdd(type)}><Instrument type={type}/>{titles[type]}<Plus size={14}/></button>
      </div>)}
    </aside>
    <main>
      <Tools {...p}/>
      <div className="stage">{p.viewport}
        <div className="layers">
          <button aria-pressed={scene.layers.rays} onClick={()=>p.onLayer('rays')}><SquareSplitHorizontal/>Лучи</button>
          <button aria-pressed={scene.layers.directions} onClick={()=>p.onLayer('directions')} title="Направления лучей">Стрелки</button>
          <button aria-pressed={scene.layers.dimensions} onClick={()=>p.onLayer('dimensions')} title="Апертура выбранного прибора">Размеры</button>
          <button aria-pressed={scene.layers.labels} onClick={()=>p.onLayer('labels')}><Tags/>Метки</button>
        </div>
      </div>
      <Results result={p.result} scene={scene}/>
    </main>
    <aside className="right">
      <h2><Layers/>Сцена<small>{scene.objects.length}</small></h2>
      <div className="tree">
        {!scene.objects.length && <p>Добавьте прибор из каталога.</p>}
        {scene.objects.map(o=>{
          const [Icon,color]=icons[o.type]
          return <button key={o.id} aria-pressed={selected===o.id} onClick={()=>p.onSelect(o.id)} title={o.name+' '+o.id}>
            <Icon color={color}/><span>{o.name}</span><code>{o.id}</code>
          </button>
        })}
      </div>
      <div className="inspector">
        {p.error&&<p role="alert" className="warning">{p.error}</p>}
        <Inspector key={p.documentId} {...p} obj={scene.objects.find(o=>o.id===selected)}/>
      </div>
    </aside>
  </div>
}
