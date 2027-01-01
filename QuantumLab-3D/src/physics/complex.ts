import type { Complex } from '../contracts'

export function add(a: Complex, b: Complex): Complex {
  return { re: a.re + b.re, im: a.im + b.im }
}

export function multiply(a: Complex, b: Complex): Complex {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re }
}

export function intensity(a: Complex): number {
  return a.re ** 2 + a.im ** 2
}

export function phase(rad: number): Complex {
  return { re: Math.cos(rad), im: Math.sin(rad) }
}

export function propagation(lengthM: number, wavelengthM: number, distanceError = 0): Complex {
  return phase(2 * Math.PI * (((lengthM % wavelengthM) + distanceError) / wavelengthM))
}

// Одна и та же пара коэффициентов для обоих направлений.
export function splitter(reflectance: number) {
  return {
    t: { re: Math.sqrt(1 - reflectance), im: 0 },
    r: { re: 0, im: Math.sqrt(reflectance) },
  }
}
