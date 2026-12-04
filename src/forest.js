import { buildGeometry } from './geometry.js'
import { clamp, mix, perspective, lookAt, spline, groundHeight, seeded } from './space.js'
import { chapters, chapterAt } from './release.js'

const WORLD_VERTEX = 'attribute vec3 aPosition,aNormal,aColor; attribute float aMat; uniform mat4 uProjection,uView; varying mediump vec3 vPosition,vNormal,vColor; varying mediump float vMat; void main(){vPosition=aPosition;vNormal=aNormal;vColor=aColor;vMat=aMat;gl_Position=uProjection*uView*vec4(aPosition,1.);}'

const WORLD_FRAGMENT = [
  'precision mediump float; varying vec3 vPosition,vNormal,vColor; varying float vMat;',
  'uniform vec3 uEye,uFog,uLight; uniform float uTime,uPulse,uBeatAge,uRain,uBass,uMid,uHigh,uEnd;',
  'float grain(vec2 p){ return fract(sin(dot(mod(p,83.0), vec2(12.9898,78.233)))*43758.5453); }',
  'float surfaceNoise(vec2 p){ vec2 i=floor(p);vec2 f=fract(p); f=f*f*(3.-2.*f); return mix(mix(grain(i),grain(i+vec2(1,0)),f.x),mix(grain(i+vec2(0,1)),grain(i+1.),f.x),f.y); }',
  'void main(){',
  'vec3 p=vPosition;vec3 N=normalize(vNormal); if(!gl_FrontFacing)N=-N;',
  'vec3 lightPos=vec3(3.6,5.1,-49.5);vec3 ray=lightPos-p;float range=length(ray);',
  'vec3 fromEye=p-uEye;float dist=length(fromEye);vec3 L=ray/max(range,.1);vec3 V=-fromEye/max(dist,.1);',
  'float surface=surfaceNoise(p.xz*7.1+p.y*.47)*.49+surfaceNoise(p.xz*2.7+p.y*.26)*.38+grain(gl_FragCoord.xy)*.13;',
  'vec3 base=vColor*(.66+.65*surface);float amb=.30+.29*max(N.y,0.);',
  'float diffuse=max(dot(N,L),0.);float atten=1./(1.+.018*range*range);',
  'float dim=1.-uEnd*.66;float drive=1.+uPulse*.8+uBass*.28;float rayLight=atten*(.26+diffuse*.74)*dim*drive;',
  'vec3 tint=vec3(.34,.43,.48);vec3 color=base*tint*amb+base*uLight*rayLight*2.45;',
  'if(vMat>.5&&vMat<1.5){',
  'float path=1.-smoothstep(1.3,3.6,abs(p.x-sin(p.z*.105)*2.6));',
  'float pools=smoothstep(.44,.68,surfaceNoise(p.xz*vec2(.56,.83))+.18*path);',
  'float glint=pow(max(dot(N,normalize(V+L)),0.),19.)*atten;',
  'color=color*(.62+surface*.55)+tint*path*.047+uLight*pools*glint*(.9+uHigh*.9)*dim;',
  'float travel=length((p.xz-uEye.xz)*vec2(1.,.71));',
  'float ring=exp(-abs(travel-uBeatAge*13.-1.1)*3.2)*exp(-travel*.064)*uPulse;',
  'color+=uLight*ring*(.07+.18*pools);',
  '}else if(vMat>1.5&&vMat<2.5){',
  'float bark=surfaceNoise(vec2(p.x*12.3+p.z*14.4,p.y*.95));color*=.58+bark*.76;',
  'color+=uLight*.10*pow(1.-max(dot(N,V),0.),2.)*atten*dim;',
  '}else if(vMat>=4.){color+=uLight*(.5+uPulse*.35)*dim;}',
  'float lowMist=(.2+.8*exp(-max(0.,p.y)*.37));',
  'float fog=1.-exp(-dist*(.024+.007*uRain+.016*lowMist+.004*uMid));',
  'vec3 vapor=uFog*(.77+.36*surfaceNoise(p.xz*.116+uTime*.06))*vec3(.90,.94,1.);',
  'vapor+=uLight*pow(max(dot(normalize(vec3(3.6,4.5,-49.5)-uEye),normalize(fromEye)),0.),13.)*.105*dim*drive;',
  'vec3 outputColor=mix(color,vapor,clamp(fog,0.,.986));',
  'gl_FragColor=vec4(outputColor,1.);',
  '}',
].join('\n')

const RAIN_VERTEX = [
  'attribute vec4 aSeed; uniform mat4 uProjection,uView;uniform float uTime;uniform mediump float uRain,uHigh;',
  'varying mediump float vFade;',
  'void main(){float speed=10.+aSeed.w*3.+uRain*9.;',
  'float y=mod(aSeed.y-uTime*speed,13.);',
  'vec3 p=vec3(aSeed.x+y*.065,y+(aSeed.w*.23),aSeed.z);',
  'if(aSeed.w>.5)p+=vec3(.035,.46+uHigh*.42,0.);',
  'vec4 eye=uView*vec4(p,1.);vFade=max(0.,1.+eye.z/54.)*min(1.,y*.3);',
  'gl_Position=uProjection*eye;}',
].join('\n')

const RAIN_FRAGMENT = [
  'precision mediump float;varying float vFade; uniform float uRain,uHigh;',
  'void main(){ gl_FragColor=vec4(.59,.72,.77,vFade*(.11+.18*uRain+.19*uHigh)); }',
].join('\n')

const looks = [[1,2.7,-15],[2,2,-23],[-.5,2.1,-34],[1.1,3.4,-42],[2.8,4.2,-47],[2.8,4.6,-47],[2.8,4.4,-47]]
const path = [[-.3,2.2,12],[-1.6,2.28,2],[2.5,2.15,-9],[-2.8,2.3,-24],[1.8,2.62,-34],[8.4,3.2,-36.8],[8.2,3.55,-39.7]]
const profiles = {
  low: { dpr: .78, rain: 280, extra: false },
  medium: { dpr: 1.16, rain: 680, extra: false },
  high: { dpr: 1.58, rain: 1240, extra: true },
}
const qualitySteps = ['low','medium','high']

function link(gl, vertex, fragment) {
  const program = gl.createProgram()
  const shaders = []
  try {
    for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type)
      shaders.push(shader)
      gl.shaderSource(shader, text)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program))
    return program
  } catch (error) {
    gl.deleteProgram(program)
    throw error
  } finally {
    for (const shader of shaders) gl.deleteShader(shader)
  }
}

function uniforms(gl, program, keys) {
  return Object.fromEntries(keys.map(key => [key, gl.getUniformLocation(program, 'u' + key)]))
}

export function createForest(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' })
  if (!gl) return null

  const world = link(gl, WORLD_VERTEX, WORLD_FRAGMENT)
  const rain = link(gl, RAIN_VERTEX, RAIN_FRAGMENT)
  const worldUniform = uniforms(gl, world, ['Projection','View','Eye','Fog','Light','Time','Pulse','BeatAge','Rain','Bass','Mid','High','End'])
  const rainUniform = uniforms(gl, rain, ['Projection','View','Time','Rain','High'])
  const layout = ['Position','Normal','Color','Mat'].map((key) => gl.getAttribLocation(world,'a'+key))
  const seeds = gl.getAttribLocation(rain,'aSeed')
  const projection = new Float32Array(16), view = new Float32Array(16)
  const buffers = []
  function upload(values) {
    const buffer = gl.createBuffer()
    buffers.push(buffer)
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    gl.bufferData(gl.ARRAY_BUFFER,values,gl.STATIC_DRAW)
    return buffer
  }
  const { core, extras } = buildGeometry()
  const mainBuffer = upload(core)
  const extraBuffer = upload(extras)
  const random = seeded(175926)
  const drops = []
  for (let i = 0; i < profiles.high.rain; i++) {
    const x = (random()-.5)*65, y=random()*13, z=17-random()*88, seed=random()*.465
    drops.push(x,y,z,seed, x,y,z,seed+.52)
  }
  const rainBuffer = upload(new Float32Array(drops))

  let eye = [0,2.2,12], target = [1,2.7,-15]
  let free = [...eye], yaw=0, pitch=0
  let fog = [...chapters[0].fog], light = [...chapters[0].light], rainLevel=.4
  let moveX=0,moveZ=0
  let elapsed=0, badTime=0
  let adaptive = navigator.hardwareConcurrency <= 4 || matchMedia('(pointer:coarse)').matches ? 0 : 1
  let option = 'auto'
  let lastMode = 'cinematic'
  let previousProgress = -1
  const data = { profile: qualitySteps[adaptive], vertices: core.length/10, drawCalls: 0 }

  function drawWorld(buffer, count) {
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    for (let i = 0; i < layout.length; i++) {
      gl.enableVertexAttribArray(layout[i])
      gl.vertexAttribPointer(layout[i], i === 3 ? 1 : 3, gl.FLOAT, false, 40, i * 12)
    }
    gl.drawArrays(gl.TRIANGLES,0,count)
  }

  function render(state, delta) {
    if (gl.isContextLost()) return
    const { progress, mode, reduced, pointer, audio } = state
    if (!reduced) elapsed += delta
    if (option === 'auto' && delta < .14) {
      badTime = delta > .031 ? badTime + delta : Math.max(0,badTime-delta*.65)
      if (badTime > 2.1 && adaptive > 0) {
        adaptive--
        badTime=0
      }
    }
    data.profile = option === 'auto' ? qualitySteps[adaptive] : option
    const profile = profiles[data.profile]
    const pixelRatio = Math.min(window.devicePixelRatio || 1, profile.dpr)
    const width = Math.max(1,Math.round(canvas.clientWidth*pixelRatio))
    const height = Math.max(1,Math.round(canvas.clientHeight*pixelRatio))
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width=width
      canvas.height=height
    }

    const index = chapterAt(progress)
    const chapter = chapters[index]
    const nextChapter = chapters[index+1]
    const blend = nextChapter ? clamp((progress-(nextChapter.at-.038))/.038,0,1) : 0
    const atmosphereRate = reduced || Math.abs(previousProgress-progress)>.095 ? 1 : 1-Math.exp(-delta*3.9)
    fog = fog.map((v,i) => mix(v,mix(chapter.fog[i],nextChapter?.fog[i] ?? chapter.fog[i],blend),atmosphereRate))
    light = light.map((v,i) => mix(v,mix(chapter.light[i],nextChapter?.light[i] ?? chapter.light[i],blend),atmosphereRate))
    rainLevel = mix(rainLevel,mix(chapter.rain,nextChapter?.rain ?? chapter.rain,blend),atmosphereRate)
    const impulse = reduced ? 0 : audio.impulse
    const end = clamp((progress-.923)/.077,0,1)
    if (mode === 'explore') {
      if (lastMode !== mode) {
        free = [...eye]
        yaw=Math.atan2(target[0]-eye[0],eye[2]-target[2])
        pitch=0
      }
      const speed = Math.hypot(moveX,moveZ) > 1 ? 4.9 : 6.2
      free[0] = clamp(free[0] + (Math.sin(yaw)*moveZ + Math.cos(yaw)*moveX)*speed*delta,-22,22)
      free[2] = clamp(free[2] + (-Math.cos(yaw)*moveZ + Math.sin(yaw)*moveX)*speed*delta,-41,15)
      free[1] = groundHeight(free[0],free[2])+2.12
      eye=[...free]
      target=[eye[0]+Math.sin(yaw)*14,eye[1]+Math.sin(pitch)*14,eye[2]-Math.cos(yaw)*14]
    } else {
      const t = reduced ? chapter.at : progress
      const destination = spline(path,t)
      const aim = spline(looks,t)
      const blend = reduced || (previousProgress === -1) ? 1 : 1-Math.exp(-(Math.abs(progress-previousProgress)>.09 ? 3.3 : 8)*delta)
      destination[0]+= reduced ? 0 : pointer[0]*.22
      destination[1]+= reduced ? 0 : pointer[1]*.14-impulse*.054
      eye=eye.map((value,i) => mix(value,destination[i],blend))
      target=target.map((value,i) => mix(value,aim[i],blend))
    }
    lastMode=mode
    previousProgress=progress

    gl.viewport(0,0,width,height)
    gl.clearColor(fog[0]*.88,fog[1]*.92,fog[2]*.99,1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.DEPTH_TEST)
    gl.depthMask(true)
    gl.disable(gl.BLEND)
    const fov = (mode === 'explore' ? 60 : mix(51,47,progress)-impulse*.65)*Math.PI/180
    perspective(projection,fov,width/height,.12,123)
    lookAt(view,eye,target)

    gl.useProgram(world)
    gl.uniformMatrix4fv(worldUniform.Projection,false,projection)
    gl.uniformMatrix4fv(worldUniform.View,false,view)
    gl.uniform3fv(worldUniform.Eye,eye)
    gl.uniform3fv(worldUniform.Fog,fog)
    gl.uniform3fv(worldUniform.Light,light)
    gl.uniform1f(worldUniform.Time,elapsed)
    gl.uniform1f(worldUniform.Pulse,impulse)
    gl.uniform1f(worldUniform.BeatAge,Math.min(8,audio.sinceBeat))
    gl.uniform1f(worldUniform.Rain,rainLevel)
    gl.uniform1f(worldUniform.Bass,reduced ? 0 : audio.bands[0])
    gl.uniform1f(worldUniform.Mid,reduced ? 0 : audio.bands[3])
    gl.uniform1f(worldUniform.High,reduced ? 0 : audio.bands[5])
    gl.uniform1f(worldUniform.End,end)
    drawWorld(mainBuffer,core.length/10)
    if (profile.extra) drawWorld(extraBuffer,extras.length/10)
    for (const index of layout) gl.disableVertexAttribArray(index)

    data.vertices=(core.length+(profile.extra ? extras.length : 0))/10
    data.drawCalls=profile.extra ? 2 : 1
    if (reduced) return
    gl.useProgram(rain)
    gl.uniformMatrix4fv(rainUniform.Projection,false,projection)
    gl.uniformMatrix4fv(rainUniform.View,false,view)
    gl.uniform1f(rainUniform.Time,elapsed)
    gl.uniform1f(rainUniform.Rain,rainLevel)
    gl.uniform1f(rainUniform.High,audio.bands[5])
    gl.bindBuffer(gl.ARRAY_BUFFER,rainBuffer)
    gl.enableVertexAttribArray(seeds)
    gl.vertexAttribPointer(seeds,4,gl.FLOAT,false,0,0)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
    gl.depthMask(false)
    gl.drawArrays(gl.LINES,0,Math.round(profile.rain*(.32+.67*rainLevel))*2)
    gl.disableVertexAttribArray(seeds)
    data.drawCalls++
  }

  return {
    render, data,
    setQuality(value) { option=value; badTime=0 },
    move(x,z) { moveX=x; moveZ=z },
    turn(x,y) {
      yaw-=x*.0045
      pitch=clamp(pitch+y*.0042,-.73,.73)
    },
    dispose() {
      buffers.forEach(buffer => gl.deleteBuffer(buffer))
      gl.deleteProgram(world)
      gl.deleteProgram(rain)
    },
  }
}
