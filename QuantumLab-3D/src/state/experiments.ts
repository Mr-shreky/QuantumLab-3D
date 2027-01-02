import square from '../../examples/sagnac_square.qlab?raw'
import triangle from '../../examples/sagnac_triangle.qlab?raw'
import folded from '../../examples/michelson_folded.qlab?raw'
import cascade from '../../examples/mach_zehnder_cascade.qlab?raw'
import { parseScene } from '../storage'

export const experiments = [
  { id:'sagnac_square', scene:parseScene(square) },
  { id:'sagnac_triangle', scene:parseScene(triangle) },
  { id:'michelson_folded', scene:parseScene(folded) },
  { id:'mach_zehnder_cascade', scene:parseScene(cascade) },
]
