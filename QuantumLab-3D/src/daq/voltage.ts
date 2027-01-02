export type Point = [number, number]

export function parseVoltage(text: string): Point[] {
  const points: Point[] = []
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    if(!points.length && /^(?:t|time|time_s)\s*[,;]\s*(?:u|voltage|voltage_v)$/i.test(line)) continue
    const fields = line.split(/\s*[,;]\s*|\s+/)
    const [t,u] = fields.map(Number)
    if (fields.length !== 2 || !fields.every(s=>/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s))
        || !Number.isFinite(t) || !Number.isFinite(u) || Math.abs(u)>1e6
        || t<0 || t>1e6 || t <= (points.at(-1)?.[0] ?? -1))
      throw Error('Нужны два столбца через пробел, запятую или точку с запятой (с, В) и возрастающее время от 0 с.')
    points.push([t,u])
    if (points.length>100000) throw Error('Максимум 100 000 строк.')
  }
  if (points.length<2) throw Error('Нужно минимум две точки.')
  return points
}
