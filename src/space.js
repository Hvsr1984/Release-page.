export const clamp = (value, low, high) => Math.max(low, Math.min(high, value))
export const mix = (from, to, t) => from + (to - from) * t
export const cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]]
export const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]]
export const normalize = (a) => {
  const length = Math.hypot(...a) || 1
  return a.map((value) => value / length)
}
const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2]

export function groundHeight(x, z) {
  const bank = Math.min(.85, Math.abs(x - pathCenter(z)) * .057)
  return .16 * Math.sin(x * .61 + z * .23) + .21 * Math.cos(z * .30) + bank * Math.sin(z * .43 + x * .30)
}
export const pathCenter = (z) => Math.sin(z * .105) * 2.6

export function perspective(out, fov, aspect, near, far) {
  const scale = 1 / Math.tan(fov / 2)
  out.fill(0)
  out[0] = scale / aspect
  out[5] = scale
  out[10] = (far + near) / (near - far)
  out[11] = -1
  out[14] = 2 * far * near / (near - far)
}

export function lookAt(out, eye, target) {
  const z = normalize(sub(eye, target))
  const x = normalize(cross([0, 1, 0], z))
  const y = cross(z, x)
  out.set([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])
}

export function spline(points, t) {
  const segment = clamp(t, 0, 1) * (points.length - 1)
  const index = Math.min(Math.floor(segment), points.length - 2)
  const a = points[Math.max(0, index - 1)]
  const b = points[index]
  const c = points[index + 1]
  const d = points[Math.min(points.length - 1, index + 2)]
  const f = segment - index
  return b.map((value, axis) => .5 * ((2 * value) + (c[axis] - a[axis]) * f +
    (2*a[axis] - 5*value + 4*c[axis] - d[axis]) * f*f +
    (-a[axis] + 3*value - 3*c[axis] + d[axis]) * f*f*f))
}

export function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
