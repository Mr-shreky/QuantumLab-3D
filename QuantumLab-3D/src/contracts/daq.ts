import type { ElementId, SceneDocument } from './scene'

export type Scan = {
  readonly elementId: ElementId
  readonly start: number
  readonly end: number
} & (
  | { readonly parameter: 'phaseRad'; readonly unit: 'rad' }
  | { readonly parameter: 'wavelengthM'; readonly unit: 'm' }
)

type Acquisition =
  | { readonly mode: 'time'; readonly scan: null }
  | { readonly mode: 'scan'; readonly scan: Scan }

export type DAQConfig = Acquisition & {
  readonly nSamples: number
  readonly dtS: number
  readonly seed: number
  readonly shotNoise: boolean
  readonly electronicSigmaCounts: number
} & (
  | { readonly sourceMode: 'single_photon'; readonly photonsPerSample: number }
  | { readonly sourceMode: 'laser'; readonly rateHz: number }
)

export type DatasetMetadata = Acquisition & {
  readonly format: 'quantumlab-daq'
  readonly version: 1
  readonly synthetic: true
  readonly dt_s: number
  readonly n_samples: number
  readonly n_rows: number
  readonly completed: boolean
  readonly seed: number
  readonly rng_version: 'mulberry32-v1'
  readonly shot_noise: boolean
  readonly electronic_sigma_counts: number
  readonly measurement_kind: 'sampled' | 'expected'
  readonly detector_ids: readonly ElementId[]
  readonly units: Readonly<Record<string, 's' | 'rad' | 'm' | 'counts'>>
  readonly scene: SceneDocument
} & (
  | { readonly source_mode: 'single_photon'; readonly photons_per_sample: number }
  | { readonly source_mode: 'laser'; readonly photons_per_sample: null }
)

export interface Dataset {
  readonly metadata: DatasetMetadata
  readonly columns: readonly string[]
  readonly rows: readonly (readonly number[])[]
}

export interface Recording {
  readonly scene: SceneDocument
  readonly revision: number
  readonly config: DAQConfig
}

export type Generate = (record: Recording) => Promise<Dataset>
