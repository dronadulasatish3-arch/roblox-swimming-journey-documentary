import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { canvasTex, drawLogo, rng } from './utils';

const geoCache = new Map<string, THREE.BufferGeometry>();
export function rb(w: number, h: number, d: number, r = 0.04): THREE.BufferGeometry {
  const k = `${w}|${h}|${d}|${r}`;
  let g = geoCache.get(k);
  if (!g) {
    g = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
    geoCache.set(k, g);
  }
  return g;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: string, rough = 0.65, metal = 0): THREE.MeshStandardMaterial {
  const k = `${color}|${rough}|${metal}`;
  let m = matCache.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    matCache.set(k, m);
  }
  return m;
}

export type HairStyle = 'curly' | 'short' | 'ponytail' | 'bun' | 'cap' | 'none';

export interface CharOpts {
  hero?: boolean;
  skin?: string;
  hair?: HairStyle;
  hairColor?: string;
  capColor?: string;
  shirtStyle?: 'tee' | 'long' | 'hoodie' | 'none';
  shirt?: string;
  pants?: 'shorts' | 'long' | 'trunks';
  pantsColor?: string;
  shoe?: string | null;
  beard?: boolean;
  scale?: number;
  goggles?: boolean;
  logo?: boolean;
  whistle?: boolean;
  accent?: string;
  seed?: number;
}

const faceCache = new Map<string, THREE.CanvasTexture>();
function faceTex(kind: 'hero' | 'kid' | 'adult', skin: string) {
  const k = kind + skin;
  let t = faceCache.get(k);
  if (t) return t;
  t = canvasTex(256, 256, (ctx) => {
    ctx.clearRect(0, 0, 256, 256);
    ctx.lineCap = 'round';
    if (kind === 'hero') {
      // heavy determined brows
      ctx.strokeStyle = '#120a08';
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(52, 70);
      ctx.lineTo(108, 84);
      ctx.moveTo(204, 70);
      ctx.lineTo(148, 84);
      ctx.stroke();
      // eyes
      ctx.fillStyle = '#0a0a0a';
      for (const x of [84, 172]) {
        ctx.beginPath();
        ctx.ellipse(x, 112, 10, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(x - 3, 106, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0a0a0a';
      }
      // nose shade
      ctx.strokeStyle = 'rgba(70,35,15,0.35)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(130, 124);
      ctx.lineTo(124, 150);
      ctx.stroke();
      // skin patch around mouth, inside the beard
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.ellipse(128, 200, 38, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      // moustache
      ctx.fillStyle = '#140c09';
      ctx.beginPath();
      ctx.moveTo(80, 176);
      ctx.quadraticCurveTo(128, 152, 176, 176);
      ctx.quadraticCurveTo(128, 170, 80, 176);
      ctx.fill();
      // confident smirk
      ctx.strokeStyle = '#2a120a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(104, 198);
      ctx.quadraticCurveTo(132, 212, 160, 192);
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(40,25,15,0.8)';
      ctx.lineWidth = kind === 'kid' ? 6 : 8;
      ctx.beginPath();
      ctx.moveTo(58, 82);
      ctx.lineTo(104, 80);
      ctx.moveTo(198, 82);
      ctx.lineTo(152, 80);
      ctx.stroke();
      ctx.fillStyle = '#0a0a0a';
      for (const x of [84, 172]) {
        ctx.beginPath();
        ctx.ellipse(x, 112, kind === 'kid' ? 12 : 9, kind === 'kid' ? 16 : 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(x - 3, 106, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0a0a0a';
      }
      ctx.fillStyle = 'rgba(255,90,80,0.18)';
      ctx.beginPath();
      ctx.arc(60, 160, 15, 0, 7);
      ctx.arc(196, 160, 15, 0, 7);
      ctx.fill();
      ctx.strokeStyle = '#2a120a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(94, 172);
      ctx.quadraticCurveTo(128, kind === 'kid' ? 214 : 204, 162, 172);
      ctx.stroke();
    }
  });
  faceCache.set(k, t);
  return t;
}

const logoTex = () =>
  canvasTex(256, 128, (ctx) => {
    ctx.clearRect(0, 0, 256, 128);
    drawLogo(ctx, 128, 56, 150);
    ctx.fillStyle = '#fff';
    ctx.font = 'italic 900 26px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AQUA SLASH', 128, 112);
  });
let _logoTex: THREE.CanvasTexture | null = null;

export class Char {
  root = new THREE.Group();
  hip = new THREE.Group();
  head = new THREE.Group();
  armL = new THREE.Group();
  armR = new THREE.Group();
  legL = new THREE.Group();
  legR = new THREE.Group();
  legH = 0.62;
  sc = 1;
  board: THREE.Mesh | null = null;
  goggles: THREE.Group | null = null;
  mouth: THREE.Mesh;
  opts: CharOpts;

  constructor(o: CharOpts = {}) {
    this.opts = o;
    const skin = o.skin ?? (o.hero ? '#c28556' : '#c9915f');
    const style = o.shirtStyle ?? 'tee';
    const shirt = o.shirt ?? '#2f6fdb';
    const pants = o.pants ?? 'shorts';
    const pantsCol = o.pantsColor ?? '#2b2f3a';
    this.sc = o.scale ?? 1;
    this.root.scale.setScalar(this.sc);
    const hip = this.hip;
    hip.position.y = this.legH;
    this.root.add(hip);

    // torso
    const torso = new THREE.Mesh(rb(0.62, 0.66, 0.34, 0.05), mat(style === 'none' ? skin : shirt, 0.8));
    torso.position.y = 0.33;
    hip.add(torso);
    const band = new THREE.Mesh(rb(0.635, 0.17, 0.355, 0.04), mat(pantsCol, 0.8));
    band.position.y = 0.085;
    hip.add(band);

    if (style === 'hoodie') {
      const hood = new THREE.Mesh(rb(0.44, 0.15, 0.2, 0.06), mat(shirt, 0.9));
      hood.position.set(0, 0.69, -0.12);
      hip.add(hood);
      const pocket = new THREE.Mesh(rb(0.34, 0.13, 0.03, 0.02), mat('#15171b', 0.9));
      pocket.position.set(0, 0.17, 0.175);
      hip.add(pocket);
      for (const s of [-1, 1]) {
        const cord = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.17, 0.012), mat('#cfd3da'));
        cord.position.set(s * 0.06, 0.55, 0.176);
        hip.add(cord);
      }
    }
    if (o.accent && style !== 'none') {
      for (const s of [-1, 1]) {
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.24), new THREE.MeshBasicMaterial({ color: o.accent }));
        stripe.position.set(s * 0.215, 0.2, 0.1755);
        stripe.rotation.z = s * 0.7;
        hip.add(stripe);
      }
    }
    if (o.logo) {
      _logoTex = _logoTex ?? logoTex();
      const lg = new THREE.Mesh(
        new THREE.PlaneGeometry(0.2, 0.1),
        new THREE.MeshStandardMaterial({ map: _logoTex, transparent: true, roughness: 0.9 }),
      );
      lg.position.set(0.1, 0.5, 0.1745);
      hip.add(lg);
    }
    if (o.whistle) {
      for (const s of [-1, 1]) {
        const cord = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.3, 0.01), mat('#101010'));
        cord.position.set(s * 0.07, 0.52, 0.176);
        cord.rotation.z = s * -0.28;
        hip.add(cord);
      }
      const wh = new THREE.Mesh(rb(0.045, 0.07, 0.04, 0.012), mat('#b9c0c8', 0.3, 0.8));
      wh.position.set(0, 0.34, 0.19);
      hip.add(wh);
    }

    // legs
    for (const s of [-1, 1]) {
      const g = s < 0 ? this.legL : this.legR;
      g.position.set(s * 0.155, 0, 0);
      const leg = new THREE.Mesh(rb(0.29, 0.62, 0.3, 0.04), mat(skin, 0.7));
      leg.position.y = -0.31;
      g.add(leg);
      const len = pants === 'long' ? 0.56 : pants === 'shorts' ? 0.3 : 0.2;
      const cover = new THREE.Mesh(rb(0.305, len, 0.315, 0.04), mat(pantsCol, 0.8));
      cover.position.y = -len / 2 - 0.004;
      g.add(cover);
      if (o.shoe !== null) {
        const shoe = new THREE.Mesh(rb(0.3, 0.095, 0.37, 0.04), mat(o.shoe ?? '#f0f0f0', 0.6));
        shoe.position.set(0, -0.575, 0.035);
        g.add(shoe);
      }
      hip.add(g);
    }

    // arms
    for (const s of [-1, 1]) {
      const g = s < 0 ? this.armL : this.armR;
      g.position.set(s * 0.455, 0.62, 0);
      const arm = new THREE.Mesh(rb(0.27, 0.62, 0.28, 0.04), mat(skin, 0.7));
      arm.position.y = -0.31;
      g.add(arm);
      const sl = style === 'none' ? 0 : style === 'tee' ? 0.24 : 0.56;
      if (sl > 0) {
        const sleeve = new THREE.Mesh(rb(0.285, sl, 0.295, 0.04), mat(shirt, 0.8));
        sleeve.position.y = -sl / 2 + 0.03;
        g.add(sleeve);
      }
      hip.add(g);
    }

    // head
    this.head.position.y = 0.66;
    hip.add(this.head);
    const neck = new THREE.Mesh(rb(0.2, 0.08, 0.2, 0.02), mat(skin));
    neck.position.y = 0.02;
    this.head.add(neck);
    const headMesh = new THREE.Mesh(rb(0.5, 0.48, 0.46, 0.13), mat(skin, 0.6));
    headMesh.position.y = 0.27;
    this.head.add(headMesh);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(rb(0.05, 0.1, 0.07, 0.02), mat(skin));
      ear.position.set(s * 0.26, 0.26, 0);
      this.head.add(ear);
    }
    const kind = o.hero ? 'hero' : (o.scale ?? 1) < 0.9 ? 'kid' : 'adult';
    const faceZ = o.beard ? 0.249 : 0.236;
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(0.44, 0.44),
      new THREE.MeshStandardMaterial({ map: faceTex(kind, skin), transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    );
    face.position.set(0, 0.27, faceZ);
    face.renderOrder = 2;
    this.head.add(face);
    this.mouth = new THREE.Mesh(rb(0.11, 0.055, 0.02, 0.015), mat('#240d0a', 0.9));
    this.mouth.position.set(0, 0.27 - 0.095, faceZ + 0.004);
    this.mouth.visible = false;
    this.head.add(this.mouth);
    if (o.beard) {
      const beard = new THREE.Mesh(rb(0.525, 0.23, 0.485, 0.09), mat('#0f0a08', 0.85));
      beard.position.set(0, 0.27 - 0.135, 0);
      this.head.add(beard);
    }
    this.buildHair(o);
    if (o.goggles) this.buildGoggles();

    this.root.traverse((m) => {
      if ((m as THREE.Mesh).isMesh) {
        m.castShadow = true;
        m.receiveShadow = false;
      }
    });
  }

  private buildHair(o: CharOpts) {
    const style = o.hair ?? (o.hero ? 'curly' : 'short');
    const col = o.hairColor ?? (o.hero ? '#0c0908' : '#2a1c14');
    if (style === 'none') return;
    const hm = mat(col, 0.55);
    const c = new THREE.Group();
    c.position.y = 0.27;
    this.head.add(c);
    if (style === 'curly') {
      const R = rng(o.seed ?? 42);
      const items: { p: THREE.Vector3; s: THREE.Vector3 }[] = [];
      let guard = 0;
      while (items.length < 96 && guard++ < 1000) {
        const phi = R() * Math.PI * 2;
        const cosT = -0.2 + R() * 1.2;
        const sinT = Math.sqrt(1 - Math.min(1, cosT * cosT));
        const dir = new THREE.Vector3(sinT * Math.cos(phi), cosT, sinT * Math.sin(phi));
        const p = new THREE.Vector3(dir.x * 0.29, dir.y * 0.26 + 0.05, dir.z * 0.28);
        if (p.z > 0.1 && p.y < 0.17) continue; // keep forehead open
        const r = 0.085 + R() * 0.055;
        items.push({ p, s: new THREE.Vector3(r, r * (0.85 + R() * 0.3), r) });
      }
      // voluminous curly top
      for (let i = 0; i < 26; i++) {
        const a = R() * Math.PI * 2;
        const rad = Math.sqrt(R()) * 0.2;
        const r = 0.11 + R() * 0.05;
        items.push({ p: new THREE.Vector3(Math.cos(a) * rad, 0.2 + R() * 0.1, Math.sin(a) * rad - 0.03), s: new THREE.Vector3(r, r * 0.95, r) });
      }
      const geo = new THREE.IcosahedronGeometry(1, 1);
      const inst = new THREE.InstancedMesh(geo, hm, items.length);
      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      items.forEach((it, i) => {
        q.setFromEuler(new THREE.Euler(R() * 3, R() * 3, R() * 3));
        m4.compose(it.p, q, it.s);
        inst.setMatrixAt(i, m4);
      });
      inst.castShadow = true;
      c.add(inst);
      return;
    }
    if (style === 'cap') {
      const cap = new THREE.Mesh(rb(0.535, 0.17, 0.495, 0.075), mat(o.capColor ?? '#ff5a3c', 0.35));
      cap.position.y = 0.19;
      c.add(cap);
      return;
    }
    // short family
    const top = new THREE.Mesh(rb(0.535, 0.17, 0.495, 0.075), hm);
    top.position.y = 0.185;
    c.add(top);
    const back = new THREE.Mesh(rb(0.53, 0.3, 0.14, 0.05), hm);
    back.position.set(0, 0.06, -0.19);
    c.add(back);
    if (style === 'ponytail') {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), hm);
      b.position.set(0, 0.1, -0.29);
      c.add(b);
      const tail = new THREE.Mesh(rb(0.08, 0.24, 0.08, 0.03), hm);
      tail.position.set(0, -0.06, -0.3);
      c.add(tail);
    }
    if (style === 'bun') {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), hm);
      b.position.set(0, 0.3, -0.08);
      c.add(b);
    }
  }

  private buildGoggles() {
    const g = new THREE.Group();
    g.position.y = 0.27;
    const lensM = new THREE.MeshStandardMaterial({ color: '#12456f', roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.85 });
    const frameM = mat('#101820', 0.5);
    const z = this.opts.beard ? 0.262 : 0.25;
    for (const s of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.083, 0.083, 0.03, 18), lensM);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(s * 0.115, 0.05, z);
      g.add(lens);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.014, 6, 18), frameM);
      ring.position.set(s * 0.115, 0.05, z);
      g.add(ring);
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.46), frameM);
      side.position.set(s * 0.262, 0.06, 0.0);
      g.add(side);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.02), frameM);
    bridge.position.set(0, 0.06, z);
    g.add(bridge);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.04, 0.02), frameM);
    back.position.set(0, 0.06, -0.24);
    g.add(back);
    g.traverse((m) => (m.castShadow = true));
    this.goggles = g;
    this.head.add(g);
  }

  /** 'eyes' | 'forehead' | 'off' */
  setGoggles(mode: 'eyes' | 'forehead' | 'off') {
    if (!this.goggles) return;
    this.goggles.visible = mode !== 'off';
    this.goggles.position.y = mode === 'forehead' ? 0.27 + 0.16 : 0.27;
    this.goggles.rotation.x = mode === 'forehead' ? -0.25 : 0;
  }

  addBoard(color = '#ff7a1a') {
    const b = new THREE.Mesh(rb(0.4, 0.55, 0.045, 0.02), mat(color, 0.4));
    b.position.set(0, 1.32, 0.02);
    b.castShadow = true;
    this.hip.add(b);
    this.board = b;
    b.visible = false;
  }

  /** attach an object to the hand of an arm */
  hold(side: 'L' | 'R', obj: THREE.Object3D, pos: [number, number, number] = [0, -0.58, 0.14]) {
    const arm = side === 'L' ? this.armL : this.armR;
    obj.position.set(...pos);
    arm.add(obj);
  }

  at(x: number, y: number, z: number, yaw = 0) {
    this.root.position.set(x, y, z);
    this.root.rotation.y = yaw;
    return this;
  }

  /* ---------------- poses ---------------- */
  reset(): this {
    this.hip.rotation.set(0, 0, 0);
    this.hip.position.set(0, this.legH, 0);
    this.head.rotation.set(0, 0, 0);
    this.mouth.visible = false;
    for (const g of [this.armL, this.armR, this.legL, this.legR]) g.rotation.set(0, 0, 0);
    if (this.board) this.board.visible = false;
    this.root.rotation.x = 0;
    this.root.rotation.z = 0;
    return this;
  }

  idle(t: number, phase = 0): this {
    this.reset();
    const s = Math.sin(t * 1.7 + phase);
    this.armL.rotation.x = s * 0.05;
    this.armR.rotation.x = -s * 0.05;
    this.armL.rotation.z = 0.07;
    this.armR.rotation.z = -0.07;
    this.hip.position.y = this.legH + s * 0.004;
    this.head.rotation.y = Math.sin(t * 0.6 + phase) * 0.15;
    return this;
  }

  /** hands in pockets / relaxed confident stance */
  stance(t: number): this {
    this.idle(t);
    this.armL.rotation.set(0.15, 0, 0.32);
    this.armR.rotation.set(0.15, 0, -0.32);
    return this;
  }

  walk(t: number, f = 1.7, amp = 1): this {
    this.reset();
    const p = t * f * Math.PI * 2;
    this.legL.rotation.x = Math.sin(p) * 0.65 * amp;
    this.legR.rotation.x = -Math.sin(p) * 0.65 * amp;
    this.armL.rotation.x = -Math.sin(p) * 0.55 * amp;
    this.armR.rotation.x = Math.sin(p) * 0.55 * amp;
    this.armL.rotation.z = 0.06;
    this.armR.rotation.z = -0.06;
    this.hip.position.y = this.legH + Math.abs(Math.cos(p)) * 0.035 * amp - 0.01;
    return this;
  }

  sit(t: number): this {
    this.idle(t);
    this.legL.rotation.x = -Math.PI / 2 + 0.05;
    this.legR.rotation.x = -Math.PI / 2 + 0.05;
    return this;
  }

  /** seated, typing / writing at a desk */
  type(t: number): this {
    this.sit(t);
    this.armL.rotation.set(-1.15 + Math.sin(t * 9) * 0.05, 0, 0.12);
    this.armR.rotation.set(-1.15 + Math.sin(t * 11 + 1) * 0.05, 0, -0.12);
    this.head.rotation.x = 0.18;
    this.head.rotation.y = Math.sin(t * 0.7) * 0.1;
    return this;
  }

  wave(t: number): this {
    this.idle(t);
    this.armR.rotation.z = -2.7 + Math.sin(t * 8) * 0.25;
    this.armR.rotation.x = 0;
    return this;
  }

  point(t: number, dir = 0): this {
    this.idle(t);
    this.armR.rotation.set(-1.45, 0, -0.12 + dir);
    return this;
  }

  /** animated mouth + conversational head & hand gesture */
  talk(t: number, gesture = true): this {
    this.mouth.visible = true;
    this.mouth.scale.set(0.9 + Math.sin(t * 11) * 0.12, 0.35 + Math.abs(Math.sin(t * 15)) * 1.15, 1);
    this.head.rotation.x += Math.sin(t * 6.5) * 0.05;
    if (gesture) {
      this.armR.rotation.x = -0.45 + Math.sin(t * 5.2) * 0.2;
      this.armR.rotation.z = -0.22;
    }
    return this;
  }

  cheer(t: number): this {
    this.idle(t);
    const b = Math.abs(Math.sin(t * 5));
    this.armL.rotation.set(0, 0, 2.7 + Math.sin(t * 9) * 0.1);
    this.armR.rotation.set(0, 0, -2.7 - Math.sin(t * 9) * 0.1);
    this.hip.position.y = this.legH + b * 0.08;
    return this;
  }

  /** instructional stroke demonstration (standing) */
  demoStroke(t: number, f = 0.7): this {
    this.idle(t);
    const p = t * f * Math.PI * 2;
    this.armR.rotation.x = -p;
    this.armL.rotation.x = -p + Math.PI;
    this.head.rotation.y = Math.sin(p) * 0.25;
    return this;
  }

  /** freestyle swimming. waterY is the surface height. dir fixed by root yaw (swims toward local +z) */
  swim(t: number, waterY: number, rate = 0.85): this {
    this.reset();
    const p = t * rate * Math.PI * 2;
    this.hip.rotation.x = Math.PI / 2 - 0.04;
    this.hip.rotation.y = Math.sin(p) * 0.4;
    this.armR.rotation.x = p;
    this.armL.rotation.x = p + Math.PI;
    this.armL.rotation.z = 0.05;
    this.armR.rotation.z = -0.05;
    this.legL.rotation.x = Math.sin(t * 15) * 0.32;
    this.legR.rotation.x = -Math.sin(t * 15) * 0.32;
    this.head.rotation.x = -0.95;
    this.head.rotation.y = Math.sin(p * 1) * 0.5;
    this.root.position.y = waterY - this.legH * this.sc + Math.sin(p * 2) * 0.015 + 0.02;
    return this;
  }

  /** kickboard drill: arms extended holding board, flutter kick */
  kick(t: number, waterY: number): this {
    this.reset();
    this.hip.rotation.x = Math.PI / 2 - 0.12;
    this.armL.rotation.x = Math.PI - 0.2;
    this.armR.rotation.x = Math.PI - 0.2;
    this.armL.rotation.z = 0.1;
    this.armR.rotation.z = -0.1;
    this.legL.rotation.x = Math.sin(t * 13) * 0.4;
    this.legR.rotation.x = -Math.sin(t * 13) * 0.4;
    this.head.rotation.x = -1.35;
    if (this.board) this.board.visible = true;
    this.root.position.y = waterY - this.legH * this.sc + 0.02 + Math.sin(t * 2) * 0.01;
    return this;
  }

  /** floating on the back, supported */
  floatBack(t: number, waterY: number): this {
    this.reset();
    this.hip.rotation.x = -Math.PI / 2 + 0.05;
    this.armL.rotation.set(0.1, 0, 0.5 + Math.sin(t * 1.5) * 0.1);
    this.armR.rotation.set(0.1, 0, -0.5 - Math.sin(t * 1.5) * 0.1);
    this.legL.rotation.x = Math.sin(t * 6) * 0.1;
    this.legR.rotation.x = -Math.sin(t * 6) * 0.1;
    this.head.rotation.x = 0.3;
    this.root.position.y = waterY - this.legH * this.sc + 0.06 * this.sc + Math.sin(t * 1.4) * 0.01;
    return this;
  }
}

/** Convert a character to a glowing holographic ghost (used for the "imagining" sequence). */
export function ghostify(c: Char, color = '#6fd6ff', opacity = 0.4) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  c.root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.material = m;
      mesh.castShadow = false;
    }
  });
  return m;
}

/* ---------------- character factories ---------------- */

export type HeroOutfit = 'student' | 'swim' | 'lifeguard' | 'coach' | 'founder' | 'casual' | 'formal' | 'aquacoach';

/** Same face, hair, beard and skin in every scene – only the clothes change. */
export function makeHero(outfit: HeroOutfit): Char {
  const base: CharOpts = { hero: true, beard: true, hair: 'short', seed: 42 };
  switch (outfit) {
    case 'student':
      return new Char({ ...base, shirtStyle: 'tee', shirt: '#e8eef7', pants: 'long', pantsColor: '#27395c', shoe: '#222831' });
    case 'swim':
      return new Char({ ...base, hair: 'cap', capColor: '#1e90ff', shirtStyle: 'none', pants: 'trunks', pantsColor: '#1259c9', shoe: null, goggles: true });
    case 'lifeguard':
      return new Char({ ...base, shirtStyle: 'tee', shirt: '#d42a2a', pants: 'shorts', pantsColor: '#f1f1f1', shoe: '#f4f4f4', whistle: true });
    case 'coach':
      return new Char({ ...base, shirtStyle: 'tee', shirt: '#1f9bff', pants: 'shorts', pantsColor: '#14213d', shoe: '#f4f4f4', whistle: true });
    case 'casual':
      return new Char({ ...base, shirtStyle: 'long', shirt: '#4a5568', pants: 'long', pantsColor: '#1c2230', shoe: '#222831' });
    case 'formal':
      return new Char({ ...base, shirtStyle: 'long', shirt: '#e9edf2', pants: 'long', pantsColor: '#10141f', shoe: '#111' });
    case 'aquacoach':
      return new Char({ ...base, shirtStyle: 'tee', shirt: '#0e1013', pants: 'shorts', pantsColor: '#14213d', shoe: '#f4f4f4', logo: true, whistle: true });
    case 'founder':
    default:
      return new Char({ ...base, shirtStyle: 'hoodie', shirt: '#0e1013', pants: 'long', pantsColor: '#0b0c0f', shoe: '#1a1c21', logo: true, whistle: true, accent: '#1e90ff' });
  }
}

const SKINS = ['#f0c8a0', '#d9a273', '#b9774a', '#8d5a37', '#6e4128', '#e5b78c'];
const CAPS = ['#ff5a3c', '#ffd23f', '#3ddc97', '#4aa8ff', '#ff6fb1', '#9b6bff'];
const SHIRTS = ['#ff7a3d', '#34c38f', '#f6c945', '#6c8cff', '#ff5d8f', '#52d1dc'];
const HAIRS = ['#1a110c', '#3b2416', '#0f0d0c', '#8a5a2b', '#222'];

export function makeKid(i: number, opts: { swim?: boolean; scale?: number } = {}): Char {
  const R = rng(i * 97 + 13);
  const skin = SKINS[Math.floor(R() * SKINS.length)];
  const hair: HairStyle = opts.swim ? 'cap' : (['short', 'ponytail', 'bun', 'short'] as HairStyle[])[Math.floor(R() * 4)];
  return new Char({
    skin,
    hair,
    hairColor: HAIRS[Math.floor(R() * HAIRS.length)],
    capColor: CAPS[Math.floor(R() * CAPS.length)],
    shirtStyle: opts.swim ? 'none' : 'tee',
    shirt: SHIRTS[Math.floor(R() * SHIRTS.length)],
    pants: 'trunks',
    pantsColor: CAPS[Math.floor(R() * CAPS.length)],
    shoe: opts.swim ? null : '#ffffff',
    goggles: opts.swim ?? false,
    scale: opts.scale ?? 0.62 + R() * 0.16,
    seed: i,
  });
}

export function makeStaff(i: number, o: { shirt?: string; whistle?: boolean; logo?: boolean; pants?: 'shorts' | 'long'; hair?: HairStyle; pantsColor?: string; shirtStyle?: 'tee' | 'long' } = {}): Char {
  const R = rng(i * 53 + 7);
  return new Char({
    skin: SKINS[Math.floor(R() * SKINS.length)],
    hair: o.hair ?? (['short', 'ponytail', 'bun', 'short'] as HairStyle[])[Math.floor(R() * 4)],
    hairColor: HAIRS[Math.floor(R() * HAIRS.length)],
    shirtStyle: o.shirtStyle ?? 'tee',
    shirt: o.shirt ?? '#0e1013',
    pants: o.pants ?? 'shorts',
    pantsColor: o.pantsColor ?? '#14181f',
    shoe: '#f2f2f2',
    whistle: o.whistle ?? true,
    logo: o.logo ?? false,
    scale: 0.98 + R() * 0.06,
    seed: i,
  });
}
