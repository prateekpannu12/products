import * as T from 'three'

// A jointed crew figure from blender/scenes.py. Each limb is a node at its joint.
export type Figure = {
  root: T.Group
  joints: Record<'legL' | 'legR' | 'armL' | 'armR' | 'torso' | 'head', T.Object3D>
  set: (x: number, y: number, z: number, heading: number, speed: number, phase: number, time: number) => void
}
export function figure(model: T.Object3D, prefix: string, scale = 1): Figure {
  const body = model.clone(true)
  const root = new T.Group()
  root.add(body)
  root.scale.setScalar(scale)
  const find = (part: string) => body.getObjectByName(prefix + '-' + part)!
  const joints = {
    legL: find('legL'),
    legR: find('legR'),
    armL: find('armL'),
    armR: find('armR'),
    torso: find('torso'),
    head: find('head'),
  }
  const rest = Object.fromEntries(Object.entries(joints).map(([k, v]) => [k, v.position.y])) as Record<
    string,
    number
  >
  function set(x: number, y: number, z: number, heading: number, speed: number, phase: number, time: number) {
    const gait = Math.min(1, speed / 2.2)
    const swing = Math.sin(phase) * 0.62 * gait
    const breathe = Math.sin(time * 1.9 + x) * 0.012
    root.position.set(x, y + Math.abs(Math.cos(phase)) * 0.045 * gait, z)
    root.rotation.y = -heading
    joints.legL.rotation.x = swing
    joints.legR.rotation.x = -swing
    joints.armL.rotation.x = -swing * 0.85
    joints.armR.rotation.x = swing * 0.85
    joints.armL.rotation.z = -0.06
    joints.armR.rotation.z = 0.06
    joints.torso.rotation.x = 0.05 * gait
    joints.torso.position.y = rest.torso + breathe
    joints.head.position.y = rest.head + breathe
    joints.armL.position.y = rest.armL + breathe
    joints.armR.position.y = rest.armR + breathe
    joints.head.rotation.y = gait > 0.1 ? 0 : 0.25 * Math.sin(time * 0.37 + z)
  }
  return { root, joints, set }
}

// Soft ring that marks the nearest thing you can use.
export function marker(color = 0x6fe7c3) {
  const ring = new T.Mesh(
    new T.RingGeometry(0.55, 0.72, 40),
    new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, side: T.DoubleSide }),
  )
  ring.rotation.x = -Math.PI / 2
  ring.renderOrder = 2
  return ring
}
// Small floating diamond above every interactable.
export function beacon(color: number) {
  const mesh = new T.Mesh(
    new T.OctahedronGeometry(0.16, 0),
    new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }),
  )
  mesh.scale.y = 1.6
  return mesh
}
