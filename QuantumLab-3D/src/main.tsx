import { lazy, Suspense, useEffect, useMemo, useReducer } from 'react'
import { createRoot } from 'react-dom/client'
import { solve } from './physics'
import { Editor } from './ui'
import { initial, reduce, type Command } from './state/editor'
import type { ViewportProps } from './state/types'

const Viewport = lazy(async () => ({ default: (await import('./scene')).Viewport }))

function App() {
  const [state, dispatch] = useReducer(reduce, initial)
  const { scene, selected, revision, tool, axis, snap, view } = state
  // Only edits to optical objects affect the solver.
  const result = useMemo(() => solve(scene, revision), [scene.objects, revision])
  const handlers = useMemo<Pick<ViewportProps,'onSelect'|'onChange'|'onCamera'>>(() => ({
    onSelect: id => dispatch({ kind: 'select', id }),
    onChange: object => dispatch({ kind: 'change', object }),
    onCamera: camera => dispatch({ kind: 'camera', camera }),
  }), [])
  const viewport = { ...handlers, scene, selected, tool, axis, snap, view, segments: result.segments }

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.isComposing ||
        document.querySelector('dialog[open]') ||
        (event.target instanceof HTMLElement && (event.target.isContentEditable ||
          event.target.closest('input, textarea, select')))) return
      const { code, shiftKey } = event
      let action: Command | undefined
      if (event.ctrlKey || event.metaKey) {
        if (code === 'KeyZ') action = { kind: shiftKey ? 'redo' : 'undo' }
        if (code === 'KeyY') action = { kind: 'redo' }
      } else if (shiftKey && code === 'KeyD') action = { kind: 'duplicate' }
      else if (code === 'Delete') action = { kind: 'delete' }
      else if (code === 'KeyG') action = { kind: 'tool', tool: 'translate' }
      else if (code === 'KeyR') action = { kind: 'tool', tool: 'rotate' }
      else if (code === 'Escape' || code === 'KeyV') action = { kind: 'tool', tool: 'select' }
      else if (code === 'KeyF') action = { kind: 'view', view: 'focus' }
      else if (tool !== 'select' && ['KeyX','KeyY','KeyZ'].includes(code))
        action = { kind: 'axis', axis: code.slice(-1) as 'X'|'Y'|'Z' }
      if (!action) return
      event.preventDefault()
      if (!event.repeat || action.kind === 'undo' || action.kind === 'redo') dispatch(action)
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [tool])

  return <Editor documentId={state.documentId} {...viewport} viewport={<Suspense fallback={<p>Загрузка 3D-сцены…</p>}><Viewport {...viewport}/></Suspense>} result={result}
    canUndo={!!state.past.length} canRedo={!!state.future.length} error={state.error}
    onRename={(id,next)=>dispatch({kind:'rename', id, next})}
    onBench={bench => dispatch({kind:'bench',bench})}
    onImport={scene => dispatch({ kind:'import', scene })}
    onTool={tool => dispatch({ kind:'tool', tool })}
    onSnap={() => dispatch({ kind:'snap' })}
    onView={view => dispatch({ kind:'view', view })}
    onLayer={key => dispatch({ kind:'layer', key })}
    onAdd={type => dispatch({ kind:'add', type })}
    onAction={kind => dispatch({ kind })}/>
}

createRoot(document.getElementById('root')!).render(<App/>)
