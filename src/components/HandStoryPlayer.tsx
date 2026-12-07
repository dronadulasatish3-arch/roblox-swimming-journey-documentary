import { useEffect, useRef, useState } from 'react';
import {
  HAND_SCENES,
  buildCustomStoryFromPrompt,
  exportHandScenesToMp4,
  renderHandAudio,
  renderHandFrame,
  type HandScene,
} from '../hand/handEngine';
import { webCodecsSupported } from '../engine/exporter';

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const PRESETS = [
  {
    title: 'Never Swim Alone',
    prompt:
      'A young boy walks to the river on a sunny morning. His friends leave ahead while he steps near the deep water. Suddenly the current sweeps him off his feet! He grabs onto the grass at the edge, holding tight as his strength fades. A passing coach rushes to the bank and reaches out a helping hand. Safe on the bank, he learns that water safety is everyone’s responsibility.',
  },
  {
    title: 'The Lifeguard’s Promise',
    prompt:
      'Every morning in the village, kids walk to the pool for swim class. One day heavy rain makes the deck slippery and a swimmer falls into deep water. A lifeguard spots the splash and reaches out to rescue him safely. Together they hold hands on the bank, reminding everyone: Aqua Slash, cut through fear of water.',
  },
];

export function HandStoryPlayer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const actxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const srcRef = useRef<AudioBufferSourceNode | null>(null);
  const rafRef = useRef(0);
  const tokenRef = useRef(0);
  const cancelRef = useRef(false);

  const [scenes, setScenes] = useState<HandScene[]>(HAND_SCENES);
  const [storyTitle, setStoryTitle] = useState('THE HAND IN THE WATER');
  const [idx, setIdx] = useState(0);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [film, setFilm] = useState(false);
  const [muted, setMuted] = useState(false);
  const [voiceover, setVoiceover] = useState(true);

  const [promptTitle, setPromptTitle] = useState('');
  const [promptText, setPromptText] = useState('');

  const [exporting, setExporting] = useState(false);
  const [expProg, setExpProg] = useState(0);
  const [expLabel, setExpLabel] = useState('');
  const [mp4Url, setMp4Url] = useState<string | null>(null);
  const [expErr, setExpErr] = useState<string | null>(null);
  const supported = webCodecsSupported();

  const cur = scenes[idx] ?? scenes[0];

  const stopAudio = () => {
    try {
      srcRef.current?.stop();
    } catch {
      /* ignore */
    }
    srcRef.current?.disconnect();
    srcRef.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const drawAt = (sceneIdx: number, sec: number) => {
    const cv = canvasRef.current;
    const sc = scenes[sceneIdx];
    if (!cv || !sc) return;
    const ctx = cv.getContext('2d', { alpha: false });
    if (!ctx) return;
    renderHandFrame(ctx, cv.width, cv.height, sc, sec);
  };

  useEffect(() => {
    drawAt(idx, t);
    return () => {
      cancelAnimationFrame(rafRef.current);
      stopAudio();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenes]);

  const playAt = async (sceneIdx: number, fromSec: number, playFilm: boolean) => {
    const my = ++tokenRef.current;
    cancelAnimationFrame(rafRef.current);
    stopAudio();
    const sc = scenes[sceneIdx];
    if (!sc) return;

    setIdx(sceneIdx);
    setT(fromSec);
    setFilm(playFilm);
    setPlaying(true);

    if (!actxRef.current) {
      actxRef.current = new AudioContext();
      gainRef.current = actxRef.current.createGain();
      gainRef.current.gain.value = muted ? 0 : 1;
      gainRef.current.connect(actxRef.current.destination);
    }
    await actxRef.current.resume();

    const buf = await renderHandAudio(sc, sceneIdx + 1, voiceover);
    if (my !== tokenRef.current) return;

    const src = actxRef.current.createBufferSource();
    src.buffer = buf;
    src.connect(gainRef.current!);
    src.start(0, Math.min(fromSec, Math.max(0, buf.duration - 0.05)));
    srcRef.current = src;

    // For custom prompt scenes without pre-generated MP3, speak via browser Web Speech API
    if (voiceover && !sc.voUrl && !muted && fromSec < 0.8 && 'speechSynthesis' in window) {
      const utt = new SpeechSynthesisUtterance(sc.narration);
      utt.rate = 1.02;
      window.speechSynthesis.speak(utt);
    }

    const startCtx = actxRef.current.currentTime;
    const tick = () => {
      if (my !== tokenRef.current) return;
      const curT = fromSec + (actxRef.current!.currentTime - startCtx);
      if (curT >= sc.dur) {
        if (playFilm && sceneIdx + 1 < scenes.length) {
          void playAt(sceneIdx + 1, 0, true);
          return;
        }
        drawAt(sceneIdx, sc.dur - 0.05);
        stopAudio();
        setT(sc.dur);
        setPlaying(false);
        setFilm(false);
        return;
      }
      drawAt(sceneIdx, curT);
      setT(curT);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const pause = () => {
    tokenRef.current++;
    cancelAnimationFrame(rafRef.current);
    stopAudio();
    setPlaying(false);
  };

  const togglePlay = () => {
    if (playing) pause();
    else void playAt(idx, t >= cur.dur - 0.1 ? 0 : t, film);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (gainRef.current) gainRef.current.gain.value = next ? 0 : 1;
    if (next && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  };

  const handleGeneratePromptStory = () => {
    if (!promptText.trim()) return;
    pause();
    const built = buildCustomStoryFromPrompt(promptTitle.trim() || 'Custom Aqua Slash Story', promptText);
    setScenes(built);
    setStoryTitle((promptTitle.trim() || 'CUSTOM STORY').toUpperCase());
    setIdx(0);
    setT(0);
    if (mp4Url) {
      URL.revokeObjectURL(mp4Url);
      setMp4Url(null);
    }
    setTimeout(() => void playAt(0, 0, true), 60);
  };

  const resetOriginalStory = () => {
    pause();
    setScenes(HAND_SCENES);
    setStoryTitle('THE HAND IN THE WATER');
    setIdx(0);
    setT(0);
    if (mp4Url) {
      URL.revokeObjectURL(mp4Url);
      setMp4Url(null);
    }
  };

  const downloadMp4 = async () => {
    if (mp4Url) {
      const a = document.createElement('a');
      a.href = mp4Url;
      a.download = `${storyTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
    if (exporting || !supported) return;
    pause();
    cancelRef.current = false;
    setExporting(true);
    setExpErr(null);
    setExpProg(0);
    setExpLabel('Starting MP4 export…');
    try {
      const blob = await exportHandScenesToMp4(scenes, 1280, 720, voiceover, (f, l) => {
        setExpProg(f);
        setExpLabel(l);
      }, cancelRef);
      const url = URL.createObjectURL(blob);
      setMp4Url(url);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${storyTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg !== 'cancelled') setExpErr(msg);
    } finally {
      setExporting(false);
    }
  };

  const totalDur = scenes.reduce((a, s) => a + s.dur, 0);

  return (
    <div className="space-y-8">
      {/* Main Canvas Player */}
      <section className="overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl shadow-sky-900/30">
        <div className="relative aspect-video w-full bg-black">
          <canvas ref={canvasRef} width={1280} height={720} className="h-full w-full" />
          {!playing && !exporting && (
            <button onClick={togglePlay} className="absolute inset-0 flex items-center justify-center bg-black/15 transition hover:bg-black/30" aria-label="Play">
              <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white/90 text-black shadow-xl">
                <svg viewBox="0 0 24 24" className="ml-1 h-9 w-9 fill-current">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-white/10 bg-[#07101f] px-4 py-3">
          <button onClick={togglePlay} disabled={exporting} className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-bold text-white transition hover:bg-sky-400 disabled:opacity-40">
            {playing ? 'Pause' : 'Play'}
          </button>
          <button onClick={() => void playAt(0, 0, true)} disabled={exporting} className="rounded-lg border border-white/15 px-4 py-2 text-sm font-semibold hover:bg-white/10 disabled:opacity-40">
            ▶ Play full story ({fmt(totalDur)})
          </button>
          <div className="min-w-[140px] flex-1">
            <input
              type="range"
              min={0}
              max={cur.dur}
              step={0.05}
              value={Math.min(t, cur.dur)}
              disabled={exporting}
              onChange={(e) => {
                const nt = parseFloat(e.target.value);
                if (playing) void playAt(idx, nt, film);
                else {
                  setT(nt);
                  drawAt(idx, nt);
                }
              }}
              className="w-full accent-sky-400"
            />
          </div>
          <span className="w-24 text-right font-mono text-xs text-slate-300">
            {fmt(t)} / {fmt(cur.dur)}
          </span>
          <button
            onClick={() => void downloadMp4()}
            disabled={exporting || !supported}
            className="rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-black transition hover:bg-emerald-400 disabled:opacity-40"
          >
            {exporting ? `Rendering ${Math.round(expProg * 100)}%…` : '⬇ Download MP4'}
          </button>
          <button
            onClick={() => setVoiceover(!voiceover)}
            disabled={exporting}
            className={`rounded-lg border px-3 py-2 text-xs font-bold transition ${
              voiceover ? 'border-sky-400/50 bg-sky-500/20 text-sky-200' : 'border-white/15 text-slate-400 hover:bg-white/10'
            }`}
          >
            {voiceover ? '🎙 Voiceover On' : '🎙 Voiceover Off'}
          </button>
          <button onClick={toggleMute} className="rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/10" aria-label="Toggle sound">
            {muted ? '🔇' : '🔊'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/5 bg-[#060d1b] px-5 py-3 text-sm">
          <div>
            <span className="font-bold tracking-widest text-sky-300">{storyTitle}</span>
            <span className="mx-2 text-slate-500">·</span>
            <span className="font-semibold">
              Scene {idx + 1}/{scenes.length}: {cur.title}
            </span>
          </div>
          {exporting && <span className="text-xs font-semibold text-amber-300">{expLabel}</span>}
          {expErr && <span className="text-xs text-rose-300">{expErr}</span>}
        </div>
      </section>

      {/* Custom Prompt Story Maker */}
      <section className="rounded-2xl border border-sky-400/30 bg-gradient-to-br from-[#0a1b36] to-[#07101f] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="rounded-full bg-sky-500/20 px-3 py-1 text-[11px] font-extrabold tracking-widest text-sky-300">PROMPT STORY GENERATOR</span>
            <h2 className="mt-2 text-2xl font-black">Make Another Story from Any Prompt</h2>
            <p className="mt-1 text-sm text-slate-300">
              Type any water-safety or swimming story prompt below. The web app automatically turns each sentence into an animated scene with voiceover, music, subtitles, and MP4 download.
            </p>
          </div>
          {scenes !== HAND_SCENES && (
            <button onClick={resetOriginalStory} className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/10">
              ↺ Back to "The Hand in the Water"
            </button>
          )}
        </div>

        <div className="mt-4 grid gap-3">
          <input
            type="text"
            placeholder="Story Title (e.g., Never Swim Alone)"
            value={promptTitle}
            onChange={(e) => setPromptTitle(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
          />
          <textarea
            rows={3}
            placeholder="Write your story prompt or script sentences here..."
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.title}
                  onClick={() => {
                    setPromptTitle(p.title);
                    setPromptText(p.prompt);
                  }}
                  className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/10"
                >
                  Use preset: {p.title}
                </button>
              ))}
            </div>
            <button
              onClick={handleGeneratePromptStory}
              disabled={!promptText.trim() || exporting}
              className="rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-lg transition hover:brightness-110 disabled:opacity-40"
            >
              ✨ Generate & Play Story
            </button>
          </div>
        </div>
      </section>

      {/* Scene List */}
      <section>
        <h3 className="mb-4 text-xl font-extrabold">
          Scenes ({scenes.length}) — {storyTitle}
        </h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {scenes.map((s, i) => (
            <button
              key={s.key + i}
              onClick={() => void playAt(i, 0, false)}
              className={`rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 ${
                i === idx ? 'border-sky-400 bg-sky-500/10' : 'border-white/10 bg-[#07101f] hover:border-sky-400/40'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-extrabold tracking-widest text-sky-300">
                  SCENE {i + 1} · {s.visual.toUpperCase()}
                </span>
                <span className="font-mono text-xs text-slate-400">{s.dur.toFixed(1)}s</span>
              </div>
              <div className="mt-2 font-extrabold text-white">{s.title}</div>
              <p className="mt-1 line-clamp-2 text-xs text-slate-300">{s.narration}</p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
