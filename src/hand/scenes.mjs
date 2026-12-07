import { clamp, lerp, ease, easeOut, seg, hash1, rng, mixc, shade, rr, drawPerson, drawLunchbox, drawLogo, spacedText } from './chars.mjs';
import * as Wd from './world.mjs';
const { farLand, land, treeRow, tree, house, dirtPath, fence, river, waterOverlay, rainRipples, splash, bankWall, tuft, crumbs, layer, wave } = Wd;

const lunch = (c, h) => drawLunchbox(c, h);
const YW = 860; // water line (river crossing scenes)
const LIP = 650, WATER = 840; // bank wall layout

function birds(ctx, cam, t, amt = 1) {
  ctx.strokeStyle = 'rgba(40,40,50,0.7)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 6 * amt; i++) {
    const x = cam.cx - 1100 + (((t * (90 + i * 9) + i * 330) % 2600)), y = 150 + i * 28 + Math.sin(t * 1.3 + i) * 24, w = Math.sin(t * 9 + i * 2) * 9;
    ctx.beginPath(); ctx.moveTo(x - 16, y - w); ctx.quadraticCurveTo(x - 6, y - 7, x, y); ctx.quadraticCurveTo(x + 6, y - 7, x + 16, y - w); ctx.stroke();
  }
}
function lightRays(ctx, cam, a, t) {
  if (a <= 0.01) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const x = cam.cx - 500 + i * 330 + Math.sin(t * 0.4 + i) * 20, g = ctx.createLinearGradient(x, 0, x + 260, 900);
    g.addColorStop(0, `rgba(255,214,150,${0.20 * a})`); g.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, -50); ctx.lineTo(x + 120, -50); ctx.lineTo(x + 420, 950); ctx.lineTo(x + 130, 950); ctx.fill();
  }
  ctx.restore();
}
function bankSetup(ctx, cam, t, storm, flow = 330) {
  farLand(ctx, cam, t, storm, { hy: 470 });
  bankWall(ctx, cam, LIP, WATER, t);
  river(ctx, cam, t, 795, 1300, storm, flow);
}
function tuftState(u, stage) { return stage === 'grab' ? 0.02 + 0.12 * u : 0.14 + 0.83 * Math.pow(u, 1.1); }
const ROOT_N = 9;
function rootTimes(d) {
  const out = [];
  for (let i = 0; i < ROOT_N; i++) {
    const snap = ((i + 1) / (ROOT_N + 1)) * 0.92 + 0.04; if (snap < 0.15) continue;
    for (let u = 0; u <= 1; u += 0.002) if (tuftState(u, 'roots') > snap) { out.push(u * d); break; }
  }
  return out;
}
const stepEvents = (ev, from, to, every, type, g = 1, off = 0) => { for (let t = from + off; t < to; t += every) ev.push({ t, type, g }); };

export const VISUALS = {
  // ---------------------------------------------------------------- 1
  village: {
    fade: [0.5, 0.3], warm: 1, vig: 0.42, rain: () => 0,
    amb: { birds: [1, 0.8], wind: [0.2, 0.2], river: [0.25, 0.25] },
    cam: (t, u) => ({ cx: lerp(700, 1250, u), cy: 540, z: lerp(1.0, 1.12, ease(u)), vx: lerp(500, 1230, u), vz: 0.78 }),
    paint(ctx, t, u, d, cam, E) {
      farLand(ctx, cam, t, 0);
      land(ctx, cam, 690, '#8bb85c', '#4d7d3b');
      treeRow(ctx, cam, 0.8, 560, 21, 735, 1.0, 0, t, 0.6);
      dirtPath(ctx, cam, 860, 980, '#b88f5e'); fence(ctx, cam, 850, t);
      const bx = lerp(380, 1150, u);
      drawPerson(ctx, E.chars.boy, { x: bx, y: 960, s: 1.12, face: 1, walk: t * 7, amp: 0.9, mood: 'smile', t, look: [0.6, 0] });
      birds(ctx, cam, t);
      // sun shafts
      lightRays(ctx, cam, 0.5, t);
    },
    overlay(ctx, W, H, t, u, d, E) {
      const a = clamp(Math.min(seg(t, 0.5, 1.5), 1 - seg(t, 4.2, 5.2)));
      if (a <= 0) return;
      const v = E.fmt === 'v', fs = v ? W * 0.145 : H * 0.095;
      ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 30; ctx.fillStyle = '#fff';
      ctx.font = `700 ${fs}px Montserrat`;
      const lines = v ? ['THE HAND', 'IN THE', 'WATER'] : ['THE HAND IN THE WATER'];
      const cy0 = v ? H * 0.3 : H * 0.34;
      lines.forEach((l, i) => spacedText(ctx, l, W / 2, cy0 + (i - (lines.length - 1) / 2) * fs * 1.15, fs * 0.09));
      ctx.shadowBlur = 0; ctx.font = `600 ${fs * 0.26}px Montserrat`; ctx.fillStyle = '#ffffff'; ctx.shadowBlur = 14;
      spacedText(ctx, 'AQUA SLASH  ·  A WATER SAFETY STORY', W / 2, cy0 + (v ? fs * 2.2 : fs * 0.95), fs * 0.07);
      ctx.restore();
    },
    events(d, ev) { stepEvents(ev, 0.4, d - 0.3, 0.449, 'step', 0.55, 0.0); },
  },
  // ---------------------------------------------------------------- 2
  school: {
    fade: [0.3, 0.3], warm: 0.8, vig: 0.45, rain: () => 0,
    amb: { birds: [0.5, 0.15], wind: [0.3, 0.4], river: [0.15, 0.2] },
    cam: (t, u) => ({ cx: lerp(930, 1150, u), cy: 540, z: lerp(1.0, 1.06, u), vx: lerp(1000, 720, ease(u)), vz: 0.8 }),
    paint(ctx, t, u, d, cam, E) {
      const st = 0.2 + 0.12 * u;
      farLand(ctx, cam, t, st);
      land(ctx, cam, 700, mixc('#b8a878', '#7a806a', st), mixc('#8a7a56', '#55564a', st));
      layer(ctx, cam, 0.9, () => {
        house(ctx, 1560, 790, 1.9, 2, st, t);
        ctx.fillStyle = '#e9e9ec'; ctx.fillRect(1380, 340, 8, 450);
        ctx.fillStyle = '#ff9933'; ctx.beginPath(); ctx.moveTo(1388, 348); ctx.quadraticCurveTo(1430, 340 + Math.sin(t * 4) * 7, 1470, 352); ctx.lineTo(1470, 392); ctx.quadraticCurveTo(1430, 384 + Math.sin(t * 4) * 7, 1388, 392); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillRect(1388, 366, 82, 12); ctx.fillStyle = '#138808'; ctx.fillRect(1388, 378, 82, 14);
      });
      treeRow(ctx, cam, 0.8, 700, 41, 740, 1.15, st, t, 0.5);
      const tf = Math.max(0, t - 1.0);
      const f1 = { x: 1060 + tf * 360, y: 900, s: 1.1, face: 1, walk: t * 14, amp: tf > 0 ? 1.2 : 0, mood: 'smile', t, armN: tf > 0 ? undefined : 2.6 + Math.sin(t * 9) * 0.3 };
      const f2 = { x: 900 + tf * 330, y: 930, s: 1.1, face: 1, walk: t * 13 + 1, amp: tf > 0 ? 1.2 : 0, mood: 'smile', t, armF: tf > 0 ? undefined : -0.2 };
      drawPerson(ctx, E.chars.friend2, f2); drawPerson(ctx, E.chars.friend1, f1);
      const wv = u < 0.34, walkU = seg(u, 0.7, 1);
      drawPerson(ctx, E.chars.boy, {
        x: 600 + (t - 0.7 * d) * (u > 0.7 ? 70 : 0), y: 985, s: 1.28, face: 1, walk: t * 5.5, amp: u > 0.7 ? 0.8 : 0, t,
        mood: wv ? 'smile' : u < 0.6 ? 'neutral' : 'neutral', look: [wv ? 0.8 : 0.3, 0],
        armN: wv ? 2.75 + Math.sin(t * 9) * 0.35 : undefined, propF: wv ? null : lunch, armF: wv ? undefined : (u > 0.7 ? undefined : 0.1),
      });
      birds(ctx, cam, t, 0.5);
    },
    events(d, ev) {
      ev.push({ t: 0.08, type: 'bell', g: 1 });
      stepEvents(ev, 1.0, 3.6, 0.23, 'step', 0.5); stepEvents(ev, 1.1, 3.4, 0.25, 'step', 0.35, 0.05);
      stepEvents(ev, 0.7 * d, d - 0.2, 0.55, 'step', 0.4);
    },
  },
  // ---------------------------------------------------------------- 3
  walk: {
    fade: [0.3, 0.3], warm: 0.55, vig: 0.5, rain: (u) => lerp(0.2, 0.55, u),
    amb: { rain: [0.3, 0.6], wind: [0.4, 0.5], river: [0.25, 0.5] },
    cam: (t, u) => ({ cx: 900 + t * 105, cy: 540, z: lerp(1.05, 1.1, u), vz: 0.82 }),
    paint(ctx, t, u, d, cam, E) {
      const st = lerp(0.45, 0.62, u);
      farLand(ctx, cam, t, st);
      land(ctx, cam, 700, mixc('#7f9f5a', '#51684c', st), mixc('#46683a', '#2f4a36', st));
      treeRow(ctx, cam, 0.85, 480, 33, 745, 1.15, st, t, 0.65);
      dirtPath(ctx, cam, 880, 1000, mixc('#a98558', '#5d5446', st)); fence(ctx, cam, 868, t);
      drawPerson(ctx, E.chars.boy, { x: cam.cx - 190, y: 990, s: 1.3, face: 1, walk: t * 6.2, amp: 0.85, mood: u < 0.7 ? 'neutral' : 'worried', t, propN: lunch, wet: u * 0.15, look: [0.5, 0] });
    },
    events(d, ev) { stepEvents(ev, 0.2, d - 0.1, 0.507, 'step', 0.6); ev.push({ t: d - 1.5, type: 'thunder', g: 0.7 }); },
  },
  // ---------------------------------------------------------------- 4
  approach: {
    fade: [0.3, 0.12], warm: 0.1, vig: 0.6, rain: () => 0.95, flowSpeed: 260,
    amb: { rain: [0.9, 1], river: [0.8, 1], wind: [0.5, 0.6] },
    cam: (t, u) => ({ cx: lerp(640, 930, easeOut(u)), cy: 640, z: lerp(1.12, 1.28, u), vz: 0.9 }),
    paint(ctx, t, u, d, cam, E) {
      const st = 0.88;
      farLand(ctx, cam, t, st, { hy: 470 });
      river(ctx, cam, t, 575, 880, st, 260);
      const S = (y) => 560 + Math.max(0, y - 760) * 0.62 + Math.max(0, y - 860) * 0.5; // shoreline x as function of y
      // bank land (left of shoreline)
      const g = ctx.createLinearGradient(0, 700, 0, 1300); g.addColorStop(0, '#5b7e3f'); g.addColorStop(0.5, '#486438'); g.addColorStop(1, '#3a4f2f');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cam.cx - 2400, 700); ctx.lineTo(540, 700); ctx.lineTo(560, 760);
      for (let y = 760; y <= 1500; y += 40) ctx.lineTo(S(y), y); ctx.lineTo(cam.cx - 2400, 1500); ctx.fill();
      // muddy shore
      ctx.fillStyle = 'rgba(92,66,40,0.92)'; ctx.beginPath(); ctx.moveTo(500, 740); ctx.lineTo(560, 760);
      for (let y = 760; y <= 1500; y += 40) ctx.lineTo(S(y), y); for (let y = 1500; y >= 760; y -= 40) ctx.lineTo(S(y) - 130 - (y - 760) * 0.1, y); ctx.fill();
      ctx.fillStyle = 'rgba(30,22,14,0.25)'; for (let k = 0; k < 10; k++) { ctx.beginPath(); ctx.ellipse(250 + hash1(k) * 500, 900 + hash1(k * 3) * 150, 50, 9, 0, 0, 7); ctx.fill(); }
      treeRow(ctx, cam, 1.0, 900, 5, 760, 1.5, st, t, 0.35);
      // boy
      const bx = u < 0.5 ? lerp(280, 700, easeOut(u / 0.5)) : u < 0.68 ? lerp(700, 735, (u - 0.5) / 0.18) : lerp(735, 905, ease((u - 0.68) / 0.32));
      const walking = u < 0.5 || u > 0.68;
      const by = 872 + ease(seg(bx, 600, 1000)) * 70;
      const info = drawPerson(ctx, E.chars.boy, { x: bx, y: by, s: 1.25, face: 1, walk: t * 5.8, amp: walking ? 0.8 : 0.0, mood: u < 0.55 ? 'neutral' : u < 0.7 ? 'worried' : 'worried', t, propN: lunch, wet: seg(u, 0.5, 1) * 0.35, look: [0.8, 0.3 * seg(u, 0.5, 0.7)] });
      // water in front (clipped right of shoreline)
      ctx.save(); ctx.beginPath(); ctx.moveTo(S(850), 850);
      ctx.lineTo(cam.cx + 2400, 850); ctx.lineTo(cam.cx + 2400, 1500); for (let y = 1500; y >= 850; y -= 50) ctx.lineTo(S(y) + (y < 1000 ? 0 : 0), y); ctx.closePath(); ctx.clip();
      waterOverlay(ctx, cam, t, 850, 0.78, st, 260); ctx.restore();
      // shoreline foam
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 5; ctx.beginPath(); for (let y = 850; y <= 1500; y += 30) { const x = S(y) + Math.sin(t * 3 + y * 0.05) * 4; y === 850 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
      rainRipples(ctx, cam, t, 600, 840, 1);
      if (u > 0.72) splash(ctx, bx + 20, 905, t, 0.72 * d + 0.0, 0.45, 4, 14);
    },
    events(d, ev) { stepEvents(ev, 0.2, 0.5 * d, 0.5, 'mud', 0.7); stepEvents(ev, 0.7 * d, d - 0.1, 0.5, 'wstep', 0.9); },
  },
  // ---------------------------------------------------------------- 5
  swept: {
    fade: [0.12, 0.1], warm: 0.05, vig: 0.65, rain: () => 1, shake: 1.5,
    amb: { rain: [1, 1], river: [1, 1.2], wind: [0.6, 0.7], heart: [0.3, 0.7] },
    cam: (t, u, d) => { const x = swX(t, d); return { cx: x + 190, cy: 650, z: lerp(1.12, 1.3, u), vz: 0.9, shake: 3 * seg(u, 0.18, 0.4) }; },
    paint(ctx, t, u, d, cam, E) {
      const st = 0.92, tF = 0.2 * d, fl = 330;
      farLand(ctx, cam, t, st, { hy: 470 });
      river(ctx, cam, t, 575, 880, st, fl);
      treeRow(ctx, cam, 0.95, 640, 71, 590, 0.9, st, t, 0.6);
      const x = swX(t, d), fall = ease(seg(t, tF, tF + 0.7)), rot = -1.3 * fall + (t > tF ? Math.sin(t * 3.1) * 0.07 : 0);
      const hipY = lerp(940 - 118, YW + 58, fall) + Math.sin(t * 2.7) * 7 * fall;
      const py = hipY + 118;
      const flail = t > tF;
      const hipX = x;
      const lb = (c, h) => { c.save(); c.translate(h[0], h[1]); c.rotate(-rot); drawLunchbox(c, [0, 0]); c.restore(); };
      const pose = { x, y: py, s: 1.25, face: 1, rot, headTilt: 1.0 * fall, t, mood: t < tF ? 'worried' : (Math.floor(t * 1.3) % 2 ? 'shout' : 'gasp'), wet: 0.9, look: [0.8, -0.4], noShadow: true, noBag: false, legFollow: true,
        armN: flail ? { to: [hipX - 130, YW - 230 + Math.sin(t * 5) * 14] } : 2.2 + Math.sin(t * 6) * 0.4,
        armF: flail ? { to: [hipX - 250, YW - 100 + Math.sin(t * 7) * 60] } : -0.6, propN: flail ? lb : lunch, legN: flail ? 0.35 + Math.sin(t * 8) * 0.4 : undefined, legF: flail ? -0.2 + Math.sin(t * 7 + 1) * 0.4 : undefined, stance: 0 };
      drawPerson(ctx, E.chars.boy, pose);
      waterOverlay(ctx, cam, t, YW, 0.82, st, fl);
      rainRipples(ctx, cam, t, 600, 850, 1);
      splash(ctx, x - 20, YW, t, tF + 0.15, 1.3, 1, 40);
      for (let k = 1; k < 9; k++) splash(ctx, swX(tF + 0.6 * k + 0.2, d) - 200 + (k % 3) * 60, YW, t, tF + 0.2 + 0.6 * k, 0.55, k + 3, 14);
    },
    events(d, ev) {
      const tF = 0.2 * d; ev.push({ t: tF + 0.1, type: 'splash', g: 1.2 });
      for (let k = 1; k < 9; k++) ev.push({ t: tF + 0.2 + 0.6 * k, type: 'splashS', g: 0.8 });
      ev.push({ t: 0.4, type: 'wstep', g: 0.9 }); ev.push({ t: 1.0, type: 'wstep', g: 0.9 });
    },
  },
  // ---------------------------------------------------------------- 6 / 7
  grass: grassScene('grab'),
  roots: grassScene('roots'),
  // ---------------------------------------------------------------- 8
  rescue: {
    fade: [0.1, 0.1], warm: 0.2, vig: 0.6, rain: () => 0.8,
    amb: { rain: [0.8, 0.7], river: [1, 0.9], wind: [0.5, 0.5], heart: [0.4, 0.3] },
    cam: (t, u) => ({ cx: lerp(740, 830, u), cy: 560, z: lerp(1.0, 1.22, ease(u)), vx: u < 0.42 ? lerp(520, 780, easeOut(u / 0.42)) : lerp(780, 810, u), vz: 0.72, shake: 1.5 }),
    paint(ctx, t, u, d, cam, E) {
      const st = 0.8, T = [880, 654];
      bankSetup(ctx, cam, t, st);
      // pulled phase
      const pp = ease(seg(u, 0.72, 1)), link = u > 0.62;
      const tearU = seg(u, 0.72, 0.8);
      tree(ctx, 560, 660, 2.0, st, Math.sin(t * 1.5) * 5, 3);
      // tuft
      const up = u < 0.72 ? 0.88 + 0.06 * seg(u, 0.3, 0.7) : 1;
      const tp = u < 0.72 ? tuft(ctx, T[0], T[1], { t, uproot: up, bend: 0.7, seed: 3 }) : [T[0] + 26 + tearU * 300, T[1] - 22 - tearU * 40 + tearU * tearU * 200];
      if (u >= 0.72) { ctx.save(); ctx.globalAlpha = 1 - tearU; ctx.translate(tp[0] - T[0] - 26, tp[1] - T[1] + 22); ctx.rotate(tearU * 2); tuft(ctx, T[0], T[1], { t, uproot: 1, bend: 0.9, seed: 3 }); ctx.restore(); }
      // boy
      const H0 = [tp[0] - 3, tp[1] + 10];
      const handPull = [lerp(H0[0], 800, pp), lerp(H0[1], 560, pp)];
      const hand = link ? [lerp(H0[0], handPull[0], 1), lerp(H0[1], handPull[1], 1)] : H0;
      const boyX = hand[0] + 112 - 52 * pp, boyY = 1079 - 330 * pp + Math.sin(t * 2.4) * 5 * (1 - pp);
      const boyHand = link ? hand : H0;
      const lbp = (c, h) => lunch(c, h);
      drawPerson(ctx, E.chars.boy, { x: boyX, y: boyY, s: 1.25, face: -1, t, mood: u < 0.62 ? 'cry' : 'scared', wet: 1, look: [-0.8, -0.6], noShadow: true, armN: { to: boyHand }, armF: { to: [boyX + 108, boyY - 560 + 70 * pp] }, propF: lbp, rot: -0.1 + 0.15 * pp });
      // man
      const run = u < 0.42, rx = lerp(180, 640, easeOut(seg(u, 0, 0.42)));
      const reach = ease(seg(u, 0.5, 0.62)), st2 = ease(seg(u, 0.38, 0.5)), lean = reach * 0.75 - ease(seg(u, 0.72, 1)) * 0.6;
      const mx = rx;
      const manP = { x: mx, y: 650, s: 1.4, face: 1, t, walk: t * 13, amp: run ? 1.25 : 0, stance: st2 * 1.0, rot: lean, mood: u < 0.38 ? 'shout' : 'determined', look: [0.7, 0.6], wet: 0.2, noShadow: false };
      if (!run) manP.armF = { to: [571, 430 - 20 * pp] };
      manP.armN = run ? undefined : { to: link ? hand : [lerp(mx + 190, H0[0] - 10, reach), lerp(mx * 0 + 520, H0[1] + 22, reach)] };
      drawPerson(ctx, E.chars.rescuer, manP);
      waterOverlay(ctx, cam, t, WATER, 0.8, st, 330);
      rainRipples(ctx, cam, t, 800, 1000, 1);
      if (u > 0.62) splash(ctx, boyX - 20, WATER, t, 0.62 * d, 0.7, 8, 22);
      if (u > 0.72) splash(ctx, boyX - 20, WATER - 10, t, 0.74 * d, 0.9, 9, 26);
      crumbs(ctx, T[0], T[1], t, 0.72 * d, 4, 10);
    },
    events(d, ev) {
      stepEvents(ev, 0.1, 0.42 * d, 0.24, 'mud', 0.9);
      ev.push({ t: 0.43 * d, type: 'thud', g: 1 }, { t: 0.5 * d, type: 'strain', g: 0.7 }, { t: 0.62 * d, type: 'grab', g: 1 }, { t: 0.62 * d + 0.1, type: 'splash', g: 0.8 }, { t: 0.72 * d, type: 'tear', g: 1 }, { t: 0.74 * d, type: 'splash', g: 1.2 });
      for (let k = 0; k < 4; k++) ev.push({ t: 0.78 * d + k * 0.35, type: 'splashS', g: 0.7 });
    },
  },
  // ---------------------------------------------------------------- 9
  safe: {
    fade: [0.25, 0.3], warm: 0.65, vig: 0.5, rain: (u) => lerp(0.5, 0.1, u),
    amb: { rain: [0.5, 0.12], river: [0.5, 0.35], wind: [0.3, 0.2], birds: [0, 0.5] },
    cam: (t, u) => ({ cx: lerp(930, 990, u), cy: 600, z: lerp(1.0, 1.14, u), vz: 0.85 }),
    paint(ctx, t, u, d, cam, E) {
      const st = lerp(0.62, 0.3, u);
      farLand(ctx, cam, t, st, { hy: 450 });
      river(ctx, cam, t, 560, 700, st, 220);
      const g = ctx.createLinearGradient(0, 690, 0, 1200); g.addColorStop(0, '#6e5538'); g.addColorStop(1, '#43321f');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cam.cx - 2400, 720);
      for (let x = cam.cx - 2400; x <= cam.cx + 2400; x += 60) ctx.lineTo(x, 705 + Math.sin(x * 0.006) * 14); ctx.lineTo(cam.cx + 2400, 1500); ctx.lineTo(cam.cx - 2400, 1500); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 4; ctx.beginPath(); for (let x = cam.cx - 1400; x <= cam.cx + 1400; x += 40) { const y = 702 + Math.sin(x * 0.006) * 14 + Math.sin(t * 2 + x * 0.02) * 2; x === cam.cx - 1400 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
      ctx.fillStyle = 'rgba(150,175,190,0.35)'; for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.ellipse(300 + k * 260, 880 + hash1(k) * 160, 90, 16, 0, 0, 7); ctx.fill(); }
      treeRow(ctx, cam, 1.0, 1100, 61, 730, 1.7, st, t, 0.4);
      const breathe = Math.sin(t * 5) * 0.03;
      // lunchbox lying on the mud
      ctx.save(); ctx.translate(985, 918); ctx.rotate(1.4); drawLunchbox(ctx, [0, -30]); ctx.restore();
      const relief = u > 0.5;
      const boy = drawPerson(ctx, E.chars.boy, { x: 1170, y: 925, s: 1.25, face: -1, sit: true, rot: 0.1 + breathe, t, mood: relief ? 'relief' : 'cry', wet: 1, headTilt: relief ? 0 : 0.18, look: relief ? [-0.8, 0] : [-0.2, 0.6], armN: { to: [1170 - 110, 925 - 118] }, armF: 0.1, noBag: false });
      const manP = { x: 800, y: 940, s: 1.4, face: 1, t, stance: 1.4, rot: 0.12, mood: relief ? 'kind' : 'worried', wet: 0.55, look: [0.7, 0.2] };
      const sh = [boy.shoulderN[0] - 10, boy.shoulderN[1] + 16];
      if (u > 0.55) {
        const ph = ease(seg(u, 0.55, 0.68));
        manP.armF = { to: sh }; manP.armN = { to: [lerp(900, 903, ph), lerp(800, 592, ph)] };
        manP.propN = (c, h) => { c.save(); c.translate(h[0], h[1] - 4); c.fillStyle = '#111'; rr(c, -9, -30, 20, 38, 5); c.fill(); c.fillStyle = '#7fd6ff'; rr(c, -6, -26, 14, 28, 3); c.fill(); c.restore(); };
        manP.mood = 'talk';
      } else manP.armN = { to: sh };
      drawPerson(ctx, E.chars.rescuer, manP);
      lightRays(ctx, cam, seg(u, 0.35, 0.9), t);
      rainRipples(ctx, cam, t, 575, 695, 0.6 * (1 - u));
    },
    events(d, ev) { ev.push({ t: 0.1, type: 'thud', g: 0.7 }); for (let k = 0; k < 8; k++) ev.push({ t: 0.6 + k * 0.7 + hash1(k) * 0.3, type: 'drip', g: 0.6 }); ev.push({ t: 0.55 * d, type: 'beep', g: 0.5 }, { t: 0.55 * d + 0.45, type: 'beep', g: 0.5 }); },
  },
  // ---------------------------------------------------------------- 10
  hands: {
    fade: [0.35, 0.25], warm: 0.9, vig: 0.65, rain: () => 0.12,
    amb: { rain: [0.2, 0.1], river: [0.2, 0.15], birds: [0.4, 0.5], wind: [0.1, 0.1] },
    cam: (t, u) => ({ cx: 960, cy: 540, z: lerp(1.0, 1.1, ease(u)), vz: 0.75 }),
    paint(ctx, t, u, d, cam, E) {
      const x0 = cam.cx - 2000;
      const g = ctx.createLinearGradient(0, 0, 0, 1080); g.addColorStop(0, '#2a3b48'); g.addColorStop(0.55, '#c98d52'); g.addColorStop(1, '#4a3a2a');
      ctx.fillStyle = g; ctx.fillRect(x0, -600, 4000, 2400);
      ctx.fillStyle = 'rgba(255,208,140,0.12)';
      for (let k = 0; k < 22; k++) { const x = hash1(k) * 2200 - 150 + Math.sin(t * 0.3 + k) * 12, y = hash1(k * 5) * 900, r = 20 + hash1(k * 3) * 60; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
      const skin = E.chars.rescuer.skin, bskin = E.chars.boy.skin;
      const C = [960, 600];
      // boy forearm + hand
      ctx.save(); ctx.translate(C[0] + 30, C[1] + 40); ctx.rotate(0.38 + Math.sin(t * 1.5) * 0.01);
      const sl = ctx.createLinearGradient(0, -70, 0, 70); sl.addColorStop(0, '#e8d4b0'); sl.addColorStop(1, '#a89170');
      ctx.fillStyle = sl; rr(ctx, 300, -78, 800, 156, 50); ctx.fill();
      const ag = ctx.createLinearGradient(0, -60, 0, 60); ag.addColorStop(0, shade(bskin, 0.12)); ag.addColorStop(1, shade(bskin, -0.15));
      ctx.fillStyle = ag; rr(ctx, 120, -58, 260, 116, 44); ctx.fill();
      rr(ctx, -60, -62, 220, 124, 50); ctx.fill();
      ctx.fillStyle = 'rgba(160,210,255,0.35)'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(160 + i * 55, -40 + (i % 2) * 70, 6, 3, 0, 0, 7); ctx.fill(); }
      ctx.restore();
      // man's forearm in black jacket + hand
      ctx.save(); ctx.translate(C[0] - 10, C[1] - 10); ctx.rotate(-0.42);
      const jg = ctx.createLinearGradient(0, -110, 0, 110); jg.addColorStop(0, '#2b2e36'); jg.addColorStop(0.4, '#14161b'); jg.addColorStop(1, '#0a0b0e');
      ctx.fillStyle = jg; rr(ctx, -1200, -118, 1000, 236, 60); ctx.fill();
      ctx.fillStyle = '#22d3ee'; ctx.fillRect(-460, -118, 12, 236);
      drawLogo(ctx, -330, 0, 40);
      ctx.fillStyle = '#1c1f26'; rr(ctx, -210, -112, 70, 224, 18); ctx.fill();
      const hg = ctx.createLinearGradient(0, -100, 0, 100); hg.addColorStop(0, shade(skin, 0.14)); hg.addColorStop(1, shade(skin, -0.2));
      ctx.fillStyle = hg; rr(ctx, -150, -96, 250, 192, 70); ctx.fill();
      for (let i = 0; i < 4; i++) { const fy = -86 + i * 46; ctx.fillStyle = hg; rr(ctx, 40, fy, 190 - i * 8, 48, 24); ctx.fill(); ctx.strokeStyle = 'rgba(80,40,10,0.35)'; ctx.lineWidth = 3; ctx.stroke(); }
      ctx.fillStyle = hg; ctx.save(); ctx.translate(-20, -84); ctx.rotate(0.22); rr(ctx, 0, -34, 190, 58, 29); ctx.fill(); ctx.strokeStyle = 'rgba(80,40,10,0.35)'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; rr(ctx, -80, -70, 150, 14, 7); ctx.fill();
      ctx.restore();
      // drips
      ctx.fillStyle = 'rgba(190,225,255,0.85)';
      for (let i = 0; i < 5; i++) { const q = ((t * 0.9 + i * 0.2) % 1); ctx.beginPath(); ctx.ellipse(C[0] + 70 + i * 36, C[1] + 130 + q * q * 420, 4, 7 + q * 8, 0, 0, 7); ctx.fill(); }
    },
    overlay(ctx, W, H, t, u, d, E) {
      const a = clamp(seg(t, 0.6, 1.8)); if (a <= 0) return;
      const v = E.fmt === 'v', fs = v ? W * 0.065 : H * 0.062;
      ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 24;
      ctx.fillStyle = '#fff'; ctx.font = `600 ${fs}px Montserrat`;
      const lines = v ? ['Sometimes, one hand', 'is all it takes', 'to save a life.'] : ['Sometimes, one hand is all', 'it takes to save a life.'];
      lines.forEach((l, i) => ctx.fillText(l, W / 2, (v ? H * 0.2 : H * 0.17) + i * fs * 1.3));
      ctx.restore();
    },
    noSubs: true,
    events(d, ev) { for (let k = 0; k < 7; k++) ev.push({ t: 0.5 + k * 0.62, type: 'drip', g: 0.8 }); ev.push({ t: 0.9, type: 'grab', g: 0.5 }); },
  },
  // ---------------------------------------------------------------- 11
  endcard: {
    fade: [0.4, 0.8], warm: 0.3, vig: 0.7, rain: () => 0,
    amb: { river: [0.15, 0.1], birds: [0.4, 0.5], wind: [0.1, 0.1] },
    cam: () => ({ cx: 960, cy: 540, z: 1, vz: 1 }),
    paint(ctx, t, u, d, cam) {
      const g = ctx.createLinearGradient(0, 0, 0, 1080); g.addColorStop(0, '#04131f'); g.addColorStop(0.6, '#08304a'); g.addColorStop(1, '#0a4a66');
      ctx.fillStyle = g; ctx.fillRect(cam.cx - 2000, -600, 4000, 2400);
      ctx.lineWidth = 2;
      for (let k = 0; k < 5; k++) { const q = ((t * 0.28 + k / 5) % 1); ctx.strokeStyle = `rgba(80,220,240,${0.35 * (1 - q)})`; ctx.beginPath(); ctx.ellipse(960, 560, 80 + q * 900, 20 + q * 230, 0, 0, 7); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(80,220,240,0.12)'; ctx.lineWidth = 3;
      for (let i = 0; i < 9; i++) { ctx.beginPath(); for (let x = -200; x <= 2200; x += 30) { const y = 760 + i * 36 + Math.sin(x / 120 + t * 0.9 + i) * 10; x === -200 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke(); }
    },
    overlay(ctx, W, H, t, u, d, E) {
      const v = E.fmt === 'v', sc = v ? W / 1080 * 1.0 : H / 1080;
      ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const a1 = clamp(seg(t, 0.4, 1.2)), cy = H * (v ? 0.36 : 0.36);
      const r = 120 * sc * (v ? 1.2 : 1) * (0.9 + 0.1 * ease(a1));
      ctx.globalAlpha = a1; drawLogo(ctx, W / 2, cy, r);
      ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 20; ctx.font = `700 ${(v ? 84 : 80) * sc}px Montserrat`;
      spacedText(ctx, 'AQUA SLASH', W / 2, cy + r * 1.6, 14 * sc);
      ctx.globalAlpha = clamp(seg(t, 1.2, 2.0)); ctx.shadowBlur = 0; ctx.fillStyle = '#c9f4fb'; ctx.font = `600 ${(v ? 38 : 40) * sc}px Montserrat`;
      if (v) { ctx.fillText('Water Safety Is', W / 2, cy + r * 2.5); ctx.fillText("Everyone's Responsibility.", W / 2, cy + r * 2.5 + 52 * sc); }
      else ctx.fillText("Water Safety Is Everyone's Responsibility.", W / 2, cy + r * 2.45);
      const by = H * (v ? 0.66 : 0.76);
      ctx.globalAlpha = clamp(seg(t, 2.5, 3.2)); ctx.fillStyle = '#7ee8f5'; ctx.font = `600 ${(v ? 46 : 46) * sc}px Montserrat`; ctx.fillText('Cut Through Fear of Water.', W / 2, by);
      ctx.globalAlpha = clamp(seg(t, 3.6, 4.3)); ctx.fillStyle = '#ffffff'; ctx.fillText('One Drop at a Time.', W / 2, by + 66 * sc);
      ctx.globalAlpha = clamp(seg(t, d - 1.7, d - 1.1)); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = `600 ${30 * sc}px Montserrat`; spacedText(ctx, 'THE END', W / 2, by + 150 * sc, 12 * sc);
      ctx.restore();
    },
    noSubs: true,
    events(d, ev) { ev.push({ t: 0.4, type: 'drip', g: 1 }, { t: 2.5, type: 'drip', g: 0.8 }, { t: 3.6, type: 'drip', g: 0.8 }); },
  },
};

function swX(t, d) {
  const tF = 0.2 * d;
  if (t < tF) return 1000 + t * 25;
  const k = t - tF;
  return 1000 + tF * 25 + 300 * k * easeOut(Math.min(1, k / 1.6));
}

function grassScene(stage) {
  const roots = stage === 'roots';
  return {
    fade: roots ? [0.08, 0.08] : [0.1, 0.08], warm: 0.1, vig: 0.7, rain: () => 1,
    amb: { rain: [1, 1], river: [1, 1.1], wind: [0.6, 0.7], heart: roots ? [0.7, 1] : [0.4, 0.7] },
    cam: (t, u) => roots
      ? { cx: 905, cy: 735, z: lerp(1.9, 2.45, ease(u)), vz: 0.6, vx: 960, shake: 2 + 7 * u * u }
      : { cx: 900, cy: 745, z: lerp(1.35, 1.65, ease(u)), vz: 0.7, vx: 940, shake: 2 },
    paint(ctx, t, u, d, cam, E) {
      const st = 0.92, T = [880, 654], up = tuftState(u, stage);
      bankSetup(ctx, cam, t, st);
      const tp = tuft(ctx, T[0], T[1], { t, uproot: up, bend: 0.3 + 0.55 * (roots ? 0.4 + u * 0.6 : u), seed: 3 });
      // boy pulled by the current, arm stretching
      const grab = roots ? 1 : ease(seg(u, 0.05, 0.6));
      const pullx = 12 * Math.sin(t * 2.3) + (roots ? 40 + 60 * up : 20 * u);
      const bx = tp[0] + 112 + pullx, by = 1079 + Math.sin(t * 2.6) * 7 - (roots ? 0 : 0);
      const reachFrom = [tp[0] - 70, tp[1] - 120 + Math.sin(t * 5) * 10];
      const hand = [lerp(reachFrom[0], tp[0] - 3, grab), lerp(reachFrom[1], tp[1] + 10, grab)];
      const info = drawPerson(ctx, E.chars.boy, {
        x: bx, y: by, s: 1.25, face: -1, t, noShadow: true, wet: 1, rot: -0.12 - 0.2 * (roots ? up : u), mood: roots ? (Math.floor(t * 2.2) % 2 ? 'cry' : 'scared') : (u < 0.15 ? 'scared' : u < 0.7 ? 'worried' : 'scared'),
        look: [-0.9, -0.7], armN: { to: hand }, armF: { to: [bx + 100, by - 540 + Math.sin(t * 6) * 6] }, propF: lunch, headTilt: 0.1,
      });
      // knuckles tightening around the grass
      const hp = info.handN; const tight = roots ? 0.6 + 0.4 * up : u;
      ctx.fillStyle = mixc(E.chars.boy.skin, '#f4e7d8', 0.55 * tight);
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(hp[0] - 12 + i * 8, hp[1] - 4 + (i % 2) * 3, 7, 0, 7); ctx.fill(); }
      ctx.strokeStyle = 'rgba(70,35,10,0.4)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hp[0] - 20, hp[1] + 6); ctx.lineTo(hp[0] + 14, hp[1] + 6); ctx.stroke();
      waterOverlay(ctx, cam, t, WATER, 0.78, st, 340);
      rainRipples(ctx, cam, t, 800, 1000, 1);
      for (let k = 0; k < 6; k++) splash(ctx, bx - 40 + k * 20, WATER - 4, t, 0.6 + k * 1.1, 0.5, 20 + k, 10);
      if (roots) for (const rt of rootTimes(d)) crumbs(ctx, T[0] + 20, T[1] + 30, t, rt, Math.round(rt * 10), 9);
    },
    events(d, ev) {
      if (!roots) { ev.push({ t: 0.5, type: 'grab', g: 0.9 }, { t: 0.55, type: 'splash', g: 0.7 }); for (let k = 0; k < 5; k++) ev.push({ t: 1.2 + k * 1.1, type: 'strain', g: 0.5 }); ev.push({ t: d - 1.2, type: 'tear', g: 0.5 }); }
      else { for (const rt of rootTimes(d)) ev.push({ t: rt, type: 'tear', g: 1 }); for (let k = 0; k < 4; k++) ev.push({ t: 0.5 + k * 1.3, type: 'strain', g: 0.7 }); }
      for (let k = 0; k < 5; k++) ev.push({ t: 0.6 + k * 1.1, type: 'splashS', g: 0.5 });
    },
  };
}

// ---------------------------------------------------------------- subtitles
export function drawSubtitle(ctx, W, H, fmt, text) {
  const v = fmt === 'v', fs = v ? 54 : 46;
  ctx.save(); ctx.font = `600 ${fs}px Montserrat`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const maxW = v ? W * 0.86 : W * 0.72, words = text.split(/\s+/), lines = []; let cur = '';
  for (const w of words) { const test = cur ? cur + ' ' + w : w; if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test; }
  lines.push(cur);
  // balance two lines
  const lh = fs * 1.28, yBase = v ? H - 430 - (lines.length - 1) * lh : H - 96 - (lines.length - 1) * lh;
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
  ctx.fillStyle = 'rgba(0,0,0,0.38)'; rr(ctx, W / 2 - widest / 2 - 34, yBase - fs * 0.95, widest + 68, lh * lines.length + fs * 0.35, 22); ctx.fill();
  lines.forEach((l, i) => { const y = yBase + i * lh; ctx.lineJoin = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.strokeText(l, W / 2, y); ctx.fillStyle = '#fff'; ctx.fillText(l, W / 2, y); });
  ctx.restore();
}

export function renderFrame(ctx, W, H, fmt, scene, t, E, cues, burnSubs) {
  const V = VISUALS[scene.visual], d = scene.dur, u = clamp(t / d);
  E.fmt = fmt;
  const c0 = V.cam(t, u, d, E);
  const k = fmt === 'v' ? H / 1080 : W / 1920;
  const z = c0.z * (fmt === 'v' ? (c0.vz ?? 0.8) : 1);
  const cx = fmt === 'v' ? (c0.vx ?? c0.cx) : c0.cx;
  const sh = c0.shake || 0, dx = (hash1(t * 31.7) - 0.5) * 2 * sh, dy = (hash1(t * 17.3 + 5) - 0.5) * 2 * sh;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.setTransform(k * z, 0, 0, k * z, W / 2 - k * z * (cx + dx), H / 2 - k * z * (c0.cy + dy));
  V.paint(ctx, t, u, d, { ...c0, cx }, E);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  Wd.rainOverlay(ctx, W, H, t, V.rain(u), fmt);
  Wd.grade(ctx, W, H, V.warm);
  Wd.vignette(ctx, W, H, V.vig);
  if (V.overlay) V.overlay(ctx, W, H, t, u, d, E);
  const [fi, fo] = V.fade, fa = Math.max(1 - clamp(t / fi), 1 - clamp((d - t) / fo));
  if (fa > 0) { ctx.fillStyle = `rgba(0,0,0,${fa})`; ctx.fillRect(0, 0, W, H); }
  return { burn: () => { const cue = cues.find((c) => t >= c.start && t < c.end); if (cue && !V.noSubs) drawSubtitle(ctx, W, H, fmt, cue.text); } };
}
export { YW };
