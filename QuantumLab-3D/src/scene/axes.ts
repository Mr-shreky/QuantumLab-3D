import { Vector3, type Camera } from 'three'

// Screen-space reference for world axes, independent of the selected object.
export function axes(host: HTMLElement) {
  const panel = document.createElement('canvas')
  panel.width = panel.height = 168
  panel.style.cssText = 'position:absolute;bottom:14px;right:14px;width:84px;height:84px;pointer-events:none'
  panel.setAttribute('aria-hidden','true')
  host.append(panel)
  const ctx = panel.getContext('2d')!
  ctx.scale(2,2)
  ctx.translate(42,42)
  ctx.font = 'bold 11px monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  return (camera: Camera) => {
    ctx.clearRect(-42,-42,84,84)
    ctx.fillStyle = '#0c141ccc'
    ctx.beginPath()
    ctx.arc(0,0,41,0,Math.PI*2)
    ctx.fill()
    const rotation = camera.quaternion.clone().invert()
    const directions = ['X','Y','Z'].map((name,i) => ({
      name, color: ['#ff8186','#7ae398','#7bbaff'][i],
      v: new Vector3().setComponent(i,1).applyQuaternion(rotation),
    }))
    for (const {v,name,color} of directions.sort((a,b) => b.v.z-a.v.z)) {
      if (Math.hypot(v.x,v.y) < .15) continue
      ctx.strokeStyle = ctx.fillStyle = color
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(0,0)
      ctx.lineTo(v.x*23,-v.y*23)
      ctx.stroke()
      ctx.fillText(name,v.x*31,-v.y*31)
    }
  }
}
