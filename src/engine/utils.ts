import * as THREE from 'three';

/** Shared animation clock – every shader reads this one object. */
export const TIME = { value: 0 };

/** per-frame effects set by shots, consumed by the compositor */
export const FX = { flash: 0, dream: 0 };

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const sm = (t: number) => {
  t = clamp(t);
  return t * t * (3 - 2 * t);
};
/** progress of u between a and b (0..1) */
export const seg = (u: number, a: number, b: number) => clamp((u - a) / (b - a));
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export type V3 = [number, number, number];

export interface Shot {
  dur: number;
  world: THREE.Scene;
  cam: (u: number, t: number, cam: THREE.PerspectiveCamera) => void;
  act?: (u: number, t: number) => void;
  /** length of the dip-to-black on the way in / out (seconds) */
  fadeIn?: number;
  fadeOut?: number;
}

const _p = new THREE.Vector3();
const _t = new THREE.Vector3();

export function setCam(cam: THREE.PerspectiveCamera, p: V3, t: V3, fov: number, time: number) {
  // gentle handheld feel
  const sx = Math.sin(time * 1.3) * 0.012 + Math.sin(time * 2.9) * 0.005;
  const sy = Math.sin(time * 1.7 + 1) * 0.01 + Math.sin(time * 3.3) * 0.004;
  cam.position.set(p[0] + sx, p[1] + sy, p[2]);
  cam.lookAt(t[0], t[1], t[2]);
  if (Math.abs(cam.fov - fov) > 0.001) {
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }
}

/** linear/eased camera move between two framings */
export function move(p0: V3, t0: V3, p1: V3, t1: V3, fov0 = 45, fov1?: number) {
  return (u: number, time: number, cam: THREE.PerspectiveCamera) => {
    const e = sm(u);
    _p.set(lerp(p0[0], p1[0], e), lerp(p0[1], p1[1], e), lerp(p0[2], p1[2], e));
    _t.set(lerp(t0[0], t1[0], e), lerp(t0[1], t1[1], e), lerp(t0[2], t1[2], e));
    setCam(cam, [_p.x, _p.y, _p.z], [_t.x, _t.y, _t.z], lerp(fov0, fov1 ?? fov0, e), time);
  };
}

/** orbiting camera around a centre point */
export function orbit(c: V3, r0: number, r1: number, h0: number, h1: number, a0: number, a1: number, lookY = 1, fov = 40) {
  return (u: number, time: number, cam: THREE.PerspectiveCamera) => {
    const e = sm(u);
    const a = lerp(a0, a1, e);
    const r = lerp(r0, r1, e);
    setCam(cam, [c[0] + Math.cos(a) * r, lerp(h0, h1, e), c[2] + Math.sin(a) * r], [c[0], lookY, c[2]], fov, time);
  };
}

/** camera which follows a moving target */
export function follow(target: () => THREE.Vector3, off0: V3, off1: V3, lookOff: V3 = [0, 0.5, 0], fov = 40) {
  return (u: number, time: number, cam: THREE.PerspectiveCamera) => {
    const e = sm(u);
    const t = target();
    setCam(
      cam,
      [t.x + lerp(off0[0], off1[0], e), t.y + lerp(off0[1], off1[1], e), t.z + lerp(off0[2], off1[2], e)],
      [t.x + lookOff[0], t.y + lookOff[1], t.z + lookOff[2]],
      fov,
      time,
    );
  };
}

/* ---------------- brand drawing (used on signs, clothing & overlays) ---------------- */

export function drawLogo(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, light = '#ffffff', blue = '#2aa8ff') {
  ctx.save();
  ctx.translate(cx, cy);
  const s = w / 260;
  ctx.scale(s, s);
  // swimmer head
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.arc(112, -52, 15, 0, Math.PI * 2);
  ctx.fill();
  // main wave
  const g = ctx.createLinearGradient(-130, 0, 130, 0);
  g.addColorStop(0, '#1478d6');
  g.addColorStop(1, blue);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-130, 30);
  ctx.bezierCurveTo(-90, -40, 0, -75, 95, -38);
  ctx.bezierCurveTo(20, -36, -50, -10, -130, 30);
  ctx.fill();
  // second wave
  ctx.fillStyle = '#4cc0ff';
  ctx.beginPath();
  ctx.moveTo(-120, 44);
  ctx.bezierCurveTo(-60, -14, 30, -28, 130, -6);
  ctx.bezierCurveTo(50, -2, -40, 14, -120, 44);
  ctx.fill();
  // foam line
  ctx.fillStyle = light;
  ctx.globalAlpha *= 0.9;
  ctx.beginPath();
  ctx.moveTo(-60, 52);
  ctx.bezierCurveTo(-10, 14, 60, 8, 128, 12);
  ctx.bezierCurveTo(70, 26, 0, 34, -60, 52);
  ctx.fill();
  ctx.restore();
}

export function drawWordmark(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, light = '#ffffff', blue = '#2aa8ff') {
  ctx.save();
  ctx.font = `italic 900 ${size}px "Arial Black", "Helvetica Neue", Impact, Arial, sans-serif`;
  ctx.textBaseline = 'middle';
  const a = 'AQUA ';
  const b = 'SLASH';
  const wa = ctx.measureText(a).width;
  const wb = ctx.measureText(b).width;
  const x0 = cx - (wa + wb) / 2;
  ctx.textAlign = 'left';
  ctx.fillStyle = light;
  ctx.fillText(a, x0, cy);
  ctx.fillStyle = blue;
  ctx.fillText(b, x0 + wa, cy);
  ctx.restore();
}
