// mulberry32-v1, арифметика по модулю 2^32, выход в [0, 1).
export function mulberry32(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let x = Math.imul(state ^ (state >>> 15), state | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 0x100000000
  }
}

type Random = () => number

export function gaussian(random: Random) {
  // Box–Muller, 1-u в (0, 1].
  return Math.sqrt(-2 * Math.log1p(-random())) * Math.cos(2 * Math.PI * random())
}

// Число приходов процесса единичной интенсивности на интервале длины mean.
// Нет underflow произведения вероятностей на окнах большого размера.
export function poisson(mean: number, random: Random, budget: number) {
  let count = 0
  let time = -Math.log1p(-random())
  while (time < mean) {
    if (++count > budget) throw new RangeError('Превышен фактический бюджет 10⁷ фотонов.')
    time -= Math.log1p(-random())
  }
  return count
}

export function categorical(probabilities: number[], emitted: number, random: Random) {
  let cumulative = 0
  const thresholds = probabilities.map(p => cumulative += p)
  // Последняя ячейка — нет регистрации, включая уход луча и потери.
  const counts = Array<number>(probabilities.length + 1).fill(0)
  for (let i = 0; i < emitted; i++) {
    const u = random()
    let channel = 0
    while (channel < thresholds.length && u >= thresholds[channel]) channel++
    counts[channel]++
  }
  return counts
}
