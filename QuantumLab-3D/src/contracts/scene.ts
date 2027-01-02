export type ElementId = string
export type Vec3 = readonly [x: number, y: number, z: number]
export const SOURCE_RETURN = 'source_return'

interface ElementParams {
  laser: { wavelengthM: number; rateHz: number }
  singlePhoton: { wavelengthM: number }
  mirror: Record<string, never>
  plateSplitter: { reflectance: number }
  cubeSplitter: { reflectance: number }
  phasePlate: { phaseRad: number }
  detector: { efficiency: number }
}

export type ElementType = keyof ElementParams

export type SceneObject = {
  readonly id: ElementId
  readonly name: string
  readonly positionM: Vec3
  /** Intrinsic XYZ, локальная нормаль +Z. */
  readonly rotationRad: Vec3
  readonly apertureM: readonly [width: number, height: number]
} & {
  [K in ElementType]: { readonly type: K; readonly params: Readonly<ElementParams[K]> }
}[ElementType]

export type Layer = 'rays' | 'directions' | 'labels' | 'dimensions'
  | 'amplitudes' | 'probabilities' | 'animation' | 'graphs'

export interface Bench {
  lambdaM: number
  polarRad: number
  axisRad: number
  delayRad: number
  analyzerRad: number
  r: number
  volts: number
  gain: number
  focusM: number
  distanceM: number
  radiusM: number
  eta: number
}

export interface SceneDocument {
  readonly bench?: Bench
  readonly format: 'quantumlab-scene'
  readonly version: 1
  readonly title: string
  readonly author: string
  readonly objects: readonly SceneObject[]
  readonly camera: {
    readonly positionM: Vec3
    readonly targetM: Vec3
    readonly projection: 'perspective' | 'orthographic'
  }
  readonly layers: Readonly<Record<Layer, boolean>>
}
