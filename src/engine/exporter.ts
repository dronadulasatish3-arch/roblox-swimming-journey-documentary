import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { renderMusic } from './audio';
import type { Compositor } from './compositor';
import { FPS, SCENES } from './scenes';
import { mixVoiceover } from './voiceover';

export const SAMPLE_RATE = 48000;

export interface Chunk {
  data: Uint8Array;
  type: 'key' | 'delta';
  timestamp: number;
  duration: number;
}

export interface EncodedScene {
  id: number;
  duration: number;
  width: number;
  height: number;
  video: Chunk[];
  audio: Chunk[];
  vMeta?: EncodedVideoChunkMetadata;
  aMeta?: EncodedAudioChunkMetadata;
}

export interface Codecs {
  video: string;
  muxVideo: 'avc' | 'vp9';
  audio: string;
  muxAudio: 'aac' | 'opus';
}

export function webCodecsSupported() {
  return typeof VideoEncoder !== 'undefined' && typeof AudioEncoder !== 'undefined' && typeof VideoFrame !== 'undefined' && typeof AudioData !== 'undefined';
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const musicCache = new Map<number, Promise<AudioBuffer>>();
const mixedCache = new Map<number, Promise<AudioBuffer>>();

export function getMusic(id: number, withVoiceover = true) {
  let raw = musicCache.get(id);
  if (!raw) {
    const def = SCENES[id - 1];
    raw = renderMusic(def.music, def.duration, id, SAMPLE_RATE);
    musicCache.set(id, raw);
  }
  if (!withVoiceover) return raw;
  let mixed = mixedCache.get(id);
  if (!mixed) {
    mixed = raw.then((buf) => mixVoiceover(buf, id, SAMPLE_RATE));
    mixedCache.set(id, mixed);
  }
  return mixed;
}

let codecCache: Promise<Codecs> | null = null;
export function pickCodecs(w: number, h: number): Promise<Codecs> {
  if (!codecCache) {
    codecCache = (async () => {
      let video: Codecs['video'] | null = null;
      let muxVideo: Codecs['muxVideo'] = 'avc';
      for (const c of ['avc1.640028', 'avc1.4d0028', 'avc1.42002a', 'avc1.64002a']) {
        const r = await VideoEncoder.isConfigSupported({ codec: c, width: w, height: h, bitrate: 10_000_000, framerate: FPS, avc: { format: 'avc' } });
        if (r.supported) {
          video = c;
          break;
        }
      }
      if (!video) {
        const r = await VideoEncoder.isConfigSupported({ codec: 'vp09.00.40.08', width: w, height: h, bitrate: 10_000_000, framerate: FPS });
        if (r.supported) {
          video = 'vp09.00.40.08';
          muxVideo = 'vp9';
        }
      }
      if (!video) throw new Error('This browser cannot encode H.264 or VP9 video. Please use a recent Chrome, Edge or Safari.');
      let audio: string = 'mp4a.40.2';
      let muxAudio: Codecs['muxAudio'] = 'aac';
      const a = await AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', sampleRate: SAMPLE_RATE, numberOfChannels: 2, bitrate: 192_000 });
      if (!a.supported) {
        audio = 'opus';
        muxAudio = 'opus';
      }
      return { video, muxVideo, audio, muxAudio };
    })();
    codecCache.catch(() => (codecCache = null));
  }
  return codecCache;
}

export type Progress = (frac: number, label: string) => void;

/** Render + encode one scene (picture and music + voiceover) to compressed chunks. */
export async function encodeScene(
  comp: Compositor,
  id: number,
  width: number,
  height: number,
  onProgress: Progress,
  cancel: { current: boolean },
  voiceover = true,
): Promise<EncodedScene> {
  const def = SCENES[id - 1];
  const codecs = await pickCodecs(width, height);
  const frames = Math.round(def.duration * FPS);
  const out: EncodedScene = { id, duration: def.duration, width, height, video: [], audio: [] };
  let error: Error | null = null;

  onProgress(0, voiceover ? 'Composing music & voiceover…' : 'Composing music…');
  const musicP = getMusic(id, voiceover);
  comp.setSize(width, height);

  const venc = new VideoEncoder({
    output: (chunk, meta) => {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      out.video.push({ data, type: chunk.type, timestamp: chunk.timestamp, duration: chunk.duration ?? Math.round(1e6 / FPS) });
      if (meta?.decoderConfig && !out.vMeta) out.vMeta = meta;
    },
    error: (e) => (error = e as Error),
  });
  const vcfg: VideoEncoderConfig = {
    codec: codecs.video,
    width,
    height,
    bitrate: width >= 1920 ? 10_000_000 : 5_000_000,
    framerate: FPS,
    latencyMode: 'quality',
  };
  if (codecs.muxVideo === 'avc') vcfg.avc = { format: 'avc' };
  venc.configure(vcfg);

  const usPerFrame = 1e6 / FPS;
  for (let i = 0; i < frames; i++) {
    if (cancel.current) {
      venc.close();
      throw new Error('cancelled');
    }
    if (error) throw error;
    comp.renderFrame(id, i / FPS);
    const frame = new VideoFrame(comp.out, { timestamp: Math.round(i * usPerFrame), duration: Math.round(usPerFrame) });
    venc.encode(frame, { keyFrame: i % (FPS * 2) === 0 });
    frame.close();
    while (venc.encodeQueueSize > 6) await sleep(3);
    if (i % 3 === 0) {
      onProgress((i / frames) * 0.9, `Rendering frame ${i + 1} / ${frames}`);
      await sleep(0);
    }
  }
  await venc.flush();
  venc.close();
  if (error) throw error;

  // audio
  onProgress(0.92, 'Encoding audio…');
  const buf = await musicP;
  const aenc = new AudioEncoder({
    output: (chunk, meta) => {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      if (chunk.timestamp < def.duration * 1e6) out.audio.push({ data, type: chunk.type, timestamp: chunk.timestamp, duration: chunk.duration ?? 21333 });
      if (meta?.decoderConfig && !out.aMeta) out.aMeta = meta;
    },
    error: (e) => (error = e as Error),
  });
  aenc.configure({ codec: codecs.audio, sampleRate: SAMPLE_RATE, numberOfChannels: 2, bitrate: 192_000 });
  const L = buf.getChannelData(0);
  const R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L;
  const step = 4800;
  for (let o = 0; o < L.length; o += step) {
    const n = Math.min(step, L.length - o);
    const planar = new Float32Array(n * 2);
    planar.set(L.subarray(o, o + n), 0);
    planar.set(R.subarray(o, o + n), n);
    const ad = new AudioData({ format: 'f32-planar', sampleRate: SAMPLE_RATE, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((o / SAMPLE_RATE) * 1e6), data: planar });
    aenc.encode(ad);
    ad.close();
    while (aenc.encodeQueueSize > 12) await sleep(2);
  }
  await aenc.flush();
  aenc.close();
  if (error) throw error;
  onProgress(1, 'Done');
  return out;
}

/** Package one or more encoded scenes into a single MP4 file. */
export function muxScenes(list: EncodedScene[], codecs: Codecs): Blob {
  const first = list[0];
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: codecs.muxVideo, width: first.width, height: first.height, frameRate: FPS },
    audio: { codec: codecs.muxAudio, numberOfChannels: 2, sampleRate: SAMPLE_RATE },
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });
  let offset = 0;
  let lastA = -1;
  let vFirst = true;
  let aFirst = true;
  for (const sc of list) {
    for (const v of sc.video) {
      muxer.addVideoChunkRaw(v.data, v.type, v.timestamp + offset, v.duration, vFirst ? first.vMeta : undefined);
      vFirst = false;
    }
    for (const a of sc.audio) {
      let ts = a.timestamp + offset;
      if (ts <= lastA) ts = lastA + 1;
      lastA = ts;
      muxer.addAudioChunkRaw(a.data, a.type, ts, a.duration, aFirst ? first.aMeta : undefined);
      aFirst = false;
    }
    offset += Math.round(sc.duration * 1e6);
  }
  muxer.finalize();
  return new Blob([target.buffer], { type: 'video/mp4' });
}
