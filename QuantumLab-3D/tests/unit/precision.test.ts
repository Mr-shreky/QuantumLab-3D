import { expect, it } from 'vitest'
import mzi from '../../examples/mach_zehnder.qlab?raw'
import { validateScene } from '../../src/contracts'
import { solve } from '../../src/physics'

it.each([0, -7.96, 7.96, -1.23, 1.23])('P04/P10 moving the plate to x=%d m preserves equal MZI arms', plateX => {
  const scene: unknown = JSON.parse(mzi)
  if (!validateScene(scene)) throw new Error('Invalid fixture')
  const coordinates = new Map([[-0.1, -9], [0, -8], [0.2, 8], [0.3, 9]])
  const objects = scene.objects.map(o => {
    const [x, y, z] = o.positionM
    const positionM = [o.type === 'phasePlate' ? plateX : coordinates.get(x)!, coordinates.get(y)!, z] as const
    switch (o.type) {
      case 'phasePlate': return { ...o, positionM, params: { phaseRad: Math.PI / 2 } }
      case 'singlePhoton': return { ...o, positionM, params: { wavelengthM: 200e-9 } }
      default: return { ...o, positionM }
    }
  })
  const result = solve({ ...scene, objects }, 1)
  if (result.status !== 'ok') throw new Error(JSON.stringify(result.diagnostics))
  expect(result.contributions.map(path => path.opticalLengthM)).toEqual([34, 34, 34, 34])
  for (const id of ['d0', 'd1']) {
    expect(Math.abs(result.detectorProbabilities[id] - 0.5)).toBeLessThanOrEqual(1e-8)
  }
})
