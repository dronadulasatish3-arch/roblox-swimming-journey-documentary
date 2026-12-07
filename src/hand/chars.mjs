// Roblox-inspired 3D-look character rig. One rig + fixed designs => identical identity in every scene.
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const easeOut = (t) => { t = clamp(t); return 1 - Math.pow(1 - t, 3); };
export const seg = (u, a, b) => clamp((u - a) / (b - a));
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const hash1 = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export function hex2rgb(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
export function rgb2hex(r, g, b) { return '#' + [r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join(''); }
export function mixc(a, b, t) { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)); }
export function shade(h, f) { return f >= 0 ? mixc(h, '#ffffff', f) : mixc(h, '#000000', -f); }
export const rgba = (h, a) => { const [r, g, b] = hex2rgb(h); return `rgba(${r},${g},${b},${a})`; };

export function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function hGrad(ctx, x, w, base, l = 0.14, d = 0.22) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, shade(base, l)); g.addColorStop(0.55, base); g.addColorStop(1, shade(base, -d));
  return g;
}

export const DEFAULT_SKIN = '#e2a566';
export function makeChars(palette = {}) {
  const skin = palette.skin || DEFAULT_SKIN;
  const hair = palette.hair || '#1d1210';
  return {
    rescuer: {
      id: 'rescuer', skin, hair, hairStyle: 'curly', beard: true, k: { head: 1, leg: 1, arm: 1 },
      top: '#15171c', sleeve: '#15171c', bottom: '#262a33', shoe: '#f2f4f6', shoeTop: '#1d2027', accent: '#22d3ee',
      jacket: true, longSleeve: true, seed: 11,
    },
    boy: {
      id: 'boy', skin: mixc(skin, '#f0b56e', 0.35), hair: '#1f130f', hairStyle: 'curly', k: { head: 1.2, leg: 0.8, arm: 0.86 },
      top: '#d8c3a0', sleeve: '#d8c3a0', bottom: '#2b2c3f', shoe: '#6b4a32', shoeTop: '#7a553a', accent: '#8c5a3a',
      bag: '#6a4430', seed: 7, longSleeve: false,
    },
    friend1: {
      id: 'friend1', skin: '#e6ad6a', hair: '#2a1812', hairStyle: 'swept', k: { head: 1.18, leg: 0.84, arm: 0.88 },
      top: '#d6c19e', sleeve: '#d6c19e', bottom: '#2d2f45', shoe: '#5a4636', shoeTop: '#6b5240', accent: '#23346b', bag: '#233a78', seed: 23,
    },
    friend2: {
      id: 'friend2', skin: '#e0a463', hair: '#1c1110', hairStyle: 'curly', glasses: true, k: { head: 1.2, leg: 0.84, arm: 0.88 },
      top: '#dac6a4', sleeve: '#dac6a4', bottom: '#2a2a3b', shoe: '#5f4a38', shoeTop: '#6e5442', accent: '#a82333', bag: '#a32535', seed: 31,
    },
  };
}

export function drawLogo(ctx, x, y, r, withText = false, textColor = '#ffffff', alpha = 1) {
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y);
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, '#3ee4f2'); g.addColorStop(1, '#0b6cc0');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = r * 0.07; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke();
  // water drop
  ctx.fillStyle = '#ffffff'; ctx.beginPath();
  ctx.moveTo(0, -r * 0.62);
  ctx.bezierCurveTo(r * 0.5, -r * 0.1, r * 0.46, r * 0.5, 0, r * 0.52);
  ctx.bezierCurveTo(-r * 0.46, r * 0.5, -r * 0.5, -r * 0.1, 0, -r * 0.62);
  ctx.fill();
  // slash
  ctx.strokeStyle = '#08243f'; ctx.lineWidth = r * 0.17; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-r * 0.62, r * 0.62); ctx.lineTo(r * 0.62, -r * 0.62); ctx.stroke();
  ctx.strokeStyle = '#3ee4f2'; ctx.lineWidth = r * 0.07;
  ctx.beginPath(); ctx.moveTo(-r * 0.62, r * 0.62); ctx.lineTo(r * 0.62, -r * 0.62); ctx.stroke();
  if (withText) {
    ctx.fillStyle = textColor; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = `700 ${r * 0.9}px Montserrat`;
    spacedText(ctx, 'AQUA SLASH', r * 1.4, 0, r * 0.12, 'left');
  }
  ctx.restore();
}
export function spacedText(ctx, text, x, y, spacing, align = 'center') {
  const widths = [...text].map((ch) => ctx.measureText(ch).width + spacing);
  const total = widths.reduce((a, b) => a + b, 0) - spacing;
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const prev = ctx.textAlign; ctx.textAlign = 'left';
  [...text].forEach((ch, i) => { ctx.fillText(ch, cx, y); cx += widths[i]; });
  ctx.textAlign = prev;
}

// ---------- body parts ----------
function limb(ctx, x, y, rotCanvas, len, w, cTop, cBot, split, opts = {}) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rotCanvas);
  const topLen = len * split;
  // upper part
  ctx.fillStyle = hGrad(ctx, -w / 2, w, cTop); rr(ctx, -w / 2, -6, w, topLen + 6, w * 0.3); ctx.fill();
  if (split < 1) { ctx.fillStyle = hGrad(ctx, -w / 2, w, cBot); rr(ctx, -w * 0.45, topLen - 8, w * 0.9, len - topLen + 8, w * 0.32); ctx.fill();
    // re-draw sleeve edge over skin for crisp cuff
    ctx.fillStyle = hGrad(ctx, -w / 2, w, cTop); rr(ctx, -w / 2, -6, w, topLen + 4, w * 0.3); ctx.fill(); }
  if (opts.cuff) { ctx.fillStyle = opts.cuff; rr(ctx, -w / 2 - 1, topLen - 10, w + 2, 12, 5); ctx.fill(); }
  if (opts.hand) { // hand
    ctx.fillStyle = hGrad(ctx, -w * 0.4, w * 0.8, opts.hand, 0.1, 0.2);
    rr(ctx, -w * 0.42, len - 6, w * 0.84, w * 0.9, w * 0.4); ctx.fill();
  }
  ctx.restore();
}
function shoe(ctx, x, y, c) {
  ctx.fillStyle = shade(c.shoeTop, 0); rr(ctx, x - 30, y - 22, 62, 24, 10); ctx.fill();
  ctx.fillStyle = c.shoe; rr(ctx, x - 32, y - 8, 68, 12, 6); ctx.fill();
  if (c.id === 'rescuer') { ctx.fillStyle = c.accent; rr(ctx, x - 18, y - 17, 36, 4, 2); ctx.fill(); }
}

function hairBack(ctx, c, hx, hy, hw, hh, wet, sway) {
  const col = shade(c.hair, -0.1 + 0.05 * wet);
  const R = rng(c.seed);
  if (c.hairStyle === 'curly') {
    const n = 34, big = c.id === 'rescuer' ? 1 : 1.12;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (1.02 + 0.96 * (i / (n - 1)));
      const rad = (18 + R() * 8) * big * (1 - wet * 0.25);
      const ex = hx + Math.cos(a) * (hw * 0.56) + (R() - 0.5) * 6;
      const ey = hy - hh * 0.06 + Math.sin(a) * (hh * 0.64) + (R() - 0.5) * 6;
      ctx.fillStyle = shade(col, (R() - 0.5) * 0.14); ctx.beginPath(); ctx.arc(ex + sway * 0.4, ey, rad, 0, 7); ctx.fill();
    }
  } else {
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(hx, hy - hh * 0.08, hw * 0.56, hh * 0.58, 0, Math.PI, 0); ctx.fill();
  }
}
function hairFront(ctx, c, hx, hy, hw, hh, wet) {
  const col = c.hair; const R = rng(c.seed + 99);
  if (c.hairStyle === 'curly') {
    const rows = [[-0.36, 12, 9], [-0.46, 14, 8], [-0.54, 11, 8]];
    for (const [yy, n, rad] of rows) {
      for (let i = 0; i < n; i++) {
        const x = hx + (i / (n - 1) - 0.5) * hw * 0.98 + (R() - 0.5) * 6;
        const y = hy + yy * hh + (R() - 0.5) * 8 + (yy === -0.36 ? Math.abs(i / (n - 1) - 0.5) * 16 : 0) + wet * 5;
        ctx.fillStyle = shade(col, (R() - 0.5) * 0.18 + 0.03); ctx.beginPath(); ctx.arc(x, y, rad + R() * 8, 0, 7); ctx.fill();
      }
    }
    // highlights
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(hx + (R() - 0.5) * hw * 0.8, hy - hh * 0.5 + R() * 18, 3 + R() * 3, 0, 7); ctx.fill(); }
  } else {
    // swept side hair
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(hx - hw * 0.52, hy - hh * 0.05);
    ctx.bezierCurveTo(hx - hw * 0.6, hy - hh * 0.62, hx + hw * 0.1, hy - hh * 0.78, hx + hw * 0.58, hy - hh * 0.32);
    ctx.bezierCurveTo(hx + hw * 0.3, hy - hh * 0.36, hx + hw * 0.1, hy - hh * 0.26, hx - hw * 0.16, hy - hh * 0.3);
    ctx.bezierCurveTo(hx - hw * 0.3, hy - hh * 0.2, hx - hw * 0.4, hy - hh * 0.2, hx - hw * 0.52, hy - hh * 0.05);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(hx - hw * 0.3 + i * 18, hy - hh * 0.42); ctx.quadraticCurveTo(hx + i * 10, hy - hh * 0.62, hx + hw * 0.3 + i * 4, hy - hh * 0.38); ctx.stroke(); }
  }
}

const MOODS = {
  smile: { brow: 0, by: 0, eye: 1, mouth: 'smile' },
  neutral: { brow: 0, by: 0, eye: 1, mouth: 'flat' },
  worried: { brow: 0.45, by: -2, eye: 1.08, mouth: 'frown' },
  scared: { brow: 0.6, by: -8, eye: 1.3, mouth: 'open' },
  gasp: { brow: 0.5, by: -9, eye: 1.35, mouth: 'big' },
  shout: { brow: -0.35, by: 0, eye: 1.05, mouth: 'big' },
  cry: { brow: 0.7, by: -3, eye: 0.85, mouth: 'cry', tears: true },
  determined: { brow: -0.45, by: 3, eye: 0.95, mouth: 'firm' },
  relief: { brow: 0.3, by: -2, eye: 1, mouth: 'soft' },
  kind: { brow: 0.22, by: -2, eye: 1, mouth: 'soft' },
  talk: { brow: 0.2, by: -1, eye: 1, mouth: 'open2' },
};

function face(ctx, c, hx, hy, hw, hh, p) {
  const m = MOODS[p.mood || 'smile'] || MOODS.smile;
  const look = p.look || [0, 0];
  const ex = 22 * (c.k.head > 1.1 ? 1.05 : 1);
  let es = m.eye;
  const blink = ((p.t || 0) + c.seed * 0.37) % 3.4 < 0.11;
  const ey = hy - 6;
  // brows
  ctx.strokeStyle = shade(c.hair, 0.0); ctx.lineWidth = c.id === 'rescuer' ? 8 : 6.5; ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    const bx = hx + s * ex, by = ey - 30 + m.by;
    ctx.beginPath(); ctx.moveTo(bx + s * 15, by + m.brow * 4); ctx.lineTo(bx - s * 14, by - m.brow * 9); ctx.stroke();
  }
  // eyes
  for (const s of [-1, 1]) {
    const x = hx + s * ex;
    ctx.fillStyle = '#fbf7f0'; ctx.beginPath(); ctx.ellipse(x, ey, 11.5 * es, (blink ? 1.5 : 14.5 * es), 0, 0, 7); ctx.fill();
    if (!blink) {
      ctx.fillStyle = '#2a170f'; ctx.beginPath(); ctx.arc(x + look[0] * 4, ey + look[1] * 4 + 1, 7.4 * es, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + look[0] * 4 - 2.5, ey + look[1] * 4 - 3, 2.4, 0, 7); ctx.fill();
    }
    // upper lid shadow
    ctx.strokeStyle = 'rgba(40,20,10,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, ey, 11.5 * es, 14.5 * es, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  }
  if (c.glasses) {
    ctx.strokeStyle = '#0d0d10'; ctx.lineWidth = 5;
    for (const s of [-1, 1]) { rr(ctx, hx + s * ex - 19, ey - 19, 38, 36, 10); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(hx - 3, ey - 3); ctx.lineTo(hx + 3, ey - 3); ctx.stroke();
  }
  // nose shade
  ctx.fillStyle = 'rgba(120,60,20,0.22)'; ctx.beginPath(); ctx.ellipse(hx + 2, hy + 12, 8, 5, 0, 0, 7); ctx.fill();
  // cheeks
  ctx.fillStyle = 'rgba(230,110,80,0.16)';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(hx + s * 34, hy + 16, 11, 7, 0, 0, 7); ctx.fill(); }
  // beard & moustache
  if (c.beard) {
    const bc = shade(c.hair, 0.04);
    ctx.fillStyle = bc; ctx.beginPath();
    ctx.moveTo(hx - hw / 2 + 2, hy - 8);
    ctx.bezierCurveTo(hx - hw / 2 - 2, hy + hh * 0.3, hx - hw * 0.34, hy + hh * 0.62, hx, hy + hh * 0.62);
    ctx.bezierCurveTo(hx + hw * 0.34, hy + hh * 0.62, hx + hw / 2 + 2, hy + hh * 0.3, hx + hw / 2 - 2, hy - 8);
    ctx.bezierCurveTo(hx + hw * 0.42, hy + 6, hx + hw * 0.3, hy + 8, hx + 18, hy + 20);
    ctx.lineTo(hx - 18, hy + 20);
    ctx.bezierCurveTo(hx - hw * 0.3, hy + 8, hx - hw * 0.42, hy + 6, hx - hw / 2 + 2, hy - 8);
    ctx.fill();
    // stubble texture
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; const R = rng(5); for (let i = 0; i < 40; i++) ctx.fillRect(hx - 38 + R() * 76, hy + 22 + R() * 30, 2, 2);
  }
  // mouth
  const my = hy + (c.beard ? 34 : 33);
  ctx.lineCap = 'round';
  const mouthCol = '#7a2a22';
  switch (m.mouth) {
    case 'smile': {
      if (c.beard) { ctx.fillStyle = '#3a1612'; ctx.beginPath(); ctx.moveTo(hx - 15, my - 2); ctx.quadraticCurveTo(hx, my + 16, hx + 15, my - 2); ctx.quadraticCurveTo(hx, my + 2, hx - 15, my - 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(hx - 11, my - 1, 22, 4); }
      else { ctx.fillStyle = '#5a1d1a'; ctx.beginPath(); ctx.moveTo(hx - 17, my - 5); ctx.quadraticCurveTo(hx, my + 20, hx + 17, my - 5); ctx.quadraticCurveTo(hx, my + 1, hx - 17, my - 5); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(hx - 13, my - 3); ctx.quadraticCurveTo(hx, my + 4, hx + 13, my - 3); ctx.lineTo(hx + 11, my + 1); ctx.quadraticCurveTo(hx, my + 7, hx - 11, my + 1); ctx.fill(); }
      break; }
    case 'soft': ctx.strokeStyle = c.beard ? '#4a1c16' : mouthCol; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(hx - 14, my); ctx.quadraticCurveTo(hx, my + 10, hx + 14, my); ctx.stroke(); break;
    case 'flat': ctx.strokeStyle = c.beard ? '#4a1c16' : mouthCol; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(hx - 11, my + 2); ctx.lineTo(hx + 11, my + 2); ctx.stroke(); break;
    case 'firm': ctx.strokeStyle = c.beard ? '#4a1c16' : mouthCol; ctx.lineWidth = 5.5; ctx.beginPath(); ctx.moveTo(hx - 13, my + 3); ctx.quadraticCurveTo(hx, my - 2, hx + 13, my + 3); ctx.stroke(); break;
    case 'frown': ctx.strokeStyle = c.beard ? '#4a1c16' : mouthCol; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(hx - 12, my + 6); ctx.quadraticCurveTo(hx, my - 4, hx + 12, my + 6); ctx.stroke(); break;
    case 'open': ctx.fillStyle = '#4a120f'; ctx.beginPath(); ctx.ellipse(hx, my + 4, 11, 13, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#c4504a'; ctx.beginPath(); ctx.ellipse(hx, my + 11, 7, 4, 0, 0, 7); ctx.fill(); break;
    case 'open2': ctx.fillStyle = '#4a120f'; ctx.beginPath(); ctx.ellipse(hx, my + 4, 11, 6 + 4 * Math.abs(Math.sin((p.t || 0) * 11)), 0, 0, 7); ctx.fill(); break;
    case 'big': ctx.fillStyle = '#4a120f'; ctx.beginPath(); ctx.ellipse(hx, my + 5, 15, 17, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#c4504a'; ctx.beginPath(); ctx.ellipse(hx, my + 14, 9, 5, 0, 0, 7); ctx.fill(); break;
    case 'cry': ctx.fillStyle = '#4a120f'; ctx.beginPath(); ctx.moveTo(hx - 15, my + 10); ctx.quadraticCurveTo(hx, my - 8, hx + 15, my + 10); ctx.quadraticCurveTo(hx, my + 4, hx - 15, my + 10); ctx.fill(); break;
  }
  if (m.tears) { ctx.fillStyle = 'rgba(170,215,255,0.8)'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(hx + s * 30, hy + 12 + ((p.t || 0) * 30) % 30, 4, 7, 0, 0, 7); ctx.fill(); } }
}

function drawHead(ctx, c, hx, hy, hw, hh, p) {
  const wet = p.wet || 0;
  hairBack(ctx, c, hx, hy, hw, hh, wet, p.sway || 0);
  ctx.fillStyle = hGrad(ctx, hx - hw / 2, hw, c.skin, 0.12, 0.2);
  rr(ctx, hx - hw / 2, hy - hh / 2, hw, hh, 30); ctx.fill();
  // ears
  ctx.fillStyle = shade(c.skin, -0.06);
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(hx + s * (hw / 2 + 1), hy + 2, 7, 13, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = hGrad(ctx, hx - hw / 2, hw, c.skin, 0.12, 0.2); rr(ctx, hx - hw / 2, hy - hh / 2, hw, hh, 30); ctx.fill();
  // jaw shadow & top light
  const sg = ctx.createLinearGradient(0, hy - hh / 2, 0, hy + hh / 2);
  sg.addColorStop(0, 'rgba(255,240,210,0.16)'); sg.addColorStop(0.6, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(90,40,10,0.22)');
  ctx.fillStyle = sg; rr(ctx, hx - hw / 2, hy - hh / 2, hw, hh, 30); ctx.fill();
  face(ctx, c, hx, hy, hw, hh, p);
  hairFront(ctx, c, hx, hy, hw, hh, wet);
  if (wet > 0.3) { ctx.fillStyle = 'rgba(190,220,255,0.7)'; const t = p.t || 0; for (let i = 0; i < 3; i++) { const q = (t * 0.8 + i * 0.33) % 1; ctx.beginPath(); ctx.ellipse(hx - 30 + i * 30, hy + 20 + q * 60, 2.4, 4.4, 0, 0, 7); ctx.fill(); } }
}

// Draw a full person. Origin (p.x,p.y) = feet centre on ground (or hips on floor if p.sit).
export function drawPerson(ctx, c, p) {
  const s = p.s ?? 1, face = p.face ?? 1, wet = p.wet || 0;
  const K = c.k;
  const legLen = 128 * K.leg, legW = 54, torsoH = 138 * (K.leg < 0.9 ? 0.92 : 1), torsoW = 118, headW = 100 * K.head, headH = 96 * K.head, armLen = 128 * K.arm, armW = 42;
  const swing = Math.sin(p.walk || 0) * (p.amp || 0);
  let legA = [p.legN ?? swing * 0.62, p.legF ?? -swing * 0.62];
  let hipH = legLen;
  if (p.stance) { const a = Math.acos(clamp(1 - 0.45 * p.stance, 0.3, 1)); legA = [a, -a * 0.85]; hipH = legLen * Math.cos(a); }
  if (p.sit) { legA = [p.legN ?? 1.42, p.legF ?? 1.3]; hipH = legW * 0.5; }
  const bob = p.sit || p.stance ? 0 : Math.abs(Math.sin(p.walk || 0)) * (p.amp || 0) * 6;
  const hipY = -hipH - bob;
  const pivot = [0, p.rotPivot ?? hipY];
  const shMin = [(torsoW / 2 + armW / 2 - 4), hipY - torsoH + 22];
  const col = (h) => shade(h, -0.28 * wet);
  const topC = col(c.top), sleeveC = col(c.sleeve), botC = col(c.bottom);
  const skinC = c.skin;

  ctx.save();
  ctx.translate(p.x, p.y); ctx.scale(s * face, s);
  if (p.rot) { ctx.translate(pivot[0], pivot[1]); ctx.rotate(p.rot); ctx.translate(-pivot[0], -pivot[1]); }
  // soft ground shadow
  if (!p.noShadow) { ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 6, 78, 14, 0, 0, 7); ctx.fill(); ctx.restore(); }

  // local->world mapping (for hand positions / targeting)
  const m0 = (lx, ly) => {
    let x = lx, y = ly;
    if (p.rot) { const dx = x - pivot[0], dy = y - pivot[1]; const cs = Math.cos(p.rot), sn = Math.sin(p.rot); x = pivot[0] + dx * cs - dy * sn; y = pivot[1] + dx * sn + dy * cs; }
    return [p.x + x * s * face, p.y + y * s];
  };
  const toLocal = (wx, wy) => {
    let x = ((wx - p.x) / (s * face)), y = (wy - p.y) / s;
    if (p.rot) { const dx = x - pivot[0], dy = y - pivot[1]; const cs = Math.cos(-p.rot), sn = Math.sin(-p.rot); x = pivot[0] + dx * cs - dy * sn; y = pivot[1] + dx * sn + dy * cs; }
    return [x, y];
  };
  const armSpec = (spec, shx, shy, auto) => {
    if (spec && typeof spec === 'object') {
      const [lx, ly] = toLocal(spec.to[0], spec.to[1]);
      const dx = lx - shx, dy = ly - shy; const d = Math.hypot(dx, dy);
      return { a: Math.atan2(dx, dy), len: armLen * clamp(d / armLen, 0.7, 1.7), hand: [lx, ly] };
    }
    const a = spec ?? auto;
    return { a, len: armLen, hand: [shx + Math.sin(a) * armLen, shy + Math.cos(a) * armLen] };
  };
  const shN = [shMin[0], shMin[1]], shF = [-shMin[0], shMin[1]];
  const aN = armSpec(p.armN, shN[0], shN[1], -swing * 0.55 + 0.08);
  const aF = armSpec(p.armF, shF[0], shF[1], swing * 0.55 - 0.08);

  const sleeveSplit = c.longSleeve ? 0.86 : 0.36;
  const drawArm = (sh, A, side) => limb(ctx, sh[0], sh[1], -A.a * (side) + 0, A.len, armW, sleeveC, skinC, sleeveSplit, { hand: skinC, cuff: c.jacket ? shade(c.top, 0.12) : null });
  // far arm (behind torso) -- mirrored sign handled: angle positive = toward facing (+x)
  const rotFor = (A, side) => -A.a;
  limb(ctx, shF[0], shF[1], rotFor(aF), aF.len, armW, sleeveC, skinC, sleeveSplit, { hand: skinC, cuff: c.jacket ? shade(c.top, 0.12) : null });
  // backpack behind torso
  if (c.bag && !p.noBag) {
    ctx.fillStyle = hGrad(ctx, -torsoW / 2 - 14, torsoW + 28, col(c.bag), 0.1, 0.25); rr(ctx, -torsoW / 2 - 12, hipY - torsoH + 8, torsoW + 24, torsoH - 8, 22); ctx.fill();
    ctx.fillStyle = shade(col(c.bag), -0.2); rr(ctx, -torsoW / 2 - 4, hipY - 56, torsoW + 8, 32, 8); ctx.fill();
  }
  // legs
  const legX = [27, -27];
  const cnt = p.legFollow ? 0 : (p.rot || 0);
  const drawLeg = (i) => {
    ctx.save(); ctx.translate(legX[i], hipY + 4); ctx.rotate(-legA[i] - cnt);
    ctx.fillStyle = hGrad(ctx, -legW / 2, legW, botC); rr(ctx, -legW / 2, -8, legW, legLen - 22 + 8 + (p.sit ? 0 : 0), 14); ctx.fill();
    if (c.id !== 'rescuer') { ctx.fillStyle = skinC; rr(ctx, -legW * 0.38, legLen * 0.5, legW * 0.76, legLen * 0.5 - 10, 10); ctx.fill(); ctx.fillStyle = hGrad(ctx, -legW / 2, legW, botC); rr(ctx, -legW / 2, -8, legW, legLen * 0.52, 14); ctx.fill(); }
    ctx.translate(0, legLen - 4); ctx.rotate(legA[i] + cnt);
    ctx.save(); ctx.rotate(-legA[i] * 0 ); shoe(ctx, 6, 0, { ...c, shoeTop: col(c.shoeTop), shoe: c.shoe }); ctx.restore();
    ctx.restore();
  };
  drawLeg(1); drawLeg(0);
  // torso
  const ty = hipY - torsoH;
  ctx.fillStyle = hGrad(ctx, -torsoW / 2, torsoW, topC, 0.14, 0.26); rr(ctx, -torsoW / 2, ty, torsoW, torsoH, 20); ctx.fill();
  const tg = ctx.createLinearGradient(0, ty, 0, ty + torsoH); tg.addColorStop(0, 'rgba(255,255,255,0.10)'); tg.addColorStop(1, 'rgba(0,0,0,0.18)'); ctx.fillStyle = tg; rr(ctx, -torsoW / 2, ty, torsoW, torsoH, 20); ctx.fill();
  // belt / hem
  ctx.fillStyle = shade(botC, -0.1); rr(ctx, -torsoW / 2 + 2, hipY - 14, torsoW - 4, 16, 6); ctx.fill();
  if (c.jacket) {
    ctx.strokeStyle = shade(c.top, 0.22); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, ty + 6); ctx.lineTo(0, hipY - 14); ctx.stroke();
    ctx.fillStyle = shade(c.top, 0.1); rr(ctx, -34, ty - 4, 68, 22, 10); ctx.fill(); // collar
    ctx.strokeStyle = c.accent; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(-torsoW / 2 + 4, hipY - 38); ctx.lineTo(torsoW / 2 - 4, hipY - 38); ctx.stroke();
    drawLogo(ctx, -26, ty + 46, 17); // Aqua Slash logo on chest
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.font = '700 8px Montserrat'; ctx.textAlign = 'center'; ctx.fillText('AQUA SLASH', -26, ty + 75);
  } else {
    ctx.strokeStyle = shade(c.top, -0.16); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, ty + 12); ctx.lineTo(0, hipY - 14); ctx.stroke();
    ctx.fillStyle = shade(c.top, -0.05); ctx.beginPath(); ctx.moveTo(-26, ty); ctx.lineTo(0, ty + 26); ctx.lineTo(26, ty); ctx.lineTo(18, ty - 6); ctx.lineTo(0, ty + 10); ctx.lineTo(-18, ty - 6); ctx.fill();
    ctx.fillStyle = shade(c.top, -0.22); for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, ty + 44 + i * 30, 3, 0, 7); ctx.fill(); }
    if (c.bag && !p.noBag) { ctx.fillStyle = shade(col(c.bag), -0.05); rr(ctx, -torsoW / 2 + 10, ty, 15, torsoH * 0.78, 6); ctx.fill(); rr(ctx, torsoW / 2 - 25, ty, 15, torsoH * 0.78, 6); ctx.fill(); }
  }
  // neck
  ctx.fillStyle = shade(skinC, -0.1); rr(ctx, -18, ty - 12, 36, 20, 6); ctx.fill();
  // near arm
  limb(ctx, shN[0], shN[1], rotFor(aN), aN.len, armW, sleeveC, skinC, sleeveSplit, { hand: skinC, cuff: c.jacket ? shade(c.top, 0.12) : null });
  // head
  const hx = (p.headX || 0) + 3, hy = ty - 6 - headH / 2 + (p.headDrop || 0);
  ctx.save(); ctx.translate(0, ty - 6); ctx.rotate(p.headTilt || 0); ctx.translate(0, -(ty - 6));
  drawHead(ctx, c, hx, hy, headW, headH, { ...p, wet });
  ctx.restore();
  // props held (drawn upright in the person's frame)
  if (p.propN) p.propN(ctx, aN.hand, s, face);
  if (p.propF) p.propF(ctx, aF.hand, s, face);
  ctx.restore();
  return { handN: m0(aN.hand[0], aN.hand[1] + 6), handF: m0(aF.hand[0], aF.hand[1] + 6), head: m0(hx, hy), headTop: m0(hx, hy - headH / 2), shoulderN: m0(shN[0], shN[1]), toLocal };
}

export function drawLunchbox(ctx, hand, s = 1) {
  const x = hand[0], y = hand[1] + 10;
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = '#b9bcc2'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 8, 20, Math.PI, 0); ctx.stroke();
  const g = ctx.createLinearGradient(-32, 0, 32, 0); g.addColorStop(0, '#f0a63a'); g.addColorStop(0.6, '#e0861e'); g.addColorStop(1, '#a95d12');
  ctx.fillStyle = g; rr(ctx, -32, 8, 64, 52, 10); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; rr(ctx, -28, 12, 56, 7, 4); ctx.fill();
  ctx.fillStyle = '#7a420d'; rr(ctx, -32, 30, 64, 5, 2); ctx.fill();
  ctx.fillStyle = '#d6d9de'; rr(ctx, -6, 24, 12, 14, 4); ctx.fill();
  ctx.restore();
}
