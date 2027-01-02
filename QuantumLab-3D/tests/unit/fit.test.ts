import { expect,it } from 'vitest'
import { fitTone } from '../../src/daq/fit'
import { noisy } from '../../src/daq/spectrum'
import type { Point } from '../../src/daq/voltage'

it('Восстановление независимого зашумлённого сигнала между бинами',()=>{
  const values=Array.from({length:2000},(_,i)=>0.12+0.74*Math.cos(2*Math.PI*157.38*i/5000-0.7))
  const points=noisy(values,0.01,923).map((v,i):Point=>[3+i/5000,v])
  const fit=fitTone(points)
  expect(fit.freq).toBeCloseTo(157.38,2)
  expect(fit.dc).toBeCloseTo(0.12,2)
  expect(fit.amplitude).toBeCloseTo(0.74,2)
  expect(fit.phase).toBeCloseTo(-0.7,2)
  expect(fit.rms).toBeCloseTo(0.01,3)
  expect(fit.se).toBeCloseTo(0.000316,4)
  points[8][0]+=0.00001
  expect(()=>fitTone(points)).toThrow(/равномерная/)
})

it('Нормированная фаза не переполняется при малом шаге',()=>{
  const fit=fitTone(Array.from({length:100},(_,i)=>[i*1e-308,Math.cos(2*Math.PI*0.35*i)]))
  expect(fit.amplitude).toBeCloseTo(1,5)
})
