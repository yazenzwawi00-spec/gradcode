'use client';
/**
 * 3D stadium (Three.js). Everything comes from props built from data/stadium.json and data/colleges.json.
 * Modes: overview, seat (highlight college zone + seat), route (animated walk building → gate → seat),
 * march (animated walk along the march path, past the stage, to the exit).
 */
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { along, type Pt, type StadiumDoc, type Zone } from '@/lib/stadium';
import { tx, type Lang } from '@/lib/i18n';

export type StadiumMode = 'overview' | 'seat' | 'route' | 'march';
export interface StadiumProps {
  stadium: StadiumDoc; zones: Zone[]; lang: Lang; mode: StadiumMode;
  highlightZone?: string | null; highlightCollege?: string | null; seat?: Pt | null;
  route?: Pt[] | null; playKey?: number; labels: { seat: string; stage: string; you: string; certificate: string };
}

const v3 = ([x, z]: Pt, y = 0) => new THREE.Vector3(x, y, z);

function label(text: string, cls = '') {
  const el = document.createElement('div');
  el.className = `label-3d ${cls}`;
  el.dir = 'auto';
  el.textContent = text;
  return new CSS2DObject(el);
}

function ellipseShape(rx: number, rz: number, seg = 96) {
  const s = new THREE.Shape();
  for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; const p = [Math.cos(a) * rx, Math.sin(a) * rz]; if (i === 0) s.moveTo(p[0], p[1]); else s.lineTo(p[0], p[1]); }
  return s;
}
function ringGeometry(rx: number, rz: number, width: number, height: number) {
  const outer = ellipseShape(rx + width, rz + width);
  const hole = ellipseShape(rx, rz);
  outer.holes.push(new THREE.Path(hole.getPoints()));
  const g = new THREE.ExtrudeGeometry(outer, { depth: height, bevelEnabled: false, curveSegments: 48 });
  g.rotateX(-Math.PI / 2);
  return g;
}

function fieldTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#2f8a4c' : '#2a7d44'; g.fillRect((i * 512) / 12, 0, 512 / 12 + 1, 256); }
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3;
  g.strokeRect(6, 6, 500, 244); g.beginPath(); g.moveTo(256, 6); g.lineTo(256, 250); g.stroke();
  g.beginPath(); g.arc(256, 128, 34, 0, Math.PI * 2); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export default function Stadium3D(p: StadiumProps) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<{ setMode: (p: StadiumProps) => void } | null>(null);

  useEffect(() => {
    const el = host.current!;
    const small = Math.min(window.innerWidth, window.innerHeight) < 700;
    const renderer = new THREE.WebGLRenderer({ antialias: !small, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !small;
    el.appendChild(renderer.domElement);
    const labels = new CSS2DRenderer();
    labels.domElement.style.position = 'absolute';
    labels.domElement.style.inset = '0';
    labels.domElement.style.pointerEvents = 'none';
    labels.domElement.dir = 'ltr'; // CSS2D positions labels from the left; RTL pages would mirror them
    el.appendChild(labels.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0d1f17');
    scene.fog = new THREE.Fog('#0d1f17', 160, 320);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 800);
    camera.position.set(70, 85, 110);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.minDistance = 30;
    controls.maxDistance = 220;
    controls.target.set(0, 0, 0);

    scene.add(new THREE.HemisphereLight('#fff6e0', '#20352a', 1.6));
    const sun = new THREE.DirectionalLight('#ffffff', 1.6);
    sun.position.set(-60, 120, 40);
    sun.castShadow = !small;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90 });
    scene.add(sun);

    const S = p.stadium;
    // Ground + field + running track
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshLambertMaterial({ color: '#1b2c22' }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.05; ground.receiveShadow = true; scene.add(ground);
    const track = new THREE.Mesh(new THREE.ShapeGeometry(ellipseShape(S.stands.rx, S.stands.rz)), new THREE.MeshLambertMaterial({ color: '#a8553f' }));
    track.rotation.x = -Math.PI / 2; track.receiveShadow = true; scene.add(track);
    const field = new THREE.Mesh(new THREE.PlaneGeometry(S.field.w, S.field.h), new THREE.MeshLambertMaterial({ map: fieldTexture() }));
    field.rotation.x = -Math.PI / 2; field.position.set(S.field.x + S.field.w / 2, 0.03, S.field.z + S.field.h / 2); field.receiveShadow = true; scene.add(field);

    // Stands: tiers rising outward
    const tiers = 4;
    for (let i = 0; i < tiers; i++) {
      const w = S.stands.depth / tiers;
      const m = new THREE.Mesh(ringGeometry(S.stands.rx + i * w, S.stands.rz + i * w, w, (S.stands.height * (i + 1)) / tiers),
        new THREE.MeshLambertMaterial({ color: i % 2 ? '#d9d4c7' : '#c4bdac' }));
      m.castShadow = !small; m.receiveShadow = true; scene.add(m);
    }

    // Stage, official seats, screens
    const stage = new THREE.Mesh(new THREE.BoxGeometry(S.stage.w, 2.2, S.stage.h), new THREE.MeshLambertMaterial({ color: '#1d2a24' }));
    stage.position.set(S.stage.x + S.stage.w / 2, 1.1, S.stage.z + S.stage.h / 2); stage.castShadow = true; scene.add(stage);
    const stageTop = new THREE.Mesh(new THREE.BoxGeometry(S.stage.w, 0.2, S.stage.h), new THREE.MeshStandardMaterial({ color: '#c9a227', metalness: 0.6, roughness: 0.35 }));
    stageTop.position.set(stage.position.x, 2.3, stage.position.z); scene.add(stageTop);
    const backdrop = new THREE.Mesh(new THREE.BoxGeometry(0.6, 9, S.stage.h * 1.1), new THREE.MeshStandardMaterial({ color: '#0b5d3b', emissive: '#0b5d3b', emissiveIntensity: 0.6 }));
    backdrop.position.set(S.stage.x - 0.5, 4.5, stage.position.z); scene.add(backdrop);
    const stageLabel = label(p.labels.stage, 'gold big'); stageLabel.position.set(stage.position.x, 7, stage.position.z); scene.add(stageLabel);
    const official = new THREE.Mesh(new THREE.BoxGeometry(S.official_seats.w, 0.5, S.official_seats.h), new THREE.MeshLambertMaterial({ color: '#7c6a3a' }));
    official.position.set(S.official_seats.x + S.official_seats.w / 2, 0.25, S.official_seats.z + S.official_seats.h / 2); scene.add(official);
    for (const sc of S.screens) {
      const scr = new THREE.Mesh(new THREE.BoxGeometry(12, 6, 0.4), new THREE.MeshStandardMaterial({ color: '#111', emissive: '#2b5c8a', emissiveIntensity: 0.5 }));
      scr.position.set(sc.x, 5, sc.z); scene.add(scr);
    }

    // College zones
    const zoneMeshes = new Map<string, THREE.Mesh>();
    for (const z of p.zones) {
      const mat = new THREE.MeshStandardMaterial({ color: z.color, roughness: 0.8, transparent: true, opacity: 0.9 });
      const m = new THREE.Mesh(new THREE.BoxGeometry(Math.max(z.w - 0.5, 0.3), 0.6, Math.max(z.h - 0.5, 0.3)), mat);
      m.position.set(z.x + z.w / 2, 0.3, z.z + z.h / 2); m.receiveShadow = true; m.castShadow = !small;
      zoneMeshes.set(z.code, m); scene.add(m);
    }

    // Gates, exits, gathering buildings
    for (const g of S.gates) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(4, 5, 4), new THREE.MeshLambertMaterial({ color: '#0b5d3b' }));
      m.position.set(g.x, 2.5, g.z); scene.add(m);
      const l = label(tx(g.name, p.lang)); l.position.set(g.x, 8, g.z); scene.add(l);
    }
    for (const e of S.exits) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(3, 4, 3), new THREE.MeshLambertMaterial({ color: '#6b7a72' }));
      m.position.set(e.x, 2, e.z); scene.add(m);
    }
    for (const b of S.buildings) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(b.w ?? 12, 9, b.h ?? 12), new THREE.MeshLambertMaterial({ color: '#b9b1a0' }));
      m.position.set(b.x, 4.5, b.z); m.castShadow = !small; scene.add(m);
      const l = label(tx(b.name, p.lang)); l.position.set(b.x, 12, b.z); scene.add(l);
    }

    // Dynamic layer: seat pin, route line, walker
    const dyn = new THREE.Group(); scene.add(dyn);
    const pin = new THREE.Group();
    const pinStem = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 4), new THREE.MeshStandardMaterial({ color: '#c9a227' }));
    pinStem.position.y = 2;
    const pinHead = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 16), new THREE.MeshStandardMaterial({ color: '#f5d36b', emissive: '#c9a227', emissiveIntensity: 0.9 }));
    pinHead.position.y = 4.6;
    const pinLabel = label(p.labels.seat, 'gold big'); pinLabel.position.y = 7.2;
    pin.add(pinStem, pinHead, pinLabel);
    const walker = new THREE.Mesh(new THREE.SphereGeometry(1.2, 24, 16), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#f5d36b', emissiveIntensity: 1 }));
    const walkerLabel = label(p.labels.you, 'gold'); walkerLabel.position.y = 3; walker.add(walkerLabel);
    const certLabel = label(p.labels.certificate, 'gold big');
    let line: THREE.Line | null = null;
    let path: Pt[] = [];
    let playStart = 0, playing = false;
    const duration = () => (state.mode === 'march' ? 9000 : 6500);
    const state: { mode: StadiumMode; highlight: string | null; college: string | null } = { mode: 'overview', highlight: null, college: null };

    function setMode(np: StadiumProps) {
      state.mode = np.mode; state.highlight = np.highlightZone ?? null; state.college = np.highlightCollege ?? null;
      for (const [code, m] of zoneMeshes) {
        const mat = m.material as THREE.MeshStandardMaterial;
        const z = np.zones.find((x) => x.code === code)!;
        const isMine = state.highlight === code;
        const myCollege = state.college && z.college === state.college;
        const dim = !!(state.highlight || state.college) && !isMine && !myCollege;
        mat.opacity = dim ? 0.28 : 0.95;
        mat.emissive = new THREE.Color(isMine ? z.color : '#000000');
        mat.emissiveIntensity = isMine ? 0.6 : 0;
        m.scale.y = isMine ? 2.2 : 1;
        m.position.y = isMine ? 0.66 : 0.3;
      }
      dyn.clear();
      certLabel.removeFromParent();
      if (np.seat && np.mode !== 'march') { pin.position.copy(v3(np.seat)); dyn.add(pin); }
      path = np.mode === 'route' && np.route ? np.route : np.mode === 'march' ? np.stadium.march.path : [];
      if (path.length) {
        const pts = path.map((q) => v3(q, 0.9));
        const geom = new THREE.BufferGeometry().setFromPoints(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.05).getPoints(240));
        line = new THREE.Line(geom, new THREE.LineBasicMaterial({ color: np.mode === 'march' ? '#f5d36b' : '#ffffff' }));
        geom.setDrawRange(0, 0);
        dyn.add(line);
        walker.position.copy(v3(path[0], 1.4)); dyn.add(walker);
        playing = true; playStart = performance.now();
      }
      // Camera framing per mode
      const target = np.mode === 'seat' && np.seat ? v3(np.seat) : new THREE.Vector3(np.mode === 'route' ? 30 : 0, 0, np.mode === 'route' ? 10 : 0);
      tweenCam(target, np.mode === 'seat' ? 105 : np.mode === 'route' ? 150 : 150);
    }

    let camFrom = camera.position.clone(), camTo = camera.position.clone(), tgtFrom = controls.target.clone(), tgtTo = controls.target.clone(), camT = 1;
    function tweenCam(target: THREE.Vector3, dist: number) {
      camFrom = camera.position.clone(); tgtFrom = controls.target.clone(); tgtTo = target.clone();
      const dir = new THREE.Vector3(0.55, 0.75, 0.9).normalize();
      camTo = target.clone().add(dir.multiplyScalar(dist)); camT = 0;
    }

    api.current = { setMode };
    setMode(p);

    let raf = 0, visible = true, autoRotate = true;
    controls.addEventListener('start', () => { autoRotate = false; camT = 1; });
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(el);
    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h, false); labels.setSize(w, h);
      renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
      camera.aspect = w / h; camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize); ro.observe(el); resize();

    const clock = new THREE.Clock();
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden) return;
      const dt = clock.getDelta(), t = clock.elapsedTime;
      if (camT < 1) {
        camT = Math.min(1, camT + dt / 1.4);
        const k = 1 - Math.pow(1 - camT, 3);
        camera.position.lerpVectors(camFrom, camTo, k); controls.target.lerpVectors(tgtFrom, tgtTo, k);
      } else if (autoRotate && state.mode !== 'march' && state.mode !== 'route') {
        const off = camera.position.clone().sub(controls.target);
        off.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.08);
        camera.position.copy(controls.target.clone().add(off));
      }
      pinHead.position.y = 4.6 + Math.sin(t * 3) * 0.35;
      const mine = state.highlight ? zoneMeshes.get(state.highlight) : null;
      if (mine) (mine.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.45 + Math.sin(t * 2.5) * 0.25;
      if (playing && path.length && line) {
        const f = Math.min(1, (performance.now() - playStart) / duration());
        const e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
        const count = (line.geometry.attributes.position.count * e) | 0;
        line.geometry.setDrawRange(0, count);
        walker.position.copy(v3(along(path, e), 1.4));
        if (state.mode === 'march') {
          const sp = p.stadium.march.stage_point;
          const near = Math.hypot(walker.position.x - sp[0], walker.position.z - sp[1]) < 9;
          if (near && !certLabel.parent) { certLabel.position.set(sp[0] - 3, 6, sp[1]); dyn.add(certLabel); }
        }
        if (f >= 1) playing = false;
      }
      controls.update();
      renderer.render(scene, camera);
      labels.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); controls.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose?.();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => { (x as THREE.MeshLambertMaterial).map?.dispose(); x.dispose(); });
      });
      renderer.dispose();
      el.replaceChildren();
    };
    // Scene is built once per language; mode changes go through setMode below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.lang, p.stadium, p.zones]);

  useEffect(() => { api.current?.setMode(p); }, [p.mode, p.highlightZone, p.highlightCollege, p.seat?.[0], p.seat?.[1], p.playKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={host} className="relative h-full w-full touch-none" />;
}
