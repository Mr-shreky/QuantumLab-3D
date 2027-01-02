import { useEffect, useRef, useState } from 'react'
import type { Bench } from '../contracts'
import { screen } from '../physics/bench'

export function Fringes({b}:{b:Bench}){
  const [tilt,setTilt]=useState(1)
  const [curve,setCurve]=useState(0)
  const [ratio,setRatio]=useState(1)
  const [x,setX]=useState(0)
  const canvas=useRef<HTMLCanvasElement>(null)
  const field=screen(b,tilt/1000,curve,ratio)
  useEffect(()=>{
    const ctx=canvas.current?.getContext('2d')
    if(!ctx)return
    const model=screen(b,tilt/1000,curve,ratio)
    const image=ctx.createImageData(481,241)
    for(let i=0;i<481*241;i++){
      const v=Math.sqrt(model.irradiance((i%481-240)/60000,(Math.floor(i/481)-120)/60000))
      image.data.set([255*v,105*v,67*v,255],4*i)
    }
    ctx.putImageData(image,0,0)
    ctx.fillStyle='#73f2e0'
    ctx.fillRect(Math.round(240+x*60),115,1,11)
  },[b,tilt,curve,ratio,x])
  return <section className="fringes">
    <strong>Экран до линзы · 8 × 4 мм</strong>
    <div className="fields">
      <button onClick={()=>{setCurve(0);setTilt(1)}}>Полосы</button>
      <button onClick={()=>{setTilt(0);setCurve(1)}}>Кольца</button>
    </div>
    <canvas width="481" height="241" ref={canvas} aria-label="Интерференционная картина"/>
    <p>Дополнительная геометрия экрана. Видность по фазе {field.visibility===null?'не определена':field.visibility.toFixed(3)} · ΔL {(field.path(x/1000,0)*1e9).toFixed(1)} нм · I/I₀ {field.irradiance(x/1000,0).toFixed(4)}</p>
    <label>Угол, мрад · {tilt}<input type="range" min="-3" max="3" step=".05" value={tilt} onChange={e=>setTilt(+e.target.value)}/></label>
    <label>Разность кривизн, 1/м · {curve}<input type="range" min="-2" max="2" step=".05" value={curve} onChange={e=>setCurve(+e.target.value)}/></label>
    <label>Отношение интенсивностей · {ratio}<input type="range" min="0" max="1" step=".01" value={ratio} onChange={e=>setRatio(+e.target.value)}/></label>
    <label>Зонд X, мм · {x}<input type="range" min="-4" max="4" step=".01" value={x} onChange={e=>setX(+e.target.value)}/></label>
    <p>Настройки экрана временные. Сигнал d0 выше рассчитан для совмещённых пучков без ослабления плеча.</p>
  </section>
}
