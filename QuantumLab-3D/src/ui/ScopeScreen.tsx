import { useId, useMemo, useState } from 'react'
import type { Point } from '../daq/voltage'

type Channel = {name:string, color:string, samples:Point[]}
const fmt=(v:number)=>String(+v.toPrecision(5))
const time=(s:number)=>s>=0.001?fmt(s*1000)+' мс':fmt(s*1e6)+' мкс'
const steps=[1,2,5,10,20,50,100]

function nearest(samples:Point[],t:number) {
  let a=0,b=samples.length-1
  while(a<b){
    const mid=(a+b)>>1
    if(samples[mid][0]<t) a=mid+1
    else b=mid
  }
  return a && t-samples[a-1][0]<samples[a][0]-t?a-1:a
}

export function ScopeScreen({channels,unit,motion}:{channels:Channel[],unit:string,motion?:(t:number)=>number}) {
  const id=useId()
  const [zoom,setZoom]=useState(1)
  const [gain,setGain]=useState(1)
  const [position,setPosition]=useState(0)
  const [offset,setOffset]=useState(50)
  const [cursor,setCursor]=useState(0.5)
  const [anchor,setAnchor]=useState<number|null>(null)
  const [run,setRun]=useState(false)
  const main=channels[0].samples
  const end=main[main.length-1][0]
  const span=end/zoom
  const start=(end-span)*position/100
  const {min,range}=useMemo(()=>{
    let min=0,max=0
    for(const c of channels) for(const [,u] of c.samples){
      min=Math.min(min,u)
      max=Math.max(max,u)
    }
    return {min,range:max-min||1}
  },[channels])
  const height=range*1.1/gain
  const center=min+range*offset/100
  const traces=useMemo(()=>channels.map(({samples,color,name})=>{
    const first=Math.max(0,nearest(samples,start)-1)
    const last=Math.min(samples.length-1,nearest(samples,start+span)+1)
    const coords=[]
    for(let i=first;i<=last;i++){
      const [t,u]=samples[i]
      coords.push(((t-start)*560/span).toFixed(2)+','+(140-(u-center)*280/height).toFixed(2))
    }
    return <polyline key={name} points={coords.join(' ')} stroke={color} fill="none" strokeWidth="1.25"/>
  }),[channels,start,span,center,height])
  const t=start+cursor*span
  const at=main[nearest(main,t)][0]
  const mark=anchor!==null&&anchor<=end?anchor:null
  const markX=mark===null?-1:(mark-start)*560/span
  const pointerTime=(svg:SVGSVGElement,x:number)=>{
    const box=svg.getBoundingClientRect()
    return Math.max(0,Math.min(1,((x-box.left)*660/box.width-72)/560))
  }
  return <section className="screen">
    <div className="daq-line exports">
      <button onClick={()=>setRun(!run)}>{run?'Стоп':'Развёртка'}</button>
      <button onClick={()=>{setZoom(1);setGain(1);setPosition(0);setOffset(50);setCursor(.5);setAnchor(null)}}>Авто</button>
      <label>Время / дел.
        <select value={zoom} onChange={e=>setZoom(+e.target.value)}>
          {steps.map(n=><option key={n} value={n}>{time(end/(10*n))}</option>)}
        </select>
      </label>
      <label>{unit} / дел.
        <select value={gain} onChange={e=>setGain(+e.target.value)}>
          {steps.map(n=><option key={n} value={n}>{fmt(range*1.1/(8*n))}</option>)}
        </select>
      </label>
    </div>
    <svg role="img" aria-label="Осциллограмма" viewBox="0 0 660 330"
      tabIndex={0} aria-describedby={id+'help'}
      onPointerMove={e=>setCursor(pointerTime(e.currentTarget,e.clientX))}
      onClick={e=>{
        const position=pointerTime(e.currentTarget,e.clientX)
        setCursor(position)
        setAnchor(main[nearest(main,start+position*span)][0])
        e.currentTarget.focus({preventScroll:true})
      }}
      onKeyDown={e=>{
        if(e.key==='Enter') setAnchor(at)
        else if(e.key==='Delete') setAnchor(null)
        else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
          const index=nearest(main,t)+(e.key==='ArrowRight'?1:-1)
          const next=main[Math.max(0,Math.min(main.length-1,index))][0]
          setCursor(Math.max(0,Math.min(1,(next-start)/span)))
        } else return
        e.preventDefault()
        e.stopPropagation()
      }}>
      <defs>
        <pattern id={id+'grid'} width="56" height="35" patternUnits="userSpaceOnUse">
          <path d="M56 0H0V35" stroke="#396162" fill="none"/>
          <path d="M0 17.5H56M28 0V35" stroke="#234447" strokeDasharray="1 4"/>
        </pattern>
      </defs>
      <svg x="72" y="12" width="560" height="280" overflow="hidden">
        <rect width="560" height="280" fill={'url(#'+id+'grid)'} stroke="#396162"/>
        <path d="M280 0V280M0 140H560" stroke="#537777"/>
        <g className="phosphor">{traces}</g>
        {run&&<g className="sweep"><rect width="560" height="280" fill="#051315" opacity=".82"/>
          <path d="M0 0V280" stroke="#ecffab" strokeWidth="2"/></g>}
        {markX>=0&&markX<=560&&<path d={`M${markX} 0v280`} stroke="#bca3ff" strokeWidth="2"/>}
        <path d={`M${cursor*560} 0v280`} stroke="#fff1a7" strokeDasharray="4 3"/>
      </svg>
      {Array.from({length:9},(_,i)=><text key={i} x="66" y={16+35*i} textAnchor="end">{fmt(center+height*(.5-i/8))}</text>)}
      {[0,2,4,6,8,10].map(i=><text key={i} x={72+56*i} y="310" textAnchor="middle">{fmt((start+span*i/10)*1e3)}</text>)}
      <text x="342" y="326">мс</text>
    </svg>
    <div className="daq-line scope-tools">
      <span id={id+'help'}>Щелчок или Enter ставит метку · ← → по отсчётам</span>
      {mark!==null&&<button type="button" onClick={()=>setAnchor(null)}>Убрать метку</button>}
    </div>
    <div className="daq-pair">
      <label>Сдвиг по времени<input type="range" disabled={zoom===1} value={position} onChange={e=>setPosition(+e.target.value)}/></label>
      <label>Уровень центра<input type="range" value={offset} onChange={e=>setOffset(+e.target.value)}/></label>
    </div>
    <div className="daq-line">Курсор · {time(t)}
      {motion&&<b>Ход зеркала · {fmt(motion(at)*1e6)} мкм</b>}
      {channels.map(({samples,name,color})=>{
        if(t<samples[0][0]||t>samples[samples.length-1][0]) return <b key={name}>{name} · —</b>
        const [at,u]=samples[nearest(samples,t)]
        return <b key={name} style={{color}}>{name} · {fmt(u)} {unit} ({time(at)})</b>
      })}
    </div>
    {mark!==null&&<div className="daq-line scope-delta">
      <strong>Метка · {time(mark)} · |Δt| = {time(Math.abs(at-mark))}</strong>
      {channels.map(({samples,name,color})=>{
        const inside=(x:number)=>x>=samples[0][0]&&x<=samples[samples.length-1][0]
        const value=(x:number)=>samples[nearest(samples,x)][1]
        return <b key={name} style={{color}}>{name} · Δ {inside(at)&&inside(mark)
          ?fmt(value(at)-value(mark))+' '+unit:'—'}</b>
      })}
    </div>}
  </section>
}
