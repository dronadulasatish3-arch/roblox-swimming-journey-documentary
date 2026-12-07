import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { renderMusic, type MusicSpec } from '../engine/audio';
import { makeChars } from './chars.mjs';
import { renderFrame } from './scenes.mjs';
import scriptData from './script.json';

import voVillage from '../assets/hand_vo/village.mp3';
import voSchool from '../assets/hand_vo/school.mp3';
import voWalk from '../assets/hand_vo/walk.mp3';
import voRiver from '../assets/hand_vo/river.mp3';
import voSwept from '../assets/hand_vo/swept.mp3';
import voGrass from '../assets/hand_vo/grass.mp3';
import voRoots from '../assets/hand_vo/roots.mp3';
import voRescue from '../assets/hand_vo/rescue.mp3';
import voSafe from '../assets/hand_vo/safe.mp3';
import voHands from '../assets/hand_vo/hands.mp3';
import voEndcard from '../assets/hand_vo/endcard.mp3';

export type StoryStyle = 'classic' | 'sunset' | 'storm' | 'night' | 'daylight' | 'vintage';

export interface HandScene {
  key: string;
  title: string;
  visual: string;
  mood: string;
  dur: number;
  narration: string;
  voUrl?: string;
}

const VO_URLS: Record<string, string> = {
  village: voVillage,
  school: voSchool,
  walk: voWalk,
  river: voRiver,
  swept: voSwept,
  grass: voGrass,
  roots: voRoots,
  rescue: voRescue,
  safe: voSafe,
  hands: voHands,
  endcard: voEndcard,
};

export const HAND_SCENES: HandScene[] = scriptData.scenes.map((s) => ({
  key: s.key,
  title: s.title,
  visual: s.visual,
  mood: s.mood,
  dur: Math.max(s.minDur + 1.4, 5.5),
  narration: s.narration,
  voUrl: VO_URLS[s.key],
}));

export const HAND_FPS = 24;
export const HAND_SR = 48000;

const MOOD_MUSIC: Record<string, MusicSpec> = {
  calm: { bpm: 74, key: 0, prog: ['C', 'G', 'Am', 'F'], intensity: 0.4, water: 0.4, melody: 0 },
  suspense: { bpm: 80, key: 2, prog: ['Dm', 'Bb', 'Gm', 'A'], intensity: 0.55, water: 0.7, melody: 1 },
  tension: { bpm: 96, key: 4, prog: ['Em', 'C', 'Am', 'B'], intensity: 0.8, water: 0.9, melody: 2, drums: 0.5 },
  hope: { bpm: 82, key: 5, prog: ['F', 'C', 'Dm', 'Bb'], intensity: 0.7, water: 0.5, melody: 1, drums: 1.5 },
  emotional: { bpm: 70, key: 0, prog: ['Am', 'F', 'C', 'G'], intensity: 0.65, water: 0.3, melody: 3 },
  finale: { bpm: 68, key: 7, prog: ['G', 'D', 'Em', 'C'], intensity: 0.75, water: 0.4, melody: 3 },
};

let charsCache: Record<string, unknown> | null = null;
export function getHandEnv() {
  if (!charsCache) charsCache = makeChars({});
  return { chars: charsCache };
}

export function renderHandFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  scene: HandScene,
  t: number,
  style: StoryStyle = 'classic',
) {
  const E = getHandEnv();
  const cues = [{ start: 0.25, end: Math.max(1.2, scene.dur - 0.25), text: scene.narration }];
  const res = renderFrame(ctx, W, H, 'h', { visual: scene.visual, dur: scene.dur, title: scene.title }, t, E, cues, true);
  if (style !== 'classic') {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (style === 'sunset') {
      ctx.fillStyle = 'rgba(255, 120, 40, 0.16)';
      ctx.fillRect(0, 0, W, H);
    } else if (style === 'storm') {
      ctx.fillStyle = 'rgba(20, 45, 85, 0.26)';
      ctx.fillRect(0, 0, W, H);
    } else if (style === 'night') {
      ctx.fillStyle = 'rgba(8, 16, 48, 0.36)';
      ctx.fillRect(0, 0, W, H);
    } else if (style === 'daylight') {
      ctx.fillStyle = 'rgba(210, 240, 255, 0.12)';
      ctx.fillRect(0, 0, W, H);
    } else if (style === 'vintage') {
      ctx.fillStyle = 'rgba(180, 130, 70, 0.2)';
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }
  res.burn();
}

const decodedVo = new Map<string, Promise<AudioBuffer>>();
function decodeAudioUrl(url: string): Promise<AudioBuffer> {
  let p = decodedVo.get(url);
  if (!p) {
    p = (async () => {
      const ab = await (await fetch(url)).arrayBuffer();
      const tmp = new OfflineAudioContext(1, 1, HAND_SR);
      return await tmp.decodeAudioData(ab);
    })();
    decodedVo.set(url, p);
  }
  return p;
}

export async function renderHandAudio(scene: HandScene, seed: number, withVo = true): Promise<AudioBuffer> {
  const spec = MOOD_MUSIC[scene.mood] ?? MOOD_MUSIC.calm;
  const music = await renderMusic(spec, scene.dur, seed + 50, HAND_SR);
  if (!withVo || !scene.voUrl) return music;

  const vo = await decodeAudioUrl(scene.voUrl);
  const ctx = new OfflineAudioContext(2, music.length, HAND_SR);
  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -10;
  master.ratio.value = 2.5;
  master.connect(ctx.destination);

  const mSrc = ctx.createBufferSource();
  mSrc.buffer = music;
  const mGain = ctx.createGain();
  const start = 0.25;
  const end = Math.min(scene.dur, start + vo.duration);
  mGain.gain.setValueAtTime(1.0, 0);
  mGain.gain.setValueAtTime(1.0, Math.max(0, start - 0.15));
  mGain.gain.linearRampToValueAtTime(0.35, start);
  mGain.gain.setValueAtTime(0.35, end);
  mGain.gain.linearRampToValueAtTime(1.0, Math.min(scene.dur, end + 0.3));
  mSrc.connect(mGain);
  mGain.connect(master);
  mSrc.start(0);

  const vSrc = ctx.createBufferSource();
  vSrc.buffer = vo;
  const vGain = ctx.createGain();
  vGain.gain.value = 1.3;
  vSrc.connect(vGain);
  vGain.connect(master);
  vSrc.start(start, 0, Math.min(vo.duration, scene.dur - start));

  return await ctx.startRendering();
}

const KEYWORD_VISUALS: [RegExp, string, string][] = [
  [/village|home|morning|boy|girl|town/i, 'village', 'calm'],
  [/school|friend|class|leave|rain|flood/i, 'school', 'calm'],
  [/walk|lunch|path|road|head/i, 'walk', 'suspense'],
  [/river|pool|water|step|enter|deep/i, 'approach', 'suspense'],
  [/swept|current|fall|slip|danger|drown|splash/i, 'swept', 'tension'],
  [/grass|grab|hold|edge|catch/i, 'grass', 'tension'],
  [/root|tear|tired|weak|struggl/i, 'roots', 'tension'],
  [/rescue|stranger|coach|reach|help|lifeguard|save/i, 'rescue', 'hope'],
  [/safe|bank|comfort|alive|breathe|relief/i, 'safe', 'emotional'],
  [/hand|together|lesson|always|one/i, 'hands', 'finale'],
  [/aqua|slash|end|safety|never|respect/i, 'endcard', 'finale'],
];

/** Builds a playable multi-scene story from any user prompt. */
export function buildCustomStoryFromPrompt(title: string, prompt: string): HandScene[] {
  const sentences = prompt
    .replace(/\r/g, '\n')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const lines = sentences.length ? sentences : [title || 'Water safety starts with one smart choice.'];
  const fallbackVisuals = ['village', 'walk', 'approach', 'swept', 'rescue', 'safe', 'hands', 'endcard'];

  const scenes: HandScene[] = lines.map((line, i) => {
    const match = KEYWORD_VISUALS.find(([re]) => re.test(line));
    const visual = match ? match[1] : fallbackVisuals[i % fallbackVisuals.length];
    const mood = match ? match[2] : i === 0 ? 'calm' : i === lines.length - 1 ? 'finale' : 'hope';
    const wordCount = line.split(/\s+/).length;
    const dur = Math.max(4.5, Math.min(9, 2.2 + wordCount * 0.42));
    return {
      key: `custom-${i + 1}`,
      title: `Scene ${i + 1}`,
      visual,
      mood,
      dur,
      narration: line,
    };
  });

  if (scenes[scenes.length - 1].visual !== 'endcard') {
    scenes.push({
      key: `custom-end`,
      title: title || 'Aqua Slash',
      visual: 'endcard',
      mood: 'finale',
      dur: 5.5,
      narration: `${title || 'Aqua Slash'}. Water safety is everyone's responsibility.`,
    });
  }
  return scenes;
}

export async function exportHandScenesToMp4(
  scenes: HandScene[],
  width: number,
  height: number,
  withVo: boolean,
  onProgress: (frac: number, label: string) => void,
  cancel: { current: boolean },
  style: StoryStyle = 'classic',
): Promise<Blob> {
  const cv = document.createElement('canvas');
  cv.width = width;
  cv.height = height;
  const ctx = cv.getContext('2d', { alpha: false })!;

  let videoCodec = 'avc1.640028';
  let muxVideo: 'avc' | 'vp9' = 'avc';
  for (const c of ['avc1.640028', 'avc1.4d0028', 'avc1.42002a']) {
    const r = await VideoEncoder.isConfigSupported({ codec: c, width, height, bitrate: 8_000_000, framerate: HAND_FPS, avc: { format: 'avc' } });
    if (r.supported) {
      videoCodec = c;
      break;
    }
  }
  const aCheck = await AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', sampleRate: HAND_SR, numberOfChannels: 2, bitrate: 192_000 });
  const audioCodec = aCheck.supported ? 'mp4a.40.2' : 'opus';
  const muxAudio = aCheck.supported ? 'aac' : 'opus';

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: muxVideo, width, height, frameRate: HAND_FPS },
    audio: { codec: muxAudio, numberOfChannels: 2, sampleRate: HAND_SR },
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  let vMeta: EncodedVideoChunkMetadata | undefined;
  let aMeta: EncodedAudioChunkMetadata | undefined;
  let vErr: Error | null = null;
  let aErr: Error | null = null;

  const venc = new VideoEncoder({
    output: (chunk, meta) => {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      if (meta?.decoderConfig && !vMeta) vMeta = meta;
      muxer.addVideoChunkRaw(data, chunk.type, chunk.timestamp, chunk.duration ?? Math.round(1e6 / HAND_FPS), vMeta);
    },
    error: (e) => (vErr = e as Error),
  });
  venc.configure({
    codec: videoCodec,
    width,
    height,
    bitrate: width >= 1920 ? 8_000_000 : 4_500_000,
    framerate: HAND_FPS,
    latencyMode: 'quality',
    avc: { format: 'avc' },
  });

  const aenc = new AudioEncoder({
    output: (chunk, meta) => {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      if (meta?.decoderConfig && !aMeta) aMeta = meta;
      muxer.addAudioChunkRaw(data, chunk.type, chunk.timestamp, chunk.duration ?? 21333, aMeta);
    },
    error: (e) => (aErr = e as Error),
  });
  aenc.configure({ codec: audioCodec, sampleRate: HAND_SR, numberOfChannels: 2, bitrate: 192_000 });

  const usPerFrame = 1e6 / HAND_FPS;
  let vOffsetUs = 0;
  let aOffsetUs = 0;

  for (let sIdx = 0; sIdx < scenes.length; sIdx++) {
    const sc = scenes[sIdx];
    const frames = Math.round(sc.dur * HAND_FPS);
    onProgress(sIdx / scenes.length, `Rendering ${sc.title} (${sIdx + 1}/${scenes.length})…`);
    const audioBuf = await renderHandAudio(sc, sIdx + 1, withVo);

    for (let f = 0; f < frames; f++) {
      if (cancel.current) {
        venc.close();
        aenc.close();
        throw new Error('cancelled');
      }
      if (vErr) throw vErr;
      renderHandFrame(ctx, width, height, sc, f / HAND_FPS, style);
      const vf = new VideoFrame(cv, { timestamp: Math.round(vOffsetUs + f * usPerFrame), duration: Math.round(usPerFrame) });
      venc.encode(vf, { keyFrame: f % (HAND_FPS * 2) === 0 });
      vf.close();
      while (venc.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 3));
      if (f % 8 === 0) {
        onProgress((sIdx + f / frames) / scenes.length, `Rendering ${sc.title} (${Math.round((f / frames) * 100)}%)`);
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    vOffsetUs += Math.round(sc.dur * 1e6);

    const L = audioBuf.getChannelData(0);
    const R = audioBuf.numberOfChannels > 1 ? audioBuf.getChannelData(1) : L;
    const step = 4800;
    for (let o = 0; o < L.length; o += step) {
      if (aErr) throw aErr;
      const n = Math.min(step, L.length - o);
      const planar = new Float32Array(n * 2);
      planar.set(L.subarray(o, o + n), 0);
      planar.set(R.subarray(o, o + n), n);
      const ad = new AudioData({
        format: 'f32-planar',
        sampleRate: HAND_SR,
        numberOfFrames: n,
        numberOfChannels: 2,
        timestamp: Math.round(aOffsetUs + (o / HAND_SR) * 1e6),
        data: planar,
      });
      aenc.encode(ad);
      ad.close();
      while (aenc.encodeQueueSize > 12) await new Promise((r) => setTimeout(r, 2));
    }
    aOffsetUs += Math.round(sc.dur * 1e6);
  }

  await venc.flush();
  await aenc.flush();
  venc.close();
  aenc.close();
  muxer.finalize();
  return new Blob([target.buffer], { type: 'video/mp4' });
}
