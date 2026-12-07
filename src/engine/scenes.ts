import * as THREE from 'three';
import { Char, makeHero, makeKid, makeStaff, ghostify } from './character';
import { FX, Shot, clamp, follow, lerp, move, orbit, seg, sm } from './utils';
import { addAquaFacility, laptop, makeAcademyExterior, makeAcademyInterior, makeRoom, outdoorPool } from './sets';
import { certificate, clipboard, notebook, Pool, Splash, ripple } from './world';
import type { MusicSpec } from './audio';

export interface Caption {
  from: number;
  to: number;
  kind: 'title' | 'chapter' | 'lower' | 'quote' | 'brand';
  text?: string;
  sub?: string;
}

export interface SceneDef {
  id: number;
  title: string;
  chapter: string;
  date: string;
  summary: string;
  duration: number;
  captions: Caption[];
  music: MusicSpec;
  grade: string;
  build: () => Shot[];
}

/* ------------------------------------------------------------------ helpers */
const wst = (s = 1) => -0.07 - 0.9 * s;
const v3 = new THREE.Vector3();
const flat = (c: Char) => () => v3.set(c.root.position.x, 0, c.root.position.z);
const add = (w: THREE.Scene, ...cs: Char[]) => cs.forEach((c) => w.add(c.root));
const toward = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
const frac = (x: number) => x - Math.floor(x);

function lap(c: Char, t: number, x: number, speed: number, phase: number, z0: number, z1: number, waterY: number) {
  const L = z1 - z0;
  const s = ((((t * speed + phase) % (2 * L)) + 2 * L) % (2 * L));
  const fwd = s < L;
  c.swim(t + phase * 3, waterY, 0.8);
  c.root.position.x = x;
  c.root.position.z = fwd ? z0 + s : z1 - (s - L);
  c.root.rotation.y = fwd ? 0 : Math.PI;
}

function seat(c: Char, x: number, z: number, yaw: number, top = 0.48) {
  c.root.position.set(x, top - 0.62 * c.sc, z);
  c.root.rotation.y = yaw;
}

const kidColors = ['#ff7a1a', '#2a7fe0', '#ffd23f', '#34c38f', '#ff5d8f'];

/** a swim class in one lane: coach standing in the water, kids kicking towards him */
function classLane(world: THREE.Scene, pool: Pool, lane: number, seed: number, o: { shirt?: string; logo?: boolean; kids?: number } = {}) {
  const x = pool.laneX(lane);
  const coach = makeStaff(seed + 30, { shirt: o.shirt ?? '#0e1013', logo: o.logo ?? true, whistle: true, pants: 'shorts' });
  const n = o.kids ?? 2;
  const kids: Char[] = [];
  for (let i = 0; i < n; i++) {
    const k = makeKid(seed * 7 + i, { swim: true });
    k.addBoard(kidColors[(seed + i) % kidColors.length]);
    kids.push(k);
  }
  add(world, coach, ...kids);
  const zc = pool.minZ + 14;
  return (t: number) => {
    if (Math.sin(t * 0.8 + seed) > 0.55) coach.wave(t);
    else coach.idle(t, seed);
    coach.at(x + 0.55, wst(coach.sc), zc, Math.PI);
    kids.forEach((k, i) => {
      const f = frac(t / 7 + i / n + seed * 0.13);
      k.kick(t * 1.0 + i, pool.waterY);
      k.root.position.x = x + (i % 2 ? -0.38 : 0.2);
      k.root.position.z = pool.minZ + 3 + f * 8.6;
      k.root.rotation.y = 0;
    });
  };
}

/* ================================================================== SCENE 1 */
function build1(): Shot[] {
  const W = outdoorPool({ tod: 'morning', kind: 'school', seed: 3 });
  const sc = W.scene;
  const pool = W.pool;
  const stud = makeHero('student');
  const sw = makeHero('swim');
  sw.addBoard('#ff7a1a');
  const coach = makeStaff(1, { shirt: '#d83a3a', whistle: true });
  const kid = makeKid(2, { swim: true });
  add(sc, stud, sw, coach, kid);
  const splash = new Splash(44, 3);
  const rip = ripple();
  sc.add(splash.group, rip.mesh);
  const ambient = (t: number) => {
    lap(kid, t, pool.laneX(3), 1.2, 3, -10.5, 10.5, pool.waterY);
  };
  const vis = (s: boolean) => {
    stud.root.visible = s;
    sw.root.visible = !s;
  };
  return [
    {
      dur: 6,
      world: sc,
      fadeIn: 1.4,
      cam: move([-17, 9.5, -27], [-4, 0.6, -4], [-11, 2.3, -17.5], [-7.8, 1.2, -8], 44, 38),
      act: (u, t) => {
        vis(true);
        ambient(t);
        coach.point(t, 0.2).at(-5.8, 0, -9.5, Math.PI / 2);
        coach.idle(t, 2);
        stud.walk(t, 1.7);
        stud.at(-8.6, 0, lerp(-17.5, -6.5, u), 0);
      },
    },
    {
      dur: 5,
      world: sc,
      cam: orbit([-5.2, 0, -3], 4.6, 3.2, 1.5, 1.4, Math.PI, Math.PI * 1.45, 1.25, 38),
      act: (u, t) => {
        vis(true);
        ambient(t);
        coach.idle(t, 2).at(-5.8, 0, -9.5, Math.PI / 2);
        stud.idle(t);
        stud.head.rotation.x = 0.2 + Math.sin(t * 0.8) * 0.04;
        stud.head.rotation.y = -0.2 * sm(seg(u, 0.2, 0.6));
        stud.at(-5.2, 0, -3, Math.PI / 2);
      },
    },
    {
      dur: 5,
      world: sc,
      cam: move([-0.6, 0.3, -0.8], [-4.6, 0.9, -3], [-1.8, 0.28, -1.8], [-4.4, 1.0, -3], 40, 34),
      act: (u, t) => {
        vis(false);
        ambient(t);
        coach.idle(t, 2);
        if (t >= 12.2 && t <= 17.0) coach.talk(t, false);
        coach.at(-5.8, 0, -6.5, Math.PI / 2);
        sw.setGoggles('forehead');
        const e = sm(seg(u, 0.18, 0.85));
        const x = lerp(-4.95, -3.5, e);
        const y = -0.97 * sm(seg(e, 0.45, 1));
        if (e > 0 && e < 1) sw.walk(t, 1.2, 0.4);
        else sw.idle(t);
        sw.armL.rotation.z = 0.2 + 1.0 * e * (1 - seg(u, 0.9, 1));
        sw.armR.rotation.z = -0.2 - 1.0 * e * (1 - seg(u, 0.9, 1));
        sw.at(x, y, -3, Math.PI / 2);
        splash.group.position.set(-3.6, pool.waterY, -3);
        splash.update((u - 0.72) * 5);
        rip.mesh.position.set(-3.6, pool.waterY + 0.01, -3);
        rip.update((u - 0.72) * 5);
      },
    },
    {
      dur: 5,
      world: sc,
      cam: follow(flat(sw), [3.4, 1.0, -2.6], [2.9, 0.9, -1.8], [0, 0.3, 0.3], 36),
      act: (u, t) => {
        vis(false);
        splash.update(-1);
        rip.update(-1);
        ambient(t);
        sw.setGoggles('eyes');
        sw.kick(t, pool.waterY);
        sw.root.position.x = pool.laneX(0);
        sw.root.position.z = lerp(-9, -1, u);
        sw.root.rotation.y = 0;
        coach.point(t, 0.1);
        if (t >= 12.2 && t <= 17.0) coach.talk(t, false);
        coach.at(-5.7, 0, sw.root.position.z - 0.5, Math.PI / 2);
      },
    },
    {
      dur: 5,
      world: sc,
      cam: follow(flat(sw), [1.3, 0.6, 3.8], [0.9, 0.45, 2.7], [0, -0.1, 0], 36),
      act: (u, t) => {
        vis(false);
        ambient(t);
        sw.setGoggles('eyes');
        sw.swim(t, pool.waterY, 0.75);
        sw.root.position.x = pool.laneX(1);
        sw.root.position.z = lerp(-9.5, -3.5, u);
        sw.root.rotation.y = 0;
        coach.idle(t, 2).at(-5.7, 0, -4, Math.PI / 2);
      },
    },
    {
      dur: 4,
      world: sc,
      fadeOut: 1.0,
      cam: move([1.7, 0.72, 6.6], [-1.1, 0.6, 8.0], [0.9, 0.85, 7.2], [-1.1, 0.62, 8.0], 30, 26),
      act: (u, t) => {
        vis(false);
        ambient(t);
        sw.setGoggles('forehead');
        sw.idle(t);
        if (t >= 23.8 && t <= 27.4) sw.talk(t, false);
        const lift = Math.sin(Math.PI * seg(u, 0.2, 0.7));
        sw.armR.rotation.x = -2.6 * lift;
        sw.head.rotation.y = 0;
        sw.at(-1.1, wst(1), 8.0, toward(-1.1, 8.0, 1.7, 6.6));
        coach.idle(t, 2).at(-5.7, 0, 3, Math.PI / 2);
      },
    },
  ];
}

/* ================================================================== SCENE 2 */
function build2(): Shot[] {
  const room = makeRoom({ board: 'ledger', screen: 'sheet', desks: [[-3, -1], [0, -1], [3, -1], [-3, 2.6], [3, 2.6]] });
  const hero = makeHero('casual');
  add(room.scene, hero);
  const mates = [0, 2, 3, 4].map((i) => makeStaff(40 + i, { whistle: false, shirt: ['#ff7a3d', '#34c38f', '#6c8cff', '#f6c945'][i % 4], pants: 'long' }));
  add(room.scene, ...mates);
  const P = outdoorPool({ tod: 'day', kind: 'club', seed: 7 });
  const pool = P.pool;
  const guard = makeHero('lifeguard');
  const nb = notebook();
  guard.hold('L', nb, [0, -0.58, 0.12]);
  const kidA = makeKid(11, { swim: true });
  const kidB = makeKid(12, { swim: true });
  kidB.addBoard('#2a7fe0');
  const kidC = makeKid(13, { swim: true });
  kidC.addBoard('#ffd23f');
  const kidD = makeKid(14, { swim: true });
  const senior = makeStaff(5, { shirt: '#1f6fe0', whistle: true });
  add(P.scene, guard, kidA, kidB, kidC, kidD, senior);
  const swimmers = (t: number) => {
    lap(kidD, t, pool.laneX(3), 1.1, 2, -10.5, 10.5, pool.waterY);
    kidB.kick(t, pool.waterY);
    kidB.root.position.set(pool.laneX(0), kidB.root.position.y, lerp(-10, 6, frac(t / 14)));
    kidB.root.rotation.y = 0;
    kidC.kick(t + 2, pool.waterY);
    kidC.root.position.set(pool.laneX(1), kidC.root.position.y, lerp(-10, 6, frac(t / 15 + 0.4)));
    kidC.root.rotation.y = 0;
  };
  return [
    {
      dur: 7,
      world: room.scene,
      fadeIn: 1.2,
      cam: move([0.9, 1.75, 4.6], [0, 1.0, -1.0], [2.4, 1.38, 0.8], [0, 1.1, -0.4], 40, 34),
      act: (_u, t) => {
        const s1 = room.seat(1);
        hero.type(t);
        seat(hero, s1.x, s1.z, Math.PI);
        [0, 2, 3, 4].forEach((di, i) => {
          const m = mates[i];
          const s = room.seat(di);
          m.type(t + i * 1.7);
          seat(m, s.x, s.z, Math.PI);
        });
      },
    },
    {
      dur: 6,
      world: P.scene,
      cam: move([0.9, 0.85, -0.2], [-2.0, 0.3, -3], [-0.2, 0.7, -1.0], [-2.0, 0.4, -3], 40, 34),
      act: (_u, t) => {
        swimmers(t);
        nb.visible = false;
        senior.idle(t).at(-5.6, 0, -6, Math.PI / 2);
        kidA.floatBack(t, pool.waterY);
        kidA.root.position.x = -2.3;
        kidA.root.position.z = -3;
        kidA.root.rotation.y = 0;
        guard.idle(t);
        guard.armL.rotation.set(-1.2, 0, 0.05);
        guard.armR.rotation.set(-1.2, 0, -0.05);
        guard.head.rotation.x = 0.25;
        guard.at(-1.55, wst(1), -3.0, -Math.PI / 2);
      },
    },
    {
      dur: 6,
      world: P.scene,
      cam: move([-9.3, 1.7, -10.0], [-4.5, 1.1, -6.5], [-8.4, 1.65, -9.3], [-4.3, 1.2, -6.6], 38, 34),
      act: (_u, t) => {
        swimmers(t);
        nb.visible = true;
        kidA.root.position.set(-2.3, 0, 12);
        senior.demoStroke(t, 0.5).at(-5.6, 0, -6, Math.PI / 2);
        guard.idle(t);
        guard.armL.rotation.set(-1.3, 0, 0.2);
        guard.armR.rotation.set(-1.15 + Math.sin(t * 7) * 0.05, 0, -0.15);
        guard.head.rotation.x = 0.28 + Math.sin(t * 1.2) * 0.05;
        guard.at(-5.6, 0, -7.6, Math.PI / 2);
      },
    },
    {
      dur: 7,
      world: P.scene,
      fadeOut: 0.8,
      cam: orbit([-6.7, 0, 5], 6.2, 4.6, 1.5, 2.4, -0.7, 0.15, 2.3, 36),
      act: (u, t) => {
        swimmers(t);
        nb.visible = false;
        kidA.root.position.set(-2.3, 0, 12);
        senior.idle(t).at(-5.6, 0, -6, Math.PI / 2);
        guard.sit(t);
        guard.armL.rotation.set(-0.9, 0, 0.12);
        guard.armR.rotation.set(-0.9, 0, -0.12);
        const whistle = seg(u, 0.74, 0.82) * (1 - seg(u, 0.94, 1));
        guard.armR.rotation.set(-0.9 - 1.7 * whistle, 0, -0.12);
        guard.head.rotation.y = Math.sin(t * 0.8) * 0.6 * (1 - whistle);
        guard.root.position.set(-6.75, 1.635 - 0.62, 5);
        guard.root.rotation.y = Math.PI / 2;
      },
    },
  ];
}

/* ================================================================== SCENE 3 */
function build3(): Shot[] {
  const P = outdoorPool({ tod: 'day', kind: 'club', seed: 9 });
  const pool = P.pool;
  const coach = makeHero('coach');
  const kids = [0, 1, 2, 3].map((i) => makeKid(20 + i, { swim: true }));
  const wk = [0, 1, 2, 3].map((i) => {
    const k = makeKid(30 + i, { swim: true });
    k.addBoard(kidColors[i]);
    return k;
  });
  add(P.scene, coach, ...kids, ...wk);

  const room = makeRoom({ board: 'strokes', screen: 'none', desks: [[-3, -1.5], [0, -1.5], [3, -1.5], [-3, 2], [0, 2], [3, 2]] });
  const hero = makeHero('casual');
  const inst = makeStaff(60, { shirt: '#c0392b', whistle: false, pants: 'long', shirtStyle: 'long' });
  const mates = [0, 1, 2, 3].map((i) => makeStaff(70 + i, { whistle: false, shirt: ['#ff7a3d', '#34c38f', '#6c8cff', '#f6c945'][i], pants: 'long' }));
  add(room.scene, hero, inst, ...mates);

  const S = outdoorPool({ tod: 'sunset', kind: 'club', seed: 4 });
  const heroS = makeHero('coach');
  const cert = certificate();
  heroS.hold('R', cert, [0, -0.6, 0.16]);
  cert.rotation.x = 1.3;
  cert.scale.setScalar(1.05);
  const tinyK = [0, 1, 2].map((i) => makeKid(50 + i, { swim: true }));
  add(S.scene, heroS, ...tinyK);

  return [
    {
      dur: 6,
      world: P.scene,
      fadeIn: 1.2,
      cam: move([-7.5, 1.4, -9.5], [-8.3, 1.1, -3.5], [-6.4, 1.5, -7.2], [-8.3, 1.2, -3.5], 38, 34),
      act: (_u, t) => {
        coach.demoStroke(t, 0.6).at(-7, 0, -3.7, -Math.PI / 2);
        kids.forEach((k, i) => {
          k.demoStroke(t - 0.25 * (i + 1), 0.6);
          k.at(-9.4, 0, -5.6 + i * 1.1, Math.PI / 2);
        });
        wk.forEach((k) => (k.root.position.set(0, 0, 40)));
      },
    },
    {
      dur: 6,
      world: P.scene,
      cam: move([3.6, 1.4, -5.2], [-2.2, 0.3, 0.5], [2.3, 0.9, -2.4], [-2.2, 0.5, 1.0], 40, 35),
      act: (u, t) => {
        kids.forEach((k) => k.root.position.set(0, 0, 40));
        wk.forEach((k, i) => {
          const lane = i % 2;
          const f = frac(t / 8 + i * 0.22);
          k.kick(t + i, pool.waterY);
          k.root.position.x = pool.laneX(lane) + (i > 1 ? 0.5 : -0.3);
          k.root.position.z = lerp(-8 - i * 0.4, 0.8, f);
          k.root.rotation.y = 0;
        });
        if (u > 0.6) coach.cheer(t);
        else {
          coach.idle(t);
          coach.armL.rotation.z = 1.3;
          coach.armR.rotation.z = -1.3;
        }
        coach.at(-2.2, wst(1), 2.8, Math.PI);
      },
    },
    {
      dur: 7,
      world: room.scene,
      cam: move([3.8, 1.9, 5.2], [0, 1.4, -3], [2.5, 1.4, 3.5], [0, 1.2, 2.5], 40, 34),
      act: (_u, t) => {
        const s = room.seat(4);
        hero.type(t);
        hero.head.rotation.x = 0.35;
        seat(hero, s.x, s.z, Math.PI);
        [0, 1, 2, 3].forEach((di, i) => {
          const m = mates[i];
          const ss = room.seat(di);
          m.type(t + i * 1.3);
          seat(m, ss.x, ss.z, Math.PI);
        });
        inst.point(t, 0.05);
        inst.armR.rotation.set(-1.4 + Math.sin(t * 1.5) * 0.12, 0, -0.1);
        inst.at(1.8, 0, -4.4, Math.PI);
      },
    },
    {
      dur: 7,
      world: S.scene,
      fadeOut: 1.2,
      cam: move([0.5, 1.2, -3.0], [6, 1.2, -1], [3.4, 1.4, -1.9], [6.2, 1.3, -1], 36, 30),
      act: (u, t) => {
        heroS.idle(t);
        heroS.armR.rotation.set(-1.3, 0, -0.1);
        heroS.armL.rotation.set(0, 0, 0.1 + 0.2 * Math.sin(t * 2));
        heroS.head.rotation.x = -0.04;
        heroS.at(6.2, 0, -1, -Math.PI / 2 + 0.15 * Math.sin(u * 3));
        tinyK.forEach((k, i) => lap(k, t, S.pool.laneX(i + 1), 1 + i * 0.2, i * 5, -10.5, 10.5, S.pool.waterY));
      },
    },
  ];
}

/* ================================================================== SCENE 4 */
function findSign(scene: THREE.Scene): THREE.Mesh | null {
  let s: THREE.Mesh | null = null;
  scene.traverse((o) => {
    if (o.userData.sign) s = o.userData.sign as THREE.Mesh;
  });
  return s;
}

function build4(): Shot[] {
  const A = outdoorPool({ tod: 'dusk', kind: 'club', seed: 5 });
  const poolA = A.pool;
  const fac = addAquaFacility(A.scene, poolA, true);
  const wire = new THREE.MeshBasicMaterial({ color: '#4cc9ff', wireframe: true, transparent: true, opacity: 0.85, depthWrite: false });
  const bp = fac.clone(true);
  bp.traverse((o) => {
    const l = o as THREE.Light;
    if (l.isLight) l.intensity = 0;
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.material = wire;
      m.castShadow = false;
    }
  });
  A.scene.add(bp);
  const heroA = makeHero('casual');
  const ghosts = [0, 1, 2, 3].map((i) => makeKid(80 + i, { swim: true }));
  const ghostCoach = makeStaff(90, { shirt: '#0e1013' });
  add(A.scene, heroA, ...ghosts, ghostCoach);
  ghosts.forEach((g) => ghostify(g, '#7fdcff', 0.5));
  ghostify(ghostCoach, '#7fdcff', 0.5);

  const B = outdoorPool({ tod: 'dusk', kind: 'aqua', seed: 5 });
  const heroB = makeHero('founder');
  B.scene.add(heroB.root);
  const sign = findSign(B.scene);
  const signMat = sign ? (sign.material as THREE.MeshBasicMaterial) : null;

  return [
    {
      dur: 7,
      world: A.scene,
      fadeIn: 1.6,
      cam: orbit([-5.3, 0, -1], 5.0, 3.6, 1.5, 1.35, Math.PI * 1.1, Math.PI * 1.38, 1.3, 38),
      act: (u, t) => {
        FX.dream = 0;
        fac.visible = false;
        bp.visible = false;
        ghosts.forEach((g) => (g.root.visible = false));
        ghostCoach.root.visible = false;
        heroA.stance(t);
        heroA.head.rotation.y = -0.15 + Math.sin(t * 0.5) * 0.05;
        heroA.head.rotation.x = -0.12 * sm(seg(u, 0.5, 0.9));
        heroA.at(-5.3, 0, -1, Math.PI / 2);
      },
    },
    {
      dur: 7,
      world: A.scene,
      cam: move([-10, 3.2, -5.5], [4, 1.8, 3], [-12, 5.5, -9], [8, 2.6, 4], 42, 40),
      act: (u, t) => {
        heroA.stance(t);
        heroA.head.rotation.y = -0.1;
        heroA.head.rotation.x = -0.1;
        heroA.at(-5.3, 0, -1, Math.PI / 2);
        bp.visible = u < 0.66;
        bp.scale.y = Math.max(0.001, sm(seg(u, 0.0, 0.32)));
        wire.opacity = 0.85 * (1 - seg(u, 0.5, 0.66));
        fac.visible = u > 0.36;
        fac.scale.y = Math.max(0.001, sm(seg(u, 0.4, 0.74)));
        FX.flash = 0.8 * Math.exp(-Math.pow((u - 0.74) * 14, 2));
        FX.dream = 0.6 + 0.4 * Math.sin(u * 6);
        const gv = u > 0.55;
        ghosts.forEach((g, i) => {
          g.root.visible = gv;
          lap(g, t, poolA.laneX(i), 1.0 + i * 0.15, i * 6, -10.5, 10.5, poolA.waterY);
        });
        ghostCoach.root.visible = gv;
        ghostCoach.idle(t).at(poolA.laneX(1) + 0.6, wst(1), 3, Math.PI);
      },
    },
    {
      dur: 6,
      world: B.scene,
      cam: move([-9.2, 0.7, -5.5], [3, 3.2, 4.5], [-9.6, 1.4, -3.6], [3, 3.9, 4.6], 38, 34),
      act: (u, t) => {
        FX.dream = 0;
        FX.flash = 0.5 * Math.exp(-Math.pow((u - 0.22) * 9, 2));
        if (signMat) {
          const k = sm(seg(u, 0.2, 0.55));
          signMat.opacity = k * (0.85 + 0.15 * Math.sin(t * 30) * (1 - k));
          if (sign) sign.scale.setScalar(0.94 + 0.06 * k);
        }
        const e = seg(u, 0, 0.62);
        if (e < 1) heroB.walk(t, 1.5, 0.8);
        else heroB.stance(t);
        heroB.head.rotation.x = -0.28 * sm(seg(u, 0.62, 0.9));
        heroB.at(-5.4, 0, lerp(-9, -3.2, sm(e)), 0);
      },
    },
    {
      dur: 6,
      world: B.scene,
      fadeOut: 0.8,
      cam: move([-2.4, 0.2, -6], [5, 0.9, 4], [-2.4, 0.32, -5.0], [5, 1.8, 4], 34, 34),
      act: (u, t) => {
        FX.dream = 0;
        if (signMat) signMat.opacity = 1;
        if (sign) sign.scale.setScalar(1);
        heroB.stance(t);
        heroB.at(-5.4, 0, -3.2, 0);
        FX.flash = 0.9 * Math.exp(-Math.pow((u - 0.2) * 12, 2));
      },
    },
  ];
}

/* ================================================================== SCENE 5 */
function build5(): Shot[] {
  // A + B : classes at the Aqua Slash pool
  const A = outdoorPool({ tod: 'day', kind: 'aqua', seed: 6 });
  const poolA = A.pool;
  const lanesA = [0, 1, 2].map((l) => classLane(A.scene, poolA, l, l + 1));
  const heroA = makeHero('aquacoach');
  const deckStaff = [0, 1].map((i) => makeStaff(110 + i, { shirt: '#0e1013', logo: true, whistle: true }));
  const clip = clipboard();
  deckStaff[0].hold('L', clip, [0, -0.58, 0.12]);
  add(A.scene, heroA, ...deckStaff);
  const heroKids = [0, 1, 2].map((i) => {
    const k = makeKid(120 + i, { swim: true });
    k.addBoard(kidColors[i]);
    return k;
  });
  add(A.scene, ...heroKids);
  const ambA = (t: number) => {
    lanesA.forEach((f) => f(t));
    deckStaff[0].idle(t, 1).at(-6.2, 0, -2, Math.PI / 2);
    deckStaff[0].armL.rotation.set(-1.2, 0, 0.1);
    deckStaff[1].walk(t, 1.2, 0.5).at(-6.6, 0, lerp(-9, 9, frac(t / 22)), 0);
  };

  // C : operations office
  const room = makeRoom({ board: 'schedule', screen: 'calendar', desks: [[0, -2.2]], night: false });
  const founder = makeHero('founder');
  const staff = makeStaff(130, { shirt: '#0e1013', logo: true, whistle: true, pants: 'long' });
  const staff2 = makeStaff(131, { shirt: '#0e1013', logo: true, whistle: true, pants: 'long' });
  add(room.scene, founder, staff, staff2);

  // D : community programme
  const D = outdoorPool({ tod: 'day', kind: 'community', lanes: 6, seed: 8 });
  const poolD = D.pool;
  const lanesD = [0, 1, 2, 3, 4, 5].map((l) => classLane(D.scene, poolD, l, l + 10, { kids: 3, shirt: l % 2 ? '#1f9bff' : '#0e1013', logo: l % 2 === 0 }));
  const heroD = makeHero('aquacoach');
  const parents = [0, 1, 2, 3].map((i) => makeStaff(140 + i, { shirt: ['#e07a5f', '#81b29a', '#f2cc8f', '#6c8cff'][i], whistle: false, pants: 'long' }));
  const waiting = [0, 1, 2].map((i) => makeKid(150 + i, { scale: 0.7 }));
  add(D.scene, heroD, ...parents, ...waiting);

  // E : team at sunset
  const E = outdoorPool({ tod: 'sunset', kind: 'aqua', seed: 6 });
  const heroE = makeHero('aquacoach');
  const team = [0, 1, 2, 3, 4].map((i) => makeStaff(160 + i, { shirt: '#0e1013', logo: true, whistle: i % 2 === 0, hair: i === 2 ? 'ponytail' : undefined }));
  add(E.scene, heroE, ...team);
  const kidsE = [0, 1, 2].map((i) => makeKid(170 + i, { swim: true }));
  add(E.scene, ...kidsE);

  return [
    {
      dur: 6,
      world: A.scene,
      fadeIn: 1.2,
      cam: move([-9, 8.5, -16], [0, 0.5, -1], [-6.2, 3.8, -9.5], [1.5, 0.8, 0], 44, 40),
      act: (u, t) => {
        ambA(t);
        const f = frac(t / 7 + 0.2);
        heroKids.forEach((k, i) => {
          k.kick(t + i, poolA.waterY);
          k.root.position.x = poolA.laneX(3) + (i % 2 ? -0.38 : 0.2);
          k.root.position.z = lerp(-8 - i * 0.6, 0.2, frac(f + i * 0.3));
          k.root.rotation.y = 0;
        });
        heroA.idle(t);
        heroA.armL.rotation.z = 1.2;
        heroA.armR.rotation.z = -1.2 + 0.2 * Math.sin(u * 8);
        heroA.at(poolA.laneX(3) + 0.55, wst(1), 1.5, Math.PI);
      },
    },
    {
      dur: 5,
      world: A.scene,
      cam: move([6.3, 0.9, -3.8], [3.3, 0.4, 0.8], [5.4, 0.8, -1.6], [3.3, 0.5, 0.8], 38, 32),
      act: (u, t) => {
        ambA(t);
        heroKids.forEach((k, i) => {
          k.kick(t + i, poolA.waterY);
          k.root.position.x = poolA.laneX(3) + (i % 2 ? -0.38 : 0.2);
          k.root.position.z = lerp(-5 - i * 0.8, 0.0, sm(u * 0.9 + 0.1 - i * 0.04));
          k.root.rotation.y = 0;
        });
        if (u > 0.6) heroA.cheer(t);
        else {
          heroA.idle(t);
          heroA.armL.rotation.z = 1.3;
          heroA.armR.rotation.z = -1.3;
        }
        heroA.at(poolA.laneX(3) + 0.55, wst(1), 1.5, Math.PI);
      },
    },
    {
      dur: 6,
      world: room.scene,
      cam: move([4.8, 1.55, -0.6], [0, 1.2, -2.4], [3.4, 1.45, -1.4], [0, 1.3, -2.8], 40, 34),
      act: (u, t) => {
        const s = room.seat(0);
        founder.type(t);
        if (u > 0.25 && u < 0.55) {
          founder.armR.rotation.set(-2.7, 0, -0.3);
          founder.head.rotation.x = 0.3;
        }
        seat(founder, s.x, s.z, Math.PI);
        staff.root.visible = true;
        const comeIn = sm(seg(u, 0.45, 0.7));
        staff.walk(t, 1.6, comeIn > 0 && comeIn < 1 ? 0.8 : 0.0);
        if (comeIn >= 1) {
          staff.idle(t);
          staff.armR.rotation.set(-1.45, 0, -0.1);
        }
        staff.at(lerp(3.8, 1.6, comeIn), 0, -3.4, Math.PI);
        staff2.idle(t).at(-2.2, 0, -4.5, Math.PI);
        staff2.armR.rotation.set(-1.4, 0, 0.1);
        if (u > 0.82) {
          staff.cheer(t);
          staff.at(1.6, 0, -3.4, Math.PI);
        }
      },
    },
    {
      dur: 7,
      world: D.scene,
      cam: move([-12, 6.5, -14], [-1, 0.5, 0], [-9.2, 3.0, -6.5], [1.5, 0.8, 1.0], 44, 40),
      act: (_u, t) => {
        lanesD.forEach((f) => f(t));
        heroD.point(t, 0.2);
        heroD.at(-9.5, 0, -3, Math.PI / 2);
        parents.forEach((p, i) => {
          p.idle(t, i).at(poolD.maxX + 5, 0, -8 + i * 2.3, -Math.PI / 2);
        });
        waiting.forEach((k, i) => k.cheer(t + i).at(-8.4, 0, -6 + i * 1.0, Math.PI / 2));
      },
    },
    {
      dur: 6,
      world: E.scene,
      fadeOut: 1.4,
      cam: move([-1.5, 1.3, 0], [6.6, 1.3, 0], [1.8, 1.35, 0], [6.6, 1.4, 0], 40, 33),
      act: (u, t) => {
        const all = [heroE, ...team];
        const order = [2, 1, 0, 3, 4, 5];
        all.forEach((c, i) => {
          const idx = order.indexOf(i);
          const z = -3.4 + idx * 1.36;
          if (u > 0.4 + idx * 0.05) c.cheer(t + i * 0.3);
          else c.idle(t, i);
          c.at(6.9, 0, z, -Math.PI / 2);
        });
        kidsE.forEach((k, i) => lap(k, t, E.pool.laneX(i), 1 + i * 0.25, i * 7, -10.5, 10.5, E.pool.waterY));
      },
    },
  ];
}

/* ================================================================== SCENE 6 */
function build6(): Shot[] {
  const room = makeRoom({ board: 'levels', screen: 'cards', desks: [[0, -2.2]], night: true, pin: true });
  const hero = makeHero('casual');
  const nb = notebook('#ff8a2b');
  hero.hold('L', nb, [0, -0.58, 0.12]);
  add(room.scene, hero);

  const P = outdoorPool({ tod: 'sunset', kind: 'club', lanes: 6, seed: 11 });
  const pool = P.pool;
  const heroP = makeHero('casual');
  const nb2 = notebook('#ff8a2b');
  heroP.hold('L', nb2, [0, -0.58, 0.12]);
  const sw = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => makeKid(200 + i, { swim: true, scale: 0.95 }));
  const coach = makeStaff(210, { shirt: '#1f6fe0', whistle: true });
  const clip = clipboard();
  coach.hold('L', clip, [0, -0.58, 0.12]);
  add(P.scene, heroP, ...sw, coach);

  return [
    {
      dur: 5,
      world: room.scene,
      fadeIn: 1.2,
      cam: move([4.2, 1.9, 1.8], [0, 1.1, -2], [2.5, 1.45, -0.6], [0, 1.2, -1.8], 40, 32),
      act: (_u, t) => {
        const s = room.seat(0);
        nb.visible = false;
        hero.type(t);
        hero.head.rotation.y = Math.sin(t * 0.9) * 0.08;
        seat(hero, s.x, s.z, Math.PI);
      },
    },
    {
      dur: 4,
      world: room.scene,
      cam: move([3.4, 1.7, 1.2], [7.5, 1.9, -1.5], [4.6, 1.65, -0.1], [7.5, 1.9, -1.5], 40, 36),
      act: (u, t) => {
        nb.visible = true;
        hero.idle(t);
        hero.armL.rotation.set(-1.2, 0, 0.1);
        hero.armR.rotation.set(-1.0 + Math.sin(t * 6) * 0.05, 0, -0.1);
        hero.head.rotation.x = 0.1;
        hero.head.rotation.y = 0.2 * Math.sin(u * 4);
        hero.at(6.7, 0, -1.5, Math.PI / 2);
      },
    },
    {
      dur: 5,
      world: room.scene,
      cam: move([2.8, 1.7, -0.5], [-0.5, 1.8, -5.9], [1.6, 1.7, -1.6], [-0.5, 1.8, -5.9], 40, 36),
      act: (u, t) => {
        nb.visible = true;
        hero.idle(t);
        hero.armR.rotation.set(-1.5 + Math.sin(t * 1.0) * 0.12, 0, -0.2 - 0.3 * Math.sin(u * 5));
        hero.armL.rotation.set(-1.2, 0, 0.1);
        hero.head.rotation.x = -0.05;
        hero.at(-1.5, 0, -4.6, Math.PI);
      },
    },
    {
      dur: 8,
      world: P.scene,
      fadeOut: 1.4,
      cam: move([-15, 1.6, -6.5], [-4, 0.8, 2], [-13.4, 1.45, -5.3], [-4, 0.9, 1.5], 38, 32),
      act: (u, t) => {
        sw.forEach((k, i) => lap(k, t, pool.laneX(i % 6) + (i > 5 ? 0.3 : 0), 1.0 + (i % 3) * 0.2, i * 4.5, -10.5, 10.5, pool.waterY));
        const bx = pool.minX - 5.2 - 0.08;
        nb2.visible = true;
        heroP.sit(t);
        heroP.armL.rotation.set(-1.25, 0, 0.1);
        heroP.armR.rotation.set(-1.1 + Math.sin(t * 6) * 0.05, 0, -0.1);
        heroP.head.rotation.x = 0.1 * Math.sin(t * 0.7);
        heroP.head.rotation.y = 0.15 + 0.15 * Math.sin(u * 5);
        seat(heroP, bx, -4, Math.PI / 2);
        coach.walk(t, 1.1, 0.6).at(pool.minX - 1.4, 0, lerp(-9, 8, frac(t / 24)), 0);
      },
    },
  ];
}

/* ================================================================== SCENE 7 */
function build7(): Shot[] {
  const X = makeAcademyExterior();
  const hero = makeHero('casual');
  const walkers = [0, 1, 2].map((i) => makeStaff(300 + i, { shirt: '#12b39a', whistle: i === 0, pants: 'long', pantsColor: '#10202a' }));
  add(X.scene, hero, ...walkers);

  const I = makeAcademyInterior();
  const pool = I.pool;
  const heroI = makeHero('casual');
  const nb = notebook('#ff8a2b');
  heroI.hold('L', nb, [0, -0.58, 0.12]);
  const host = makeStaff(310, { shirt: '#12b39a', whistle: true, pants: 'long', pantsColor: '#10202a' });
  const lanes = [0, 1, 2, 3, 4, 5].map((l) => classLane(I.scene, pool, l, l + 20, { shirt: '#12b39a', logo: false, kids: 2 }));
  const players = [0, 1, 2, 3, 4, 5].map((i) => makeStaff(320 + i, { shirt: i < 3 ? '#ff8a2b' : '#2a7fe0', whistle: false }));
  const gymmers = [0, 1, 2, 3].map((i) => makeStaff(330 + i, { shirt: ['#18d1b0', '#e8e8e8', '#ff8a2b', '#6c8cff'][i], whistle: false }));
  const swimmers = [0, 1, 2].map((i) => makeKid(340 + i, { swim: true, scale: 0.95 }));
  const head = makeStaff(350, { shirt: '#12b39a', whistle: true, pants: 'long', pantsColor: '#10202a' });
  const clip = clipboard();
  head.hold('L', clip, [0, -0.58, 0.12]);
  const boardCrew = [0, 1, 2].map((i) => makeStaff(360 + i, { shirt: '#12b39a', whistle: i === 1, pants: 'long', pantsColor: '#10202a' }));
  boardCrew[1].hold('L', clipboard(), [0, -0.58, 0.12]);
  add(I.scene, heroI, host, head, ...players, ...gymmers, ...swimmers, ...boardCrew);

  const ambI = (t: number) => {
    lanes.forEach((f) => f(t));
    swimmers.forEach((k, i) => lap(k, t, pool.laneX(i * 2) - 0.5, 1.4 + i * 0.2, i * 8, -10.5, 10.5, pool.waterY));
    players.forEach((p, i) => {
      if (Math.sin(t * 1.3 + i * 2) > 0.8) p.cheer(t + i);
      else p.walk(t + i, 2.0, 0.9);
      p.root.position.set(-42 + Math.sin(t * 0.4 + i * 1.7) * 11, 0, Math.cos(t * 0.33 + i * 2.3) * 6);
      p.root.rotation.y = Math.atan2(Math.cos(t * 0.4 + i * 1.7), -Math.sin(t * 0.33 + i * 2.3));
    });
    gymmers.forEach((g, i) => {
      if (i < 2) {
        g.walk(t + i, 1.4, 0.55);
        g.at(30 + i * 1.8 * 2 + 0.0, 0.25, -9.9, 0);
      } else {
        g.idle(t);
        const r = Math.sin(t * 2 + i) * 0.5 + 0.5;
        g.armL.rotation.set(-2.6 + r * 1.2, 0, 0.2);
        g.armR.rotation.set(-2.6 + r * 1.2, 0, -0.2);
        g.at(32 + (i - 2) * 5, 0, 9.1, Math.PI);
      }
    });
  };
  const hide = (cs: Char[], v: boolean) => cs.forEach((c) => (c.root.visible = v));

  return [
    {
      dur: 7,
      world: X.scene,
      fadeIn: 1.2,
      cam: move([-8.5, 1.1, -17], [0, 3.0, 8], [-3.6, 2.6, -6.5], [0, 5.5, 9.5], 40, 44),
      act: (_u, t) => {
        hero.walk(t, 1.8, 1.0);
        hero.at(0, 0, lerp(-12, 3.5, _u), 0);
        walkers.forEach((w, i) => {
          w.walk(t + i, 1.5, 0.9);
          w.at(-22 + ((t * 1.3 + i * 15) % 44), 0, -3.5 - i * 2.4, Math.PI / 2);
        });
      },
    },
    {
      dur: 6,
      world: I.scene,
      cam: move([-30, 4.5, -18], [-18, 1.8, -2], [4, 3.8, -19], [10, 1.8, -2], 46, 42),
      act: (u, t) => {
        ambI(t);
        hide([heroI, host, head], true);
        nb.visible = false;
        heroI.walk(t, 1.5, 0.8).at(lerp(-14, -4, u), 0, -16.0, Math.PI / 2);
        host.walk(t, 1.5, 0.8).at(lerp(-14, -4, u) + 0.0, 0, -14.6, Math.PI / 2);
        head.root.position.set(0, 0, 80);
        boardCrew.forEach((b, i) => b.idle(t, i).at(8.4, 0, 5.2 + i * 1.6, -Math.PI / 2));
      },
    },
    {
      dur: 7,
      world: I.scene,
      cam: move([-14, 2.4, -6.0], [-3, 0.7, 3], [-12.2, 1.95, -4.7], [-3, 0.6, 3], 38, 34),
      act: (u, t) => {
        ambI(t);
        nb.visible = true;
        heroI.idle(t);
        heroI.armL.rotation.set(-1.25, 0, 0.1);
        heroI.armR.rotation.set(-1.05 + Math.sin(t * 6) * 0.05, 0, -0.1);
        heroI.head.rotation.x = 0.1;
        heroI.head.rotation.y = 0.15 * Math.sin(u * 5);
        heroI.at(-10, 0, -3.2, Math.PI / 2);
        head.point(t, 0.1);
        head.armR.rotation.set(-1.45 + Math.sin(t * 1.4) * 0.15, 0, 0.1 + 0.3 * Math.sin(u * 4));
        head.at(-10, 0, -1.7, Math.PI / 2);
        host.root.position.set(0, 0, 80);
      },
    },
    {
      dur: 6,
      world: I.scene,
      fadeOut: 1.4,
      cam: move([5.0, 1.9, 2.2], [9.5, 1.4, 7.2], [6.2, 1.7, 4.6], [9.5, 1.4, 7.0], 38, 33),
      act: (_u, t) => {
        ambI(t);
        nb.visible = true;
        host.root.position.set(0, 0, 80);
        head.root.position.set(0, 0, 80);
        const px = [8.4, 8.0, 8.0];
        const pz = [5.4, 6.8, 8.3];
        boardCrew.forEach((b, i) => {
          if (i === 0) {
            b.point(t, 0);
            b.armR.rotation.set(-1.45 + Math.sin(t * 1.5) * 0.1, 0, -0.1);
          } else {
            b.idle(t, i);
            if (i === 1) b.armL.rotation.set(-1.25, 0, 0.1);
          }
          b.at(px[i], 0, pz[i], toward(px[i], pz[i], 11.4, 7));
        });
        heroI.idle(t);
        heroI.armL.rotation.set(-1.25, 0, 0.1);
        heroI.armR.rotation.set(-1.05 + Math.sin(t * 6) * 0.05, 0, -0.1);
        heroI.head.rotation.x = 0.08 + 0.08 * Math.sin(t * 1.5);
        heroI.at(8.8, 0, 4.2, toward(8.8, 4.2, 11.4, 7));
      },
    },
  ];
}

/* ================================================================== SCENE 8 */
function build8(): Shot[] {
  const W = outdoorPool({ tod: 'sunset', kind: 'aqua', seed: 2 });
  const pool = W.pool;
  const hero = makeHero('founder');
  W.scene.add(hero.root);
  const lanes = [0, 1, 2, 3].map((l) => classLane(W.scene, pool, l, l + 40));
  const lapK = [0, 1].map((i) => makeKid(400 + i, { swim: true }));
  add(W.scene, ...lapK);
  const amb = (t: number) => {
    lanes.forEach((f) => f(t));
    lapK.forEach((k, i) => lap(k, t, pool.laneX(i + 1) + 0.5, 1.0 + i * 0.2, i * 9, -10.5, 10.5, pool.waterY));
  };
  return [
    {
      dur: 8,
      world: W.scene,
      fadeIn: 1.6,
      cam: move([-11.6, 1.15, -4.6], [2.5, 2.1, 1.2], [-11.0, 1.2, -4.3], [2.5, 2.1, 1.5], 38, 36),
      act: (u, t) => {
        amb(t);
        hero.stance(t);
        hero.head.rotation.y = -0.1 + 0.2 * Math.sin(u * 2.2);
        hero.at(-6.8, 0, -1.8, -1.1);
      },
    },
    {
      dur: 7,
      world: W.scene,
      cam: move([-11.6, 1.3, -4.6], [-3, 1.4, 0.5], [-20, 9.5, -15], [3, 1.2, 3], 40, 46),
      act: (_u, t) => {
        amb(t);
        hero.stance(t);
        if (t >= 10.0 && t <= 13.4) hero.talk(t);
        hero.head.rotation.y = 0.1;
        hero.at(-6.8, 0, -1.8, -1.1);
      },
    },
    {
      dur: 6,
      world: W.scene,
      cam: move([-8.2, 1.55, -0.7], [3, 2.8, 3.5], [-7.2, 1.62, -0.6], [3.5, 2.9, 3.8], 40, 36),
      act: (u, t) => {
        amb(t);
        hero.stance(t);
        hero.head.rotation.x = -0.1 * sm(seg(u, 0.3, 0.9));
        hero.at(-5.7, 0, 0, Math.PI / 2);
      },
    },
    {
      dur: 9,
      world: W.scene,
      fadeOut: 1.0,
      cam: move([-3, 0.3, -6], [6, 1.5, 6], [-3, 0.22, -6], [6, 4.6, 6], 36, 40),
      act: (_u, t) => {
        amb(t);
        hero.root.position.set(0, 0, 90);
        hero.idle(t);
      },
    },
  ];
}

/* ================================================================== definitions */
export const SCENES: SceneDef[] = [
  {
    id: 1,
    title: 'The Beginning',
    chapter: 'SCENE 1',
    date: '12th Grade',
    summary: 'A student steps to the edge of a pool for the first time, and finds a passion.',
    duration: 30,
    grade: 'rgba(255,190,120,0.07)',
    music: { bpm: 72, key: 0, prog: ['Am', 'F', 'C', 'G'], intensity: 0.35, water: 1, melody: 0 },
    captions: [
      { from: 0.9, to: 5.4, kind: 'title', text: 'MY JOURNEY IN SWIMMING', sub: 'FROM A STUDENT TO A FOUNDER' },
      { from: 6.6, to: 10.8, kind: 'chapter', text: 'THE BEGINNING', sub: '12th Grade' },
      { from: 17.5, to: 21, kind: 'lower', text: 'Learning the basics' },
      { from: 26.2, to: 29.3, kind: 'lower', text: 'A passion begins' },
    ],
    build: build1,
  },
  {
    id: 2,
    title: 'College Life & First Experience',
    chapter: 'SCENE 2',
    date: 'B.Com Computers',
    summary: 'Studying by day, working around the pool: assisting swimmers, learning to coach, lifeguarding.',
    duration: 26,
    grade: 'rgba(120,180,255,0.05)',
    music: { bpm: 78, key: 2, prog: ['Bm', 'G', 'D', 'A'], intensity: 0.5, water: 1, melody: 1 },
    captions: [
      { from: 0.8, to: 5.4, kind: 'chapter', text: 'COLLEGE LIFE', sub: 'B.Com Computers' },
      { from: 8, to: 12, kind: 'lower', text: 'Assisting swimmers' },
      { from: 14, to: 18, kind: 'lower', text: 'Learning coaching techniques' },
      { from: 20, to: 24.6, kind: 'lower', text: 'Working as a lifeguard' },
    ],
    build: build2,
  },
  {
    id: 3,
    title: 'Professional Development',
    chapter: 'SCENE 3',
    date: 'Swimming Coach',
    summary: 'Growing in confidence as a coach and completing the professional coaching qualification through NSNIS.',
    duration: 26,
    grade: 'rgba(255,220,150,0.06)',
    music: { bpm: 84, key: 5, prog: ['F', 'Dm', 'Bb', 'C'], intensity: 0.6, water: 0.8, melody: 2, drums: 14 },
    captions: [
      { from: 0.8, to: 5.4, kind: 'chapter', text: 'PROFESSIONAL DEVELOPMENT', sub: 'Becoming a swimming coach' },
      { from: 7.5, to: 11.5, kind: 'lower', text: 'Training students' },
      { from: 19.8, to: 25, kind: 'lower', text: 'NSNIS', sub: 'Professional swimming coaching qualification' },
    ],
    build: build3,
  },
  {
    id: 4,
    title: 'Founding Aqua Slash',
    chapter: 'SCENE 4',
    date: '2024',
    summary: 'Standing beside a pool, he imagines an organisation of his own: and Aqua Slash is born.',
    duration: 26,
    grade: 'rgba(90,140,255,0.08)',
    music: { bpm: 76, key: 9, prog: ['Am', 'F', 'C', 'G'], intensity: 0.55, water: 0.7, melody: 3, riser: [14.5, 20.2] },
    captions: [
      { from: 0.9, to: 5.6, kind: 'chapter', text: 'FOUNDING AQUA SLASH', sub: '2024' },
      { from: 20.2, to: 26, kind: 'brand', text: 'AQUA SLASH', sub: 'Cut Through Fear of Water – One Drop at a Time.' },
    ],
    build: build4,
  },
  {
    id: 5,
    title: 'Building the Organisation',
    chapter: 'SCENE 5',
    date: '2024 – 2026',
    summary: 'Classes, coaches and communities: building an organisation from the ground up.',
    duration: 30,
    grade: 'rgba(255,200,130,0.06)',
    music: { bpm: 92, key: 7, prog: ['G', 'Em', 'C', 'D'], intensity: 0.8, water: 0.6, melody: 1, drums: 6 },
    captions: [
      { from: 0.8, to: 5.6, kind: 'chapter', text: 'BUILDING THE ORGANISATION', sub: '2024 – 2026' },
      { from: 11.6, to: 15.8, kind: 'lower', text: 'Responsibility. Teamwork. Growth.' },
      { from: 17.8, to: 22.5, kind: 'lower', text: 'Community swimming programs' },
    ],
    build: build5,
  },
  {
    id: 6,
    title: 'The Next Learning Chapter',
    chapter: 'SCENE 6',
    date: 'Research & Observation',
    summary: 'Researching established academies, studying coaching systems and seeking to learn more.',
    duration: 22,
    grade: 'rgba(100,130,255,0.07)',
    music: { bpm: 68, key: 4, prog: ['Em', 'C', 'G', 'D'], intensity: 0.4, water: 0.7, melody: 2 },
    captions: [
      { from: 0.8, to: 4.8, kind: 'chapter', text: 'THE NEXT LEARNING CHAPTER', sub: 'Always learning' },
      { from: 14.5, to: 20, kind: 'lower', text: 'Studying how established academies train' },
    ],
    build: build6,
  },
  {
    id: 7,
    title: 'Joining Game Theory',
    chapter: 'SCENE 7',
    date: 'July 2026',
    summary: 'A deliberate decision: to gain professional exposure and understand established academy operations.',
    duration: 26,
    grade: 'rgba(140,255,230,0.05)',
    music: { bpm: 88, key: 0, prog: ['C', 'G', 'Am', 'F'], intensity: 0.75, water: 0.5, melody: 0, drums: 7 },
    captions: [
      { from: 0.8, to: 5.6, kind: 'chapter', text: 'JOINING GAME THEORY', sub: 'July 2026' },
      { from: 14, to: 19.5, kind: 'lower', text: 'A deliberate decision: to gain professional exposure' },
      { from: 20.2, to: 25, kind: 'lower', text: '…and understand how an established academy operates' },
    ],
    build: build7,
  },
  {
    id: 8,
    title: 'The Bigger Vision',
    chapter: 'SCENE 8',
    date: 'Looking Ahead',
    summary: 'Standing beside the pool, looking towards the future. Every journey begins with one step.',
    duration: 30,
    grade: 'rgba(255,170,100,0.09)',
    music: { bpm: 70, key: 9, prog: ['Am', 'F', 'C', 'G'], intensity: 0.7, water: 0.7, melody: 3, drums: 12, hits: [21.6] },
    captions: [
      { from: 1.8, to: 6.4, kind: 'chapter', text: 'THE BIGGER VISION', sub: 'Looking ahead' },
      { from: 21.4, to: 25.4, kind: 'quote', text: 'Every journey begins with one step.', sub: 'Mine began in the water.' },
      { from: 25.6, to: 30, kind: 'brand', text: 'AQUA SLASH', sub: 'Cut Through Fear of Water – One Drop at a Time.' },
    ],
    build: build8,
  },
];

const cache = new Map<number, Shot[]>();
export function getShots(id: number): Shot[] {
  let s = cache.get(id);
  if (!s) {
    s = SCENES[id - 1].build();
    cache.set(id, s);
  }
  return s;
}

export const FPS = 24;
export const TOTAL_DURATION = SCENES.reduce((a, s) => a + s.duration, 0);

/** rig-level sanity: shot durations must equal scene duration */
export function shotsDuration(s: Shot[]) {
  return s.reduce((a, b) => a + b.dur, 0);
}

export { clamp, laptop };
