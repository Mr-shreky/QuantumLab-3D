import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { SceneObject, TraceSegment } from '../contracts'

const metal = (color: number, metalness = .62, roughness = .32) =>
  new T.MeshStandardMaterial({ color, metalness, roughness })

function part(parent: T.Object3D, geometry: T.BufferGeometry, material: T.Material, z = 0, x = 0, y = 0) {
  const mesh = new T.Mesh(geometry, material)
  mesh.position.set(x, y, z)
  mesh.castShadow = mesh.receiveShadow = !material.transparent
  parent.add(mesh)
  return mesh
}

function disc(parent: T.Object3D, mat: T.Material, radius: number, depth: number, z: number, x = 0, y = 0, sides = 40) {
  return part(parent, new T.CylinderGeometry(radius, radius, depth, sides).rotateX(Math.PI / 2), mat, z, x, y)
}

function block(parent: T.Object3D, mat: T.Material, width: number, height: number, depth: number, z: number, x = 0, y = 0) {
  return part(parent, new RoundedBoxGeometry(width, height, depth, 1, .0014), mat, z, x, y)
}

function texture(size: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d')!
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return { context, map }
}

export function bench() {
  const board = new T.Group()
  board.position.set(.1,.1,0)
  const {context: ctx, map} = texture(512)
  ctx.fillStyle = '#576573'
  ctx.fillRect(0,0,512,512)
  for (let y = 0; y < 512; y++) {
    ctx.fillStyle = y % 3 ? '#ffffff09' : '#00000010'
    ctx.fillRect(0,y,256 + 255*Math.sin(311*y),1)
  }
  // Recessed M6 sockets on a 25 mm pitch, with a bright chamfer and dark thread.
  for (let x = 0; x < 512; x += 128) {
    for (let y = 0; y < 512; y += 128) {
      ctx.save()
      ctx.translate(x + 64, y + 64)
      const bevel = ctx.createLinearGradient(-8,-16,8,16)
      bevel.addColorStop(0,'#2c323b')
      bevel.addColorStop(1,'#d7e3ef')
      ctx.fillStyle = bevel
      ctx.beginPath()
      ctx.arc(0,0,17,0,Math.PI*2)
      ctx.fill()
      ctx.fillStyle = '#111824'
      ctx.beginPath()
      ctx.arc(0,-.8,14,0,Math.PI*2)
      ctx.fill()
      ctx.strokeStyle = '#434b54'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(0,2,11,0,Math.PI)
      ctx.stroke()
      ctx.restore()
    }
  }
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(8,6)
  map.offset.set(.125,.125)
  map.anisotropy = 8
  const steel = metal(0x929eab)
  block(board, metal(0x17212c), .8,.6,.033,-.020)
  block(board, steel, .8,.6,.004,-.0021)
  block(board, steel, .8,.6,.002,-.037)
  part(board, new T.PlaneGeometry(.8,.6), new T.MeshStandardMaterial({map, roughness:.58, metalness:.26}))
  return board
}

export function makeStand() {
  const base = new T.Group()
  const silver = metal(0xdce5ee)
  const black = metal(0x202935)
  const {context, map} = texture(64)
  const gradient = context.createRadialGradient(32,32,12,32,32,32)
  gradient.addColorStop(0,'#000000cc')
  gradient.addColorStop(1,'#00000000')
  context.fillStyle = gradient
  context.fillRect(0,0,64,64)
  part(base,new T.PlaneGeometry(.075,.075),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),.0001)
  disc(base, black,.019,.004,.002)
  disc(base, silver,.018,.001,.0045)
  disc(base, black,.017,.002,.006)
  for (const x of [-.013,.013]) {
    disc(base,silver,.003,.001,.0075,x)
    disc(base,black,.0016,.0005,.008,x,0,6)
  }
  disc(base,black,.01,.014,.014)
  disc(base,silver,.0102,.001,.019)
  disc(base,black,.004,.011,.014,0,-.012).rotateX(Math.PI/2)
  disc(base,silver,.003,.001,.014,0,-.018).rotateX(Math.PI/2)
  const pole = disc(base,silver,.006,1,.02)
  const collar = disc(base,black,.008,.005,.024)
  return {base, update(position:T.Vector3) {
    base.visible = position.z > 0
    base.position.set(position.x,position.y,0)
    base.scale.z = Math.min(1,Math.max(.001,position.z/.04))
    const h = position.z/base.scale.z
    pole.scale.z = h-.02
    pole.position.z = .02 + pole.scale.z/2
    collar.position.z = h-.018
  }}
}

export function instrument(object: SceneObject) {
  const group = new T.Group()
  const [w,h] = object.apertureM
  const silver = metal(0xdce6f6)
  const black = metal(0x1d2531,.36)
  const graphite = metal(0x374458)
  const brass = metal(0xe2a447,.55)
  const detector = object.type === 'detector'
  if (detector || object.type === 'singlePhoton' || object.type === 'laser') {
    const accent = detector ? metal(0x268ab2,.35) : metal(0xd84333,.3)
    const length = detector ? .042 : .068
    block(group,black,w+.008,h+.008,length,-length/2-.01)
    block(group,accent,w+.0084,h+.0084,.006,-.017)
    block(group,graphite,w+.009,h+.009,.004,-length-.01)
    for (let i=0;i<5;i++) {
      block(group,graphite,w+.009,h+.009,.002,-.024-i*.004)
    }
    const r = Math.min(w,h)/2
    disc(group,silver,r+.002,.003,-.009)
    disc(group,black,r+.001,.007,-.005)
    disc(group,accent,r*.8,.002,-.0017)
    if (detector) {
      block(group,black,w+.004,h+.004,.003,-.002)
      block(group,metal(0x0b384d,.2),w,h,.001,-.0005)
    } else disc(group,metal(0x050b18,.15),r*.69,.002,-.0011)
    disc(group,new T.MeshBasicMaterial({color:detector?0x52dfff:0xff5d54}),r*.28,.001,0)
    for(const x of [-1,1]) for(const y of [-1,1]) {
      disc(group,silver,.0015,.001,-.009,x*w*.5,y*h*.5,6)
    }
    disc(group,brass,.005,.008,-length-.015)
    disc(group,black,.003,.003,-length-.020)
    return group
  }
  const mirror = object.type === 'mirror'
  const cube = object.type === 'cubeSplitter'
  const phase = object.type === 'phasePlate'
  const color = phase ? 0xb690ff : 0x52e3ff
  const glass = new T.MeshPhysicalMaterial({
    color, transparent:true, opacity:cube ? .28 : .5, roughness:.08,
    depthWrite:false, side:T.DoubleSide,
  })
  const frame = mirror ? black : phase ? brass : silver
  const optic = new T.Group()
  group.add(optic)
  if (cube) {
    optic.rotation.y = Math.PI/4
    const outer = new T.BoxGeometry(w/Math.SQRT2,h,w/Math.SQRT2)
    part(optic,outer,glass)
    optic.add(new T.LineSegments(new T.EdgesGeometry(outer),new T.LineBasicMaterial({color:0xb8ffff})))
    part(group,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color,transparent:true,opacity:.65,side:T.DoubleSide,depthWrite:false}))
  } else {
    block(optic,mirror?metal(0xc9eaff,.88,.08):glass,w,h,.002,0)
  }
  const width = cube ? w/Math.SQRT2 : w
  const depth = cube ? width+.002 : .007
  for (const sign of [-1,1]) {
    block(optic,frame,width+.005,.0035,depth,0,0,sign*(h/2+.0015))
    if (!cube) block(optic,frame,.003,h+.004,depth,0,sign*(w/2+.0014))
    disc(optic,brass,.0025,.004,-depth/2-.001,sign*width*.4,h/2+.0015)
    disc(optic,black,.0011,.005,-depth/2-.001,sign*width*.4,h/2+.0015,6)
  }
  if(mirror) {
    block(optic,graphite,w+.006,h+.006,.006,-.007)
    for (const x of [-1,1]) for (const y of [-1,1]) {
      disc(optic,silver,.003,.009,-.013,w*x*.38,h*y*.38)
      disc(optic,brass,.0036,.004,-.017,w*x*.38,h*y*.38)
    }
  }
  return group
}

export function beams(segments:readonly TraceSegment[], directions:boolean) {
  const group = new T.Group()
  const unique = new Set<string>()
  for (const {fromM,toM} of segments) {
    const key = fromM.join() + ':' + toM.join()
    if (unique.has(key)) continue
    unique.add(key)
    const a = new T.Vector3(...fromM)
    const b = new T.Vector3(...toM)
    const beam = new T.Group()
    group.add(beam)
    beam.position.lerpVectors(a,b,.5)
    beam.lookAt(b)
    if (directions && a.distanceTo(b) > .025) {
      const arrow = new T.ConeGeometry(.0034,.011,12).rotateX(Math.PI/2)
      part(beam,arrow,new T.MeshBasicMaterial({color:0xff4135}),a.distanceTo(b)*.13)
    }
    for (const [radius,opacity] of [[.0007,1],[.0014,.26],[.0024,.12],[.004,.055]]) {
      disc(beam,new T.MeshBasicMaterial({
        color:opacity===1?0xff393c:0xff1122, transparent:true,opacity,
        depthWrite:false,blending:opacity===1?T.NormalBlending:T.AdditiveBlending
      }),radius,a.distanceTo(b),0,0,0,12).renderOrder = opacity===1?1:2
    }
  }
  return group
}

export function release(root:T.Object3D) {
  root.removeFromParent()
  root.traverse(child=>{
    if(child instanceof T.Mesh || child instanceof T.Line) {
      child.geometry.dispose()
      for(const m of [child.material].flat()) {
        m.map?.dispose()
        m.dispose()
      }
    }
  })
}
