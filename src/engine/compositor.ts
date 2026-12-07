import * as THREE from 'three';
import { FX, TIME, clamp, drawLogo, drawWordmark, sm } from './utils';
import { SCENES, getShots, type Caption } from './scenes';
import { getDialogueAt, type VoiceCue } from './voiceover';

const FONT = '"Helvetica Neue", "Segoe UI", Arial, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

/**
 * Renders one frame of a scene: 3D (WebGL) + cinematic grade + captions + fades,
 * onto a 2D canvas that is used for both live preview and video export.
 */
export class Compositor {
  gl: THREE.WebGLRenderer;
  out: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 2000);
  w = 1280;
  h = 720;

  constructor(out: HTMLCanvasElement) {
    this.out = out;
    this.ctx = out.getContext('2d', { alpha: false })!;
    this.gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.toneMapping = THREE.ACESFilmicToneMapping;
    this.gl.toneMappingExposure = 1.2;
    this.gl.setPixelRatio(1);
    this.setSize(1280, 720);
  }

  setSize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.gl.setSize(w, h, false);
    this.out.width = w;
    this.out.height = h;
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }

  renderFrame(id: number, tIn: number) {
    const def = SCENES[id - 1];
    const shots = getShots(id);
    const t = clamp(tIn, 0, def.duration - 1e-4);
    let acc = 0;
    let idx = 0;
    for (let i = 0; i < shots.length; i++) {
      idx = i;
      if (t < acc + shots[i].dur) break;
      if (i < shots.length - 1) acc += shots[i].dur;
    }
    const shot = shots[idx];
    const lt = t - acc;
    const u = clamp(lt / shot.dur);
    TIME.value = t + id * 13.7;
    FX.flash = 0;
    FX.dream = 0;
    shot.act?.(u, t);
    shot.cam(u, t, this.cam);
    this.gl.render(shot.world, this.cam);

    const { ctx, w, h } = this;
    const s = w / 1920;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(this.gl.domElement, 0, 0, w, h);

    // colour grade + vignette
    ctx.fillStyle = def.grade;
    ctx.fillRect(0, 0, w, h);
    const vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.45, w / 2, h / 2, h * 1.0);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);

    if (FX.dream > 0) {
      const dg = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.95);
      dg.addColorStop(0, 'rgba(80,190,255,0)');
      dg.addColorStop(1, `rgba(60,170,255,${0.35 * FX.dream})`);
      ctx.fillStyle = dg;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = `rgba(120,210,255,${0.05 * FX.dream})`;
      ctx.fillRect(0, 0, w, h);
    }

    // captions
    for (const c of def.captions) {
      if (t >= c.from && t <= c.to) this.drawCaption(c, t, def.chapter, s);
    }

    // character dialogue speech pill
    const dlg = getDialogueAt(id, t);
    if (dlg) this.drawDialogue(dlg, t, s);

    if (FX.flash > 0.01) {
      ctx.fillStyle = `rgba(255,255,255,${clamp(FX.flash)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // dip to black between shots
    const fin = shot.fadeIn ?? (idx === 0 ? 1.0 : 0.3);
    const fout = shot.fadeOut ?? (idx === shots.length - 1 ? 1.0 : 0.3);
    let a = 0;
    if (lt < fin) a = Math.max(a, 1 - sm(lt / fin));
    if (shot.dur - lt < fout) a = Math.max(a, 1 - sm((shot.dur - lt) / fout));
    if (a > 0.002) {
      ctx.fillStyle = `rgba(0,0,0,${a})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private drawCaption(c: Caption, t: number, chapter: string, s: number) {
    const { ctx, w, h } = this;
    const p = t - c.from;
    const len = c.to - c.from;
    const fade = Math.min(sm(p / 0.7), sm((len - p) / 0.7));
    const setLS = (px: number) => {
      (ctx as unknown as { letterSpacing: string }).letterSpacing = `${px}px`;
    };
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    if (c.kind === 'title') {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.55);
      g.addColorStop(0, `rgba(0,10,25,${0.55 * fade})`);
      g.addColorStop(1, 'rgba(0,10,25,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = fade;
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 24 * s;
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${86 * s}px ${FONT}`;
      setLS(10 * s);
      ctx.fillText(c.text ?? '', w / 2 + 5 * s, h * 0.46 - (1 - fade) * 10 * s);
      ctx.shadowBlur = 0;
      const lw = 360 * s * sm(p / 1.4);
      ctx.fillStyle = '#35b6ff';
      ctx.fillRect(w / 2 - lw / 2, h * 0.5, lw, 4 * s);
      ctx.fillStyle = '#9fdcff';
      ctx.font = `600 ${40 * s}px ${FONT}`;
      setLS(9 * s);
      ctx.fillText(c.sub ?? '', w / 2 + 4 * s, h * 0.58 + (1 - fade) * 10 * s);
    } else if (c.kind === 'chapter') {
      const slide = (1 - sm(p / 0.9)) * 50 * s;
      const x = 120 * s - slide;
      const y = h - 200 * s;
      const g = ctx.createLinearGradient(0, h - 380 * s, 0, h);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(0,10,25,${0.6 * fade})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, h - 380 * s, w, 380 * s);
      ctx.globalAlpha = fade;
      ctx.fillStyle = '#35b6ff';
      ctx.fillRect(x - 28 * s, y - 62 * s, 6 * s, 156 * s * sm(p / 0.8));
      ctx.textAlign = 'left';
      ctx.fillStyle = '#7fd0ff';
      ctx.font = `700 ${26 * s}px ${FONT}`;
      setLS(8 * s);
      ctx.fillText(chapter + (c.sub ? '  ·  ' + c.sub.toUpperCase() : ''), x, y - 28 * s);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 12 * s;
      ctx.font = `800 ${66 * s}px ${FONT}`;
      setLS(4 * s);
      ctx.fillText(c.text ?? '', x, y + 42 * s);
    } else if (c.kind === 'lower') {
      const y = h - 112 * s;
      const x = 120 * s;
      const g = ctx.createLinearGradient(0, h - 240 * s, 0, h);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(0,10,25,${0.5 * fade})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, h - 240 * s, w, 240 * s);
      ctx.globalAlpha = fade;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#35b6ff';
      ctx.fillRect(x, y - 38 * s, 54 * s * sm(p / 0.8), 4 * s);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 10 * s;
      ctx.font = `600 ${44 * s}px ${FONT}`;
      setLS(2 * s);
      ctx.fillText(c.text ?? '', x, y + 8 * s + (1 - fade) * 8 * s);
      if (c.sub) {
        ctx.fillStyle = '#9fdcff';
        ctx.font = `500 ${28 * s}px ${FONT}`;
        ctx.fillText(c.sub, x, y + 52 * s);
      }
    } else if (c.kind === 'quote') {
      ctx.fillStyle = `rgba(2,10,24,${0.62 * fade})`;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = fade;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 20 * s;
      ctx.font = `italic 400 ${72 * s}px ${SERIF}`;
      setLS(1 * s);
      ctx.fillText(c.text ?? '', w / 2, h * 0.47);
      ctx.globalAlpha = fade * sm((p - 1.3) / 1.0);
      ctx.fillStyle = '#7fd0ff';
      ctx.font = `italic 400 ${72 * s}px ${SERIF}`;
      ctx.fillText(c.sub ?? '', w / 2, h * 0.47 + 100 * s);
    } else if (c.kind === 'brand') {
      this.drawBrand(c, p, len, s);
    }
    ctx.restore();
  }

  private drawBrand(c: Caption, p: number, len: number, s: number) {
    const { ctx, w, h } = this;
    const bgA = sm(p / 0.9) * 0.78;
    const g = ctx.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, w * 0.7);
    g.addColorStop(0, `rgba(10,50,110,${bgA})`);
    g.addColorStop(1, `rgba(2,8,22,${Math.min(1, bgA + 0.15)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // ripples
    ctx.lineWidth = 2 * s;
    for (let k = 0; k < 4; k++) {
      const rp = (p * 0.55 - k * 0.22) % 1.4;
      if (p * 0.55 - k * 0.22 < 0) continue;
      ctx.strokeStyle = `rgba(120,210,255,${0.35 * Math.max(0, 1 - rp / 1.2)})`;
      ctx.beginPath();
      ctx.ellipse(w / 2, h * 0.42, 140 * s + rp * 520 * s, (140 * s + rp * 520 * s) * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    const out = sm((len - p) / 0.5);
    const a1 = sm(p / 1.0) * out;
    const sc = 0.88 + 0.12 * sm(p / 1.8);
    ctx.globalAlpha = a1;
    drawLogo(ctx, w / 2, h * 0.38, 560 * s * sc);
    const a2 = sm((p - 0.55) / 0.9) * out;
    ctx.globalAlpha = a2;
    ctx.shadowColor = 'rgba(40,160,255,0.55)';
    ctx.shadowBlur = 30 * s;
    drawWordmark(ctx, w / 2, h * 0.58 + (1 - a2) * 14 * s, 150 * s);
    ctx.shadowBlur = 0;
    // sweeping highlight line
    const lw = 640 * s * sm((p - 1.0) / 1.0);
    ctx.globalAlpha = out;
    ctx.fillStyle = '#35b6ff';
    ctx.fillRect(w / 2 - lw / 2, h * 0.655, lw, 4 * s);
    const a3 = sm((p - 1.7) / 1.0) * out;
    ctx.globalAlpha = a3;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e9f5ff';
    ctx.font = `italic 400 ${40 * s}px ${SERIF}`;
    ctx.fillText(c.sub ?? '', w / 2, h * 0.73);
  }

  private drawDialogue(d: VoiceCue, t: number, s: number) {
    const { ctx, w, h } = this;
    const p = t - d.at;
    const fade = Math.min(sm(p / 0.25), sm((d.dur - p) / 0.25));
    if (fade <= 0.01) return;
    const colors: Record<string, string> = {
      Coach: '#ef4444',
      Hero: '#1e90ff',
      Swimmer: '#f59e0b',
      Mentor: '#10b981',
    };
    const badge = (d.speaker === 'Hero' ? 'FOUNDER' : d.speaker.toUpperCase());
    const col = colors[d.speaker] ?? '#1e90ff';

    ctx.save();
    ctx.globalAlpha = fade;
    ctx.font = `600 ${28 * s}px ${FONT}`;
    const textW = ctx.measureText(d.text).width;
    ctx.font = `800 ${20 * s}px ${FONT}`;
    const badgeW = ctx.measureText(badge).width + 28 * s;
    const padX = 28 * s;
    const gap = 16 * s;
    const boxW = Math.min(w - 120 * s, badgeW + gap + textW + padX * 2);
    const boxH = 68 * s;
    const bx = (w - boxW) / 2;
    const by = h - 188 * s;

    ctx.fillStyle = 'rgba(4, 12, 26, 0.82)';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.5 * s;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 16 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.roundRect(bx + padX, by + 16 * s, badgeW, 36 * s, 9 * s);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${20 * s}px ${FONT}`;
    ctx.fillText(badge, bx + padX + badgeW / 2, by + 35 * s);

    ctx.textAlign = 'left';
    ctx.font = `600 ${28 * s}px ${FONT}`;
    ctx.fillStyle = '#f1f5f9';
    ctx.fillText(d.text, bx + padX + badgeW + gap, by + 35 * s, boxW - (padX * 2 + badgeW + gap));
    ctx.restore();
  }
}
