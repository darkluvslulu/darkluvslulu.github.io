// The rose on the Home page, drawn with plain WebGL. It knows nothing about people beyond an id, a colour and
// whether they are here: every member is a petal, and the darkest petals are places nobody has taken yet.

export type Petal = { id: string; hue: number; here: boolean }
type Rgb = [number, number, number]
type Vec4 = [number, number, number, number]

const VERTEX = `#version 300 es
precision highp float;precision highp int;
in vec2 uv;uniform int mode;uniform mat4 view;uniform vec4 A,B,C;uniform vec3 off;uniform vec2 turn;uniform float time;out vec3 vp,vn;out vec2 q;
// A: angle, lean, curl, cup. B: length, half width, base radius, base height. C: swirl, ruffle, closed, grown.
vec3 petal(vec2 p){float u=p.x,v=p.y,w=mix(.22,1.,smoothstep(0.,.62,v))*(1.-.12*smoothstep(.7,1.,v));
 float far=(v*(1.-.05*u*u-.27*u*u*u*u)+.035*exp(-u*u*24.)*v*v)*C.w,r=B.z,z=B.w,ds=far/12.;
 for(int i=0;i<12;i++){float s=(float(i)+.5)*ds;float th=A.y+A.z*s*s*s*(1.+.35*u*u)-A.w*s*(1.-s)*1.6+.5*A.w*smoothstep(.25,0.,s)+C.z*(.95-2.15*s);r+=B.x*sin(th)*ds;z+=B.x*cos(th)*ds;}
 r+=C.x*u*v+.018*sin(u*7.+A.x*5.)*v*v*C.y;z+=.022*sin(u*8.+A.x*9.+time*.6)*v*v*C.y-.07*u*u*u*u*v*C.y;
 float a=A.x+u*w*B.y;return vec3(r*cos(a),r*sin(a),z);}
vec3 bend(float z){return vec3(.10*sin(z*1.3),.07*(1.-cos(z*1.1)),0.);}
vec3 stem(vec2 p){float z=-p.y*4.,a=p.x*3.14159,r=.045+.05*exp(z*5.);return bend(z)+vec3(r*cos(a),r*sin(a),z);}
vec3 thorn(vec2 p){float a=p.x*3.14159;vec3 d=normalize(vec3(cos(A.x),sin(A.x),-.1+.55*p.y*p.y)),s=vec3(-sin(A.x),cos(A.x),0.),t=cross(d,s);float r=.042*pow(1.-p.y,1.25)*min(1.,A.w*8.);return bend(A.z)+vec3(0,0,A.z)+d*(.03+p.y*A.w)+(s*cos(a)+t*sin(a)*1.6)*r;}
vec3 at(vec2 p){return mode==0?petal(p):mode==1?stem(p):thorn(p);}
vec3 rot(vec3 p){p=vec3(p.x,p.y*cos(turn.x)-p.z*sin(turn.x),p.y*sin(turn.x)+p.z*cos(turn.x));return vec3(p.x*cos(turn.y)-p.y*sin(turn.y),p.x*sin(turn.y)+p.y*cos(turn.y),p.z);}
void main(){vec2 e=vec2(.006,0);vn=rot(normalize(cross(at(uv+e.xy)-at(uv-e.xy),at(uv+e.yx)-at(uv-e.yx))+1e-9));vp=rot(at(uv))+off;q=uv;gl_Position=view*vec4(vp,1);}`

const FRAGMENT = `#version 300 es
precision highp float;precision highp int;
in vec3 vp,vn;in vec2 q;uniform int mode;uniform vec3 eye,base,rim,glow;uniform float dim,pick;out vec4 o;
void main(){if(pick>=0.){o=vec4(pick/255.,0,0,1);return;}
 vec3 V=normalize(eye-vp),N=normalize(vn);if(dot(N,V)<0.)N=-N;vec3 L=normalize(vec3(-.5,-.6,1.));
 float d=max(dot(N,L),0.),d2=max(dot(N,normalize(vec3(.9,.3,.25))),0.),f=pow(1.-max(dot(N,V),0.),2.6),s=pow(max(dot(N,normalize(L+V)),0.),26.);
 float ao=mode==0?mix(.02,1.,pow(smoothstep(.1,1.,q.y),1.6)):1.;
 vec3 c=base*(.02+.62*d*d+.2*d2)*ao+rim*(f*.26+s*.09)*ao;
 if(mode==0)c+=rim*(smoothstep(.955,1.,q.y)+.8*smoothstep(.95,1.,abs(q.x))*smoothstep(.2,.8,q.y))*.24*ao;
 c+=glow*(.18+.5*ao*(.35+d)+.9*f);c*=dim;o=vec4(pow(c/(1.+.28*c),vec3(.4545)),1);}`

const DUST_VERTEX = `#version 300 es
in vec4 p;uniform mat4 view;uniform float px;void main(){gl_Position=view*vec4(p.xyz,1);gl_PointSize=px*p.w/gl_Position.w;}`
const DUST_FRAGMENT = `#version 300 es
precision highp float;uniform vec4 colour;out vec4 o;void main(){float a=pow(max(1.-length(gl_PointCoord-.5)*2.,0.),2.)*colour.a;o=vec4(colour.rgb*a,a);}`

const GOLDEN = Math.PI * (3 - Math.sqrt(5))
const GRID = 30
const DUST = 170
const BURST = 160
/** The fewest petals that still look like a rose. */
const LEAST = 26
const MOST = 200

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const blend = (a: Rgb, b: Rgb, t: number): Rgb => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
const times = (a: Rgb, k: number): Rgb => [a[0] * k, a[1] * k, a[2] * k]
const smooth = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t) }
const chance = (i: number) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x) }
const hex = (h: string): Rgb => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2) as Rgb
function fromHue(hue: number): Rgb {
  const part = (n: number) => { const k = (n + hue / 30) % 12; return (0.56 - 0.33 * Math.max(-1, Math.min(k - 3, 9 - k, 1))) ** 2.2 }
  return [part(0), part(8), part(4)]
}

const VIOLET = hex('#6b45c9'), RIM = hex('#c9b2ff'), RED = hex('#a30f24'), RED_RIM = hex('#ff5a63')
const LEAF = hex('#1c1530'), LEAF_RIM = hex('#6d55a8'), RED_LEAF = hex('#2a060b'), RED_LEAF_RIM = hex('#d8323f')
const NONE: Rgb = [0, 0, 0]

function program(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const made = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)
    if (!shader) throw new Error('No shader')
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(made, shader)
  }
  gl.linkProgram(made)
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made) ?? 'Link failed')
  const known = new Map<string, WebGLUniformLocation | null>()
  return { made, at: (name: string) => { if (!known.has(name)) known.set(name, gl.getUniformLocation(made, name)); return known.get(name) ?? null } }
}

/** Looks from `eye` at a point `height` up the middle of the rose. */
function camera(eye: Rgb, height: number, aspect: number): Float32Array<ArrayBuffer> {
  const l = Math.hypot(eye[0], eye[1], eye[2] - height)
  const z: Rgb = [eye[0] / l, eye[1] / l, (eye[2] - height) / l]
  const flat = Math.hypot(z[0], z[1])
  const x: Rgb = [-z[1] / flat, z[0] / flat, 0]
  const y: Rgb = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]
  const f = 1 / Math.tan(0.31), near = 0.1, far = 40
  const along = (a: Rgb) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2])
  const a = (far + near) / (near - far), b = (2 * far * near) / (near - far)
  const w = f / aspect
  return new Float32Array([
    x[0] * w, y[0] * f, z[0] * a, -z[0], x[1] * w, y[1] * f, z[1] * a, -z[1], x[2] * w, y[2] * f, z[2] * a, -z[2],
    along(x) * w, along(y) * f, along(z) * a + b, -along(z),
  ])
}

type Place = { id: string | undefined; colour: Rgb; grown: number; glow: number; here: boolean; flash: number; fell: number | undefined }

export class Rose {
  readonly canvas = document.createElement('canvas')
  /** A tiny blurred copy behind it: the light it gives off. */
  readonly halo = document.createElement('canvas')
  private readonly gl: WebGL2RenderingContext
  private readonly shape: ReturnType<typeof program>
  private readonly dust: ReturnType<typeof program>
  private readonly shapeArray: WebGLVertexArrayObject
  private readonly dustArray: WebGLVertexArrayObject
  private readonly dustBuffer: WebGLBuffer
  private readonly pickBuffer: WebGLFramebuffer
  private readonly pickStores: [WebGLRenderbuffer, WebGLRenderbuffer]
  private places: Place[] = []
  private order: number[] = []
  private started = false
  private locked = false
  private lock = 0
  private bloom = 0
  private spin = -1.1
  private time = 0
  private burst = Infinity
  private last = 0
  private request = 0
  private view = new Float32Array(16)
  private eye: Rgb = [0, 0, 0]
  private readonly calm: boolean

  /** Throws when the browser can't draw it. */
  constructor(calm: boolean) {
    this.calm = calm
    const gl = this.canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' })
    if (!gl) throw new Error('No WebGL')
    this.gl = gl
    this.halo.width = 96
    this.halo.height = 64
    this.shape = program(gl, VERTEX, FRAGMENT)
    this.dust = program(gl, DUST_VERTEX, DUST_FRAGMENT)
    const points: number[] = [], corners: number[] = []
    for (let j = 0; j <= GRID; j++) for (let i = 0; i <= GRID; i++) points.push((i / GRID) * 2 - 1, j / GRID)
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) { const a = j * (GRID + 1) + i; corners.push(a, a + 1, a + GRID + 1, a + 1, a + GRID + 2, a + GRID + 1) }
    this.shapeArray = gl.createVertexArray()
    gl.bindVertexArray(this.shapeArray)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW)
    const uv = gl.getAttribLocation(this.shape.made, 'uv')
    gl.enableVertexAttribArray(uv)
    gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 0, 0)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(corners), gl.STATIC_DRAW)
    this.dustArray = gl.createVertexArray()
    this.dustBuffer = gl.createBuffer()
    gl.bindVertexArray(this.dustArray)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dustBuffer)
    const p = gl.getAttribLocation(this.dust.made, 'p')
    gl.enableVertexAttribArray(p)
    gl.vertexAttribPointer(p, 4, gl.FLOAT, false, 0, 0)
    this.pickBuffer = gl.createFramebuffer()
    this.pickStores = [gl.createRenderbuffer(), gl.createRenderbuffer()]
  }

  /** New members grow in, and the petals of those who left fall. */
  setPeople(people: readonly Petal[]) {
    const shown = people.slice(0, MOST)
    if (shown.length > this.places.length || this.places.length === 0) this.rebuild(Math.max(LEAST, Math.min(MOST, Math.ceil(shown.length / 8) * 8 + 4)))
    const now = new Map(shown.map((p) => [p.id, p]))
    for (const place of this.places) {
      if (place.id && !now.has(place.id)) { place.id = undefined; place.here = false; place.fell = 0 }
    }
    const held = new Set(this.places.map((p) => p.id))
    for (const p of shown) {
      if (held.has(p.id)) continue
      const free = this.order.find((i) => !this.places[i]?.id && this.places[i]?.fell === undefined) ?? this.order.find((i) => !this.places[i]?.id)
      const place = free === undefined ? undefined : this.places[free]
      if (!place) break
      place.id = p.id
      place.fell = undefined
      place.colour = blend(fromHue(p.hue), VIOLET, 0.55)
      if (this.started) { place.grown = 0; place.flash = 1; this.burst = 0 }
    }
    for (const place of this.places) {
      const p = place.id ? now.get(place.id) : undefined
      if (!p) continue
      if (p.here && !place.here && this.started) place.flash = 1
      place.here = p.here
      place.colour = blend(fromHue(p.hue), VIOLET, 0.55)
    }
    this.started = true
  }

  setLocked(locked: boolean) {
    if (this.locked && !locked) this.burst = -0.5
    this.locked = locked
  }

  private rebuild(count: number) {
    const people = this.places.filter((p) => p.id)
    this.places = Array.from({ length: count }, () => ({ id: undefined, colour: VIOLET, grown: this.started ? 1 : 0, glow: 0, here: false, flash: 0, fell: undefined }))
    // The best-seen petals are taken first: neither the tight middle nor the hidden underside.
    this.order = this.places.map((_, i) => i).sort((a, b) => Math.abs(a / count - 0.62) - Math.abs(b / count - 0.62))
    people.forEach((p, n) => { const i = this.order[n]; if (i !== undefined) this.places[i] = p })
  }

  resize(width: number, height: number) {
    const ratio = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.5 : 2)
    this.canvas.width = Math.max(1, Math.round(width * ratio))
    this.canvas.height = Math.max(1, Math.round(height * ratio))
  }

  play() {
    if (this.request) return
    this.last = performance.now()
    const step = (now: number) => {
      this.request = requestAnimationFrame(step)
      if (now - this.last < 15) return // 60 a second is plenty, also on faster screens
      this.move(Math.min(0.05, (now - this.last) / 1000))
      this.last = now
      this.draw()
    }
    this.request = requestAnimationFrame(step)
  }
  pause() {
    cancelAnimationFrame(this.request)
    this.request = 0
  }
  destroy() {
    this.pause()
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
    this.canvas.remove()
    this.halo.remove()
  }

  private move(dt: number) {
    this.time += dt
    this.spin += dt * (this.calm ? 0.05 : 0.11)
    this.burst += dt
    this.bloom = Math.min(1, this.bloom + dt / (this.calm ? 1.2 : 3.2))
    this.lock = clamp(this.lock + (this.locked ? dt : -dt) / 2.4)
    this.places.forEach((p, i) => {
      const turn = this.started && this.bloom < 1 ? (this.bloom * 1.6 > (i / this.places.length) * 0.9 ? 1 : 0) : 1
      p.grown = Math.min(1, p.grown + (turn * dt) / 1.3)
      p.glow += ((p.here ? 1 : 0) - p.glow) * Math.min(1, dt * 1.6)
      p.flash = Math.max(0, p.flash - dt / 2.2)
      if (p.fell !== undefined) { p.fell += dt; if (p.fell > 4) { p.fell = undefined; p.grown = 0; p.colour = VIOLET } }
    })
  }

  private petal(i: number, open: number, grown: number): [Vec4, Vec4, Vec4] {
    const f = i / (this.places.length - 1), o = clamp(open)
    return [
      [i * GOLDEN, mix(-0.02, 0.05 + 1.12 * open, f ** 1.05) + (1 - f) * 0.02, mix(0.05, 1.55, f) * (0.12 + 0.88 * open), mix(0.12, 0.62, f) * (0.5 + 0.5 * open)],
      [mix(0.62, 1.18, f ** 0.8) * mix(0.96, 1, o), mix(1.75, mix(0.95, 0.66, o), f ** 0.55), 0.015 + 0.15 * f, mix(0.2, -0.02, f)],
      [mix(0.055, 0, f), mix(0.15, 1, f) * open, (1 - o) ** 2.2 * mix(0.35, 0.8, f), Math.max(0.0001, grown)],
    ]
  }

  private part(mode: number, [a, b, c]: [Vec4, Vec4, Vec4], look: { base: Rgb; rim: Rgb; glow?: Rgb; dim?: number; off?: Rgb; turn?: [number, number]; pick?: number }) {
    const { gl, shape } = this
    gl.uniform1i(shape.at('mode'), mode)
    gl.uniform4fv(shape.at('A'), a)
    gl.uniform4fv(shape.at('B'), b)
    gl.uniform4fv(shape.at('C'), c)
    gl.uniform3fv(shape.at('off'), look.off ?? NONE)
    gl.uniform2fv(shape.at('turn'), look.turn ?? [0, 0])
    gl.uniform3fv(shape.at('base'), look.base)
    gl.uniform3fv(shape.at('rim'), look.rim)
    gl.uniform3fv(shape.at('glow'), look.glow ?? NONE)
    gl.uniform1f(shape.at('dim'), look.dim ?? 1)
    gl.uniform1f(shape.at('pick'), look.pick ?? -1)
    gl.drawElements(gl.TRIANGLES, GRID * GRID * 6, gl.UNSIGNED_SHORT, 0)
  }

  private petals(picking: boolean) {
    const red = smooth(this.lock), t = this.time
    const open = mix(mix(0.12, 1, smooth(this.bloom)), 0.02, smooth(this.lock * 1.15)) * (1 + 0.012 * Math.sin(t * 1.5))
    // Two soft thuds, like a heart.
    const since = t % 1.3, beat = red * (Math.exp(-since / 0.18) + (since > 0.28 ? 0.6 * Math.exp(-(since - 0.28) / 0.18) : 0)) * (this.calm ? 0.35 : 1)
    this.places.forEach((p, i) => {
      if (picking && p.fell !== undefined) return
      const taken = p.id !== undefined || p.fell !== undefined
      const f = i / this.places.length
      const wave = this.burst > 0 && this.burst < 3 ? Math.exp(-(((this.burst * 1.1 - f) / 0.16) ** 2)) * 0.8 : 0
      let base = taken ? times(p.colour, 0.6 + 0.45 * p.glow) : times(VIOLET, 0.24)
      let rim = times(RIM, taken ? 0.7 + 0.4 * p.glow : 0.34)
      base = blend(base, times(RED, taken ? 1 : 0.35), red)
      rim = blend(rim, times(RED_RIM, taken ? 1 : 0.35), red)
      const lit = p.glow * (0.24 + 0.05 * Math.sin(t * 1.1 + i * 1.7)) + p.flash * 0.75 + (taken ? wave : 0)
      const glow = blend(times(p.colour, lit), times(RED, beat * (taken ? 1.2 : 0.4)), red)
      const look: Parameters<Rose['part']>[2] = { base, rim, glow, pick: picking ? (p.id ? i + 1 : 0) : -1 }
      if (p.fell !== undefined) {
        const x = p.fell, side = i * GOLDEN
        look.off = [Math.cos(side) * 0.2 * x + Math.sin(x * 1.7) * 0.25 * smooth(x), Math.sin(side) * 0.2 * x, -0.14 * x * x]
        look.turn = [Math.sin(x * 1.5) * 0.45 * smooth(x / 1.5), x * 0.28]
        look.dim = 1 - smooth((x - 2) / 1.8)
      }
      this.part(0, this.petal(i, open, smooth(p.grown)), look)
    })
    if (picking) return
    const base = blend(LEAF, RED_LEAF, red), rim = blend(LEAF_RIM, RED_LEAF_RIM, red), up = smooth(this.bloom * 2)
    for (let i = 0; i < 5; i++) this.part(0, [[(i * Math.PI * 2) / 5 + 0.3, mix(0.5, 1.75, open), 1.1, 0.2], [0.62, 0.3, 0.05, -0.06], [0, 0.4, 0, Math.max(0.0001, up)]], { base, rim })
    this.part(1, [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 1]], { base, rim, dim: up })
    const out = smooth(this.lock * 1.6 - 0.6)
    for (let i = 0; i < 15; i++) {
      const long = 0.05 + 0.045 * chance(i) + out * (0.22 + 0.12 * chance(i + 9))
      this.part(2, [[i * GOLDEN, 0, -0.36 - i * 0.15, long], [0, 0, 0, 0], [0, 0, 0, 1]], { base: blend(base, RED, red * 0.5), rim: times(rim, 1 + out), glow: times(RED, beat * out), dim: up })
    }
  }

  private draw() {
    const { gl, canvas } = this
    const aspect = canvas.width / canvas.height, red = smooth(this.lock)
    const away = 5.1 / Math.min(1, aspect / 0.95) + red * 0.5, tilt = 0.6 - 0.24 * red, height = 0.36 - 0.36 * red
    this.eye = [Math.cos(this.spin) * Math.cos(tilt) * away, Math.sin(this.spin) * Math.cos(tilt) * away, height + Math.sin(tilt) * away]
    this.view = camera(this.eye, height, aspect)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, canvas.width, canvas.height)
    this.begin()
    this.petals(false)
    // Before the dust, and multiplied by itself: only what is lit gives off light, never the dark petals.
    const glow = this.halo.getContext('2d'), { width, height: tall } = this.halo
    if (glow) {
      glow.globalCompositeOperation = 'copy'
      glow.drawImage(canvas, 0, 0, width, tall)
      glow.globalCompositeOperation = 'multiply'
      glow.drawImage(canvas, 0, 0, width, tall)
      glow.drawImage(canvas, 0, 0, width, tall)
      glow.globalCompositeOperation = 'destination-over'
      glow.fillStyle = '#000'
      glow.fillRect(0, 0, width, tall)
    }
    this.drawDust(red)
  }

  private begin() {
    const { gl, shape } = this
    gl.enable(gl.DEPTH_TEST)
    gl.disable(gl.BLEND)
    gl.depthMask(true)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.useProgram(shape.made)
    gl.bindVertexArray(this.shapeArray)
    gl.uniformMatrix4fv(shape.at('view'), false, this.view)
    gl.uniform3fv(shape.at('eye'), this.eye)
    gl.uniform1f(shape.at('time'), this.time)
  }

  private drawDust(red: number) {
    const { gl, dust } = this
    const p: number[] = []
    for (let i = 0; i < DUST; i++) {
      const z = ((chance(i) * 5 + this.time * (0.04 + 0.09 * chance(i + 3)) * (1 + 1.6 * red)) % 5) - 2, a = chance(i + 7) * 6.283, r = 0.6 + chance(i + 13) * 3
      p.push(Math.cos(a) * r, Math.sin(a) * r, z, 0.012 + 0.028 * chance(i + 21) ** 4)
    }
    const x = this.burst
    if (x > 0 && x < 3.2 && !this.calm) {
      for (let i = 0; i < BURST; i++) {
        const a = chance(i) * 6.283, d = (1 - Math.exp(-x * (1.1 + chance(i) * 1.4))) * (0.9 + 1.8 * chance(i + 31)), e = 0.15 + 1.1 * chance(i + 41)
        p.push(Math.cos(a) * d * Math.cos(e), Math.sin(a) * d * Math.cos(e), 0.5 + d * Math.sin(e) - 0.12 * x * x, 0.035 * (1 - x / 3.2) * (0.4 + chance(i + 51)))
      }
    }
    gl.useProgram(dust.made)
    gl.bindVertexArray(this.dustArray)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dustBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(p), gl.DYNAMIC_DRAW)
    gl.uniformMatrix4fv(dust.at('view'), false, this.view)
    gl.uniform1f(dust.at('px'), this.canvas.height * 1.55)
    gl.uniform4f(dust.at('colour'), mix(0.78, 1, red), mix(0.68, 0.25, red), mix(1, 0.28, red), 0.8 * smooth(this.bloom * 2))
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    gl.depthMask(false)
    gl.drawArrays(gl.POINTS, 0, p.length / 4)
  }

  /** Whose petal is at this point (0 to 1 across, 0 to 1 down). */
  whoIsAt(x: number, y: number): string | undefined {
    const { gl } = this
    const w = 320, h = Math.max(1, Math.round((320 * this.canvas.height) / this.canvas.width))
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.pickBuffer)
    const [colour, depth] = this.pickStores
    gl.bindRenderbuffer(gl.RENDERBUFFER, colour)
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, w, h)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, colour)
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth)
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth)
    gl.viewport(0, 0, w, h)
    this.begin()
    this.petals(true)
    const pixel = new Uint8Array(4)
    gl.readPixels(Math.floor(x * w), Math.floor((1 - y) * h), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return pixel[0] ? this.places[pixel[0] - 1]?.id : undefined
  }
}
