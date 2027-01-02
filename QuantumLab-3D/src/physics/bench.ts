import type { Bench } from '../contracts'

export const defaults: Bench = {
  lambdaM: 6.328e-07,
  polarRad: 0.0,
  axisRad: 0.0,
  delayRad: 0.0,
  analyzerRad: 0.0,
  r: 0.5,
  volts: 0.0,
  gain: 5e-08,
  focusM: 0.1,
  distanceM: 0.1,
  radiusM: 0.0001,
  eta: 0.9,
}

// Unit incident power after the first polarizer. One common retarder and analyzer.
export function measureBench(b: Bench) {
  const u = b.polarRad - b.axisRad
  const v = b.analyzerRad - b.axisRad
  const a = Math.cos(u)*Math.cos(v)
  const c = Math.sin(u)*Math.sin(v)
  const transmission = (a+c*Math.cos(b.delayRad))**2 + (c*Math.sin(b.delayRad))**2
  // Gaussian waist in the lens plane, ABCD propagation to a circular sensor.
  const waist = 0.0005
  const w = Math.hypot(waist*(1-b.distanceM/b.focusM), b.lambdaM*b.distanceM/(Math.PI*waist))
  const captured = -Math.expm1(-2*(b.radiusM/w)**2)
  const shift = b.volts*b.gain
  const phase = 4*Math.PI*shift/b.lambdaM
  const peak = transmission * 4*b.r*(1-b.r)*captured*b.eta
  return { transmission, w, shift, phase, peak, signal: peak*Math.cos(phase/2)**2 }
}

// Equal plane-wave amplitudes, adjustable intensity ratio q and relative wavefront curvature.
export function screen(b:Bench, tilt:number, curvature:number, q:number){
  const {shift,transmission}=measureBench(b)
  const scale=transmission*b.r*(1-b.r)
  const visibility=scale>Number.EPSILON**2?2*Math.sqrt(q)/(1+q):null
  function path(x:number,y:number){
    return 2*shift+x*Math.sin(tilt)+curvature*(x*x+y*y)/2
  }
  function irradiance(x:number,y:number){
    return scale*(1+q+2*Math.sqrt(q)*Math.cos(2*Math.PI*path(x,y)/b.lambdaM))
  }
  return {visibility,path,irradiance}
}
