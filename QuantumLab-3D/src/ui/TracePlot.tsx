import { ScopeScreen } from "./ScopeScreen"
import { useState } from 'react'
import type { Dataset } from '../contracts'

const palette = ['#62e5cb','#ffad72','#94b6ff','#de99ff','#e1df80']
const label = (n:number) => Number(n.toPrecision(5)).toString()

// Preserve both extrema in each horizontal bin, including rare count spikes.
function points(rows: Dataset['rows'], column:number, low:number, high:number) {
  const step = Math.ceil(rows.length/550)
  const coords: string[] = []
  for (let i=0;i<rows.length;i+=step) {
    let a=i, b=i
    for (let j=i+1;j<Math.min(i+step,rows.length);j++) {
      if (rows[j][column]<rows[a][column]) a=j
      if (rows[j][column]>=rows[b][column]) b=j
    }
    for (const k of a===b ? [a] : [Math.min(a,b),Math.max(a,b)]) {
      const x=70+500*k/Math.max(1,rows.length-1)
      const y=245-220*(rows[k][column]-low)/(high-low)
      coords.push(x.toFixed(2)+','+y.toFixed(2))
    }
  }
  return coords.join(' ')
}

export function TracePlot({data}:{data:Dataset}) {
  const [scope,setScope]=useState(false)
  const [field,setField]=useState('signal')
  const [hidden,setHidden]=useState<string[]>([])
  const {metadata:m,columns,rows}=data
  if (!rows.length) return <p>Нет записанных точек.</p>
  const channels=m.detector_ids.map((id,i)=>({
    id, color:palette[i%palette.length], column:columns.indexOf(id+'_'+field),
  }))
  const shown=channels.filter(c=>!hidden.includes(c.id))
  let low=0,high=0
  for(const row of rows) for(const {column} of shown){
    high=Math.max(high,row[column])
    low=Math.min(low,row[column])
  }
  if (high===low) high=low+1
  const scan=m.scan
  const unit= !scan?'Время, с':scan.unit==='m'?'Длина волны, нм':'Фаза, °'
  const scale= !scan?1:scan.unit==='m'?1e9:180/Math.PI
  const x=columns.indexOf(scan?'scan_value':'time_s')
  const ticks=[0,.25,.5,.75,1]
  return <>
    <div className="daq-line">
      {!scan&&rows.length>1&&<button onClick={()=>setScope(!scope)}>{scope?"Обычный график":"Вид осциллографа"}</button>}
      <select aria-label="Величина на графике" value={field} onChange={e=>setField(e.target.value)}>
        <option value="signal">Сигнал</option>
        <option value="counts">Отсчёты</option>
        <option value="expected_counts">Матожидание</option>
      </select>
      {channels.map(({id,color})=><button key={id} style={{color}} aria-pressed={!hidden.includes(id)}
        onClick={()=>setHidden(hidden.includes(id)?hidden.filter(h=>h!==id):[...hidden,id])}>
        ● {id==='source_return'?'Возврат (идеальный)':id}
      </button>)}
    </div>
    {scope&&!scan&&rows.length>1&&shown.length?<ScopeScreen unit="отсч." channels={shown.map(({id,color,column})=>({
      name:id,color,samples:rows.map(row=>[row[x],row[column]]),
    }))}/>:
    <svg viewBox="0 0 610 300" role="img" aria-label={'Отсчёты по каналам. '+unit}>
      {ticks.map(t=><g key={t}>
        <path stroke="#313d49" d={`M70 ${245-t*220}h500 M${70+t*500} 25v220`}/>
        <text x="62" y={249-t*220} textAnchor="end">{label(low+t*(high-low))}</text>
        <text x={70+t*500} y="265" textAnchor="middle">{label((rows[0][x]*(1-t)+rows[rows.length-1][x]*t)*scale)}</text>
      </g>)}
      <text x="70" y="15">Отсчёты</text>
      <text x="320" y="289" textAnchor="middle">{unit}</text>
      {shown.map(({id,color,column})=><polyline key={id} fill="none" stroke={color} strokeWidth="2"
        points={points(rows,column,low,high)}/>)}
    </svg>}
  </>
}
