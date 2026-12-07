import * as THREE from 'three';
import { TIME, canvasTex, rng, drawLogo } from './utils';
import { rb, mat } from './character';

/* ------------------------------------------------------------------ helpers */
const bgCache = new Map<string, THREE.BoxGeometry>();
function bg(w: number, h: number, d: number) {
  const k = `${w}|${h}|${d}`;
  let g = bgCache.get(k);
  if (!g) {
    g = new THREE.BoxGeometry(w, h, d);
    bgCache.set(k, g);
  }
  return g;
}

export function box(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  color: string | THREE.Material,
  x: number,
  y: number,
  z: number,
  o: { r?: number; rough?: number; cast?: boolean; recv?: boolean } = {},
) {
  const m = new THREE.Mesh(o.r ? rb(w, h, d, o.r) : bg(w, h, d), typeof color === 'string' ? mat(color, o.rough ?? 0.75) : color);
  m.position.set(x, y, z);
  m.castShadow = o.cast ?? true;
  m.receiveShadow = o.recv ?? true;
  parent.add(m);
  return m;
}

export function cyl(parent: THREE.Object3D, rt: number, rb2: number, h: number, color: string | THREE.Material, x: number, y: number, z: number, seg = 14) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb2, h, seg), typeof color === 'string' ? mat(color) : color);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export const basic = (color: string, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity });

export const glow = (color: string, k = 1) => {
  const c = new THREE.Color(color).multiplyScalar(k);
  return new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
};

/* ------------------------------------------------------------------ sky & light */
export function addSky(scene: THREE.Scene, top: string, horizon: string, sunPos: THREE.Vector3, glowCol = '#ffd9a0') {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(top) },
      uHor: { value: new THREE.Color(horizon) },
      uSun: { value: sunPos.clone().normalize() },
      uGlow: { value: new THREE.Color(glowCol) },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uSun; uniform vec3 uGlow; varying vec3 vP;
      void main(){ vec3 d=normalize(vP); float h=clamp(d.y,0.0,1.0);
        vec3 c=mix(uHor,uTop,pow(h,0.5));
        float s=max(dot(d,uSun),0.0);
        c+=uGlow*(pow(s,10.0)*0.5+pow(s,220.0)*1.6);
        if(d.y<0.0) c=uHor*0.9;
        gl_FragColor=vec4(c,1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), m);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  scene.add(mesh);
  scene.fog = new THREE.Fog(new THREE.Color(horizon), 60, 420);
}

export function addClouds(scene: THREE.Scene, seed = 3, tint = '#ffffff', n = 12) {
  const R = rng(seed);
  const m = new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.92, fog: false });
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group();
    const parts = 4 + Math.floor(R() * 4);
    for (let j = 0; j < parts; j++) {
      const s = 7 + R() * 7;
      const p = new THREE.Mesh(rb(s * 1.6, s * 0.55, s, s * 0.25), m);
      p.position.set((j - parts / 2) * 8 + R() * 3, R() * 3, R() * 6);
      g.add(p);
    }
    const a = R() * Math.PI * 2;
    const r = 180 + R() * 220;
    g.position.set(Math.cos(a) * r, 70 + R() * 50, Math.sin(a) * r);
    g.rotation.y = -a;
    scene.add(g);
  }
}

export interface LightOpts {
  sun: THREE.Vector3;
  sunColor?: string;
  sunInt?: number;
  hemiSky?: string;
  hemiGround?: string;
  hemiInt?: number;
  shadow?: number;
  center?: [number, number, number];
}
export function addLights(scene: THREE.Scene, o: LightOpts) {
  const hemi = new THREE.HemisphereLight(o.hemiSky ?? '#bfe0ff', o.hemiGround ?? '#8a7a66', o.hemiInt ?? 1.0);
  scene.add(hemi);
  const c = o.center ?? [0, 0, 0];
  const sun = new THREE.DirectionalLight(o.sunColor ?? '#fff1d6', o.sunInt ?? 2.6);
  sun.position.set(c[0] + o.sun.x, c[1] + o.sun.y, c[2] + o.sun.z);
  sun.target.position.set(c[0], c[1], c[2]);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const s = o.shadow ?? 22;
  Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 200 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  return { hemi, sun };
}

/* ------------------------------------------------------------------ textures */
export function tileTexture(base: string, grout: string, rx: number, ry: number, speckle = 0.04) {
  const t = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    const R = rng(5);
    for (let i = 0; i < 400; i++) {
      c.fillStyle = `rgba(${R() > 0.5 ? '255,255,255' : '0,0,0'},${R() * speckle})`;
      c.fillRect(R() * w, R() * h, 2 + R() * 3, 2 + R() * 3);
    }
    c.strokeStyle = grout;
    c.lineWidth = 3;
    c.strokeRect(0, 0, w, h);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  return t;
}

function grassTexture() {
  const t = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#5fae4a';
    c.fillRect(0, 0, w, h);
    const R = rng(11);
    for (let i = 0; i < 1800; i++) {
      c.fillStyle = `rgba(${R() > 0.5 ? '120,200,90' : '40,110,50'},${0.08 + R() * 0.18})`;
      c.fillRect(R() * w, R() * h, 3 + R() * 6, 3 + R() * 6);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(90, 90);
  return t;
}

export function addGround(scene: THREE.Scene, kind: 'grass' | 'plaza' = 'grass', y = -0.12) {
  const m =
    kind === 'grass'
      ? new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 1 })
      : new THREE.MeshStandardMaterial({ map: tileTexture('#b9bcc2', '#9a9da4', 120, 120, 0.06), roughness: 0.9 });
  const g = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), m);
  g.rotation.x = -Math.PI / 2;
  g.position.y = y;
  g.receiveShadow = true;
  scene.add(g);
  return g;
}

/* ------------------------------------------------------------------ water & pool */
const WATER_VERT = `uniform float uTime; varying vec3 vW;
void main(){
  vec3 p=position; vec4 wp=modelMatrix*vec4(p,1.0);
  p.y += sin(wp.x*1.4+uTime*1.3)*0.012 + sin(wp.z*1.1+uTime*1.7)*0.01;
  vec4 w2=modelMatrix*vec4(p,1.0); vW=w2.xyz;
  gl_Position=projectionMatrix*viewMatrix*w2;
}`;
const WATER_FRAG = `uniform float uTime; uniform vec3 uSun; uniform vec3 uShallow; uniform vec3 uDeep; uniform vec3 uSky; varying vec3 vW;
float hgt(vec2 p,float t){
  return sin(p.x*3.1+t*1.6)*0.5+sin(p.y*2.7-t*1.3)*0.5+sin((p.x+p.y)*5.3+t*2.2)*0.3+sin((p.x-p.y)*7.1-t*2.6)*0.22+sin((p.x*1.7-p.y*2.3)*11.0+t*3.1)*0.1;
}
void main(){
  vec2 p=vW.xz; float e=0.03;
  float h0=hgt(p,uTime); float hx=hgt(p+vec2(e,0.0),uTime); float hz=hgt(p+vec2(0.0,e),uTime);
  vec3 n=normalize(vec3(-(hx-h0)/e*0.05,1.0,-(hz-h0)/e*0.05));
  vec3 V=normalize(cameraPosition-vW);
  float f=pow(1.0-clamp(dot(n,V),0.0,1.0),3.0);
  vec3 col=mix(uShallow,uDeep,0.5+0.5*sin(h0*1.3));
  vec3 R=reflect(-uSun,n);
  float spec=pow(max(dot(R,V),0.0),140.0)*1.8;
  float spark=pow(max(0.0,sin(h0*8.0+p.x*2.0)),40.0)*0.1;
  col=mix(col,uSky,f*0.7)+vec3(spec)+vec3(spark);
  float a=clamp(mix(0.55,0.93,f)+spec*0.3+spark,0.0,1.0);
  gl_FragColor=vec4(col,a);
  #include <colorspace_fragment>
}`;

export function makeWater(w: number, l: number, sun: THREE.Vector3, sky = '#cfe9ff') {
  const g = new THREE.PlaneGeometry(w, l, 40, 80);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: TIME,
      uSun: { value: sun.clone().normalize() },
      uShallow: { value: new THREE.Color('#38c8e8') },
      uDeep: { value: new THREE.Color('#0f8fd0') },
      uSky: { value: new THREE.Color(sky) },
    },
    vertexShader: WATER_VERT,
    fragmentShader: WATER_FRAG,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.renderOrder = 10;
  return mesh;
}

const FLOOR_FRAG = `uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform float uLaneW; uniform float uXc; uniform float uN; uniform float uDepth; varying vec3 vW;
float caustic(vec2 uv,float time){
  vec2 p=mod(uv*6.28318530718,6.28318530718)-250.0; vec2 i=p; float c=1.0; float inten=0.005;
  for(int n=0;n<5;n++){ float t=time*(1.0-(3.5/float(n+1)));
    i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x));
    c+=1.0/length(vec2(p.x/(sin(i.x+t)/inten),p.y/(cos(i.y+t)/inten))); }
  c/=5.0; c=1.17-pow(c,1.4); return pow(abs(c),8.0);
}
void main(){
  float c=caustic(vW.xz*0.12+vW.y*0.05,uTime*0.5);
  float dep=clamp(-vW.y/uDepth,0.0,1.0);
  vec3 col=mix(uA,uB,dep);
  vec2 g=abs(fract(vW.xz*1.6)-0.5); float grout=smoothstep(0.45,0.5,max(g.x,g.y)); col*=1.0-0.1*grout;
  float q=vW.x-uXc+uN*uLaneW*0.5;
  float lx=abs(mod(q,uLaneW)-uLaneW*0.5);
  float onFloor=step(vW.y,-uDepth+0.03);
  float line=smoothstep(0.14,0.1,lx)*onFloor*step(0.0,q)*step(q,uN*uLaneW);
  col=mix(col,vec3(0.03,0.10,0.24),line*0.9);
  col+=c*vec3(0.55,0.8,0.9)*0.4;
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}`;

export interface Pool {
  x: number;
  z: number;
  w: number;
  l: number;
  lanes: number;
  laneW: number;
  depth: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  waterY: number;
  laneX: (i: number) => number;
}

export interface PoolOpts {
  x?: number;
  z?: number;
  lanes?: number;
  laneW?: number;
  l?: number;
  depth?: number;
  padX?: number;
  padZ?: number;
  deck?: string;
  grout?: string;
  sun: THREE.Vector3;
  skyRefl?: string;
  blocks?: boolean;
}

export function addPool(scene: THREE.Scene, o: PoolOpts): Pool {
  const lanes = o.lanes ?? 4;
  const laneW = o.laneW ?? 2.2;
  const l = o.l ?? 25;
  const depth = o.depth ?? 1.4;
  const x = o.x ?? 0;
  const z = o.z ?? 0;
  const w = lanes * laneW;
  const padX = o.padX ?? 7;
  const padZ = o.padZ ?? 6;
  const pool: Pool = {
    x,
    z,
    w,
    l,
    lanes,
    laneW,
    depth,
    minX: x - w / 2,
    maxX: x + w / 2,
    minZ: z - l / 2,
    maxZ: z + l / 2,
    waterY: -0.07,
    laneX: (i) => x - w / 2 + (i + 0.5) * laneW,
  };

  // basin (floor + walls, seen from inside)
  const fm = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uTime: TIME,
      uA: { value: new THREE.Color('#9be6f5') },
      uB: { value: new THREE.Color('#2fa7da') },
      uLaneW: { value: laneW },
      uXc: { value: x },
      uN: { value: lanes },
      uDepth: { value: depth },
    },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: FLOOR_FRAG,
  });
  const basin = new THREE.Mesh(new THREE.BoxGeometry(w, depth, l), fm);
  basin.position.set(x, -depth / 2, z);
  scene.add(basin);

  const water = makeWater(w, l, o.sun, o.skyRefl);
  water.position.set(x, pool.waterY, z);
  scene.add(water);

  // deck ring
  const deckTex = (sx: number, sz: number) => {
    const t = tileTexture(o.deck ?? '#e7dcc8', o.grout ?? '#cfc3ad', sx / 1.6, sz / 1.6);
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 });
  };
  const deckParts: [number, number, number, number][] = [
    [pool.minX - padX / 2, z, padX, l + padZ * 2],
    [pool.maxX + padX / 2, z, padX, l + padZ * 2],
    [x, pool.minZ - padZ / 2, w, padZ],
    [x, pool.maxZ + padZ / 2, w, padZ],
  ];
  for (const [dx, dz, sx, sz] of deckParts) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.3, sz), [0, 1, 2, 3, 4, 5].map((i) => (i === 2 ? deckTex(sx, sz) : mat('#cdbfa6'))));
    m.position.set(dx, -0.15, dz);
    m.receiveShadow = true;
    scene.add(m);
  }
  // coping
  const cm = mat('#f6f4ee', 0.5);
  box(scene, w + 0.7, 0.06, 0.35, cm, x, 0.02, pool.minZ - 0.17, { cast: false });
  box(scene, w + 0.7, 0.06, 0.35, cm, x, 0.02, pool.maxZ + 0.17, { cast: false });
  box(scene, 0.35, 0.06, l, cm, pool.minX - 0.17, 0.02, z, { cast: false });
  box(scene, 0.35, 0.06, l, cm, pool.maxX + 0.17, 0.02, z, { cast: false });

  // lane ropes
  const count = Math.floor(l / 0.2);
  const beadGeo = new THREE.SphereGeometry(0.055, 8, 6);
  for (let i = 1; i < lanes; i++) {
    const inst = new THREE.InstancedMesh(beadGeo, new THREE.MeshStandardMaterial({ roughness: 0.4 }), count);
    const m4 = new THREE.Matrix4();
    const col = new THREE.Color();
    for (let k = 0; k < count; k++) {
      m4.makeTranslation(pool.minX + i * laneW, -0.045, pool.minZ + 0.1 + k * 0.2);
      inst.setMatrixAt(k, m4);
      const endZone = k < 25 || k > count - 26;
      col.set(endZone ? '#e0382f' : Math.floor(k / 9) % 2 ? '#f4f6fa' : '#1f5fd8');
      inst.setColorAt(k, col);
    }
    inst.castShadow = false;
    scene.add(inst);
  }
  // starting blocks
  if (o.blocks !== false) {
    for (let i = 0; i < lanes; i++) {
      const g = new THREE.Group();
      box(g, 0.72, 0.62, 0.66, '#dfe3e8', 0, 0.31, 0, { r: 0.04 });
      const top = box(g, 0.72, 0.05, 0.56, '#20242b', 0, 0.64, -0.03, { r: 0.02 });
      top.rotation.x = 0.14;
      box(g, 0.5, 0.04, 0.02, '#2a7fe0', 0, 0.28, 0.335, { r: 0.01 });
      g.position.set(pool.laneX(i), 0, pool.minZ - 0.62);
      scene.add(g);
    }
  }
  return pool;
}

/* ------------------------------------------------------------------ nature & city */
export function addTrees(scene: THREE.Scene, n: number, seed: number, minR: number, maxR: number, avoid?: (x: number, z: number) => boolean, cx = 0, cz = 0) {
  const R = rng(seed);
  const cols = ['#3f9a3c', '#4ca644', '#2f8238', '#58b04a'];
  const trunk = mat('#6b4a2f');
  const leafGeo = new THREE.SphereGeometry(1, 10, 8);
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 1, 8);
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2;
    const r = minR + R() * (maxR - minR);
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r;
    if (avoid && avoid(x, z)) continue;
    const s = 0.8 + R() * 1.0;
    const g = new THREE.Group();
    const t = new THREE.Mesh(trunkGeo, trunk);
    t.scale.set(s, 2.6 * s, s);
    t.position.y = 1.3 * s;
    g.add(t);
    const lm = mat(cols[Math.floor(R() * cols.length)], 0.9);
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Mesh(leafGeo, lm);
      const rr = (1.7 - k * 0.3) * s;
      c.scale.set(rr, rr * 0.85, rr);
      c.position.set((R() - 0.5) * 0.8 * s, (3 + k * 1.0) * s, (R() - 0.5) * 0.8 * s);
      c.castShadow = k === 0;
      g.add(c);
    }
    g.position.set(x, -0.1, z);
    scene.add(g);
  }
}

export function windowTex(lit: number, seed = 1, base = '#2b3340') {
  const R = rng(seed);
  const t = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        const on = R() < lit;
        c.fillStyle = on ? '#ffd88a' : '#6f93b8';
        c.fillRect(x * 32 + 6, y * 32 + 6, 20, 20);
      }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function addBlock(scene: THREE.Scene, x: number, z: number, w: number, h: number, d: number, color: string, lit = 0.2, seed = 1) {
  const t = windowTex(lit, seed, color);
  t.repeat.set(Math.max(1, w / 3), Math.max(1, h / 3));
  const side = new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 });
  const t2 = t.clone();
  t2.repeat.set(Math.max(1, d / 3), Math.max(1, h / 3));
  t2.needsUpdate = true;
  const side2 = new THREE.MeshStandardMaterial({ map: t2, roughness: 0.8 });
  const top = mat(color, 0.9);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side2, side2, top, top, side, side]);
  m.position.set(x, h / 2 - 0.1, z);
  m.castShadow = true;
  m.receiveShadow = true;
  scene.add(m);
  return m;
}

export function addCity(scene: THREE.Scene, seed: number, minR = 70, maxR = 140, n = 38, dayTint = false, avoidSector?: (a: number) => boolean) {
  const R = rng(seed);
  const cols = dayTint ? ['#a9b6c6', '#c4ccd6', '#8f9db0', '#b5bfcc'] : ['#3a4458', '#2f3849', '#434d63'];
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2;
    if (avoidSector && avoidSector(a)) continue;
    const r = minR + R() * (maxR - minR);
    const w = 10 + R() * 16;
    const h = 18 + R() * 55;
    addBlock(scene, Math.cos(a) * r, Math.sin(a) * r, w, h, 10 + R() * 14, cols[Math.floor(R() * cols.length)], dayTint ? 0.05 : 0.45, i + 1);
  }
}

export function addFence(scene: THREE.Scene, x0: number, z0: number, x1: number, z1: number, color = '#3b4350') {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const ang = Math.atan2(dx, dz);
  const g = new THREE.Group();
  box(g, 0.05, 0.06, len, color, 0, 1.2, 0, { cast: false });
  box(g, 0.05, 0.06, len, color, 0, 0.3, 0, { cast: false });
  const n = Math.floor(len / 0.35);
  for (let i = 0; i <= n; i++) box(g, 0.04, 1.3, 0.04, color, 0, 0.65, -len / 2 + (i / n) * len, { cast: false });
  g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
  g.rotation.y = ang;
  scene.add(g);
}

export function addHedge(scene: THREE.Scene, x: number, z: number, w: number, d: number) {
  box(scene, w, 1.0, d, '#2e7d3a', x, 0.45, z, { r: 0.3, rough: 1 });
}

export function flagString(scene: THREE.Scene, a: [number, number, number], b: [number, number, number], n = 16, colors = ['#2a7fe0', '#ffffff', '#ff4d4d', '#ffd23f']) {
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.18, 0, 0, 0.18, 0, 0, 0, -0.36, 0], 3));
  tri.computeVertexNormals();
  const inst = new THREE.InstancedMesh(tri, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n);
  const m4 = new THREE.Matrix4();
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const s = (i + 0.5) / n;
    const y = a[1] + (b[1] - a[1]) * s - 0.6 * 4 * s * (1 - s);
    m4.makeTranslation(a[0] + (b[0] - a[0]) * s, y, a[2] + (b[2] - a[2]) * s);
    inst.setMatrixAt(i, m4);
    c.set(colors[i % colors.length]);
    inst.setColorAt(i, c);
  }
  scene.add(inst);
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const line = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, len), basic('#222'));
  line.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.15, (a[2] + b[2]) / 2);
  line.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]);
  scene.add(line);
}

/* ------------------------------------------------------------------ props */
export function sign(w: number, h: number, draw: (c: CanvasRenderingContext2D, pw: number, ph: number) => void, px = 160, transparent = false) {
  const t = canvasTex(Math.round(w * px), Math.round(h * px), draw);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent, toneMapped: false }));
  return m;
}

export function lifeguardChair() {
  const g = new THREE.Group();
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const p = cyl(g, 0.045, 0.045, 1.6, '#f2f2f2', sx * 0.4, 0.8, sz * 0.4, 8);
      p.rotation.z = -sx * 0.05;
    }
  box(g, 1.0, 0.07, 0.95, '#ffffff', 0, 1.6, 0, { r: 0.02 });
  box(g, 1.0, 0.7, 0.06, '#e03a30', 0, 2.0, -0.45, { r: 0.02 });
  box(g, 1.0, 0.08, 0.04, '#ffffff', 0, 1.55, 0.48);
  for (let i = 0; i < 5; i++) box(g, 0.7, 0.05, 0.1, '#f2f2f2', 0, 0.25 + i * 0.3, 0.55 + i * 0.02, { cast: false });
  // umbrella
  cyl(g, 0.03, 0.03, 1.4, '#cccccc', 0, 2.3, -0.38, 6);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.5, 16), new THREE.MeshStandardMaterial({ color: '#e03a30', roughness: 0.8 }));
  cone.position.set(0, 3.1, -0.38);
  cone.castShadow = true;
  g.add(cone);
  return g;
}

export function ringBuoy() {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.09, 10, 24), mat('#e4361f', 0.5));
  g.add(t);
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.19), mat('#fff', 0.5));
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    b.position.set(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0);
    b.rotation.z = a;
    g.add(b);
  }
  return g;
}

export function bench(len = 2.2, color = '#2a6fd0') {
  const g = new THREE.Group();
  box(g, len, 0.07, 0.42, color, 0, 0.45, 0, { r: 0.02 });
  box(g, len, 0.4, 0.06, color, 0, 0.72, -0.2, { r: 0.02 });
  for (const s of [-1, 1]) box(g, 0.06, 0.45, 0.4, '#333a44', s * (len / 2 - 0.15), 0.22, 0);
  return g;
}

export function kickboard(color = '#ff7a1a') {
  const b = new THREE.Mesh(rb(0.4, 0.045, 0.55, 0.02), mat(color, 0.4));
  b.castShadow = true;
  return b;
}

export function noodle(color: string) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.6, 8), mat(color, 0.5));
  m.rotation.z = Math.PI / 2;
  m.castShadow = true;
  return m;
}

export function floatRack(x: number, y: number, z: number, parent: THREE.Object3D) {
  const g = new THREE.Group();
  box(g, 1.7, 0.05, 0.5, '#2a2f38', 0, 0.3, 0, { cast: false });
  box(g, 1.7, 0.05, 0.5, '#2a2f38', 0, 0.85, 0, { cast: false });
  for (const s of [-1, 1]) box(g, 0.05, 1.2, 0.5, '#2a2f38', s * 0.85, 0.6, 0, { cast: false });
  const cols = ['#ffd23f', '#2a7fe0', '#ffd23f', '#2a7fe0'];
  for (let i = 0; i < 4; i++) {
    box(g, 0.34, 0.2, 0.4, cols[i], -0.6 + i * 0.4, 0.42, 0, { r: 0.04 });
    box(g, 0.34, 0.2, 0.4, cols[(i + 1) % 4], -0.6 + i * 0.4, 0.97, 0, { r: 0.04 });
  }
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export function cone(x: number, z: number, parent: THREE.Object3D) {
  const c = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 12), mat('#ff7a1a', 0.6));
  c.position.set(x, 0.21, z);
  c.castShadow = true;
  parent.add(c);
}

export function plant(parent: THREE.Object3D, x: number, y: number, z: number, s = 1) {
  const g = new THREE.Group();
  cyl(g, 0.28, 0.2, 0.4, '#d9d4cb', 0, 0.2, 0);
  const lm = mat('#2f9a47', 0.8);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), lm);
    leaf.scale.set(0.5, 1.7, 0.2);
    leaf.position.set(Math.cos(a) * 0.12, 0.8, Math.sin(a) * 0.12);
    leaf.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    leaf.castShadow = true;
    g.add(leaf);
  }
  g.scale.setScalar(s);
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export function clipboard() {
  const g = new THREE.Group();
  box(g, 0.24, 0.32, 0.02, '#8a5a2b', 0, 0, 0, { r: 0.01 });
  box(g, 0.2, 0.28, 0.005, '#ffffff', 0, 0, 0.012, { cast: false });
  box(g, 0.08, 0.03, 0.03, '#999', 0, 0.16, 0.01, { cast: false });
  g.rotation.set(0.2, 0, 0);
  return g;
}

export function notebook(color = '#1f9bff') {
  const g = new THREE.Group();
  box(g, 0.2, 0.28, 0.025, color, 0, 0, 0, { r: 0.01 });
  box(g, 0.18, 0.26, 0.005, '#fff', 0, 0, 0.014, { cast: false });
  g.rotation.set(0.3, 0, 0);
  return g;
}

export function certificate(w = 0.56, h = 0.4) {
  const g = new THREE.Group();
  const s = sign(
    w,
    h,
    (c, pw, ph) => {
      c.fillStyle = '#fbf6e6';
      c.fillRect(0, 0, pw, ph);
      c.strokeStyle = '#c9a24a';
      c.lineWidth = 8;
      c.strokeRect(10, 10, pw - 20, ph - 20);
      c.strokeStyle = '#1a3d7c';
      c.lineWidth = 2;
      c.strokeRect(22, 22, pw - 44, ph - 44);
      c.fillStyle = '#1a3d7c';
      c.textAlign = 'center';
      c.font = `900 ${ph * 0.2}px Georgia, serif`;
      c.fillText('NSNIS', pw / 2, ph * 0.36);
      c.font = `600 ${ph * 0.085}px Georgia, serif`;
      c.fillText('SWIMMING COACHING', pw / 2, ph * 0.5);
      c.fillText('QUALIFICATION', pw / 2, ph * 0.6);
      c.strokeStyle = '#1a3d7c';
      c.beginPath();
      c.moveTo(pw * 0.25, ph * 0.78);
      c.lineTo(pw * 0.75, ph * 0.78);
      c.stroke();
      c.fillStyle = '#c9a24a';
      c.beginPath();
      c.arc(pw * 0.84, ph * 0.76, ph * 0.07, 0, 7);
      c.fill();
    },
    260,
  );
  g.add(s);
  return g;
}

/* ---- Aqua Slash branding ---- */
export function aquaBanner() {
  const g = new THREE.Group();
  const w = 1.1;
  const h = 3.0;
  const s = sign(
    w,
    h,
    (c, pw, ph) => {
      const gr = c.createLinearGradient(0, 0, 0, ph);
      gr.addColorStop(0, '#16213a');
      gr.addColorStop(1, '#0c1322');
      c.fillStyle = gr;
      c.fillRect(0, 0, pw, ph);
      c.strokeStyle = 'rgba(255,255,255,0.18)';
      c.lineWidth = 2;
      const labels = [['SWIM', 'COACHING'], ['WATER', 'SAFETY'], ['COMMUNITY', 'PROGRAMS']];
      labels.forEach((lb, i) => {
        const y0 = (ph / 3) * i;
        if (i) {
          c.beginPath();
          c.moveTo(10, y0);
          c.lineTo(pw - 10, y0);
          c.stroke();
        }
        const cx = pw / 2;
        const cy = y0 + ph / 3 * 0.34;
        c.strokeStyle = '#9fb6d6';
        c.fillStyle = '#9fb6d6';
        c.lineWidth = 6;
        if (i === 0) drawLogo(c, cx, cy + 14, pw * 0.55, '#bcd0ea', '#8fb2de');
        if (i === 1) {
          c.beginPath();
          c.arc(cx, cy, pw * 0.17, 0, 7);
          c.stroke();
          c.beginPath();
          c.arc(cx, cy, pw * 0.08, 0, 7);
          c.stroke();
        }
        if (i === 2) {
          for (const dx of [-0.2, 0, 0.2]) {
            c.beginPath();
            c.arc(cx + dx * pw, cy - 10, pw * 0.05, 0, 7);
            c.fill();
            c.beginPath();
            c.arc(cx + dx * pw, cy + pw * 0.1, pw * 0.09, Math.PI, 0);
            c.fill();
          }
        }
        c.fillStyle = '#ffffff';
        c.textAlign = 'center';
        c.font = `900 ${pw * 0.14}px "Arial Black", Arial, sans-serif`;
        c.fillText(lb[0], cx, y0 + ph * 0.23);
        c.fillText(lb[1], cx, y0 + ph * 0.23 + pw * 0.15);
        c.strokeStyle = 'rgba(255,255,255,0.18)';
        c.lineWidth = 2;
      });
    },
    230,
  );
  s.position.y = 1.9;
  g.add(s);
  box(g, 0.06, 4.2, 0.06, '#252b36', -0.6, 2.1, 0);
  box(g, 0.06, 4.2, 0.06, '#252b36', 0.6, 2.1, 0);
  box(g, 1.3, 0.06, 0.06, '#252b36', 0, 3.42, 0);
  return g;
}

export function aquaSignWall(w = 9) {
  const h = w * 0.42;
  const s = sign(
    w,
    h,
    (c, pw, ph) => {
      c.clearRect(0, 0, pw, ph);
      drawLogo(c, pw * 0.5, ph * 0.3, pw * 0.34);
      c.save();
      c.font = `italic 900 ${ph * 0.26}px "Arial Black", Arial, sans-serif`;
      c.textBaseline = 'middle';
      const a = 'AQUA ';
      const b = 'SLASH';
      const wa = c.measureText(a).width;
      const wb = c.measureText(b).width;
      const x0 = pw / 2 - (wa + wb) / 2;
      c.fillStyle = '#ffffff';
      c.fillText(a, x0, ph * 0.64);
      c.fillStyle = '#2aa8ff';
      c.fillText(b, x0 + wa, ph * 0.64);
      c.restore();
      c.fillStyle = '#f2f6fb';
      c.textAlign = 'center';
      c.font = `600 ${ph * 0.085}px "Trebuchet MS", Arial, sans-serif`;
      c.fillText('Cut Through Fear of Water –', pw / 2, ph * 0.86);
      c.fillText('One Drop at a Time.', pw / 2, ph * 0.86 + ph * 0.1);
    },
    120,
    true,
  );
  return s;
}

export function gameTheorySign(w = 14) {
  const h = w * 0.2;
  return sign(
    w,
    h,
    (c, pw, ph) => {
      c.clearRect(0, 0, pw, ph);
      // geometric mark: two overlapping rings
      c.lineWidth = ph * 0.12;
      c.strokeStyle = '#18d1b0';
      c.beginPath();
      c.arc(pw * 0.2, ph * 0.5, ph * 0.3, 0, 7);
      c.stroke();
      c.strokeStyle = '#ff8a2b';
      c.beginPath();
      c.arc(pw * 0.2 + ph * 0.3, ph * 0.5, ph * 0.3, 0, 7);
      c.stroke();
      c.fillStyle = '#ffffff';
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.font = `800 ${ph * 0.62}px "Helvetica Neue", Arial, sans-serif`;
      c.fillText('GAME THEORY', pw * 0.28, ph * 0.52);
    },
    100,
    true,
  );
}

/* ---- splash particles ---- */
export class Splash {
  group = new THREE.Group();
  private parts: { m: THREE.Mesh; v: THREE.Vector3 }[] = [];
  constructor(n = 36, seed = 1, size = 0.05) {
    const R = rng(seed);
    const g = new THREE.SphereGeometry(size, 6, 5);
    const m = new THREE.MeshBasicMaterial({ color: '#e8f8ff', transparent: true, opacity: 0.85, depthWrite: false });
    for (let i = 0; i < n; i++) {
      const mesh = new THREE.Mesh(g, m);
      const a = R() * Math.PI * 2;
      const sp = 0.6 + R() * 1.6;
      this.parts.push({ m: mesh, v: new THREE.Vector3(Math.cos(a) * sp * 0.7, 2.2 + R() * 2.4, Math.sin(a) * sp * 0.7) });
      this.group.add(mesh);
    }
    this.group.visible = false;
  }
  /** age in seconds since the splash started; <0 or >1.4 hides */
  update(age: number) {
    this.group.visible = age >= 0 && age < 1.4;
    if (!this.group.visible) return;
    for (const p of this.parts) {
      p.m.position.set(p.v.x * age, p.v.y * age - 4.9 * age * age, p.v.z * age);
      p.m.scale.setScalar(Math.max(0.01, 1 - age / 1.4));
    }
  }
}

/** ring ripple on the water */
export function ripple(color = '#ffffff') {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1, 40),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }),
  );
  m.rotation.x = -Math.PI / 2;
  m.visible = false;
  m.renderOrder = 11;
  return {
    mesh: m,
    update(age: number) {
      m.visible = age >= 0 && age < 2;
      if (!m.visible) return;
      m.scale.setScalar(0.2 + age * 1.8);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - age / 2);
    },
  };
}
