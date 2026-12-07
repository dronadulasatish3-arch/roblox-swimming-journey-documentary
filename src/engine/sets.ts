import * as THREE from 'three';
import { canvasTex, rng } from './utils';
import { mat } from './character';
import {
  addBlock, addCity, addClouds, addFence, addGround, addLights, addPool, addSky, addTrees, aquaBanner, aquaSignWall, bench, box, cone, cyl,
  flagString, floatRack, gameTheorySign, lifeguardChair, plant, ringBuoy, tileTexture, type Pool,
} from './world';

export type TimeOfDay = 'morning' | 'day' | 'sunset' | 'dusk';
const TOD = {
  morning: { sun: [-25, 16, -30], sunColor: '#ffe0b0', int: 2.7, hemiSky: '#d5e8ff', hemiGround: '#8a7f6a', hemi: 1.0, top: '#4f93e6', hor: '#ffdcbc', glow: '#ffc890', cloud: '#fff4e6' },
  day: { sun: [-20, 45, -15], sunColor: '#fff6e6', int: 3.1, hemiSky: '#cfe6ff', hemiGround: '#9a9078', hemi: 1.15, top: '#2f7de0', hor: '#c4e4ff', glow: '#fff2cc', cloud: '#ffffff' },
  sunset: { sun: [-36, 11, -14], sunColor: '#ffb36b', int: 3.2, hemiSky: '#ffd6a8', hemiGround: '#6b5a6e', hemi: 0.85, top: '#3f6fb8', hor: '#ffb88a', glow: '#ff9a50', cloud: '#ffd9c0' },
  dusk: { sun: [-30, 4, -14], sunColor: '#ff8a5a', int: 1.5, hemiSky: '#8fa0d6', hemiGround: '#40384f', hemi: 0.8, top: '#1c2b5a', hor: '#ff8a6a', glow: '#ff7a50', cloud: '#c89ab0' },
} as const;

export interface OutdoorWorld {
  scene: THREE.Scene;
  pool: Pool;
  sun: THREE.Vector3;
  chair: THREE.Group;
  lights: ReturnType<typeof addLights>;
}

export type OutdoorKind = 'school' | 'club' | 'aqua' | 'community';

export function addAquaFacility(scene: THREE.Scene, pool: Pool, night = false) {
  const fx = pool.maxX + 7.2;
  const g = new THREE.Group();
  scene.add(g);
  box(g, 9, 7.2, 30, '#e7e4dc', fx + 4.5, 3.6, 3);
  box(g, 0.35, 3.5, 30, '#262a31', fx - 0.2, 5.45, 3);
  // lower glazing
  const glass = canvasTex(512, 128, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#0e3552');
    gr.addColorStop(1, '#1c6b94');
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(120,200,255,0.25)';
    for (let i = 0; i < 9; i++) c.fillRect(i * 60 + 10, 12, 30, h - 24);
    c.fillStyle = 'rgba(255,230,160,0.35)';
    c.fillRect(0, h * 0.6, w, h * 0.4);
    c.fillStyle = '#1b1f26';
    for (let i = 0; i <= 8; i++) c.fillRect(i * 64 - 3, 0, 6, h);
  });
  for (const zc of [-5.5, 11.5]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 2.6), new THREE.MeshBasicMaterial({ map: glass, toneMapped: false }));
    m.position.set(fx - 0.02, 1.7, zc);
    m.rotation.y = -Math.PI / 2;
    g.add(m);
  }
  // concrete columns
  for (const zc of [-11, 0.2, 6, 17]) box(g, 0.5, 3.4, 0.55, '#d9d6cd', fx - 0.15, 1.7, zc);
  // canopy
  box(g, 2.6, 0.2, 30, '#1d2026', fx - 1.3, 3.55, 3);
  for (let i = 0; i < 8; i++) {
    const zc = -9 + i * 3.8;
    box(g, 0.3, 0.05, 0.3, new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff2cf').multiplyScalar(2), toneMapped: false }), fx - 1.6, 3.43, zc, { cast: false });
  }
  const spot = new THREE.PointLight('#ffd9a0', night ? 90 : 45, 18, 2);
  spot.position.set(fx - 2, 3, 0);
  g.add(spot);
  const spot2 = spot.clone();
  spot2.position.set(fx - 2, 3, 9);
  g.add(spot2);
  // sign
  const s = aquaSignWall(9.2);
  g.userData.sign = s;
  s.position.set(fx - 0.4, 5.4, 4.6);
  s.rotation.y = -Math.PI / 2;
  g.add(s);
  // floats rack + ring buoy
  const fr = floatRack(fx - 0.6, 0, 7.8, g);
  fr.rotation.y = Math.PI / 2;
  const rbuoy = ringBuoy();
  rbuoy.position.set(fx - 0.2, 1.9, 13.6);
  rbuoy.rotation.y = -Math.PI / 2;
  g.add(rbuoy);
  plant(g, fx - 0.7, 0, 0.8, 1.4);
  plant(g, fx - 0.7, 0, 12.8, 1.2);
  const b1 = bench(2.4, '#2a6fd0');
  b1.position.set(fx - 1.0, 0, 3.6);
  b1.rotation.y = -Math.PI / 2;
  g.add(b1);
  const b2 = bench(2.4, '#2a6fd0');
  b2.position.set(fx - 1.0, 0, 9.8);
  b2.rotation.y = -Math.PI / 2;
  g.add(b2);
  return g;
}

export function outdoorPool(o: { tod: TimeOfDay; kind: OutdoorKind; lanes?: number; l?: number; seed?: number }): OutdoorWorld {
  const scene = new THREE.Scene();
  const p = TOD[o.tod];
  const sun = new THREE.Vector3(...(p.sun as unknown as [number, number, number]));
  addSky(scene, p.top, p.hor, sun, p.glow);
  addClouds(scene, o.seed ?? 3, p.cloud, 12);
  addGround(scene, 'grass');
  const lights = addLights(scene, { sun, sunColor: p.sunColor, sunInt: p.int, hemiSky: p.hemiSky, hemiGround: p.hemiGround, hemiInt: p.hemi, shadow: 24 });
  const pool = addPool(scene, { lanes: o.lanes ?? 4, l: o.l ?? 25, depth: 1.25, sun, padX: 7, padZ: 6, skyRefl: p.hor });
  addTrees(scene, 46, (o.seed ?? 3) + 5, 24, 70, (x, z) => Math.abs(x) < 20 && Math.abs(z) < 24);

  // lifeguard chair & deck furniture (left deck)
  const chair = lifeguardChair();
  chair.position.set(pool.minX - 2.2, 0, 5);
  chair.rotation.y = Math.PI / 2;
  scene.add(chair);
  const bn = bench(2.2, '#2a6fd0');
  bn.position.set(pool.minX - 5.2, 0, -4);
  bn.rotation.y = Math.PI / 2;
  scene.add(bn);
  floatRack(pool.minX - 5.6, 0, 9.5, scene).rotation.y = Math.PI / 2;
  cone(pool.minX - 1.2, -8, scene);
  cone(pool.minX - 1.2, -9.2, scene);

  if (o.kind === 'school') {
    addBlock(scene, 31, 2, 14, 10, 52, '#d9c8a2', 0.25, 4);
    addBlock(scene, 28, -34, 12, 7, 14, '#c9b48c', 0.2, 8);
    addFence(scene, -13.5, -20, -13.5, 20);
    addFence(scene, -13.5, 20, 22, 20);
    addFence(scene, -13.5, -20, 22, -20);
    addHedgeRow(scene, -14.4, 18);
    flagString(scene, [pool.minX - 0.5, 3.4, -9], [pool.maxX + 0.5, 3.4, -9], 14);
    flagString(scene, [pool.minX - 0.5, 3.4, 9], [pool.maxX + 0.5, 3.4, 9], 14);
  } else if (o.kind === 'aqua') {
    addAquaFacility(scene, pool, o.tod === 'dusk');
    const bnr = aquaBanner();
    bnr.position.set(pool.minX - 3.2, 0, -8.5);
    bnr.rotation.y = -Math.PI / 2;
    scene.add(bnr);
    flagString(scene, [pool.minX - 3.2, 3.6, -8.5], [pool.maxX + 4, 3.5, -8.5], 20, ['#2a7fe0', '#ffffff', '#2a7fe0', '#0b1220']);
    addCity(scene, 17, 90, 170, 26, true, (a) => Math.abs(Math.sin(a)) > 0.9 && Math.cos(a) < 0);
  } else if (o.kind === 'community') {
    addBlock(scene, 30, 4, 12, 7, 40, '#cfd6df', 0.2, 12);
    const bnr = aquaBanner();
    bnr.position.set(pool.minX - 3.2, 0, -8.5);
    bnr.rotation.y = -Math.PI / 2;
    scene.add(bnr);
    flagString(scene, [pool.minX - 0.5, 3.4, -9], [pool.maxX + 0.5, 3.4, -9], 14);
    addFence(scene, -13.5, -20, -13.5, 20);
    addCity(scene, 21, 90, 170, 16, true);
  } else {
    addBlock(scene, 30, 2, 12, 8, 46, '#d8d2c6', 0.2, 19);
    flagString(scene, [pool.minX - 0.5, 3.4, -7], [pool.maxX + 0.5, 3.4, -7], 14);
  }
  return { scene, pool, sun, chair, lights };
}

function addHedgeRow(scene: THREE.Scene, x: number, half: number) {
  for (let z = -half; z <= half; z += 3) box(scene, 1.0, 0.9, 3.1, '#2e7d3a', x, 0.4, z, { r: 0.3, rough: 1 });
}

/* ------------------------------------------------------------------ rooms */
function screenTex(kind: 'sheet' | 'cards' | 'calendar' | 'academies') {
  return canvasTex(320, 200, (c, w, h) => {
    const R = rng(9);
    c.fillStyle = '#f5f7fa';
    c.fillRect(0, 0, w, h);
    if (kind === 'sheet') {
      c.fillStyle = '#1e7a46';
      c.fillRect(0, 0, w, 22);
      c.strokeStyle = '#c9d3df';
      c.lineWidth = 1;
      for (let x = 0; x <= w; x += 53) {
        c.beginPath();
        c.moveTo(x, 22);
        c.lineTo(x, h);
        c.stroke();
      }
      for (let y = 22; y <= h; y += 20) {
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(w, y);
        c.stroke();
      }
      c.fillStyle = '#2d3b4f';
      c.font = '12px monospace';
      for (let r = 0; r < 8; r++) for (let k = 0; k < 6; k++) if (R() > 0.2) c.fillText(String(Math.floor(R() * 90000)), k * 53 + 6, 36 + r * 20);
      c.fillStyle = 'rgba(30,122,70,0.25)';
      c.fillRect(106, 82, 53, 20);
    } else if (kind === 'cards' || kind === 'academies') {
      c.fillStyle = '#0f1f3a';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 6; i++) {
        const x = 10 + (i % 3) * 102;
        const y = 12 + Math.floor(i / 3) * 92;
        const gr = c.createLinearGradient(x, y, x, y + 84);
        gr.addColorStop(0, '#2fa8e8');
        gr.addColorStop(1, '#1565b8');
        c.fillStyle = gr;
        c.fillRect(x, y, 94, 50);
        c.fillStyle = '#fff';
        c.globalAlpha = 0.35;
        for (let k = 0; k < 4; k++) c.fillRect(x, y + 10 + k * 11, 94, 2);
        c.globalAlpha = 1;
        c.fillStyle = '#e8eef7';
        c.fillRect(x, y + 52, 94, 30);
        c.fillStyle = '#9aa7b8';
        c.fillRect(x + 6, y + 60, 60, 5);
        c.fillRect(x + 6, y + 70, 40, 5);
      }
    } else {
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#1f6fe0';
      c.fillRect(0, 0, w, 22);
      const cols = ['#2fa8e8', '#34c38f', '#f6c945', '#ff7a3d', '#9b6bff'];
      for (let d = 0; d < 6; d++) {
        c.strokeStyle = '#d6dde8';
        c.strokeRect(d * 53 + 0.5, 22.5, 53, h - 22);
        for (let k = 0; k < 3; k++) {
          if (R() > 0.3) {
            c.fillStyle = cols[Math.floor(R() * cols.length)];
            c.fillRect(d * 53 + 4, 30 + k * 55 + R() * 12, 45, 28);
          }
        }
      }
    }
  });
}

function monitor(parent: THREE.Object3D, x: number, y: number, z: number, tex: THREE.Texture | null, scale = 1) {
  const g = new THREE.Group();
  box(g, 0.64, 0.4, 0.04, '#1b1e24', 0, 0.3, 0, { r: 0.015 });
  if (tex) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.34), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    s.position.set(0, 0.3, 0.022);
    g.add(s);
  }
  cyl(g, 0.025, 0.025, 0.14, '#2a2e36', 0, 0.07, 0, 8);
  box(g, 0.24, 0.02, 0.16, '#2a2e36', 0, 0.01, 0);
  g.scale.setScalar(scale);
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export function laptop(parent: THREE.Object3D, x: number, y: number, z: number, tex: THREE.Texture, yaw = 0) {
  const g = new THREE.Group();
  box(g, 0.38, 0.02, 0.26, '#9aa3b0', 0, 0.01, 0, { r: 0.01 });
  const lid = new THREE.Group();
  box(lid, 0.38, 0.25, 0.012, '#9aa3b0', 0, 0.125, 0, { r: 0.006 });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.21), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  s.position.set(0, 0.125, 0.008);
  lid.add(s);
  lid.position.set(0, 0.02, -0.12);
  lid.rotation.x = -0.28;
  g.add(lid);
  g.rotation.y = yaw;
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

function deskSet(parent: THREE.Object3D, x: number, z: number, tex: THREE.Texture | null, withChair = true) {
  const g = new THREE.Group();
  box(g, 1.5, 0.06, 0.8, '#c9a46e', 0, 0.74, 0, { r: 0.015 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.06, 0.72, 0.06, '#3a414d', sx * 0.68, 0.36, sz * 0.34);
  if (tex) {
    monitor(g, 0, 0.77, -0.15, tex);
    box(g, 0.4, 0.015, 0.14, '#2a2e36', 0, 0.78, 0.18, { r: 0.005 });
  } else {
    box(g, 0.3, 0.012, 0.4, '#ffffff', 0.1, 0.775, 0.05, { cast: false });
    box(g, 0.2, 0.025, 0.28, '#1f9bff', -0.4, 0.79, 0.05, { r: 0.01 });
  }
  if (withChair) {
    box(g, 0.5, 0.06, 0.5, '#2d3340', 0, 0.45, 0.78, { r: 0.02 });
    box(g, 0.5, 0.5, 0.05, '#2d3340', 0, 0.75, 1.02, { r: 0.02 });
    cyl(g, 0.03, 0.03, 0.42, '#555', 0, 0.22, 0.78, 8);
  }
  g.position.set(x, 0, z);
  parent.add(g);
  return g;
}

export interface RoomOpts {
  board: 'ledger' | 'strokes' | 'schedule' | 'levels';
  screen: 'sheet' | 'cards' | 'calendar' | 'none';
  desks: [number, number][];
  night?: boolean;
  pin?: boolean;
}

function boardTex(kind: RoomOpts['board']) {
  return canvasTex(1024, 512, (c, w, h) => {
    c.fillStyle = '#fbfcfd';
    c.fillRect(0, 0, w, h);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (kind === 'ledger') {
      c.strokeStyle = '#2c4c8a';
      c.lineWidth = 4;
      c.strokeRect(60, 50, 900, 400);
      c.lineWidth = 2;
      for (let y = 100; y < 450; y += 50) {
        c.beginPath();
        c.moveTo(60, y);
        c.lineTo(960, y);
        c.stroke();
      }
      for (const x of [360, 560, 760]) {
        c.beginPath();
        c.moveTo(x, 50);
        c.lineTo(x, 450);
        c.stroke();
      }
      c.fillStyle = '#c0392b';
      c.font = '700 34px "Comic Sans MS", cursive';
      for (let i = 0; i < 6; i++) c.fillText(String(1200 + i * 345), 590, 90 + i * 50);
      c.fillStyle = '#2c4c8a';
      for (let i = 0; i < 6; i++) c.fillText(String(500 + i * 120), 780, 90 + i * 50);
    } else if (kind === 'strokes') {
      c.strokeStyle = '#1f6fe0';
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(60, 330);
      c.bezierCurveTo(200, 250, 300, 400, 440, 320);
      c.bezierCurveTo(560, 250, 640, 380, 780, 310);
      c.stroke();
      c.fillStyle = '#1f6fe0';
      c.beginPath();
      c.arc(860, 300, 26, 0, 7);
      c.fill();
      c.strokeStyle = '#e0553a';
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(470, 300);
      c.quadraticCurveTo(560, 120, 700, 220);
      c.stroke();
      c.beginPath();
      c.moveTo(680, 190);
      c.lineTo(704, 222);
      c.lineTo(664, 224);
      c.stroke();
      c.fillStyle = '#233';
      c.font = '700 54px "Comic Sans MS", cursive';
      c.fillText('KICK', 120, 140);
      c.fillText('PULL', 400, 100);
      c.fillText('BREATHE', 640, 100);
      c.fillText('GLIDE', 140, 440);
    } else if (kind === 'schedule') {
      c.strokeStyle = '#98a4b6';
      c.lineWidth = 3;
      for (let i = 0; i <= 5; i++) {
        c.beginPath();
        c.moveTo(40 + i * 188, 40);
        c.lineTo(40 + i * 188, 480);
        c.stroke();
      }
      for (let j = 0; j <= 4; j++) {
        c.beginPath();
        c.moveTo(40, 40 + j * 110);
        c.lineTo(980, 40 + j * 110);
        c.stroke();
      }
      const cols = ['#ffd23f', '#6fd3ff', '#ff9ec4', '#a8e6a1', '#ffb36b'];
      const R = rng(4);
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 4; j++)
          if (R() > 0.2) {
            c.fillStyle = cols[Math.floor(R() * cols.length)];
            c.fillRect(54 + i * 188, 54 + j * 110, 160, 80);
            c.fillStyle = 'rgba(0,0,0,0.35)';
            c.fillRect(66 + i * 188, 70 + j * 110, 100, 8);
            c.fillRect(66 + i * 188, 92 + j * 110, 70, 8);
          }
    } else {
      // levels – generic progression pyramid
      const labels = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'SQUAD'];
      labels.forEach((t, i) => {
        c.fillStyle = ['#8fd3ff', '#4fb3f0', '#2a86d8', '#1c5cb0'][i];
        c.fillRect(60 + i * 40, 400 - i * 100, 880 - i * 80, 80);
        c.fillStyle = '#fff';
        c.font = '800 44px Arial, sans-serif';
        c.textAlign = 'center';
        c.fillText(t, 500, 456 - i * 100);
      });
      c.strokeStyle = '#e0553a';
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(80, 90);
      c.lineTo(900, 60);
      c.stroke();
      c.beginPath();
      c.moveTo(870, 30);
      c.lineTo(906, 60);
      c.lineTo(870, 90);
      c.stroke();
    }
  });
}

function pinTex() {
  return canvasTex(768, 384, (c, w, h) => {
    c.fillStyle = '#b98b55';
    c.fillRect(0, 0, w, h);
    const R = rng(21);
    for (let i = 0; i < 700; i++) {
      c.fillStyle = `rgba(80,50,20,${R() * 0.15})`;
      c.fillRect(R() * w, R() * h, 3, 3);
    }
    const pts: [number, number][] = [];
    const cols = ['#fff8d6', '#cfeeff', '#ffe0ec', '#e2ffd8'];
    for (let i = 0; i < 9; i++) {
      const x = 50 + (i % 3) * 240 + R() * 30;
      const y = 40 + Math.floor(i / 3) * 110 + R() * 20;
      pts.push([x + 70, y + 8]);
      c.save();
      c.translate(x, y);
      c.rotate((R() - 0.5) * 0.12);
      c.fillStyle = 'rgba(0,0,0,0.2)';
      c.fillRect(5, 5, 150, 90);
      c.fillStyle = cols[i % 4];
      c.fillRect(0, 0, 150, 90);
      c.fillStyle = 'rgba(40,40,60,0.55)';
      for (let k = 0; k < 4; k++) c.fillRect(12, 22 + k * 16, 90 + R() * 40, 4);
      c.restore();
    }
    c.strokeStyle = '#c0392b';
    c.lineWidth = 3;
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    c.stroke();
    c.fillStyle = '#c0392b';
    for (const p of pts) {
      c.beginPath();
      c.arc(p[0], p[1], 6, 0, 7);
      c.fill();
    }
  });
}

function cityNight() {
  return canvasTex(1024, 256, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#0b1230');
    gr.addColorStop(1, '#3a2f5e');
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
    const R = rng(77);
    for (let i = 0; i < 40; i++) {
      const bw = 30 + R() * 60;
      const bh = 60 + R() * 150;
      const x = R() * w;
      c.fillStyle = '#10142b';
      c.fillRect(x, h - bh, bw, bh);
      for (let k = 0; k < bw * bh / 160; k++) {
        c.fillStyle = R() > 0.5 ? '#ffd88a' : '#7fb4ff';
        c.fillRect(x + 4 + R() * (bw - 8), h - bh + 6 + R() * (bh - 12), 3, 4);
      }
    }
  });
}

export interface Room {
  scene: THREE.Scene;
  desks: THREE.Group[];
  /** hero seat anchor for desk i (world coordinates, character faces −z) */
  seat: (i: number) => THREE.Vector3;
}

export function makeRoom(o: RoomOpts): Room {
  const scene = new THREE.Scene();
  const night = !!o.night;
  scene.background = new THREE.Color(night ? '#0d1226' : '#bfe0ff');
  scene.add(new THREE.HemisphereLight(night ? '#9bb0e8' : '#ffffff', night ? '#3a3350' : '#8a8f9a', night ? 0.75 : 1.0));
  // floor / walls / ceiling
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), new THREE.MeshStandardMaterial({ map: tileTexture('#aab3c0', '#8d96a4', 10, 7.5, 0.06), roughness: 0.55 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const wall = mat(night ? '#c8cfdc' : '#eef1f6', 0.9);
  box(scene, 16, 3.8, 0.2, wall, 0, 1.9, -6.1);
  box(scene, 0.2, 3.8, 12, wall, 8.1, 1.9, 0);
  box(scene, 0.2, 3.8, 12, wall, -8.1, 1.9, 0);
  box(scene, 16, 3.8, 0.2, wall, 0, 1.9, 6.1);
  box(scene, 16, 0.2, 12, '#f7f7f7', 0, 3.85, 0, { cast: false });
  box(scene, 16, 0.5, 0.05, night ? '#2a4a7a' : '#1f9bff', 0, 0.25, -5.98, { cast: false });
  // ceiling light panels
  for (const [x, z] of [[-4, -3], [0, -3], [4, -3], [-4, 2], [0, 2], [4, 2]]) {
    box(scene, 1.6, 0.04, 0.5, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(1.6), toneMapped: false }), x, 3.74, z, { cast: false });
  }
  const pl = (x: number, z: number, i: number) => {
    const p = new THREE.PointLight(night ? '#ffd9a8' : '#fff5e6', i, 20, 2);
    p.position.set(x, 3.3, z);
    p.castShadow = false;
    scene.add(p);
  };
  pl(-4, -2, night ? 22 : 40);
  pl(4, -2, night ? 22 : 40);
  pl(0, 3, night ? 22 : 40);
  if (!night) {
    const sun = new THREE.DirectionalLight('#fff0d6', 1.4);
    sun.position.set(-12, 8, 4);
    sun.target.position.set(0, 0, 0);
    scene.add(sun, sun.target);
  }
  // window on left wall
  const winT = night
    ? cityNight()
    : canvasTex(512, 128, (c, w, h) => {
        const g = c.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#7fc0ff');
        g.addColorStop(1, '#eaf6ff');
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#b5c4d6';
        const R = rng(3);
        for (let i = 0; i < 14; i++) c.fillRect(R() * w, h - 20 - R() * 50, 30 + R() * 30, 80);
      });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.1), new THREE.MeshBasicMaterial({ map: winT, toneMapped: false }));
  win.position.set(-7.98, 2.1, -0.5);
  win.rotation.y = Math.PI / 2;
  scene.add(win);
  for (let i = 0; i <= 6; i++) box(scene, 0.12, 2.2, 0.08, '#2a2f38', -7.95, 2.1, -5 + i * 1.5, { cast: false });
  box(scene, 0.12, 0.08, 9.1, '#2a2f38', -7.95, 3.2, -0.5, { cast: false });
  box(scene, 0.12, 0.08, 9.1, '#2a2f38', -7.95, 1.0, -0.5, { cast: false });
  // whiteboard
  const bt = boardTex(o.board);
  const wb = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshBasicMaterial({ map: bt, toneMapped: false }));
  wb.position.set(0, 2.0, -5.97);
  scene.add(wb);
  box(scene, 6.2, 3.2, 0.05, '#cfd5dd', 0, 2.0, -5.99, { cast: false });
  // pin board
  if (o.pin) {
    const pn = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.3), new THREE.MeshBasicMaterial({ map: pinTex(), toneMapped: false }));
    pn.position.set(7.97, 2.0, -1.5);
    pn.rotation.y = -Math.PI / 2;
    scene.add(pn);
    box(scene, 0.06, 2.45, 4.75, '#5a3d22', 7.96, 2.0, -1.5, { cast: false });
  }
  plant(scene, 7.2, 0, 5.2, 1.6);
  plant(scene, -7.2, 0, -5.2, 1.5);
  const tex = o.screen === 'none' ? null : screenTex(o.screen);
  const desks = o.desks.map(([x, z]) => deskSet(scene, x, z, tex));
  return { scene, desks, seat: (i) => new THREE.Vector3(o.desks[i][0], 0, o.desks[i][1] + 0.78) };
}

/* ------------------------------------------------------------------ Game Theory inspired academy */
export interface Academy {
  scene: THREE.Scene;
  pool: Pool;
  whiteboard: THREE.Object3D;
}

function courtTex() {
  return canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = '#c98a4b';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(120,70,30,0.35)';
    for (let x = 0; x < w; x += 16) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, h);
      c.stroke();
    }
    c.strokeStyle = '#ffffff';
    c.lineWidth = 5;
    c.strokeRect(14, 14, w - 28, h - 28);
    c.beginPath();
    c.moveTo(w / 2, 14);
    c.lineTo(w / 2, h - 14);
    c.stroke();
    c.beginPath();
    c.arc(w / 2, h / 2, 36, 0, 7);
    c.stroke();
    c.fillStyle = 'rgba(24,209,176,0.55)';
    c.fillRect(14, h / 2 - 50, 90, 100);
    c.fillRect(w - 104, h / 2 - 50, 90, 100);
    c.strokeRect(14, h / 2 - 50, 90, 100);
    c.strokeRect(w - 104, h / 2 - 50, 90, 100);
  });
}

export function makeAcademyInterior(): Academy {
  const scene = new THREE.Scene();
  const sun = new THREE.Vector3(-30, 36, -12);
  addSky(scene, '#4a8fe0', '#cfe6ff', sun, '#fff2cc');
  scene.fog = null;
  scene.add(new THREE.HemisphereLight('#e6f1ff', '#9aa0a8', 1.25));
  const dl = new THREE.DirectionalLight('#fff4de', 1.4);
  dl.position.set(-26, 30, -10);
  dl.target.position.set(0, 0, 0);
  dl.castShadow = true;
  dl.shadow.mapSize.set(2048, 2048);
  Object.assign(dl.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 100 });
  dl.shadow.bias = -0.0005;
  dl.shadow.normalBias = 0.03;
  scene.add(dl, dl.target);

  const pool = addPool(scene, { lanes: 6, laneW: 2.4, l: 25, depth: 1.6, padX: 11, padZ: 10, sun, skyRefl: '#cfe6ff', deck: '#dfe3e8', grout: '#c3c9d0' });
  // hall shell
  const W = 60;
  const D = 44;
  const H = 11;
  const wallM = mat('#e9ecf0', 0.9);
  box(scene, W * 2, H, 0.4, wallM, 0, H / 2, D / 2 + 0.2, { cast: false });
  box(scene, W * 2, H, 0.4, wallM, 0, H / 2, -D / 2 - 0.2, { cast: false });
  box(scene, 0.4, H, D, wallM, -W - 0.2, H / 2, 0, { cast: false });
  box(scene, 0.4, H, D, wallM, W + 0.2, H / 2, 0, { cast: false });
  box(scene, W * 2, 0.3, D, '#f3f4f6', 0, H + 0.15, 0, { cast: false });
  // accent wall band in academy colours
  box(scene, W * 2, 0.7, 0.1, '#18d1b0', 0, 2.2, D / 2 - 0.05, { cast: false });
  box(scene, W * 2, 0.2, 0.1, '#ff8a2b', 0, 1.6, D / 2 - 0.05, { cast: false });
  box(scene, W * 2, 0.7, 0.1, '#18d1b0', 0, 2.2, -D / 2 + 0.05, { cast: false });
  box(scene, W * 2, 0.2, 0.1, '#ff8a2b', 0, 1.6, -D / 2 + 0.05, { cast: false });
  // clerestory windows (bright sky)
  const skyWin = new THREE.MeshBasicMaterial({ color: new THREE.Color('#dff1ff').multiplyScalar(1.15), toneMapped: false });
  for (let i = 0; i < 12; i++) {
    const x = -52 + i * 9.5;
    box(scene, 8, 3.2, 0.1, skyWin, x, 7.6, D / 2 - 0.1, { cast: false });
    box(scene, 8, 3.2, 0.1, skyWin, x, 7.6, -D / 2 + 0.1, { cast: false });
  }
  // ceiling lights + trusses
  const lampM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(1.8), toneMapped: false });
  for (let x = -54; x <= 54; x += 9) for (const z of [-14, -4.5, 4.5, 14]) box(scene, 4, 0.06, 0.6, lampM, x, H - 0.05, z, { cast: false });
  for (let x = -54; x <= 54; x += 9) box(scene, 0.3, 0.4, D, '#aeb4bd', x, H - 0.5, 0, { cast: false });
  // glass partitions
  const glassM = new THREE.MeshStandardMaterial({ color: '#bfe3f5', transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.2, depthWrite: false });
  for (const s of [-1, 1]) {
    const gx = s * 24.2;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 5, D - 6), glassM);
    m.position.set(gx, 2.5, 0);
    m.renderOrder = 12;
    scene.add(m);
    box(scene, 0.2, 0.15, D - 6, '#20262e', gx, 5, 0, { cast: false });
    for (let z = -D / 2 + 3; z <= D / 2 - 3; z += 4) box(scene, 0.16, 5, 0.12, '#20262e', gx, 2.5, z, { cast: false });
  }
  // basketball court (left)
  const court = new THREE.Mesh(new THREE.PlaneGeometry(36, 18), new THREE.MeshStandardMaterial({ map: courtTex(), roughness: 0.45 }));
  court.rotation.x = -Math.PI / 2;
  court.position.set(-42, 0.02, 0);
  court.receiveShadow = true;
  scene.add(court);
  const floorL = new THREE.Mesh(new THREE.PlaneGeometry(36, D), mat('#b57a42', 0.5));
  floorL.rotation.x = -Math.PI / 2;
  floorL.position.set(-42, 0.01, 0);
  floorL.receiveShadow = true;
  scene.add(floorL);
  for (const s of [-1, 1]) {
    const gx = -42 + s * 17.2;
    cyl(scene, 0.07, 0.07, 3.6, '#2a2f38', gx + s * 1.0, 1.8, 0, 8);
    box(scene, 0.06, 1.1, 1.8, '#f2f6fa', gx, 3.4, 0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.02, 6, 16), mat('#ff6a2a'));
    rim.rotation.x = Math.PI / 2;
    rim.position.set(gx - s * 0.3, 3.1, 0);
    scene.add(rim);
  }
  // gym floor + equipment (right)
  const floorR = new THREE.Mesh(new THREE.PlaneGeometry(36, D), mat('#2b3038', 0.9));
  floorR.rotation.x = -Math.PI / 2;
  floorR.position.set(42, 0.01, 0);
  floorR.receiveShadow = true;
  scene.add(floorR);
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group();
    box(g, 0.8, 0.18, 1.7, '#1c2026', 0, 0.12, 0);
    box(g, 0.7, 0.04, 1.4, '#50565f', 0, 0.22, 0);
    box(g, 0.06, 1.0, 0.06, '#c3c8d0', -0.36, 0.7, 0.75);
    box(g, 0.06, 1.0, 0.06, '#c3c8d0', 0.36, 0.7, 0.75);
    box(g, 0.7, 0.4, 0.08, '#10151b', 0, 1.25, 0.8, { r: 0.02 });
    g.position.set(30 + i * 1.8, 0, -10);
    scene.add(g);
  }
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group();
    box(g, 2.4, 0.08, 0.7, '#2a2f38', 0, 1.3, 0);
    for (const sx of [-1, 1]) box(g, 0.08, 2.4, 0.08, '#2a2f38', sx * 1.2, 1.2, 0);
    for (const sx of [-1, 1]) cyl(g, 0.3, 0.3, 0.06, '#ff8a2b', sx * 0.9, 1.45, 0, 16).rotation.z = Math.PI / 2;
    box(g, 2.2, 0.05, 0.05, '#c3c8d0', 0, 1.7, 0);
    g.position.set(32 + i * 5, 0, 8);
    scene.add(g);
  }
  for (let i = 0; i < 5; i++) box(scene, 1.8, 0.06, 0.8, ['#18d1b0', '#ff8a2b', '#2a7fe0'][i % 3], 29 + i * 2, 0.06, 14, { r: 0.02 });
  // pool-hall furniture
  const chair = lifeguardChair();
  chair.position.set(pool.minX - 3.5, 0, -8);
  chair.rotation.y = Math.PI / 2;
  scene.add(chair);
  for (let i = 0; i < 3; i++) {
    const b = bench(2.6, '#20262e');
    b.position.set(pool.maxX + 6, 0, -8 + i * 8);
    b.rotation.y = -Math.PI / 2;
    scene.add(b);
  }
  for (let i = 0; i < 4; i++) floatRack(pool.minX - 6, 0, -2 + i * 2.2, scene).rotation.y = Math.PI / 2;
  // academy signage on the end wall
  const gt = gameTheorySign(14);
  gt.position.set(0, 7.2, D / 2 - 0.2);
  gt.rotation.y = Math.PI;
  scene.add(gt);
  const gt2 = gameTheorySign(10);
  gt2.position.set(0, 7.6, -D / 2 + 0.2);
  scene.add(gt2);
  // plan board by the pool
  const wbT = boardTex('levels');
  const wb = new THREE.Group();
  const wm = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshBasicMaterial({ map: wbT, toneMapped: false }));
  wm.position.z = 0.05;
  wb.add(wm);
  box(wb, 2.7, 1.4, 0.06, '#c9ced6', 0, 0, 0);
  box(wb, 0.06, 1.0, 0.06, '#2a2f38', -1.2, -1.1, 0);
  box(wb, 0.06, 1.0, 0.06, '#2a2f38', 1.2, -1.1, 0);
  wb.position.set(pool.maxX + 4.2, 2.0, 7);
  wb.rotation.y = -Math.PI / 2 - 0.4;
  scene.add(wb);
  plant(scene, pool.minX - 9, 0, 12, 1.6);
  plant(scene, pool.maxX + 9, 0, 12, 1.6);
  return { scene, pool, whiteboard: wb };
}

export interface AcademyExt {
  scene: THREE.Scene;
  doorX: number;
  frontZ: number;
}

export function makeAcademyExterior(): AcademyExt {
  const scene = new THREE.Scene();
  const p = TOD.morning;
  const sun = new THREE.Vector3(-30, 24, -40);
  addSky(scene, '#3f87e0', '#d6ecff', sun, '#fff0c8');
  addClouds(scene, 8, '#ffffff', 10);
  addGround(scene, 'plaza', -0.02);
  addLights(scene, { sun, sunColor: '#fff0d4', sunInt: 3.0, hemiSky: p.hemiSky, hemiGround: '#a09a8e', hemiInt: 1.1, shadow: 34, center: [0, 0, 6] });
  const frontZ = 10;
  // main volume
  box(scene, 52, 12, 18, '#2a3039', 0, 6, frontZ + 9);
  // glass curtain wall
  const glass = canvasTex(512, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#8cc7ee');
    g.addColorStop(0.6, '#4a97c8');
    g.addColorStop(1, '#ffdca0');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.18)';
    c.beginPath();
    c.moveTo(0, h);
    c.lineTo(w * 0.45, 0);
    c.lineTo(w * 0.6, 0);
    c.lineTo(w * 0.15, h);
    c.fill();
    c.fillStyle = '#1a1f27';
    for (let i = 0; i <= 8; i++) c.fillRect(i * 64 - 2, 0, 4, h);
    c.fillRect(0, h / 2 - 2, w, 4);
  });
  const gw = new THREE.Mesh(new THREE.PlaneGeometry(46, 6.4), new THREE.MeshBasicMaterial({ map: glass, toneMapped: false }));
  gw.position.set(0, 3.5, frontZ - 0.05);
  gw.rotation.y = Math.PI;
  scene.add(gw);
  // upper band + sign
  box(scene, 52, 4.2, 0.5, '#1a1f27', 0, 9.9, frontZ - 0.2);
  const gt = gameTheorySign(22);
  gt.position.set(0, 9.9, frontZ - 0.48);
  gt.rotation.y = Math.PI;
  scene.add(gt);
  // canopy and columns
  box(scene, 14, 0.4, 5, '#e7e9ee', 0, 4.4, frontZ - 2.4);
  for (const x of [-6.5, 6.5]) box(scene, 0.5, 4.4, 0.5, '#e7e9ee', x, 2.2, frontZ - 4.5);
  for (const x of [-18, -10, 10, 18]) box(scene, 0.6, 7, 0.6, '#d9dce2', x, 3.5, frontZ - 0.5);
  // doors
  const doorM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#b5e3ff').multiplyScalar(1.1), transparent: true, opacity: 0.8, toneMapped: false });
  for (const x of [-1.6, 0, 1.6]) {
    const d = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 3.2), doorM);
    d.position.set(x, 1.7, frontZ - 0.3);
    d.rotation.y = Math.PI;
    scene.add(d);
  }
  // planters with trees & flags
  for (const x of [-12, -4.5, 4.5, 12]) {
    box(scene, 2.2, 0.7, 2.2, '#c9ccd3', x, 0.35, frontZ - 5, { r: 0.06 });
    const lm = mat('#3a9a45', 0.9);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 10), lm);
    crown.position.set(x, 2.9, frontZ - 5);
    crown.castShadow = true;
    scene.add(crown);
    cyl(scene, 0.12, 0.16, 1.9, '#6b4a2f', x, 1.5, frontZ - 5);
  }
  for (const x of [-9, 9]) {
    cyl(scene, 0.06, 0.06, 7, '#2a2f38', x, 3.5, frontZ - 8, 8);
    box(scene, 1.1, 2.2, 0.03, '#18d1b0', x + 0.6, 6, frontZ - 8);
  }
  addTrees(scene, 36, 31, 50, 110, (x, z) => Math.abs(x) < 40 && z > -12 && z < 30);
  addCity(scene, 5, 110, 190, 20, true);
  return { scene, doorX: 0, frontZ };
}
