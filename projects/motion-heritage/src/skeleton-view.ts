import * as THREE from 'three'
import { MAJOR_JOINTS, POSE_CONNECTIONS } from './pose-connections'
import type { Landmark } from './types'

const mutedJoint = new THREE.Color('#8c96a0')
const brightJoint = new THREE.Color('#eaf1f3')
const accent = new THREE.Color('#ef5b3f')

export class SkeletonView {
  private readonly host: HTMLElement
  private readonly scene = new THREE.Scene()
  private readonly camera: THREE.PerspectiveCamera
  private readonly renderer: THREE.WebGLRenderer
  private readonly boneGeometry: THREE.BufferGeometry
  private readonly bonePositions: Float32Array
  private readonly bones: THREE.LineSegments
  private readonly jointGroup = new THREE.Group()
  private readonly joints: THREE.Mesh[] = []
  private readonly clock = new THREE.Clock()
  private readonly resizeObserver: ResizeObserver
  private lastLandmarks: Landmark[] = []
  private raf = 0

  constructor(host: HTMLElement) {
    this.host = host
    this.camera = new THREE.PerspectiveCamera(26, 1, 0.01, 100)
    this.camera.position.set(0, 0.12, 5.1)
    this.camera.lookAt(0, 0.05, 0)

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    host.append(this.renderer.domElement)

    const light = new THREE.HemisphereLight(0xffffff, 0x293036, 2.2)
    this.scene.add(light)

    const floor = new THREE.GridHelper(7, 14, 0x32383d, 0x20252a)
    floor.position.y = -1.5
    floor.position.z = -0.25
    this.scene.add(floor)

    const centerLineMaterial = new THREE.LineBasicMaterial({ color: 0x394047, transparent: true, opacity: 0.65 })
    const centerLineGeometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, -1.5, -0.25),
      new THREE.Vector3(0, 1.5, -0.25),
    ])
    this.scene.add(new THREE.Line(centerLineGeometry, centerLineMaterial))

    this.bonePositions = new Float32Array(POSE_CONNECTIONS.length * 2 * 3)
    this.boneGeometry = new THREE.BufferGeometry()
    this.boneGeometry.setAttribute('position', new THREE.BufferAttribute(this.bonePositions, 3))
    const boneMaterial = new THREE.LineBasicMaterial({ color: brightJoint, transparent: true, opacity: 0.94 })
    this.bones = new THREE.LineSegments(this.boneGeometry, boneMaterial)
    this.scene.add(this.bones)
    this.scene.add(this.jointGroup)

    const sphere = new THREE.SphereGeometry(1, 16, 12)
    for (let index = 0; index < 17; index += 1) {
      const isMajor = MAJOR_JOINTS.has(index)
      const material = new THREE.MeshStandardMaterial({
        color: index === 0 ? accent : isMajor ? brightJoint : mutedJoint,
        roughness: 0.48,
        metalness: 0.2,
      })
      const joint = new THREE.Mesh(sphere, material)
      joint.scale.setScalar(index === 0 ? 0.066 : isMajor ? 0.052 : 0.035)
      joint.visible = false
      this.joints.push(joint)
      this.jointGroup.add(joint)
    }

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(host)
    this.resize()
    this.render()
  }

  update(landmarks: Landmark[]) {
    this.lastLandmarks = landmarks
    if (landmarks.length < 17) {
      this.joints.forEach((joint) => { joint.visible = false })
      this.bones.visible = false
      return
    }

    this.bones.visible = true
    const point = (index: number) => {
      const landmark = landmarks[index]
      return new THREE.Vector3(
        landmark.x * 0.58,
        -landmark.y * 0.58 - 0.22,
        0,
      )
    }

    POSE_CONNECTIONS.forEach(([start, end], index) => {
      const a = point(start)
      const b = point(end)
      const offset = index * 6
      this.bonePositions[offset] = a.x
      this.bonePositions[offset + 1] = a.y
      this.bonePositions[offset + 2] = a.z
      this.bonePositions[offset + 3] = b.x
      this.bonePositions[offset + 4] = b.y
      this.bonePositions[offset + 5] = b.z
    })
    this.boneGeometry.attributes.position.needsUpdate = true

    landmarks.forEach((landmark, index) => {
      const joint = this.joints[index]
      const visibility = landmark.visibility ?? 1
      joint.visible = visibility > 0.25
      if (joint.visible) joint.position.copy(point(index))
    })
  }

  clear() {
    this.lastLandmarks = []
    this.update([])
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    this.resizeObserver.disconnect()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }

  private resize() {
    const width = Math.max(1, this.host.clientWidth)
    const height = Math.max(1, this.host.clientHeight)
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
  }

  private render = () => {
    const elapsed = this.clock.getElapsedTime()
    if (this.lastLandmarks.length === 0) {
      this.jointGroup.rotation.y = Math.sin(elapsed * 0.35) * 0.02
    }
    this.renderer.render(this.scene, this.camera)
    this.raf = requestAnimationFrame(this.render)
  }
}
