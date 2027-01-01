import { useRef, useState } from 'react'
import { Download, FolderOpen, X } from 'lucide-react'
import { downloadScene, readScene } from '../storage'
import type { EditorProps } from '../state/types'

export function SceneFiles({ scene, onImport }: Pick<EditorProps, 'scene' | 'onImport'>) {
  const input = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  function fail(error: unknown) {
    setProblem(error instanceof Error ? error.message : 'Ошибка работы с файлом.')
  }
  async function load(file: File) {
    setBusy(true)
    setProblem('')
    try {
      onImport(await readScene(file))
    } catch (error) {
      fail(error)
    } finally {
      setBusy(false)
    }
  }
  return <>
    <input ref={input} hidden type="file" accept=".qlab,.json" aria-label="Файл сцены"
      onChange={event => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (file) void load(file)
      }}/>
    <button disabled={busy} title="Открыть сцену" onClick={()=>input.current?.click()}>
      <FolderOpen/><span>Открыть</span>
    </button>
    <button title="Сохранить сцену" onClick={()=>{
      setProblem('')
      try { downloadScene(scene) } catch (error) { fail(error) }
    }}><Download/><span>Сохранить</span></button>
    {problem && <div className="file-error" role="alert">{problem}
      <button title="Скрыть ошибку" onClick={()=>setProblem('')}><X/></button>
    </div>}
  </>
}
