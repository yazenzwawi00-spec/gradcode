'use client';
import { useEffect, useRef } from 'react';

/**
 * A slow green-and-gold "silk" behind a dark surface, drawn by a tiny WebGL shader.
 * Made to be light on weak phones:
 * - draws at a fraction of the screen's resolution (it is soft anyway) and at most ~24 frames a second,
 * - stops when off screen or in a background tab,
 * - with "reduce motion", or with no WebGL, it draws one still frame or leaves the CSS gradient underneath.
 * `opacity` lets it sit quietly behind text (e.g. on the graduate card).
 */
const FRAG = `
precision mediump float;
uniform vec2 r; uniform float t; uniform vec3 c0; uniform vec3 c1; uniform vec3 c2;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int k = 0; k < 4; k++) { v += a*n(p); p *= 2.0; a *= 0.5; } return v; }
void main(){
  vec2 uv = gl_FragCoord.xy / r; vec2 p = uv * vec2(r.x / r.y, 1.0) * 1.6;
  float s = t * 0.05;
  vec2 q = vec2(fbm(p + s), fbm(p + vec2(5.2, 1.3) - s));
  float f = fbm(p + 1.8*q + vec2(s*0.6, -s*0.4));
  vec3 col = mix(c0, c1, smoothstep(0.25, 0.85, f));
  float band = smoothstep(0.55, 0.0, abs(f - 0.62 + 0.06*sin(t*0.12 + uv.x*3.0)));
  col = mix(col, c2, band * 0.6 * (0.35 + 0.65*uv.y));
  col *= 0.82 + 0.18*uv.y;
  gl_FragColor = vec4(col, 1.0);
}`;
const VERT = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';
const GREEN_GOLD: [string, string, string] = ['#04301b', '#00843d', '#d4af37'];
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

export default function Aurora({ className = '', opacity = 1, colors = GREEN_GOLD, scale = 0.35 }:
  { className?: string; opacity?: number; colors?: [string, string, string]; scale?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const gl = cv.getContext('webgl', { antialias: false, depth: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) { cv.style.display = 'none'; return; }
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram()!; gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { cv.style.display = 'none'; return; }
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const U = (k: string) => gl.getUniformLocation(pr, k);
    gl.uniform3fv(U('c0'), hex(colors[0])); gl.uniform3fv(U('c1'), hex(colors[1])); gl.uniform3fv(U('c2'), hex(colors[2]));
    const uR = U('r'), uT = U('t');
    const size = () => {
      const w = Math.max(1, Math.round(cv.clientWidth * scale)), h = Math.max(1, Math.round(cv.clientHeight * scale));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); gl.uniform2f(uR, w, h); }
    };
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t0 = performance.now() - Math.random() * 60000; // each place starts at a different moment
    let raf = 0, last = 0, seen = true;
    const draw = (now: number) => { size(); gl.uniform1f(uT, (now - t0) / 1000); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const loop = (now: number) => {
      raf = 0;
      if (!seen || document.hidden) return;
      if (now - last > 41) { last = now; draw(now); }
      raf = requestAnimationFrame(loop);
    };
    const go = () => { if (!still && !raf && seen && !document.hidden) raf = requestAnimationFrame(loop); };
    draw(performance.now()); go();
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); }); io.observe(cv);
    const ro = new ResizeObserver(() => { draw(performance.now()); }); ro.observe(cv);
    document.addEventListener('visibilitychange', go);
    return () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', go); gl.getExtension('WEBGL_lose_context')?.loseContext(); };
  }, [colors.join(), scale]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} aria-hidden className={`pointer-events-none absolute inset-0 size-full ${className}`} style={{ opacity }} />;
}
