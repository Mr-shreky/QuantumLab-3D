import { axes } from './axes'
import { useLayoutEffect, useRef } from 'react'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { ViewportProps } from '../state/types'
import type { SceneObject } from '../contracts'
import { beams, bench, instrument, makeStand, release } from './models'

function item(object:SceneObject, host:HTMLDivElement) {
  const optic = instrument(object)
  const stand = makeStand()
  const label = document.createElement('span')
  label.textContent = object.id
  label.style.cssText = 'position:absolute;top:0;left:0;pointer-events:none;padding:3px 6px;font:600 11px/14px monospace;border-radius:4px;border:1px solid #ffffff33;white-space:nowrap;max-width:118px;overflow:hidden;text-overflow:ellipsis'
  host.append(label)
  optic.userData.id = stand.base.userData.id = object.id
  return { optic, stand, label, object, dispose(){
    label.remove()
    release(optic)
    release(stand.base)
  }}
}

function alignStand(current: ReturnType<typeof item>) {
  const { optic, stand, object } = current
  const depth = object.type === 'detector' ? .028 :
    object.type === 'laser' || object.type === 'singlePhoton' ? .04 : 0
  const center = new T.Vector3(0,0,-depth).applyQuaternion(optic.quaternion).add(optic.position)
  stand.update(center)
}

function create(host:HTMLDivElement, initial:ViewportProps) {
  const renderer = new T.WebGLRenderer({antialias:true, alpha:true})
  const canvas = renderer.domElement
  canvas.setAttribute('aria-label','Оптический стол 3D')
  canvas.style.display = 'block'
  host.append(canvas)
  const drawAxes = axes(host)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const world = new T.Scene()
  const room = new RoomEnvironment()
  const generator = new T.PMREMGenerator(renderer)
  const environment = generator.fromScene(room,.03)
  room.dispose()
  generator.dispose()
  world.environment = environment.texture
  world.environmentIntensity = .8
  const sun = new T.DirectionalLight(0xfff5e5,2.1)
  sun.position.set(-.35,-.3,.85)
  sun.target.position.set(.1,.1,0)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024,1024)
  Object.assign(sun.shadow.camera,{near:.05,far:2,left:-.55,right:.55,top:.55,bottom:-.55})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = .0006
  sun.shadow.bias = -.00015
  sun.shadow.radius = 3
  const fill = new T.DirectionalLight(0x9eceff,1.3)
  fill.position.set(.3,.5,.4)
  world.add(bench(),sun,sun.target,fill,new T.HemisphereLight(0xe4efff,0x59617a,.6))
  const perspective = new T.PerspectiveCamera(33,1,.001,80)
  const ortho = new T.OrthographicCamera(-1,1,1,-1,.001,80)
  let camera:T.PerspectiveCamera|T.OrthographicCamera = perspective
  perspective.up.set(0,0,1)
  ortho.up.copy(perspective.up)
  camera.position.fromArray(initial.scene.camera.positionM)
  const transform = new TransformControls(camera,canvas)
  transform.setSize(.75)
  const helper = transform.getHelper()
  world.add(helper)
  const orbit = new OrbitControls<T.PerspectiveCamera|T.OrthographicCamera>(camera,canvas)
  orbit.target.fromArray(initial.scene.camera.targetM)
  orbit.minDistance = .04
  orbit.maxDistance = 35
  orbit.minZoom = .04
  orbit.maxZoom = 15
  orbit.update()
  let props = initial
  let frame = 0
  let rays = new T.Group()
  let previousDirections = false
  let previousSegments: ViewportProps['segments'] | null = null
  let previousView = -1
  const items = new Map<string,ReturnType<typeof item>>()
  const selection = new T.Box3Helper(new T.Box3(),new T.Color(0x28fff2))
  world.add(selection)

  function draw(){
    frame = 0
    const selected = props.selected && items.get(props.selected)
    selection.visible = !!selected
    if(selected) selection.box.setFromObject(selected.optic).expandByScalar(.003)
    renderer.render(world,camera)
    drawAxes(camera)
    for (const {optic,label,object} of items.values()) {
      const point = optic.position.clone().project(camera)
      const upper = optic.position.clone()
      upper.z += .035
      upper.project(camera)
      const x = (1+point.x)*host.clientWidth/2
      const y = (1-Math.max(point.y,upper.y))*host.clientHeight/2
      const size = props.scene.layers.dimensions && object.id === props.selected
        ? object.apertureM.map(m => Number((m*1000).toFixed(4))).join(' × ') + ' мм' : ''
      const text = [props.scene.layers.labels ? object.id : '', size].filter(Boolean).join(' · ')
      if (label.textContent !== text) label.textContent = text
      label.style.maxWidth = size ? '230px' : '118px'
      label.hidden = !text || Math.abs(point.z)>1 || Math.abs(point.x)>1 || Math.abs(point.y)>1
      label.style.transform = 'translate('+Math.round(x)+'px,'+Math.round(y-12)+'px) translate(-50%,-100%)'
      label.style.background = object.id === props.selected ? '#50f2e3':'#0d1625df'
      label.style.color = object.id === props.selected ? '#0c252c':'#eff8ff'
    }
  }

  function invalidate(){
    if(!frame) frame = requestAnimationFrame(draw)
  }

  function resize(){
    const width = Math.max(host.clientWidth,1), height = Math.max(host.clientHeight,1)
    renderer.setSize(width,height)
    perspective.aspect = width/height
    perspective.fov = T.MathUtils.radToDeg(2*Math.atan(Math.max(.29,.39/perspective.aspect)))
    perspective.updateProjectionMatrix()
    ortho.top = orbit.getDistance()*Math.tan(T.MathUtils.degToRad(perspective.fov/2))
    ortho.right = ortho.top*perspective.aspect
    ortho.bottom = -ortho.top
    ortho.left = -ortho.right
    ortho.updateProjectionMatrix()
    invalidate()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)

  function reportCamera(){
    const position = camera.position.clone().sub(orbit.target).divideScalar(camera.zoom).add(orbit.target)
    // OrbitControls can introduce roundoff when rebuilding an unchanged view.
    const saved = props.scene.camera
    if (saved.projection === (camera===ortho?"orthographic":"perspective") &&
        position.distanceTo(new T.Vector3(...saved.positionM)) < 1e-14 &&
        orbit.target.distanceTo(new T.Vector3(...saved.targetM)) < 1e-14) return
    props.onCamera({positionM:position.toArray(),targetM:orbit.target.toArray(),projection: camera===ortho?'orthographic':'perspective'})
  }

  function changeView(){
    const {kind} = props.view
    const next = props.scene.camera.projection==='perspective' ? perspective : ortho
    const offset = camera.position.clone().sub(orbit.target).divideScalar(camera.zoom)
    camera = next
    transform.camera = orbit.object = camera
    camera.zoom = 1
    const restoring = previousView !== props.view.serial && kind === 'restore'
    if (previousView !== props.view.serial) {
      previousView = props.view.serial
      const active = props.selected && items.get(props.selected)
      if (restoring) {
        orbit.target.fromArray(props.scene.camera.targetM)
        offset.fromArray(props.scene.camera.positionM).sub(orbit.target)
      } else if(kind === 'focus' && active) {
        orbit.target.copy(active.optic.position)
        offset.setLength(Math.max(.28,...active.object.apertureM.map(size=>size*3)))
      } else if (kind === 'home') {
        orbit.target.set(.1,.1,.05)
        offset.set(-.22,-.6,.52)
      } else if(kind !== 'focus') {
        if(kind === 'top') offset.set(0,-.00001,1)
        if(kind === 'front') offset.set(0,-1,0)
        if(kind === 'side') offset.set(1,0,0)
        offset.setLength(orbit.getDistance())
      }
    }
    camera.position.copy(orbit.target).add(offset)
    orbit.update()
    resize()
    if (!restoring) reportCamera()
  }

  orbit.addEventListener('change',invalidate)
  orbit.addEventListener('end',reportCamera)
  transform.addEventListener('change',invalidate)
  transform.addEventListener('dragging-changed',event=>{
    orbit.enabled = !event.value
    rays.visible = !event.value && props.scene.layers.rays
  })
  transform.addEventListener('objectChange',()=>{
    const active = props.selected && items.get(props.selected)
    if(active && transform.object) alignStand(active)
  })
  transform.addEventListener('mouseUp',()=>{
    const active = props.selected && items.get(props.selected)
    if(!active) return
    const {x,y,z} = active.optic.rotation
    props.onChange({...active.object, positionM:active.optic.position.toArray(),rotationRad:[x,y,z]})
  })

  let down:T.Vector2|null = null
  function start(event:PointerEvent){
    down = event.button===0 && !transform.dragging ? new T.Vector2(event.clientX,event.clientY):null
  }
  function pick(event:PointerEvent) {
    if(!down || down.distanceTo(new T.Vector2(event.clientX,event.clientY))>4) return
    down = null
    const rect = canvas.getBoundingClientRect()
    const ray = new T.Raycaster()
    ray.setFromCamera(new T.Vector2(2*(event.clientX-rect.left)/rect.width-1,1-2*(event.clientY-rect.top)/rect.height),camera)
    const targets = Array.from(items.values()).flatMap(({optic,stand})=>stand.base.visible?[optic,stand.base]:[optic])
    let hit:T.Object3D|undefined = ray.intersectObjects(targets).find(hit=>hit.object instanceof T.Mesh && !hit.object.material.map)?.object
    while(hit && !hit.userData.id) hit = hit.parent ?? undefined
    props.onSelect(hit?.userData.id ?? null)
  }
  canvas.addEventListener('pointerdown',start)
  canvas.addEventListener('pointerup',pick)

  return {
    update(next:ViewportProps) {
      props = next
      const {objects,layers} = props.scene
      for(const [id,current] of items) {
        const object = objects.find(o=>o.id===id)
        if(!object || object.type!==current.object.type || object.apertureM!==current.object.apertureM) {
          current.dispose()
          items.delete(id)
        }
      }
      for(const object of objects){
        let current = items.get(object.id)
        if(!current) {
          current = item(object,host)
          items.set(object.id,current)
          world.add(current.optic,current.stand.base)
        }
        current.object = object
        if(!transform.dragging){
          current.optic.position.fromArray(object.positionM)
          current.optic.rotation.set(...object.rotationRad)
          alignStand(current)
        }
      }
      if(previousSegments !== props.segments || previousDirections !== layers.directions) {
        previousDirections = layers.directions
        release(rays)
        previousSegments = props.segments
        rays = beams(props.segments,layers.directions)
        world.add(rays)
      }
      rays.visible = layers.rays && !transform.dragging
      const active = props.selected && items.get(props.selected)
      if(active && props.tool !== 'select'){
        transform.attach(active.optic)
        transform.setMode(props.tool)
        transform.setTranslationSnap(props.snap ? .005 : null)
        transform.setRotationSnap(props.snap?Math.PI/36:null)
        transform.showX = !props.axis || props.axis==='X'
        transform.showY = !props.axis || props.axis==='Y'
        transform.showZ = !props.axis || props.axis==='Z'
      } else transform.detach()
      if(previousView !== props.view.serial || (camera===perspective)!==(props.scene.camera.projection==='perspective')) changeView()
      invalidate()
    },
    dispose(){
      observer.disconnect()
      canvas.removeEventListener('pointerdown',start)
      canvas.removeEventListener('pointerup',pick)
      orbit.dispose()
      helper.removeFromParent()
      transform.dispose()
      release(world)
      sun.shadow.dispose()
      environment.dispose()
      renderer.dispose()
      cancelAnimationFrame(frame)
      host.replaceChildren()
    }
  }
}

export function Viewport(props:ViewportProps){
  const host = useRef<HTMLDivElement>(null)
  const instance = useRef<ReturnType<typeof create>|null>(null)
  useLayoutEffect(()=>{
    const container = host.current!
    try {
      instance.current ??= create(container,props)
    } catch (error) {
      console.error(error)
      container.textContent = 'Для 3D-сцены требуется WebGL 2. Проверьте аппаратное ускорение браузера.'
      return
    }
    instance.current.update(props)
  },[props])
  useLayoutEffect(()=>()=>{instance.current?.dispose();instance.current=null},[])
  return <div ref={host} style={{width:'100%',height:'100%',position:'relative',overflow:'hidden'}}/>
}
