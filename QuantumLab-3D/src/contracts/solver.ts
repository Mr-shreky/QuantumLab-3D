import type { ElementId, SceneDocument, Vec3 } from './scene'

export interface SolverOptions {
  readonly maxInteractions: number
  readonly maxPaths: number
  readonly positionToleranceM: number
  readonly angularToleranceRad: number
}

export const DEFAULT_SOLVER_OPTIONS: SolverOptions = Object.freeze({
  maxInteractions: 32,
  maxPaths: 4096,
  positionToleranceM: 1e-7,
  angularToleranceRad: 1e-5,
})

export type Complex = { readonly re: number; readonly im: number }
export type Diagnostic = { readonly code: string; readonly message: string; readonly elementId?: ElementId }

export interface TraceSegment {
  readonly pathId: string
  readonly fromM: Vec3
  readonly toM: Vec3
  readonly wavelengthM: number
  readonly amp: Complex
  readonly depth: number
  readonly sourceId: ElementId
  readonly elementId: ElementId | null
  readonly portId: string | null
}

export interface PathContribution {
  /** null denotes an open output at the last optical surface. */
  readonly detectorId: ElementId | null
  readonly modeId: string
  readonly opticalLengthM: number
  readonly amplitude: Complex
  readonly elementIds: readonly ElementId[]
}

export interface TerminalOutcome {
  readonly kind: 'detection' | 'unregistered' | 'escaped'
  readonly detectorId?: ElementId
  readonly probability: number
  readonly diagnostic?: Diagnostic
}

export type SolveResult = {
  readonly revision: number
  readonly segments: readonly TraceSegment[]
  readonly contributions: readonly PathContribution[]
  readonly diagnostics: readonly Diagnostic[]
} & (
  | {
      readonly status: 'ok'
      readonly outcomes: readonly TerminalOutcome[]
      readonly detectorProbabilities: Readonly<Record<ElementId, number>>
      readonly unregisteredProbability: number
    }
  | { readonly status: 'unsupported' | 'truncated' | 'invalid' }
)

export type Solve = (scene: SceneDocument, revision: number, options?: SolverOptions) => SolveResult
