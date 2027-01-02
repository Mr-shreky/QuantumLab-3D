import { expect,it } from 'vitest'
import { spectrum,noisy } from '../../src/daq/spectrum'
import { displacement,defaults } from '../../src/daq/scope'

it.each([1/8192,1/16384])('Спектр и период движения при шаге %s',dt=>{
  const c={...defaults,frequencyHz:512,phaseRad:0.31}
  const signal=Array.from({length:1024},(_,i)=>displacement(c,i*dt))
  const fft=spectrum(signal,dt)!
  expect(fft.peak*fft.spacing).toBe(512)
  expect(fft.amps[fft.peak]).toBeCloseTo(c.amplitudeM,14)
  expect(signal[1/(512*dt)]).toBeCloseTo(c.amplitudeM*Math.cos(0.31),14)
})
it('Шум повторяется только с тем же seed',()=>{
  const values=[1,2,3,4]
  expect(noisy(values,0,1)).toEqual(values)
  expect(noisy(values,1,1)).toEqual(noisy(values,1,1))
  expect(noisy(values,1,1)).not.toEqual(noisy(values,1,2))
  expect(()=>noisy(values,-1,1)).toThrow()
})
it('Постоянный сигнал и частота Найквиста при дополнении нулями',()=>{
  expect(spectrum(Array(5000).fill(1.8),1)?.peak).toBe(0)
  const fft=spectrum(Array.from({length:5000},(_,i)=>i%2?1:-1),1)!
  expect(fft.amps[fft.peak]).toBe(1)
  expect(fft.peak*fft.spacing).toBe(0.5)
})
