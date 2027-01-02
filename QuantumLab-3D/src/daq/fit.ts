import { spectrum } from './spectrum'
import type { Point } from './voltage'

// Fit DC + a*cos + b*sin by centered least squares, then refine the frequency locally.
export function fitTone(points:Point[]){
  const n=points.length
  if(n<16) throw Error('Нужно не менее 16 точек.')
  const start=points[0][0]
  const dt=(points[n-1][0]-start)/(n-1)
  if(points.some(([t],i)=>Math.abs(t-start-i*dt)>dt*1e-4))
    throw Error('Нужна равномерная сетка времени.')
  const values=points.map(p=>p[1])
  const fft=spectrum(values,dt)
  if(!fft||!fft.peak)throw Error('Нет измеримого пика.')
  const f=fft.peak*fft.spacing
  const width=1/(n*dt)
  if(f<2*width||f>0.5/dt-2*width) throw Error('Пик близок к границе спектра. Измените длительность или шаг.')
  const mean=values.reduce((a,b)=>a+b)/n
  function trial(freq:number){
    let x=0,y=0,xx=0,yy=0,xy=0,xv=0,yv=0,vv=0
    const step=2*Math.PI*(freq*dt)
    for(let i=0;i<n;i++){
      const c=Math.cos(step*i),s=Math.sin(step*i),v=values[i]-mean
      x+=c;y+=s;xx+=c*c;yy+=s*s;xy+=c*s;xv+=c*v;yv+=s*v;vv+=v*v
    }
    xx-=x*x/n;yy-=y*y/n;xy-=x*y/n
    const det=xx*yy-xy**2
    const a=(xv*yy-yv*xy)/det,b=(yv*xx-xv*xy)/det
    const dc=mean-(a*x+b*y)/n
    const error=Math.max(0,vv-a*xv-b*yv)
    return {freq,dc,a,b,error}
  }
  let lo=f-fft.spacing,hi=f+fft.spacing
  for(let i=0;i<36;i++){
    const l=lo+(hi-lo)/3,r=hi-(hi-lo)/3
    if(trial(l).error<trial(r).error) hi=r
    else lo=l
  }
  const {freq,dc,a,b}=trial((lo+hi)/2)
  const amplitude=Math.hypot(a,b),phase=Math.atan2(-b,a)
  const residual=points.reduce((sum,[t,v])=>sum+(v-dc-amplitude*Math.cos(2*Math.PI*(freq*(t-start))+phase))**2,0)
  const rms=Math.sqrt(residual/n)
  const se=Math.sqrt(2*residual/(n*(n-4)))
  if(![freq,dc,amplitude,phase,rms,se].every(Number.isFinite)) throw Error("Сетка вне численного диапазона.")
  return {freq,dc,amplitude,phase,rms,se}
}
