import { cross, sub, normalize, groundHeight, pathCenter, seeded } from './space.js'

export function buildGeometry() {
  const random = seeded(977136)
  const batch = []
  const extras = []
  let vertices = batch
  const tau = 2 * Math.PI

  function triangle(a, b, c, palette, material = 0) {
    const normal = normalize(cross(sub(b, a), sub(c, a)))
    const shade = .84 + random() * .28
    const rgb = palette.map((value) => value * shade)
    for (const position of [a,b,c]) vertices.push(...position, ...normal, ...rgb, material)
  }

  function ground() {
    const tint = [.16,.175,.177]
    const step = 1.9
    for (let x = -57; x < 57; x += step) {
      for (let z = -109; z < 27; z += step) {
        const a = [x,groundHeight(x,z),z]
        const b = [x+step,groundHeight(x+step,z),z]
        const c = [x,groundHeight(x,z+step),z+step]
        const d = [x+step,groundHeight(x+step,z+step),z+step]
        triangle(a,c,b,tint,1)
        triangle(b,c,d,tint,1)
      }
    }
  }

  function tube(bottom, top, radius, tip, tint, sides = 6, material = 2) {
    const axis = normalize(sub(top,bottom))
    const tangent = normalize(cross(axis, Math.abs(axis[1]) > .9 ? [0,0,1] : [0,1,0]))
    const bitangent = cross(axis,tangent)
    const point = (center, angle, size) => center.map((value, i) =>
      value + size * (Math.cos(angle) * tangent[i] + Math.sin(angle) * bitangent[i]))
    let low, high
    const corners = Array.from({ length: sides }, (_, index) => {
      const a = index / sides * tau
      const flare = .85 + random() * .27
      return [point(bottom,a,radius * flare), point(top,a,tip * flare)]
    })
    for (let i = 0; i < sides; i++) {
      ;[low,high] = corners[i]
      const [nextLow,nextHigh] = corners[(i+1) % sides]
      triangle(low,nextLow,high,tint,material)
      triangle(high,nextLow,nextHigh,tint,material)
    }
    for (let i = 1; i < sides - 1; i++) triangle(corners[0][1],corners[i][1],corners[i+1][1],tint,material)
  }

  function tree(x, z, h, r) {
    const y = groundHeight(x,z)
    const bendX = (random() - .55) * h * .22
    const bendZ = (random() - .5) * h * .22
    const first = [x,y-.12,z], mid = [x+bendX*.3,y+h*.54,z+bendZ*.38]
    const top = [x+bendX,y+h,z+bendZ]
    const tint = [.235,.226,.201]
    tube(first,mid,r,r*.59,tint,7)
    tube(mid,top,r*.59,r*.10,tint,7)
    for (let i = 0; i < 5; i++) {
      const direction = random()*tau
      const height = .32 + i*.123 + random()*.09
      const reach = h * (.16 + random()*.17) * (1 - .34*height)
      const branch = [x+bendX*height*.75,y+h*height,z+bendZ*height*.74]
      const joint = [branch[0]+Math.cos(direction)*reach*.62,branch[1]+reach*.29,branch[2]+Math.sin(direction)*reach*.62]
      const end = [branch[0]+Math.cos(direction+.12)*reach,branch[1]+reach*.78,branch[2]+Math.sin(direction+.12)*reach]
      tube(branch,joint,r*.32,r*.17,tint,5)
      tube(joint,end,r*.17,.025,tint,4)
      const twig = [joint[0]+Math.cos(direction-.78)*reach*.45,joint[1]+reach*.64,joint[2]+Math.sin(direction-.78)*reach*.45]
      tube(joint,twig,r*.13,.018,tint,4)
      if (i > 1 && random() > .25) {
        const w = .48 + random() * 1.3
        const leaf = [.071,.112,.108]
        triangle([end[0]-w,end[1],end[2]], [end[0],end[1]+w*.68,end[2]-.3], [end[0]+w,end[1]-.18,end[2]+.25], leaf, 2)
        triangle([end[0]-.3,end[1]-.1,end[2]-w], [end[0],end[1]+w*.7,end[2]], [end[0]+.28,end[1]+.15,end[2]+w], leaf, 2)
      }
    }
    if (z > -58) {
      for (let i = 0; i < 3; i++) {
        const turn = random() * tau
        const endX = x + Math.cos(turn) * r * 3.8
        const endZ = z + Math.sin(turn) * r * 3.8
        tube([x,y+.28,z],[endX,groundHeight(endX,endZ)+.04,endZ],r*.36,.018,tint,4)
      }
    }
  }

  function stone(x,z,r,h,tint,material = 3, offX = 0, offZ = 0) {
    const y = groundHeight(x,z)
    const sides = 7
    const rotation = random()*tau
    const rings = [[],[],[]]
    for (let side = 0; side < sides; side++) {
      const turn = rotation + side / sides * tau
      const dx = Math.cos(turn) * r * (.70 + random()*.45)
      const dz = Math.sin(turn) * r * (.64 + random()*.49)
      rings[0].push([x+dx*.91,y-.17,z+dz*.91])
      rings[1].push([x+dx+offX*.38,y+h*(.39+random()*.23),z+dz+offZ*.37])
      rings[2].push([x+dx*(.40+random()*.31)+offX,y+h*(.83+random()*.21),z+dz*(.46+random()*.3)+offZ])
    }
    for (let side = 0; side < sides; side++) {
      const next = (side + 1) % sides
      for (let j = 0; j < 2; j++) {
        triangle(rings[j][side],rings[j+1][side],rings[j][next],tint,material)
        triangle(rings[j][next],rings[j+1][side],rings[j+1][next],tint,material)
      }
      triangle(rings[2][side],rings[2][next],[x+offX,y+h*1.02,z+offZ],tint,material)
    }
  }

  ground()
  for (const [x,z,h,r] of [[-5,7,16,1.02],[5.4,6.7,14,.9],[-4.4,-4.9,13,.62],[6.1,-9,16,.76],[-7,-21,15,.87],[6,-26,18,.77],[-3,-34,14,.74],[7.6,-40,18,1]]) tree(x,z,h,r)

  for (let i = 0; i < 340; i++) {
    const x = (random()-.5)*104
    const z = 17 - random()*125
    if (Math.abs(x-pathCenter(z)) < 3.95 || Math.hypot(x-3,z+47) < 7) continue
    const h = 5.5 + random()*13
    if (i > 196) vertices = extras
    tree(x,z,h,.21+random()*.63)
  }
  vertices = batch
  for (let i = 0; i < 108; i++) {
    const z = 15 - random()*78, x = (random()-.5)*51
    const r = .12 + random()*.76
    stone(x,z,r,r*(.24+random()*.62), [.206,.223,.231])
  }
  for (const [x,z,r,h] of [[.5,-39,1,.72],[7,-38,1.1,1],[4.2,-51,2.1,1.8],[-.4,-48,1.6,1.8],[6,-44,1.2,2.4]]) stone(x,z,r,h,[.235,.239,.247])
  stone(2.8,-46.5,3.1,9.1,[.19,.184,.19],3,-.9,-.3)
  stone(3.7,-46.9,2.2,7.7,[.18,.177,.183],3,1.1,.17)
  const fracture = [[4.34,.5,-44.4],[4.58,3.2,-44.28],[3.65,4.7,-44.58],[4.08,6.0,-44.78],[3.54,7.7,-45.37]]
  for (let i = 0; i < fracture.length-1; i++) tube(fracture[i], fracture[i+1], .044, .024, [.72,.105,.055], 4, 4)

  for (let i = 0; i < 1000; i++) {
    const z = 15 - random()*87, x = (random()-.5)*61
    if (Math.abs(x-pathCenter(z)) < 1.83) continue
    if (i > 525) vertices = extras
    const y = groundHeight(x,z)
    const height = .17+random()*.49
    for (let j = 0; j < 3; j++) {
      const tilt = (random()-.5)*height*.95
      const shift = (random()-.5)*.48
      triangle([x-.035+shift,y,z],[x+.04+shift,y,z+.02],[x+shift+tilt,y+height*(.5+random()*.5),z+tilt], [.145,.189,.158], 2)
    }
  }
  return { core: new Float32Array(batch), extras: new Float32Array(extras) }
}
