import type { SceneObject, SolverOptions, Vec3 } from '../contracts'

// Устраняет погрешность пересечения в координатах сцены, не сдвигая луч.
const HIT_EPSILON_M = 1e-12
const PARALLEL_EPSILON = 1e-14

export interface Ray {
  origin: Vec3
  direction: Vec3
}

export function dot(a: Vec3, b: Vec3) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

export function difference(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

export function offset(a: Vec3, d: Vec3, t: number): [number, number, number] {
  return [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t]
}

function unit(a: Vec3): Vec3 {
  const size = Math.hypot(...a)
  // sin(π) и два отражения под 45° дают ложный наклон в несколько ulp.
  // Это порог арифметики, а не допуск совмещения оптических мод.
  const component = (x: number) => Math.abs(x / size) <= 4 * Number.EPSILON ? 0 : x / size
  return [component(a[0]), component(a[1]), component(a[2])]
}

export function reflect(direction: Vec3, normal: Vec3) {
  return unit(offset(direction, normal, -2 * dot(direction, normal)))
}

export function sameRay(a: Ray, b: Ray, options: SolverOptions) {
  // Длина хорды устойчива и при углах, где acos(dot) теряет точность.
  return Math.hypot(...difference(a.direction, b.direction)) <= 2 * Math.sin(options.angularToleranceRad / 2)
    && Math.hypot(...difference(a.origin, b.origin)) <= options.positionToleranceM
}

export interface Surface {
  object: SceneObject
  u: Vec3
  v: Vec3
  normal: Vec3
}

export function surface(object: SceneObject): Surface {
  const [x, y, z] = object.rotationRad
  const cx = Math.cos(x), cy = Math.cos(y), cz = Math.cos(z)
  const sx = Math.sin(x), sy = Math.sin(y), sz = Math.sin(z)
  // Столбцы Rx Ry Rz, intrinsic XYZ. Оси апертуры учитывают поворот вокруг нормали.
  return {
    object,
    u: [cy * cz, cx * sz + sx * sy * cz, sx * sz - cx * sy * cz],
    v: [-cy * sz, cx * cz - sx * sy * sz, sx * cz + cx * sy * sz],
    normal: unit([sy, -sx * cy, cx * cy]),
  }
}

function inside(s: Surface, point: Vec3) {
  const delta = difference(point, s.object.positionM)
  const [w, h] = s.object.apertureM
  return Math.abs(dot(delta, s.u)) <= w / 2 + HIT_EPSILON_M
    && Math.abs(dot(delta, s.v)) <= h / 2 + HIT_EPSILON_M
}

export interface Hit {
  surface: Surface
  point: Vec3
  distance: number
  distanceError: number
}

// TwoDiff: a − b = high + low точно, даже если длина округлилась.
function differenceError(a: number, b: number, high: number) {
  const bVirtual = a - high
  return (a - (high + bVirtual)) + (bVirtual - b)
}

export function nearest(ray: Ray, surfaces: Surface[], lastId: string): Hit | 'ambiguous' | undefined {
  const axis = ray.direction.findIndex((d, i) => Math.abs(d) === 1
    && ray.direction.every((v, j) => i === j || v === 0))
  let nearestHit: Hit | undefined
  let secondDistance = Infinity
  for (const s of surfaces) {
    if (s.object.id === lastId) continue
    const delta = difference(s.object.positionM, ray.origin)
    const numerator = dot(delta, s.normal)
    if (Math.abs(numerator) <= HIT_EPSILON_M && inside(s, ray.origin)) return 'ambiguous'
    const cosine = dot(ray.direction, s.normal)
    if (Math.abs(cosine) <= PARALLEL_EPSILON) continue
    const { type } = s.object
    if (cosine > 0 && (type === 'detector' || type === 'laser' || type === 'singlePhoton')) continue
    // Уточняем корень уравнения плоскости по невязке. При осевом луче
    // устраняется потеря разряда в произведении L*n[i] перед делением.
    const estimate = numerator / cosine
    const residual = offset(delta, ray.direction, -estimate)
    let distance = estimate + dot(residual, s.normal) / cosine
    let distanceError = 0
    // Координата пересечения известна точно, если поперечные слагаемые
    // уравнения плоскости равны нулю. Не теряем младшие биты при разбиении плеча.
    const axialHit = axis >= 0 && delta.every((v, i) => i === axis || v === 0 || s.normal[i] === 0)
    if (axialHit) {
      distance = delta[axis] * ray.direction[axis]
      distanceError = differenceError(s.object.positionM[axis], ray.origin[axis], delta[axis]) * ray.direction[axis]
    }
    if (distance <= HIT_EPSILON_M) continue
    const point = offset(ray.origin, ray.direction, distance)
    if (axialHit) point[axis] = s.object.positionM[axis]
    if (!inside(s, point)) continue
    if (!nearestHit || distance < nearestHit.distance) {
      secondDistance = nearestHit?.distance ?? Infinity
      nearestHit = { surface: s, point, distance, distanceError }
    } else {
      secondDistance = Math.min(secondDistance, distance)
    }
  }
  if (nearestHit && secondDistance - nearestHit.distance <= HIT_EPSILON_M) return 'ambiguous'
  return nearestHit
}
