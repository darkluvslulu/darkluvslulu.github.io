import { useEffect, useRef, type RefObject } from 'react'
import { heroEnergy } from '../../lib/heroEnergy'

/**
 * Gravity-lensing starfield for the homepage hero. The prompt bar acts as a mass:
 * nearby stars are pulled into orbit around it and stretched into short streaks
 * that flow along its outline; further out they barely drift. Orbits speed up
 * and glow brighter while the bar is focused or the assistant is answering.
 *
 * Zero dependencies: a raw WebGL fragment shader on a full-screen triangle, with
 * a 2D-canvas orbiting-particle fallback when WebGL is unavailable.
 *
 * Performance contract:
 * - The canvas is in the prerendered HTML at opacity 0 (absolute, inset-0), so it
 *   cannot shift layout. Nothing initialises until the browser is idle after
 *   hydration; the canvas then fades in over 600ms.
 * - The animation loop stops when the hero leaves the viewport or the tab is hidden.
 * - Device pixel ratio is capped (1.5 on touch/small screens, 2 elsewhere).
 * - prefers-reduced-motion: the flow runs at a third of the speed, with no
 *   pointer tracking. (Many people have OS animations off; a frozen frame read
 *   as broken, so the motion is calmed rather than removed.)
 */

const BG = [16 / 255, 16 / 255, 20 / 255] as const // --color-bg #101014
const LAVENDER = [201 / 255, 182 / 255, 242 / 255] as const // #c9b6f2
const VIOLET = [155 / 255, 124 / 255, 232 / 255] as const // #9b7ce8
const PURPLE = [192 / 255, 132 / 255, 252 / 255] as const // #c084fc

const VERT = `
attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
`

const FRAG = `
precision highp float;
uniform vec2 u_res;      // canvas size, device pixels
uniform vec2 u_center;   // centre of the mass (the prompt bar), device pixels, origin bottom-left
uniform vec2 u_half;     // half-size of the mass, device pixels
uniform vec2 u_bend;     // pointer offset, roughly -1..1
uniform float u_dpr;
uniform float u_time;
uniform float u_energy;  // 0 at rest .. 1 while the assistant answers
uniform vec3 u_bg;
uniform vec3 u_lav;
uniform vec3 u_vio;
uniform vec3 u_pur;

vec4 hash4(vec2 p) {
  vec4 q = vec4(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)),
                dot(p, vec2(419.2, 371.9)), dot(p, vec2(97.3, 251.1)));
  return fract(sin(q) * 43758.5453);
}

// Signed distance to a rounded box (the prompt bar's pill shape).
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  float R = 110.0 * u_dpr;                          // reach of the mass's pull
  vec2 p = gl_FragCoord.xy - u_center - u_bend * vec2(18.0, -12.0) * u_dpr;
  float sd = sdRoundBox(p, u_half, min(u_half.y, 22.0 * u_dpr));
  float near = exp(-max(sd, 0.0) / R);              // 1 at the bar's edge, fading outwards

  // Orbit in a space stretched to the bar's proportions, so paths hug the pill.
  vec2 H = u_half + vec2(R * 0.7);
  vec2 e = p / H;
  float theta = -u_time * 0.2 * near * near;
  float c = cos(theta), s = sin(theta);
  vec2 eo = mat2(c, s, -s, c) * e;
  eo *= 1.0 - 0.2 * near;                           // lensing: magnify the field near the mass
  vec2 sp = eo * H / u_dpr;                         // sample position, CSS pixels

  vec2 tng = normalize(H * vec2(-eo.y, eo.x) + 1e-4); // direction of flow
  vec2 nrm = vec2(-tng.y, tng.x);
  float stretch = 1.0 + (10.0 + 6.0 * u_energy) * near * near * near;

  const float G = 22.0;                             // star grid, CSS pixels
  vec2 cell = floor(sp / G);
  vec3 col = vec3(0.0);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 id = cell + vec2(float(i), float(j));
      vec4 h = hash4(id);
      if (h.z < 0.5) continue;                      // about half the cells hold a star
      vec2 dv = sp - (id + h.xy) * G;
      float d = length(vec2(dot(dv, tng) / stretch, dot(dv, nrm)));
      float size = 0.55 + 0.8 * h.w;
      float twinkle = 0.75 + 0.25 * sin(u_time * (0.6 + 1.4 * h.x) + h.y * 40.0);
      float b = smoothstep(size * 1.6, 0.0, d) * (0.25 + 0.75 * h.w * h.w) * twinkle;
      b *= 1.0 + (1.6 + 1.2 * u_energy) * near * near;
      vec3 tint = h.y < 0.33 ? u_pur : (h.y < 0.66 ? u_vio : mix(u_lav, vec3(0.95, 0.93, 1.0), 0.4));
      col += tint * b;
    }
  }

  // Lensing ring hugging the bar, brighter while the assistant is active.
  float ring = exp(-pow(sd / (10.0 * u_dpr) - 1.4, 2.0)) * (0.05 + 0.13 * u_energy);
  float halo = exp(-max(sd, 0.0) / (60.0 * u_dpr)) * (0.02 + 0.05 * u_energy);
  col *= smoothstep(-4.0 * u_dpr, 6.0 * u_dpr, sd); // no stars inside the bar itself
  col += mix(u_vio, u_pur, 0.5) * (ring + halo);

  // Solid OLED black edge to edge. Only the bottom strip fades, across the full
  // width, into the next section's background so there is no hard line.
  float bottom = smoothstep(0.0, 0.14, gl_FragCoord.y / u_res.y);
  gl_FragColor = vec4(mix(u_bg, col, bottom), 1.0);
}
`

interface Frame {
  time: number
  energy: number
  cx: number
  cy: number
  hx: number
  hy: number
  bx: number
  by: number
}

interface Renderer {
  resize(w: number, h: number, dpr: number): void
  draw(f: Frame): void
  dispose(): void
}

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type)
  if (!s) return null
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s)
    return null
  }
  return s
}

function createWebGL(canvas: HTMLCanvasElement): Renderer | null {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' })
  if (!gl) return null
  const vs = compile(gl, gl.VERTEX_SHADER, VERT)
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG)
  const prog = gl.createProgram()
  if (!vs || !fs || !prog) return null
  gl.attachShader(prog, vs)
  gl.attachShader(prog, fs)
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null
  gl.useProgram(prog)

  // One triangle covering the viewport.
  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(prog, 'a_pos')
  gl.enableVertexAttribArray(loc)
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)

  const u = (name: string) => gl.getUniformLocation(prog, name)
  const uRes = u('u_res'), uCenter = u('u_center'), uHalf = u('u_half'), uBend = u('u_bend'), uDpr = u('u_dpr'), uTime = u('u_time'), uEnergy = u('u_energy')
  gl.uniform3fv(u('u_bg'), BG)
  gl.uniform3fv(u('u_lav'), LAVENDER)
  gl.uniform3fv(u('u_vio'), VIOLET)
  gl.uniform3fv(u('u_pur'), PURPLE)

  return {
    resize(w, h, dpr) {
      gl.viewport(0, 0, w, h)
      gl.uniform2f(uRes, w, h)
      gl.uniform1f(uDpr, dpr)
    },
    draw(f) {
      gl.uniform2f(uCenter, f.cx, canvas.height - f.cy) // WebGL's origin is bottom-left
      gl.uniform2f(uHalf, f.hx, f.hy)
      gl.uniform2f(uBend, f.bx, f.by)
      gl.uniform1f(uTime, f.time)
      gl.uniform1f(uEnergy, f.energy)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      gl.deleteBuffer(buf)
      gl.deleteProgram(prog)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
    },
  }
}

/** Fallback: faint particles orbiting the mass on ellipses, leaving short trails. */
function createCanvas2D(canvas: HTMLCanvasElement): Renderer | null {
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) return null
  const bg = `rgb(${BG.map((c) => Math.round(c * 255)).join(',')})`
  const stars = Array.from({ length: 160 }, () => ({
    r: 1.05 + Math.random() * 1.6, // orbit size, in multiples of the mass's half-size
    a: Math.random() * Math.PI * 2,
    hue: Math.random() < 0.5 ? '201,182,242' : '155,124,232',
  }))
  let w = 1, h = 1, last = -1
  return {
    resize(nw, nh) {
      w = nw
      h = nh
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)
    },
    draw(f) {
      const dt = last < 0 ? 0 : Math.min(0.05, f.time - last)
      last = f.time
      ctx.fillStyle = 'rgba(16,16,20,0.14)' // trail fade
      ctx.fillRect(0, 0, w, h)
      const ox = f.cx + f.bx * 18, oy = f.cy + f.by * 12
      ctx.lineCap = 'round'
      ctx.lineWidth = 1.2
      for (const st of stars) {
        const prev = st.a
        st.a -= (dt * 0.45) / (st.r * st.r)
        const pt = (ang: number) => [ox + Math.cos(ang) * st.r * f.hx, oy + Math.sin(ang) * st.r * f.hy] as const
        const [x0, y0] = pt(prev), [x1, y1] = pt(st.a)
        const fade = Math.max(0, 1 - (st.r - 1.05) / 1.6)
        ctx.strokeStyle = `rgba(${st.hue},${(0.45 * fade).toFixed(3)})`
        ctx.beginPath()
        ctx.moveTo(x0, y0)
        ctx.lineTo(x1, y1)
        ctx.stroke()
      }
    },
    dispose() {},
  }
}

const idle = (cb: () => void): (() => void) => {
  if ('requestIdleCallback' in window) {
    const id = window.requestIdleCallback(cb, { timeout: 2000 })
    return () => window.cancelIdleCallback(id)
  }
  const id = setTimeout(cb, 200)
  return () => clearTimeout(id)
}

export function HeroGravityBackground({ anchorRef }: { anchorRef: RefObject<HTMLElement | null> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let teardown = () => {}

    const cancelIdle = idle(() => {
      const renderer = createWebGL(canvas) ?? createCanvas2D(canvas)
      if (!renderer) return

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const pace = reduced ? 0.33 : 1
      const small = window.matchMedia('(pointer: coarse), (max-width: 767px)').matches
      const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2)

      const f: Frame = { time: 0, energy: 0, cx: 0, cy: 0, hx: 1, hy: 1, bx: 0, by: 0 }
      const target = { x: 0, y: 0 }
      let raf = 0, visible = true, last = 0

      // Where the bar sits relative to the canvas (cheap: reads layout, writes nothing).
      const locate = () => {
        const rect = canvas.getBoundingClientRect()
        const a = anchorRef.current?.getBoundingClientRect()
        if (a) {
          f.cx = (a.left + a.width / 2 - rect.left) * dpr
          f.cy = (a.top + a.height / 2 - rect.top) * dpr
          f.hx = (a.width / 2) * dpr
          f.hy = (a.height / 2) * dpr
        } else {
          f.cx = canvas.width / 2
          f.cy = canvas.height / 2
          f.hx = canvas.width / 4
          f.hy = canvas.height / 8
        }
      }
      const measure = () => {
        const rect = canvas.getBoundingClientRect()
        canvas.width = Math.max(1, Math.round(rect.width * dpr))
        canvas.height = Math.max(1, Math.round(rect.height * dpr))
        renderer.resize(canvas.width, canvas.height, dpr)
        locate()
      }

      const frame = (now: number) => {
        const dt = last ? Math.min(0.1, (now - last) / 1000) : 0
        if (Math.round(now / 250) !== Math.round(last / 250)) locate() // follow the bar if the layout moves
        last = now
        f.energy += (heroEnergy.target - f.energy) * Math.min(1, dt * 3) // smooth lerp
        f.time += dt * pace * (1 + 1.6 * f.energy) // orbits speed up while the assistant is active
        f.bx += (target.x - f.bx) * 0.05 // smooth lerp towards the pointer
        f.by += (target.y - f.by) * 0.05
        renderer.draw(f)
        raf = requestAnimationFrame(frame)
      }
      const play = () => {
        if (raf || !visible || document.hidden) return
        last = 0
        raf = requestAnimationFrame(frame)
      }
      const pause = () => {
        if (!raf) return
        cancelAnimationFrame(raf)
        raf = 0
      }

      const onPointer = (e: PointerEvent) => {
        const rect = canvas.getBoundingClientRect()
        target.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2
        target.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2
      }
      const onVisibility = () => (document.hidden ? pause() : play())
      const io = new IntersectionObserver(([entry]) => {
        visible = entry?.isIntersecting ?? false
        if (visible) play()
        else pause()
      })
      const ro = new ResizeObserver(() => {
        measure()
        renderer.draw(f)
      })

      measure()
      renderer.draw(f)
      canvas.style.opacity = '1' // CSS transition fades it in over 600ms
      io.observe(canvas)
      ro.observe(canvas)
      document.addEventListener('visibilitychange', onVisibility)
      if (!reduced) window.addEventListener('pointermove', onPointer, { passive: true })
      play()

      teardown = () => {
        pause()
        io.disconnect()
        ro.disconnect()
        document.removeEventListener('visibilitychange', onVisibility)
        window.removeEventListener('pointermove', onPointer)
        renderer.dispose()
      }
    })

    return () => {
      cancelIdle()
      teardown()
    }
  }, [anchorRef])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full opacity-0 transition-opacity duration-[600ms] ease-out"
    />
  )
}
