import type { SceneDocument, SceneObject, ElementType, SolveResult, TraceSegment } from '../contracts'

export type Tool = 'select' | 'translate' | 'rotate'
export type View = 'top' | 'front' | 'side' | 'home' | 'focus' | 'restore'
export interface ViewportProps {
  segments: readonly TraceSegment[]
  scene: SceneDocument
  selected: string | null
  tool: Tool
  axis: 'X' | 'Y' | 'Z' | null
  snap: boolean
  view: { kind: View, serial: number }
  onSelect: (id: string | null) => void
  onChange: (object: SceneObject) => void // commit once at drag end
  onCamera: (camera: SceneDocument['camera']) => void
}
export interface EditorProps extends ViewportProps {
  documentId: number
  viewport: React.ReactNode
  result: SolveResult
  canUndo: boolean
  canRedo: boolean
  error: string
  onRename: (id: string, next: string) => void
  onBench: (bench: NonNullable<SceneDocument['bench']>) => void
  onImport: (scene: SceneDocument) => void
  onTool: (tool: Tool) => void
  onSnap: () => void
  onView: (view: View) => void
  onLayer: (layer: keyof SceneDocument['layers']) => void
  onAdd: (type: ElementType) => void
  onAction: (action: 'undo'|'redo'|'duplicate'|'delete'|'empty'|'mzi'|'michelson') => void
}
