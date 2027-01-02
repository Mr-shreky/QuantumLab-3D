import { useRef, useState } from 'react'
import { Route, X } from 'lucide-react'
import type { Complex, PathContribution, SolveResult } from '../contracts'
import { add, intensity } from '../physics/complex'

function amplitude({re, im}: Complex) {
  return re.toFixed(5) + (im < 0 ? ' − ' : ' + ') + Math.abs(im).toFixed(5) + 'i'
}

function Modes({ result, photon }: { photon:boolean, result: Extract<SolveResult,{status:'ok'}> }) {
  const modes = new Map<string, PathContribution[]>()
  for (const path of result.contributions) {
    const group = modes.get(path.modeId) ?? []
    group.push(path)
    modes.set(path.modeId,group)
  }
  const terms = [...modes].map(([id,paths]) => {
    const total = paths.reduce((sum,p) => add(sum,p.amplitude), {re:0, im:0})
    return '(' + amplitude(total) + ') |1⟩' + id
  })
  return <>
    {photon && <p>Состояние до детектирования<br/>|ψ⟩ = {terms.join(' + ')}</p>}
    {result.contributions.some(p=>p.detectorId===null) &&
      <p>Для открытых выходов длина и фаза указаны до последнего оптического элемента.</p>}
    <p>Амплитуды складываются внутри одной моды до учёта эффективности детектора. Фаза дана относительно первого пути этой моды.</p>
    {[...modes].map(([id,paths]) => {
      const first = paths[0]
      const a = first.amplitude
      const total = paths.reduce((sum,p) => add(sum,p.amplitude), {re:0, im:0})
      return <section key={id}>
        <h3>{first.detectorId === 'source_return' ? 'Возвратный порт (идеальный)' : first.detectorId ?? 'Открытый выход'} · Мода {id}</h3>
        <table>
          <thead><tr><th>Путь</th><th>Длина, мм</th><th>ΔL, нм</th><th>Δφ, °</th><th>Амплитуда</th></tr></thead>
          <tbody>{paths.map(({elementIds, opticalLengthM, amplitude: b},i) => {
            const delta = Math.atan2(a.re*b.im-a.im*b.re, a.re*b.re+a.im*b.im)
            return <tr key={i}><td>{elementIds.join(' → ')}</td>
              <td>{(opticalLengthM*1000).toFixed(6)}</td>
              <td>{((opticalLengthM-first.opticalLengthM)*1e9).toFixed(3)}</td><td>{(delta*180/Math.PI).toFixed(3)}</td><td>{amplitude(b)}</td></tr>
          })}</tbody>
        </table>
        <p>ΣA = {amplitude(total)} · |ΣA|² = {intensity(total).toFixed(8)}</p>
      </section>
    })}
    {!modes.size && <p>Нет попаданий в измерительные каналы.</p>}
    <p>Без регистрации {(100*result.unregisteredProbability).toFixed(4)} % · Сумма всех исходов {result.outcomes.reduce((sum,o) => sum+o.probability,0).toFixed(8)}</p>
  </>
}

export function Paths({result,photon}: {result:SolveResult,photon:boolean}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [opened,setOpened] = useState(false)
  return <>
    <button disabled={result.status !== 'ok'} onClick={()=>{
      setOpened(true)
      dialog.current?.showModal()
    }}><Route/>Пути</button>
    <dialog className="paths" ref={dialog} onClose={()=>setOpened(false)} aria-label="Оптические пути">
      <h2>Оптические пути<button className="end" title="Закрыть" onClick={()=>dialog.current?.close()}><X/></button></h2>
      {opened && result.status==='ok' && <Modes result={result} photon={photon}/>}
    </dialog>
  </>
}
