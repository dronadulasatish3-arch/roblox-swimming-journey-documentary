import { clamp, lerp, mixc, shade, rgba, rr, hash1, rng } from './chars.mjs';

export function layer(ctx, cam, f, fn) {
  ctx.save(); ctx.translate(cam.cx * (1 - f), 0); fn(cam.cx * f); ctx.restore();
}

export function sky(ctx, cam, storm, hy = 620, t = 0) {
  const x0 = cam.cx - 2600, w = 5200;
  const top = mixc('#4a82c4', '#222c36', storm), mid = mixc('#f0b56c', '#56646e', storm), hor = mixc('#ffe0ac', '#8d9aa1', storm);
  const g = ctx.createLinearGradient(0, -700, 0, hy);
  g.addColorStop(0, top); g.addColorStop(0.62, mid); g.addColorStop(1, hor);
  ctx.fillStyle = g; ctx.fillRect(x0, -900, w, hy + 902);
  if (storm < 0.7) {
    const a = 1 - storm / 0.7;
    layer(ctx, cam, 0.08, () => {
      const sx = 1150, sy = hy - 280;
      const rg = ctx.createRadialGradient(sx, sy, 10, sx, sy, 520);
      rg.addColorStop(0, `rgba(255,244,205,${0.95 * a})`); rg.addColorStop(0.2, `rgba(255,214,140,${0.5 * a})`); rg.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = rg; ctx.fillRect(sx - 600, sy - 600, 1200, 1200);
      ctx.fillStyle = `rgba(255,250,225,${a})`; ctx.beginPath(); ctx.arc(sx, sy, 46, 0, 7); ctx.fill();
    });
  }
}
export function clouds(ctx, cam, t, storm) {
  const col = mixc('#fff1d8', '#3e4952', storm), col2 = mixc('#f6c991', '#2c353d', storm);
  layer(ctx, cam, 0.2, (c) => {
    const n = 11;
    for (let i = 0; i < n; i++) {
      const span = 3600;
      let x = ((i * 337 + t * (6 + (i % 4) * 3)) % span) - 1400 + c - 300;
      const y = 60 + ((i * 83) % 300) - storm * 40, s = 0.8 + (i % 3) * 0.35 + storm * 0.5;
      ctx.globalAlpha = 0.55 + storm * 0.4;
      for (let k = 0; k < 6; k++) {
        const ox = (k - 2.5) * 70 * s, oy = Math.sin(k * 1.7) * 18 * s, r = (62 - Math.abs(k - 2.5) * 9) * s;
        ctx.fillStyle = k % 2 ? col : col2; ctx.beginPath(); ctx.ellipse(x + ox, y + oy, r * 1.35, r * 0.62, 0, 0, 7); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  });
}
export function hills(ctx, cam, f, baseY, amp, color, seed = 0) {
  layer(ctx, cam, f, (c) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(c - 1600, 1400); 
    for (let x = c - 1600; x <= c + 1600; x += 40) ctx.lineTo(x, baseY - (Math.sin(x * 0.0021 + seed) * 0.5 + 0.5) * amp - Math.sin(x * 0.0063 + seed * 2) * amp * 0.22);
    ctx.lineTo(c + 1600, 1400); ctx.closePath(); ctx.fill();
  });
}
export function tree(ctx, x, y, s, storm, sway = 0, seed = 0) {
  const leaf = mixc('#5e9a43', '#38573f', storm), lit = mixc('#92c75a', '#587d57', storm);
  ctx.fillStyle = '#5a3b26'; rr(ctx, x - 11 * s, y - 120 * s, 22 * s, 122 * s, 6 * s); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; rr(ctx, x + 2 * s, y - 120 * s, 9 * s, 122 * s, 4 * s); ctx.fill();
  const R = rng(seed + 3);
  const blobs = [[0, -190, 78], [-62, -150, 60], [62, -152, 62], [-10, -240, 58], [36, -205, 54]];
  for (const [bx, by, r] of blobs) {
    const px = x + (bx + sway * (1 - by / -260)) * s, py = y + by * s, rad = r * s;
    const g = ctx.createRadialGradient(px - rad * 0.35, py - rad * 0.4, rad * 0.1, px, py, rad);
    g.addColorStop(0, lit); g.addColorStop(1, leaf);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, rad, 0, 7); ctx.fill();
  }
}
export function treeRow(ctx, cam, f, spacing, seed, baseY, s, storm, t, dens = 0.8) {
  layer(ctx, cam, f, (c) => {
    const i0 = Math.floor((c - 1300) / spacing), i1 = Math.ceil((c + 1300) / spacing);
    for (let i = i0; i <= i1; i++) {
      if (hash1(i * 3.7 + seed) > dens) continue;
      const x = i * spacing + (hash1(i + seed) - 0.5) * spacing * 0.6, sc = s * (0.8 + hash1(i * 1.3 + seed) * 0.5);
      tree(ctx, x, baseY, sc, storm, Math.sin(t * 1.3 + i) * (3 + storm * 7), i);
    }
  });
}
export function house(ctx, x, y, s, seed, storm, t = 0) {
  const wc = ['#d2ad80', '#c79d71', '#dcc095'][seed % 3], w = 240 * s, h = 150 * s;
  const wcol = mixc(wc, '#55606a', storm * 0.5);
  ctx.fillStyle = mixc(wcol, '#000', 0.25); ctx.beginPath(); ctx.moveTo(x + w / 2, y - h); ctx.lineTo(x + w / 2 + 54 * s, y - h - 18 * s); ctx.lineTo(x + w / 2 + 54 * s, y - 18 * s); ctx.lineTo(x + w / 2, y); ctx.fill();
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0); g.addColorStop(0, shade(wcol, 0.1)); g.addColorStop(1, shade(wcol, -0.1));
  ctx.fillStyle = g; ctx.fillRect(x - w / 2, y - h, w, h);
  const roof = mixc('#a94f2e', '#4d4440', storm * 0.5);
  ctx.fillStyle = mixc(roof, '#000', 0.25); ctx.beginPath(); ctx.moveTo(x, y - h - 96 * s); ctx.lineTo(x + 54 * s, y - h - 114 * s); ctx.lineTo(x + w / 2 + 78 * s, y - h - 12 * s); ctx.lineTo(x + w / 2 + 26 * s, y - h + 8 * s); ctx.fill();
  ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(x - w / 2 - 26 * s, y - h + 8 * s); ctx.lineTo(x, y - h - 96 * s); ctx.lineTo(x + w / 2 + 26 * s, y - h + 8 * s); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 2 * s; for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(x - w / 2 - 26 * s + i * 14 * s, y - h + 8 * s - i * 19 * s); ctx.lineTo(x + w / 2 + 26 * s - i * 14 * s, y - h + 8 * s - i * 19 * s); ctx.stroke(); }
  ctx.fillStyle = '#5a3a24'; rr(ctx, x - 80 * s, y - 88 * s, 46 * s, 88 * s, 5 * s); ctx.fill();
  ctx.fillStyle = storm > 0.45 ? '#ffcf7e' : '#9bc6dc'; rr(ctx, x + 30 * s, y - 108 * s, 56 * s, 48 * s, 5 * s); ctx.fill();
  ctx.strokeStyle = '#5a3a24'; ctx.lineWidth = 4 * s; ctx.strokeRect(x + 30 * s, y - 108 * s, 56 * s, 48 * s);
  if (storm < 0.4 && seed % 2 === 0) {
    ctx.fillStyle = '#7a5440'; ctx.fillRect(x + w * 0.22, y - h - 110 * s, 22 * s, 50 * s);
    for (let i = 0; i < 6; i++) { const q = ((t * 0.25 + i / 6) % 1); ctx.fillStyle = `rgba(235,235,235,${0.35 * (1 - q)})`; ctx.beginPath(); ctx.arc(x + w * 0.22 + 11 * s + Math.sin(q * 6 + i) * 14 * s + q * 40, y - h - 120 * s - q * 150 * s, (10 + q * 28) * s, 0, 7); ctx.fill(); }
  }
}
export function houseRow(ctx, cam, f, spacing, seed, baseY, s, storm, t) {
  layer(ctx, cam, f, (c) => {
    const i0 = Math.floor((c - 1300) / spacing), i1 = Math.ceil((c + 1300) / spacing);
    for (let i = i0; i <= i1; i++) { if (hash1(i * 2.3 + seed) > 0.7) continue; house(ctx, i * spacing + hash1(i + seed) * 80, baseY, s * (0.85 + hash1(i * 5 + seed) * 0.35), Math.abs(i), storm, t); }
  });
}
export function farLand(ctx, cam, t, storm, o = {}) {
  const hy = o.hy ?? 620;
  sky(ctx, cam, storm, hy, t); clouds(ctx, cam, t, storm);
  hills(ctx, cam, 0.12, hy - 20, 150, mixc('#8fb0b0', '#4b5a60', storm), 1);
  hills(ctx, cam, 0.25, hy + 10, 110, mixc('#7ea565', '#3d5848', storm), 4);
  if (o.houses !== false) houseRow(ctx, cam, 0.45, 640, 5, hy + 90, 0.62, storm, t);
  treeRow(ctx, cam, 0.5, 300, 9, hy + 100, 0.55, storm, t, 0.8);
}
export function land(ctx, cam, topY, c1, c2, o = {}) {
  const x0 = cam.cx - 2400, g = ctx.createLinearGradient(0, topY, 0, topY + 520);
  g.addColorStop(0, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.fillRect(x0, topY, 4800, 1500 - topY);
  if (o.tufts !== false) {
    ctx.strokeStyle = shade(c2, -0.12); ctx.lineWidth = 3;
    const i0 = Math.floor((cam.cx - 1300) / 55), i1 = Math.ceil((cam.cx + 1300) / 55);
    for (let i = i0; i <= i1; i++) for (let k = 0; k < 3; k++) {
      const x = i * 55 + hash1(i * 7 + k) * 55, y = topY + 20 + hash1(i * 3 + k * 9) * 470, h = 8 + hash1(i + k * 5) * 18 * (0.4 + (y - topY) / 500);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y - h); ctx.moveTo(x, y); ctx.lineTo(x + 4, y - h * 0.8); ctx.stroke();
    }
  }
}
export function dirtPath(ctx, cam, y0, y1, color) {
  const x0 = cam.cx - 2400, x1 = cam.cx + 2400;
  const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, shade(color, 0.08)); g.addColorStop(1, shade(color, -0.12));
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0, y0);
  for (let x = x0; x <= x1; x += 80) ctx.lineTo(x, y0 + Math.sin(x * 0.004) * 12);
  ctx.lineTo(x1, y1 + 600); ctx.lineTo(x0, y1 + 600); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let i = Math.floor((cam.cx - 1300) / 90); i < (cam.cx + 1300) / 90; i++) { ctx.beginPath(); ctx.ellipse(i * 90 + hash1(i) * 60, y0 + 30 + hash1(i * 2) * (y1 - y0), 24, 5, 0, 0, 7); ctx.fill(); }
}
export function fence(ctx, cam, y, t) {
  const sp = 180, i0 = Math.floor((cam.cx - 1300) / sp), i1 = Math.ceil((cam.cx + 1300) / sp);
  ctx.fillStyle = '#6a4a31';
  ctx.fillRect(i0 * sp, y - 70, (i1 - i0 + 1) * sp, 9); ctx.fillRect(i0 * sp, y - 38, (i1 - i0 + 1) * sp, 9);
  for (let i = i0; i <= i1; i++) { ctx.fillStyle = '#7a5538'; rr(ctx, i * sp - 8, y - 100, 16, 106, 4); ctx.fill(); }
}

// ---------- water ----------
export function wave(x, t, flow) { return Math.sin((x - flow * t * 0.7) / 90) * 7 + Math.sin((x - flow * t * 1.1) / 37 + 1) * 3.5; }
export function river(ctx, cam, t, y0, y1, storm, flow = 200) {
  const x0 = cam.cx - 2400, x1 = cam.cx + 2400;
  const far = mixc('#6da0b4', '#76817d', storm), near = mixc('#3a7a95', '#54482f', storm * 0.95);
  const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, far); g.addColorStop(1, near);
  ctx.fillStyle = g; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  const N = 16;
  for (let i = 0; i < N; i++) {
    const fr = i / N, y = y0 + (y1 - y0) * Math.pow(fr, 1.35), amp = 1.5 + fr * 7, wl = 50 + fr * 120, sp = flow * (0.55 + fr * 0.9);
    for (const [dy, col, lw] of [[5, `rgba(0,15,25,${0.10 + 0.05 * storm})`, 2 + fr * 4], [0, `rgba(255,255,255,${0.07 + 0.11 * fr + 0.03 * storm})`, 1.5 + fr * 3.5]]) {
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
      for (let x = x0; x <= x1; x += 30) { const yy = y + dy + Math.sin((x - sp * t) / wl + i * 1.7) * amp; x === x0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); }
      ctx.stroke();
    }
  }
  ctx.strokeStyle = `rgba(255,255,255,${0.25 + storm * 0.2})`; ctx.lineCap = 'round';
  for (let k = 0; k < 70; k++) {
    const fr = Math.pow(hash1(k * 1.9), 1.2), y = y0 + (y1 - y0) * fr, sp = flow * (0.7 + fr * 0.9 + hash1(k) * 0.2);
    const x = x0 + (((hash1(k * 5.3) * 4800 + sp * t) % 4800) + 4800) % 4800, len = 14 + fr * 70;
    ctx.lineWidth = 2 + fr * 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + 1); ctx.stroke();
  }
}
export function rainRipples(ctx, cam, t, y0, y1, amt) {
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
  const n = Math.floor(70 * amt);
  for (let k = 0; k < n; k++) {
    const life = 0.7, ph = ((t / life + hash1(k * 3.3)) % 1), idx = Math.floor(t / life + hash1(k * 3.3));
    const x = cam.cx - 1100 + hash1(k * 7.1 + idx * 1.7) * 2200, fr = Math.pow(hash1(k * 2.9 + idx * 3.1), 1.2), y = y0 + (y1 - y0) * fr;
    ctx.globalAlpha = (1 - ph) * 0.8; ctx.beginPath(); ctx.ellipse(x, y, (6 + ph * 30) * (0.5 + fr), (2 + ph * 8) * (0.5 + fr), 0, 0, 7); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
export function waterOverlay(ctx, cam, t, yTop, alpha, storm, flow = 200) {
  const x0 = cam.cx - 2400, x1 = cam.cx + 2400;
  const c0 = mixc('#4a95ab', '#6b6045', storm), c1 = mixc('#235e78', '#3f3524', storm);
  const g = ctx.createLinearGradient(0, yTop, 0, yTop + 420);
  g.addColorStop(0, rgba(c0, alpha)); g.addColorStop(1, rgba(c1, Math.min(1, alpha + 0.12)));
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0, 1500);
  for (let x = x0; x <= x1; x += 24) ctx.lineTo(x, yTop + wave(x, t, flow));
  ctx.lineTo(x1, 1500); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 4; ctx.beginPath();
  for (let x = x0; x <= x1; x += 24) { const y = yTop + wave(x, t, flow); x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 3;
  for (let i = 1; i < 7; i++) { ctx.beginPath(); for (let x = x0; x <= x1; x += 30) { const y = yTop + i * 30 + Math.sin((x - flow * t * (0.8 + i * 0.12)) / (70 + i * 25) + i) * (4 + i); x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke(); }
  // foam patches
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  for (let k = 0; k < 40; k++) { const x = x0 + (((hash1(k * 4.1) * 4800 + flow * t * 1.1) % 4800) + 4800) % 4800, y = yTop + wave(x, t, flow) + hash1(k) * 90; ctx.beginPath(); ctx.ellipse(x, y, 10 + hash1(k * 2) * 24, 3 + hash1(k * 3) * 4, 0, 0, 7); ctx.fill(); }
}
export function splash(ctx, x, y, t, t0, power = 1, seed = 1, n = 28) {
  const dt = t - t0; if (dt < 0 || dt > 1.5) return;
  const R = rng(seed * 977), fade = 1 - dt / 1.5;
  ctx.fillStyle = `rgba(235,246,255,${0.9 * fade})`;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * (0.12 + R() * 0.76), sp = (220 + R() * 380) * power, r = 2.5 + R() * 4.5;
    const px = x + Math.cos(a) * sp * dt * 0.9, py = y + Math.sin(a) * sp * dt + 0.5 * 1700 * dt * dt;
    ctx.beginPath(); ctx.arc(px, py, r * (1 - dt * 0.3), 0, 7); ctx.fill();
  }
  ctx.strokeStyle = `rgba(255,255,255,${0.7 * fade})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y + 4, 20 + dt * 170 * power, 5 + dt * 40 * power, 0, 0, 7); ctx.stroke();
}

// ---------- bank wall (seen across the river), grass tuft with roots ----------
export function bankWall(ctx, cam, lipY, waterY, t) {
  const x0 = cam.cx - 2400, x1 = cam.cx + 2400;
  // land on top
  const lg = ctx.createLinearGradient(0, lipY - 120, 0, lipY); lg.addColorStop(0, '#6f9d4d'); lg.addColorStop(1, '#4e7a38');
  ctx.fillStyle = lg; ctx.fillRect(x0, lipY - 120, x1 - x0, 125);
  // wall face
  const g = ctx.createLinearGradient(0, lipY, 0, waterY + 80);
  g.addColorStop(0, '#6a4a30'); g.addColorStop(0.55, '#54392a'); g.addColorStop(1, '#3a2a20');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0, lipY);
  for (let x = x0; x <= x1; x += 30) ctx.lineTo(x, lipY + Math.sin(x * 0.017) * 5 + Math.sin(x * 0.05) * 3);
  ctx.lineTo(x1, waterY + 100); ctx.lineTo(x0, waterY + 100); ctx.closePath(); ctx.fill();
  // strata + cracks
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); for (let x = x0; x <= x1; x += 40) { const y = lipY + 38 + i * 36 + Math.sin(x * 0.01 + i * 2) * 6; x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke(); }
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let k = Math.floor((cam.cx - 1300) / 70); k < (cam.cx + 1300) / 70; k++) { ctx.beginPath(); ctx.ellipse(k * 70 + hash1(k) * 50, lipY + 20 + hash1(k * 3) * (waterY - lipY), 20 + hash1(k * 2) * 16, 7, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  for (let k = Math.floor((cam.cx - 1300) / 130); k < (cam.cx + 1300) / 130; k++) { ctx.fillRect(k * 130 + hash1(k * 9) * 60, lipY + 10, 3, 30 + hash1(k) * 90); }
  // grass fringe on lip
  ctx.strokeStyle = '#4f8a3a'; ctx.lineWidth = 4;
  for (let i = Math.floor((cam.cx - 1300) / 16); i < (cam.cx + 1300) / 16; i++) {
    const x = i * 16 + hash1(i) * 10, h = 14 + hash1(i * 3) * 24; ctx.beginPath(); ctx.moveTo(x, lipY + 2); ctx.lineTo(x + Math.sin(t * 2 + i) * 4 + 4, lipY - h); ctx.stroke();
  }
}
// roots: returns hand attach point
export function tuft(ctx, x, y, o) {
  const { t = 0, uproot = 0, bend = 0.3, seed = 3, nRoots = 9 } = o;
  const R = rng(seed);
  const bx = x + uproot * 26, by = y - uproot * 22;
  // roots (pale), progressively snapping
  for (let i = 0; i < nRoots; i++) {
    const snapAt = ((i + 1) / (nRoots + 1)) * 0.92 + 0.04, len = 70 + R() * 70, ang = Math.PI * (0.5 + (R() - 0.5) * 0.9), wob = R() * 6;
    const broken = uproot > snapAt, stretch = broken ? 0.28 : 1 + uproot * 0.35;
    const L = len * stretch;
    ctx.strokeStyle = broken ? '#a9936c' : '#e9ddb9'; ctx.lineWidth = broken ? 2.5 : 3.2 - (uproot > snapAt - 0.12 ? 0.6 : 0); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx, by);
    const jitter = !broken && uproot > snapAt - 0.15 ? Math.sin(t * 40 + i) * 2.5 : 0;
    ctx.quadraticCurveTo(bx + Math.cos(ang) * L * 0.5 + wob * (broken ? 0 : 1) + jitter, by + Math.sin(ang) * L * 0.5, bx + Math.cos(ang) * L * (broken ? 0.9 : 0.72) * (broken ? 0.6 : 1), by + Math.sin(ang) * L);
    ctx.stroke();
    if (!broken) { ctx.strokeStyle = 'rgba(233,221,185,0.6)'; ctx.lineWidth = 1.2; for (let k = 1; k < 4; k++) { const f = k / 4; ctx.beginPath(); ctx.moveTo(bx + Math.cos(ang) * L * 0.6 * f, by + Math.sin(ang) * L * 0.7 * f); ctx.lineTo(bx + Math.cos(ang) * L * 0.6 * f + 12 * (k % 2 ? 1 : -1), by + Math.sin(ang) * L * 0.7 * f + 10); ctx.stroke(); } }
  }
  // mud clump at the base
  ctx.fillStyle = '#4a3322'; ctx.beginPath(); ctx.ellipse(bx, by + 6, 34 - uproot * 6, 14, 0, 0, 7); ctx.fill();
  // blades
  for (let i = 0; i < 16; i++) {
    const a = (R() - 0.5) * 1.3, h = 70 + R() * 55, sway = Math.sin(t * 5 + i) * 6 * (0.5 + bend);
    const tipx = bx + Math.sin(a) * h * 0.6 + bend * 70 * (h / 120) + sway, tipy = by - Math.cos(a) * h * (1 - bend * 0.25);
    const g = ctx.createLinearGradient(bx, by, tipx, tipy); g.addColorStop(0, '#2f6a2a'); g.addColorStop(1, '#8fcf55');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(bx - 6 + R() * 4, by + 2);
    ctx.quadraticCurveTo(bx + (tipx - bx) * 0.3, by - h * 0.5, tipx, tipy); ctx.quadraticCurveTo(bx + (tipx - bx) * 0.5 + 8, by - h * 0.45, bx + 6, by + 2); ctx.fill();
  }
  return [bx, by];
}
export function crumbs(ctx, x, y, t, t0, seed = 1, n = 10) {
  const dt = t - t0; if (dt < 0 || dt > 1.2) return;
  const R = rng(seed * 313);
  for (let i = 0; i < n; i++) { const px = x + (R() - 0.3) * 60 + dt * 25, py = y + 8 + dt * 160 * (0.6 + R()) + dt * dt * 500, r = 3 + R() * 5; ctx.fillStyle = `rgba(74,51,34,${1 - dt / 1.2})`; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill(); }
}

// ---------- screen-space overlays ----------
export function rainOverlay(ctx, W, H, t, amt, fmt) {
  if (amt <= 0.01) return;
  const n = Math.floor(amt * 750 * (W * H) / 2073600 * (fmt === 'v' ? 1 : 1));
  const layers = [[0.4, 1.0, 1100, 22], [0.7, 1.6, 1500, 32], [1.0, 2.3, 1900, 44]];
  ctx.lineCap = 'round';
  layers.forEach(([al, lw, sp, len], li) => {
    ctx.strokeStyle = `rgba(210,225,240,${0.28 * al + 0.1})`; ctx.lineWidth = lw * (H / 1080); ctx.beginPath();
    const cnt = Math.floor(n / 3);
    for (let i = 0; i < cnt; i++) {
      const id = i * 3 + li, x0 = hash1(id * 3.17) * (W + 400), sp1 = sp * (0.85 + hash1(id * 1.9) * 0.3) * (H / 1080);
      const y = ((hash1(id * 7.7) * (H + 100) + t * sp1) % (H + 100)) - 50, x = x0 - y * 0.2 - 100;
      ctx.moveTo(x, y); ctx.lineTo(x - len * 0.2 * (H / 1080), y + len * (H / 1080));
    }
    ctx.stroke();
  });
}
export function vignette(ctx, W, H, str = 0.5) {
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.56);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${str})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
export function grade(ctx, W, H, warm) {
  // warm: 0 (cold teal) .. 1 (golden)
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, `rgba(${Math.round(lerp(20, 40, warm))},${Math.round(lerp(55, 50, warm))},${Math.round(lerp(80, 90, warm))},${lerp(0.22, 0.08, warm)})`);
  g.addColorStop(1, `rgba(${Math.round(lerp(40, 255, warm))},${Math.round(lerp(60, 165, warm))},${Math.round(lerp(60, 70, warm))},${lerp(0.15, 0.13, warm)})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
export { clamp };
