import type { LoopSettings } from '../contracts'
import { loopResponse } from '../physics/loops'

function Diagram({ring}:{ring:boolean}){
  return <svg viewBox="0 0 340 135" role="img" aria-label={ring?'Встречные лучи в контуре':'Многократные отражения'}>
    <g fill="none" strokeWidth="2">
      {ring?<><path stroke="#64e3cd" d="M12 95H93V22H264V95H93V121M162 16l9 6-9 6"/>
        <path stroke="#ffb766" d="M93 95H256V30H101V95M182 36l-9-6 9-6"/>
        <path stroke="white" strokeWidth="4" d="M83 106l20-22"/></>:
        <><path stroke="#88a8bb" strokeWidth="6" d="M104 14v104M236 14v104"/>
        <path stroke="#64e3cd" d="M12 40H328M104 68H328M104 96H328"/>
        <path stroke="#ffb766" d="M236 40L104 68M236 68L104 96M104 40L12 60"/></>}
    </g>
    <g fill="#ccdae8" fontSize="11" textAnchor="middle">
      {ring?<><text x="179" y="65">Ω · N витков</text><text x="52" y="87">Вход</text><text x="132" y="125">Датчик</text></>:
        <><text x="170" y="24">Зазор L</text><text x="52" y="30">Вход</text><text x="286" y="30">Проход</text><text x="170" y="124">Зеркала R</text></>}
    </g>
  </svg>
}

type Field=[Exclude<keyof LoopSettings,'kind'>,string,number,number,number]
const ringFields:Field[]=[['areaM2','Площадь витка, м²',1,.001,1],['turns','Витки N',1,1,1000],['omega','Вращение Ω, рад/с',1,-100,100]]
const cavityFields:Field[]=[['gapM','Зазор L, мм',1000,.1,100],['index','Показатель n',1,1,2],['reflectivity','Отражение R, %',100,0,98]]

export function Loops({p,lambda,change}:{p:LoopSettings,lambda:number,change:(p:LoopSettings,lambda:number)=>void}){
  const ring=p.kind==='sagnac'
  const {center,period,phase,value,response}=loopResponse(p,lambda)
  const fraction=response(value)
  const unit=ring?' рад/с':' нм'
  const scale=ring?1:1e9
  const axis=ring?'Ω':'ΔL'
  const k=(value-center)/period
  const limit=Math.min(1,100/period)
  const min=ring?-limit:Math.max(-.5,Math.min(k,(.0001-center)/period))
  const max=ring?limit:Math.min(.5,Math.max(k,(.1-center)/period))
  const curve=Array.from({length:2001},(_,i)=>{
    const x=i/1000-1
    return (28+145*(1+x))+','+(114-100*response(center+x*period))
  }).join(' ')
  function select(x:number){
    const v=center+x*period
    if(ring) change({...p,omega:Math.max(-100,Math.min(100,v))},lambda)
    else change({...p,gapM:Math.max(.0001,Math.min(.1,v))},lambda)
  }
  return <>
    <p>{ring?'Встречные лучи · делитель 50/50 · вращение вокруг нормали к контуру':'Симметричный резонатор · нормальное падение · без потерь'}</p>
    <div className="benchGrid">
      <label>λ, нм<input type="number" min="400" max="900" step="any" key={lambda}
        defaultValue={+(lambda*1e9).toPrecision(12)} onBlur={e=>{
          const n=e.target.valueAsNumber
          if(n>=400&&n<=900)change(p,n/1e9)
          else e.target.value=String(lambda*1e9)
        }} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/></label>
      {(ring?ringFields:cavityFields).map(([key,label,f,min,max])=>
        <label key={key}>{label}<input type="number" min={min} max={max} step={key==='turns'?1:'any'}
          defaultValue={+(p[key]*f).toPrecision(14)} key={p[key]}
          onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}
          onBlur={e=>{
            const n=e.target.valueAsNumber
            if(Number.isFinite(n)&&e.target.validity.valid)change({...p,[key]:n/f},lambda)
            else e.target.value=String(p[key]*f)
          }}/></label>)}
    </div>
    <div className="loopCharts">
      <Diagram ring={ring}/>
      <svg viewBox="0 0 340 135" role="img" aria-label="Сканирование сигнала">
        <path stroke="#425665" fill="none" d="M28 14H318M28 64H318M28 114H318M173 14V114"/>
        <polyline stroke="#65e4d1" strokeWidth="1.5" fill="none" points={curve}/>
        {Math.abs(k)<=1&&<circle cx={173+145*k} cy={114-100*fraction} r="4" fill="#ffb766"/>}
        <g fill="#c6d9e3" fontSize="10">
          <text x="2" y="18">100%</text><text x="9" y="117">0%</text>
          <text x="28" y="130">−{+(scale*period).toPrecision(5)}</text>
          <text x="173" y="130" textAnchor="middle">{axis}{unit}</text>
          <text x="318" y="130" textAnchor="end">+{+(scale*period).toPrecision(5)}</text>
        </g>
      </svg>
    </div>
    <p>{ring?'Δφ = 8πNAΩ/(λc)':'Δφ от резонанса · ΔL от L₀ = '+(center*1000).toFixed(8)+' мм'} · {phase.toFixed(5)} рад</p>
    <output>{ring?'Тёмный порт':'Прохождение'} · {(100*fraction).toFixed(3)} % · {ring?'Светлый порт':'Отражение'} · {(100*(1-fraction)).toFixed(3)} %</output>
    <p>Период · {+(period*scale).toPrecision(7)}{unit}{Math.abs(k)>1?' · текущая точка вне графика':''}</p>
    <input className="loopRange" aria-label="Сканировать период" type="range" min={Math.min(min,k)} max={Math.max(max,k)} step={ring?limit/10000:0.0001}
      value={k} onChange={e=>select(e.target.valueAsNumber)}/>
    <div className="fields"><button onClick={()=>select(0)}>{ring?'Без вращения':'В резонанс'}</button>
      <button disabled={ring&&period/2>100} onClick={()=>select(!ring&&center+period/2>.1?-.5:.5)}>Сдвиг на полпериода</button></div>
    <p>{ring?'Сравните сигнал при +Ω и −Ω. Для знака вращения нужен фазовый сдвиг опоры.':'Увеличьте R и сравните ширину пиков. Ходы лучей на схеме разнесены для наглядности.'}</p>
  </>
}
