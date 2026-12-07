import { useEffect, useRef, useState } from 'react';
import {
  HAND_SCENES,
  buildCustomStoryFromPrompt,
  exportHandScenesToMp4,
  renderHandAudio,
  renderHandFrame,
  type HandScene,
  type StoryStyle,
} from '../hand/handEngine';
import { webCodecsSupported } from '../engine/exporter';

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const VISUAL_OPTS = ['village', 'school', 'walk', 'approach', 'swept', 'grass', 'roots', 'rescue', 'safe', 'hands', 'endcard'];
const MOOD_OPTS = ['calm', 'suspense', 'tension', 'hope', 'emotional', 'finale'];
const STYLE_OPTS: { id: StoryStyle; label: string }[] = [
  { id: 'classic', label: 'Same Style (Classic)' },
  { id: 'sunset', label: 'Golden Sunset' },
  { id: 'storm', label: 'Stormy Drama' },
  { id: 'night', label: 'Midnight Night' },
  { id: 'daylight', label: 'Crisp Daylight' },
  { id: 'vintage', label: 'Vintage Cinema' },
];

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
  const [style, setStyle] = useState<StoryStyle>('classic');

  const [aiInput, setAiInput] = useState('');
  const [aiKey, setAiKey] = useState(() => (typeof window !== 'undefined' ? localStorage.getItem('rodblox-gemini-key') || '' : ''));
  const [showKey, setShowKey] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiLog, setAiLog] = useState<string | null>(null);
  const [editingIdx, setEditingIdx] = useState<number | null>(null);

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
    renderHandFrame(ctx, cv.width, cv.height, sc, sec, style);
  };

  useEffect(() => {
    drawAt(idx, t);
    return () => {
      cancelAnimationFrame(rafRef.current);
      stopAudio();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenes, idx, style]);

  const invalidateMp4 = () => {
    if (mp4Url) {
      URL.revokeObjectURL(mp4Url);
      setMp4Url(null);
    }
  };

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

  const applyLocalAI = (cmd: string): boolean => {
    const low = cmd.toLowerCase().trim();

    // 0. Style change command (or keep same style)
    if (/(style|look|grade|color|filter|sunset|storm|night|daylight|vintage|classic|same style)/i.test(low) && !/scene\s+\d+/i.test(low) && cmd.split(/\s+/).length <= 8) {
      const hit = STYLE_OPTS.find((s) => low.includes(s.id) || (s.id === 'classic' && low.includes('same')));
      if (hit) {
        setStyle(hit.id);
        invalidateMp4();
        setAiLog(`Video style set to "${hit.label}".`);
        return true;
      }
    }

    // 1. Rename story
    const renameM = cmd.match(/(?:rename|title)\s+(?:story\s+)?(?:to\s+)?["']?(.+?)["']?$/i);
    if (renameM) {
      setStoryTitle(renameM[1].toUpperCase());
      setAiLog(`Renamed story to "${renameM[1].toUpperCase()}".`);
      return true;
    }

    // 2. Delete scene N
    const delM = low.match(/(?:delete|remove)\s+scene\s+(\d+)/);
    if (delM) {
      const n = parseInt(delM[1], 10) - 1;
      if (n >= 0 && n < scenes.length && scenes.length > 1) {
        const next = scenes.filter((_, i) => i !== n);
        setScenes(next);
        setIdx(Math.min(idx, next.length - 1));
        invalidateMp4();
        setAiLog(`Removed Scene ${n + 1}.`);
        return true;
      }
    }

    // 3. Edit scene N narration / mood / visual / duration
    const scM = cmd.match(/scene\s+(\d+)/i);
    if (scM && /(change|set|make|edit|update|narration|mood|visual|duration|text)/i.test(cmd)) {
      const n = parseInt(scM[1], 10) - 1;
      if (n >= 0 && n < scenes.length) {
        const next = [...scenes];
        const target = { ...next[n] };
        let changed = false;

        const moodHit = MOOD_OPTS.find((m) => low.includes(m));
        if (moodHit) {
          target.mood = moodHit;
          changed = true;
        }
        const visHit = VISUAL_OPTS.find((v) => low.includes(v));
        if (visHit) {
          target.visual = visHit;
          changed = true;
        }
        const durHit = low.match(/(\d+(?:\.\d+)?)\s*s/);
        if (durHit) {
          target.dur = Math.max(3, Math.min(20, parseFloat(durHit[1])));
          changed = true;
        }
        const narrM = cmd.match(/(?:narration|text|say|to)\s*[:=]?\s*["'](.+?)["']$/i) || cmd.match(/(?:narration|text)\s+to\s+(.+)$/i);
        if (narrM) {
          target.narration = narrM[1].trim();
          target.voUrl = undefined;
          changed = true;
        }
        if (changed) {
          next[n] = target;
          setScenes(next);
          setIdx(n);
          invalidateMp4();
          setAiLog(`Updated Scene ${n + 1} (${target.visual}, ${target.mood}, ${target.dur}s).`);
          return true;
        }
      }
    }

    // 4. Add a scene
    const addM = cmd.match(/(?:add|append)\s+(?:a\s+)?scene\s*(?:about|saying|:)?\s*(.+)$/i);
    if (addM) {
      const added = buildCustomStoryFromPrompt(storyTitle, addM[1])[0];
      added.key = `custom-${Date.now()}`;
      added.title = `Scene ${scenes.length + 1}`;
      setScenes([...scenes, added]);
      invalidateMp4();
      setAiLog(`Added Scene ${scenes.length + 1}: "${added.narration}".`);
      return true;
    }

    // 5. Otherwise generate a brand new story from the prompt
    const built = buildCustomStoryFromPrompt('CUSTOM AI STORY', cmd);
    setScenes(built);
    setStoryTitle('CUSTOM AI STORY');
    setIdx(0);
    setT(0);
    invalidateMp4();
    setAiLog(`Generated ${built.length} animated scenes from your prompt!`);
    setTimeout(() => void playAt(0, 0, true), 60);
    return true;
  };

  const runAI = async () => {
    const prompt = aiInput.trim();
    if (!prompt || aiBusy) return;
    pause();
    setAiBusy(true);
    setAiLog(null);

    if (aiKey.trim()) {
      try {
        localStorage.setItem('rodblox-gemini-key', aiKey.trim());
        const sys = `You are the Rodblox Videos AI Director. Given the current story title "${storyTitle}" and scenes JSON, plus the user's request, return ONLY valid JSON: {"title": string, "scenes": [{"key": string, "title": string, "visual": one of ${VISUAL_OPTS.join(',')}, "mood": one of ${MOOD_OPTS.join(',')}, "dur": number (4..10), "narration": string}]}. Keep existing scenes if the user only asked to edit one scene, or create a brand new 4-8 scene story if they asked for a new story.`;
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(aiKey.trim())}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: `${sys}\n\nCurrent scenes:\n${JSON.stringify(scenes.map(({ voUrl: _v, ...rest }) => rest))}\n\nUser request:\n${prompt}` }] }],
              generationConfig: { responseMimeType: 'application/json' },
            }),
          },
        );
        if (!res.ok) throw new Error(`Gemini API ${res.status}`);
        const data = await res.json();
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        const parsed = JSON.parse(raw) as { title?: string; scenes?: HandScene[] };
        if (parsed.scenes && parsed.scenes.length > 0) {
          const normalized = parsed.scenes.map((s, i) => ({
            key: s.key || `ai-${i + 1}`,
            title: s.title || `Scene ${i + 1}`,
            visual: VISUAL_OPTS.includes(s.visual) ? s.visual : 'village',
            mood: MOOD_OPTS.includes(s.mood) ? s.mood : 'calm',
            dur: Math.max(3.5, Math.min(15, Number(s.dur) || 5.5)),
            narration: s.narration || '',
          }));
          setScenes(normalized);
          if (parsed.title) setStoryTitle(parsed.title.toUpperCase());
          setIdx(0);
          setT(0);
          invalidateMp4();
          setAiLog(`Gemini AI updated your video (${normalized.length} scenes)!`);
          setAiBusy(false);
          return;
        }
      } catch (e) {
        setAiLog(`Gemini key error (${e instanceof Error ? e.message : 'failed'}) — used built-in AI instead.`);
      }
    }

    applyLocalAI(prompt);
    setAiBusy(false);
  };

  const updateScene = (i: number, patch: Partial<HandScene>) => {
    const next = [...scenes];
    next[i] = { ...next[i], ...patch };
    if (patch.narration !== undefined) next[i].voUrl = undefined;
    setScenes(next);
    invalidateMp4();
  };

  const resetOriginalStory = () => {
    pause();
    setScenes(HAND_SCENES);
    setStoryTitle('THE HAND IN THE WATER');
    setIdx(0);
    setT(0);
    setAiLog('Restored original "The Hand in the Water" story.');
    invalidateMp4();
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
      const blob = await exportHandScenesToMp4(
        scenes,
        1280,
        720,
        voiceover,
        (f, l) => {
          setExpProg(f);
          setExpLabel(l);
        },
        cancelRef,
        style,
      );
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
      {/* Unified AI Video Studio Assistant */}
      <section className="rounded-2xl border border-sky-400/30 bg-gradient-to-br from-[#0a1b36] to-[#07101f] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="rounded-full bg-sky-500/20 px-3 py-1 text-[11px] font-extrabold tracking-widest text-sky-300">RODBLOX VIDEOS · AI AGENT</span>
            <h2 className="mt-2 text-2xl font-black">One AI to Create or Edit Any Video</h2>
            <p className="mt-1 text-sm text-slate-300">
              Type a story prompt below and click <strong>🤖 Run AI</strong> to generate a brand-new video, OR edit any scene (e.g.{' '}
              <em>&ldquo;Change scene 2 mood to tension&rdquo;</em>, <em>&ldquo;Change scene 1 narration to &lsquo;...&rsquo;&rdquo;</em>, <em>&ldquo;Delete scene 4&rdquo;</em>).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={style}
              onChange={(e) => {
                setStyle(e.target.value as StoryStyle);
                invalidateMp4();
              }}
              aria-label="Video Style"
              className="rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 text-xs font-bold text-sky-200 focus:border-sky-400 focus:outline-none"
            >
              {STYLE_OPTS.map((s) => (
                <option key={s.id} value={s.id}>
                  🎨 {s.label}
                </option>
              ))}
            </select>
            <button onClick={() => setShowKey(!showKey)} className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-bold text-slate-300 hover:bg-white/10">
              {aiKey ? '🔑 Gemini Key Set' : '🔑 Add Gemini API Key (Optional)'}
            </button>
            {scenes !== HAND_SCENES && (
              <button onClick={resetOriginalStory} className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/10">
                ↺ Reset Story
              </button>
            )}
          </div>
        </div>

        {showKey && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-black/30 p-3">
            <input
              type="password"
              placeholder="Paste optional Gemini API key (stored only in your browser)"
              value={aiKey}
              onChange={(e) => setAiKey(e.target.value)}
              className="min-w-[240px] flex-1 rounded-lg border border-white/15 bg-black/40 px-3 py-1.5 text-xs text-white focus:border-sky-400 focus:outline-none"
            />
            <button
              onClick={() => {
                localStorage.setItem('rodblox-gemini-key', aiKey.trim());
                setShowKey(false);
              }}
              className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-bold text-white"
            >
              Save Key
            </button>
          </div>
        )}

        <div className="mt-4 grid gap-3">
          <textarea
            rows={3}
            placeholder='Try: "A swimmer gets caught in a rip current, stays calm, floats on his back, and is rescued by a lifeguard." OR "Change scene 2 mood to tension and visual to swept"'
            value={aiInput}
            onChange={(e) => setAiInput(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.title}
                  onClick={() => setAiInput(p.prompt)}
                  className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/10"
                >
                  Preset: {p.title}
                </button>
              ))}
            </div>
            <button
              onClick={() => void runAI()}
              disabled={!aiInput.trim() || aiBusy || exporting}
              className="rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-lg transition hover:brightness-110 disabled:opacity-40"
            >
              {aiBusy ? '🤖 Thinking…' : '🤖 Run AI'}
            </button>
          </div>
          {aiLog && <p className="text-xs font-semibold text-emerald-300">{aiLog}</p>}
        </div>
      </section>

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

      {/* Editable Scene Cards */}
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-xl font-extrabold">
            Scenes ({scenes.length}) — {storyTitle}
          </h3>
          <button
            onClick={() => {
              const next = [...scenes, { key: `custom-${Date.now()}`, title: `Scene ${scenes.length + 1}`, visual: 'rescue', mood: 'hope', dur: 5.5, narration: 'New scene narration.' }];
              setScenes(next);
              setEditingIdx(next.length - 1);
              invalidateMp4();
            }}
            className="rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-200 hover:bg-sky-500/25"
          >
            + Add Scene
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {scenes.map((s, i) => {
            const isEdit = editingIdx === i;
            return (
              <div
                key={s.key + i}
                className={`rounded-2xl border p-4 transition ${
                  i === idx ? 'border-sky-400 bg-sky-500/10' : 'border-white/10 bg-[#07101f]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-extrabold tracking-widest text-sky-300">
                    SCENE {i + 1} · {s.visual.toUpperCase()}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => void playAt(i, 0, false)} className="rounded bg-white/10 px-2 py-0.5 text-[11px] font-bold hover:bg-white/20">
                      ▶ Play
                    </button>
                    <button onClick={() => setEditingIdx(isEdit ? null : i)} className="rounded bg-white/10 px-2 py-0.5 text-[11px] font-bold hover:bg-white/20">
                      {isEdit ? 'Done' : 'Edit'}
                    </button>
                  </div>
                </div>

                {isEdit ? (
                  <div className="mt-3 space-y-2 text-xs">
                    <input
                      value={s.title}
                      onChange={(e) => updateScene(i, { title: e.target.value })}
                      className="w-full rounded border border-white/15 bg-black/40 px-2 py-1 text-white"
                      placeholder="Scene title"
                    />
                    <textarea
                      rows={2}
                      value={s.narration}
                      onChange={(e) => updateScene(i, { narration: e.target.value })}
                      className="w-full rounded border border-white/15 bg-black/40 px-2 py-1 text-white"
                    />
                    <div className="grid grid-cols-3 gap-1.5">
                      <select value={s.visual} onChange={(e) => updateScene(i, { visual: e.target.value })} className="rounded border border-white/15 bg-black/60 px-1.5 py-1 text-white">
                        {VISUAL_OPTS.map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                      <select value={s.mood} onChange={(e) => updateScene(i, { mood: e.target.value })} className="rounded border border-white/15 bg-black/60 px-1.5 py-1 text-white">
                        {MOOD_OPTS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={3}
                        max={20}
                        step={0.5}
                        value={s.dur}
                        onChange={(e) => updateScene(i, { dur: Math.max(3, parseFloat(e.target.value) || 5) })}
                        className="rounded border border-white/15 bg-black/40 px-2 py-1 text-white"
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="mt-2 font-extrabold text-white">{s.title}</div>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-300">{s.narration}</p>
                    <p className="mt-2 font-mono text-[11px] text-slate-500">
                      {s.mood} · {s.dur.toFixed(1)}s
                    </p>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
