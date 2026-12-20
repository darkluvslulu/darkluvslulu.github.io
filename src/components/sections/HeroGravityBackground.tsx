import { useEffect, useRef, type RefObject } from 'react'

/**
 * Gravity-well backdrop for the homepage hero: faint lavender filaments swirling
 * and lensing around a dark centre placed behind the headline.
 *
 * Zero dependencies: a raw WebGL fragment shader on a full-screen triangle, with
 * a 2D-canvas orbital-streak fallback when WebGL is unavailable.
 *
 * Performance contract:
 * - The canvas is in the prerendered HTML at opacity 0 (absolute, inset-0), so it
 *   cannot shift layout. Nothing initialises until the browser is idle after
 *   hydration; the canvas then fades in over 600ms.
 * - The animation loop stops when the hero leaves the viewport or the tab is hidden.
 * - Device pixel ratio is capped (1.5 on touch/small screens, 2 elsewhere).
 * - prefers-reduced-motion: one static frame, no loop, no pointer tracking.
 */

const BG = [16 / 255, 16 / 255, 20 / 255] as const // --color-bg #101014
const LAVENDER = [201 / 255, 182 / 255, 242 / 255] as const // #c9b6f2
const VIOLET = [155 / 255, 124 / 255, 232 / 255] as const // #9b7ce8

const VERT = `
attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
`

const FRAG = `
precision mediump float;
uniform vec2 u_res;      // canvas size in device pixels
uniform vec2 u_center;   // gravity well centre in device pixels (origin bottom-left)
uniform vec2 u_bend;     // pointer-driven bend, roughly -1..1
uniform float u_time;
uniform vec3 u_bg;
uniform vec3 u_lav;
uniform vec3 u_vio;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

void main() {
  float scale = min(u_res.x, u_res.y);
  vec2 frag = gl_FragCoord.xy;
  vec2 p = (frag - u_center) / scale;
  p -= u_bend * 0.035 * exp(-dot(p, p) * 2.0);     // pointer gently drags the well

  float r = length(p);
  // Gravitational lensing: pull sample coordinates towards the centre.
  vec2 q = p * (1.0 + 0.045 / (r * r + 0.02));
  float rq = length(q);
  float a = atan(q.y, q.x);

  // Differential rotation: inner filaments orbit faster and wind tighter.
  float t = u_time * 0.06;
  float swirl = a + 0.9 / (rq + 0.25) + t / (rq + 0.6);
  // Sample noise on a circle so it wraps cleanly where atan jumps from pi to -pi.
  float n = noise(vec2(cos(swirl), sin(swirl)) * 1.8 + vec2(rq * 3.0 - t * 0.6, 0.0));
  float f1 = pow(abs(sin(swirl * 3.0 + n * 2.4 + rq * 7.0)), 24.0);
  float f2 = pow(abs(sin(swirl * 5.0 - n * 1.8 + rq * 11.0 + 1.3)), 36.0);
  float filaments = f1 * 0.8 + f2 * 0.5;

  // Light lives in a broad ring around the well; the centre stays dark for the headline.
  float ring = smoothstep(0.10, 0.32, r) * exp(-r * 1.9);
  float photon = exp(-pow((r - 0.16) * 22.0, 2.0)) * 0.22; // thin photon ring
  float horizon = smoothstep(0.07, 0.2, r);                 // soft dark core

  float light = (filaments * ring * 0.55 + photon) * horizon;
  vec3 tint = mix(u_vio, u_lav, clamp(n * 0.8 + photon * 2.0, 0.0, 1.0));
  vec3 col = u_bg + tint * light;

  // Radial vignette so every edge settles back to the page background.
  vec2 e = frag / u_res - 0.5;
  float vig = smoothstep(0.75, 0.25, length(e * vec2(1.0, 1.25)));
  col = mix(u_bg, col, vig);
  gl_FragColor = vec4(col, 1.0);
}
`

interface Renderer {
  resize(w: number, h: number): void
  draw(time: number, cx: number, cy: number, bx: number, by: number): void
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
  const uRes = u('u_res'), uCenter = u('u_center'), uBend = u('u_bend'), uTime = u('u_time')
  gl.uniform3fv(u('u_bg'), BG)
  gl.uniform3fv(u('u_lav'), LAVENDER)
  gl.uniform3fv(u('u_vio'), VIOLET)

  return {
    resize(w, h) {
      gl.viewport(0, 0, w, h)
      gl.uniform2f(uRes, w, h)
    },
    draw(time, cx, cy, bx, by) {
      // WebGL's origin is bottom-left.
      gl.uniform2f(uCenter, cx, canvas.height - cy)
      gl.uniform2f(uBend, bx, -by)
      gl.uniform1f(uTime, time)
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

/** Fallback: faint particles on precessing elliptical orbits, leaving short trails. */
function createCanvas2D(canvas: HTMLCanvasElement): Renderer | null {
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) return null
  const bg = `rgb(${BG.map((c) => Math.round(c * 255)).join(',')})`
  const stars = Array.from({ length: 140 }, () => ({
    r: 0.14 + Math.random() * 0.5,
    a: Math.random() * Math.PI * 2,
    e: 0.55 + Math.random() * 0.35, // ellipse squash
    tilt: Math.random() * Math.PI,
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
    draw(time, cx, cy, bx, by) {
      const dt = last < 0 ? 0 : Math.min(0.05, time - last)
      last = time
      ctx.fillStyle = 'rgba(16,16,20,0.12)' // trail fade
      ctx.fillRect(0, 0, w, h)
      const s = Math.min(w, h)
      const ox = cx + bx * s * 0.03, oy = cy + by * s * 0.03
      ctx.lineCap = 'round'
      for (const st of stars) {
        const prev = st.a
        st.a += dt * 0.35 / (st.r * st.r * 6) // faster near the well
        const pt = (ang: number) => {
          const x = Math.cos(ang) * st.r * s, y = Math.sin(ang) * st.r * s * st.e
          return [ox + x * Math.cos(st.tilt) - y * Math.sin(st.tilt), oy + x * Math.sin(st.tilt) + y * Math.cos(st.tilt)] as const
        }
        const [x0, y0] = pt(prev), [x1, y1] = pt(st.a)
        const d = Math.hypot(x1 - ox, y1 - oy) / s
        const fade = Math.min(1, Math.max(0, (d - 0.1) / 0.12)) * Math.max(0, 1 - d * 1.4)
        ctx.strokeStyle = `rgba(${st.hue},${(0.35 * fade).toFixed(3)})`
        ctx.lineWidth = Math.max(1, s / 900)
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
      const small = window.matchMedia('(pointer: coarse), (max-width: 767px)').matches
      const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2)

      let center = { x: 0, y: 0 }
      const bend = { x: 0, y: 0 }, target = { x: 0, y: 0 }
      let raf = 0, visible = true, start = performance.now(), frozenAt = 0

      const measure = () => {
        const rect = canvas.getBoundingClientRect()
        canvas.width = Math.max(1, Math.round(rect.width * dpr))
        canvas.height = Math.max(1, Math.round(rect.height * dpr))
        renderer.resize(canvas.width, canvas.height)
        const a = anchorRef.current?.getBoundingClientRect()
        center = a
          ? { x: (a.left + a.width * 0.42 - rect.left) * dpr, y: (a.top + a.height / 2 - rect.top) * dpr }
          : { x: canvas.width / 2, y: canvas.height / 2 }
      }

      const frame = (now: number) => {
        bend.x += (target.x - bend.x) * 0.04 // smooth lerp towards the pointer
        bend.y += (target.y - bend.y) * 0.04
        renderer.draw((now - start) / 1000, center.x, center.y, bend.x, bend.y)
        raf = requestAnimationFrame(frame)
      }
      const play = () => {
        if (reduced || raf || !visible || document.hidden) return
        start = performance.now() - frozenAt * 1000
        raf = requestAnimationFrame(frame)
      }
      const pause = () => {
        if (!raf) return
        cancelAnimationFrame(raf)
        raf = 0
        frozenAt = (performance.now() - start) / 1000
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
        if (reduced || !raf) renderer.draw(frozenAt || 8, center.x, center.y, bend.x, bend.y)
      })

      measure()
      renderer.draw(reduced ? 8 : 0, center.x, center.y, 0, 0) // first (or only) frame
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
