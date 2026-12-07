import { useCallback, useEffect, useRef, useState } from 'react';
import { Compositor } from './engine/compositor';
import { Player, type PlayerState } from './engine/player';
import { SCENES, TOTAL_DURATION, FPS } from './engine/scenes';
import { encodeScene, muxScenes, pickCodecs, webCodecsSupported, type EncodedScene } from './engine/exporter';
import { HandStoryPlayer } from './components/HandStoryPlayer';

const THUMB_T = [14, 6.4, 22, 11, 27, 17, 16, 4];

interface Job {
  status: 'idle' | 'working' | 'done' | 'error';
  progress: number;
  label: string;
  url?: string;
  size?: number;
  error?: string;
}
const idle: Job = { status: 'idle', progress: 0, label: '' };

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const mb = (b: number) => `${(b / 1048576).toFixed(1)} MB`;
const slug = (s: string) => s.replace(/&/g, 'and').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const compRef = useRef<Compositor | null>(null);
  const playerRef = useRef<Player | null>(null);
  const started = useRef(false);
  const encoded = useRef(new Map<number, EncodedScene>());
  const busy = useRef(false);
  const cancel = useRef(false);
  const autoDownload = useRef(false);

  const [thumbs, setThumbs] = useState<string[]>([]);
  const [booting, setBooting] = useState(true);
  const [fatal, setFatal] = useState<string | null>(null);
  const [ps, setPs] = useState<PlayerState>({ id: 1, t: 0, playing: false, loading: false, film: false });
  const [muted, setMuted] = useState(false);
  const [voiceover, setVoiceover] = useState(true);
  const [jobs, setJobs] = useState<Record<number, Job>>({});
  const [full, setFull] = useState<Job>(idle);
  const [exporting, setExporting] = useState(false);
  const [quality, setQuality] = useState<1080 | 720>(1080);
  const [watch, setWatch] = useState<number | null>(null);
  const [story, setStory] = useState<'journey' | 'hand'>('journey');
  const supported = webCodecsSupported();

  const setJob = (id: number, j: Partial<Job>) => setJobs((o) => ({ ...o, [id]: { ...(o[id] ?? idle), ...j } }));

  /* ---- boot: create renderer, build every scene once, make thumbnails ---- */
  useEffect(() => {
    if (started.current || !canvasRef.current) return;
    started.current = true;
    (async () => {
      try {
        const comp = new Compositor(canvasRef.current!);
        compRef.current = comp;
        playerRef.current = new Player(comp, setPs);
        const out: string[] = [];
        for (let i = 0; i < SCENES.length; i++) {
          comp.setSize(640, 360);
          comp.renderFrame(i + 1, THUMB_T[i]);
          out.push(canvasRef.current!.toDataURL('image/jpeg', 0.85));
          setThumbs([...out]);
          await new Promise((r) => setTimeout(r, 20));
        }
        comp.setSize(1280, 720);
        playerRef.current.show(1, 3.0);
        setBooting(false);
      } catch (e) {
        console.error(e);
        setFatal(e instanceof Error ? e.message : String(e));
        setBooting(false);
      }
    })();
  }, []);

  /* ---- playback ---- */
  const playScene = (id: number, film = false) => {
    if (exporting) return;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    playerRef.current?.play(id, film, 0);
  };
  const togglePlay = () => {
    const p = playerRef.current;
    if (!p || exporting) return;
    if (ps.playing || ps.loading) p.pause();
    else p.play(ps.id, ps.film, ps.t >= SCENES[ps.id - 1].duration - 0.1 ? 0 : ps.t);
  };

  /* ---- export ---- */
  const getEncoded = useCallback(
    async (id: number, report: (f: number, l: string) => void) => {
      const hit = encoded.current.get(id);
      if (hit && hit.height === quality) return hit;
      const comp = compRef.current!;
      const w = quality === 1080 ? 1920 : 1280;
      const h = quality === 1080 ? 1080 : 720;
      const enc = await encodeScene(comp, id, w, h, report, cancel, voiceover);
      encoded.current.set(id, enc);
      return enc;
    },
    [quality, voiceover],
  );

  const finishPreview = () => {
    const c = compRef.current;
    if (!c) return;
    c.setSize(1280, 720);
    playerRef.current?.show(playerRef.current.state.id, playerRef.current.state.t);
  };

  const generate = async (id: number) => {
    if (busy.current || !supported) return;
    busy.current = true;
    cancel.current = false;
    setExporting(true);
    playerRef.current?.pause();
    setJob(id, { status: 'working', progress: 0, label: 'Preparing…', error: undefined });
    try {
      const codecs = await pickCodecs(quality === 1080 ? 1920 : 1280, quality === 1080 ? 1080 : 720);
      const enc = await getEncoded(id, (f, l) => setJob(id, { progress: f, label: l }));
      setJob(id, { progress: 0.98, label: 'Packaging MP4…' });
      await new Promise((r) => setTimeout(r, 20));
      const blob = muxScenes([enc], codecs);
      setJobs((o) => {
        if (o[id]?.url) URL.revokeObjectURL(o[id].url!);
        return { ...o, [id]: { status: 'done', progress: 1, label: 'Ready', url: URL.createObjectURL(blob), size: blob.size } };
      });
      setWatch(id);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setJob(id, { status: msg === 'cancelled' ? 'idle' : 'error', error: msg, label: '' });
    } finally {
      busy.current = false;
      setExporting(false);
      finishPreview();
    }
  };

  const generateAll = async () => {
    for (const s of SCENES) {
      if (cancel.current) break;
      if (jobs[s.id]?.status !== 'done') await generate(s.id);
    }
  };

  const generateFull = async (downloadAfter = false) => {
    if (busy.current || !supported) return;
    autoDownload.current = downloadAfter;
    busy.current = true;
    cancel.current = false;
    setExporting(true);
    playerRef.current?.pause();
    setFull({ status: 'working', progress: 0, label: 'Starting…' });
    try {
      const codecs = await pickCodecs(quality === 1080 ? 1920 : 1280, quality === 1080 ? 1080 : 720);
      const list: EncodedScene[] = [];
      for (let i = 0; i < SCENES.length; i++) {
        const id = SCENES[i].id;
        const enc = await getEncoded(id, (f, l) => setFull({ status: 'working', progress: (i + f) / SCENES.length, label: `Scene ${id} of ${SCENES.length} · ${l}` }));
        list.push(enc);
      }
      setFull({ status: 'working', progress: 0.99, label: 'Joining all scenes into one MP4…' });
      await new Promise((r) => setTimeout(r, 30));
      const blob = muxScenes(list, codecs);
      const url = URL.createObjectURL(blob);
      setFull((o) => {
        if (o.url) URL.revokeObjectURL(o.url);
        return { status: 'done', progress: 1, label: 'Ready', url, size: blob.size };
      });
      if (autoDownload.current) {
        const a = document.createElement('a');
        a.href = url;
        a.download = `Aqua-Slash-My-Journey-In-Swimming-Full-Documentary-${quality}p.mp4`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setFull({ status: msg === 'cancelled' ? 'idle' : 'error', progress: 0, label: '', error: msg });
    } finally {
      busy.current = false;
      setExporting(false);
      finishPreview();
    }
  };

  const toggleVoiceover = () => {
    if (exporting) return;
    const next = !voiceover;
    setVoiceover(next);
    playerRef.current?.setVoiceover(next);
    encoded.current.clear();
    setJobs((o) => {
      Object.values(o).forEach((j) => j.url && URL.revokeObjectURL(j.url));
      return {};
    });
    setFull((o) => {
      if (o.url) URL.revokeObjectURL(o.url);
      return idle;
    });
    setWatch(null);
  };

  const changeQuality = (q: 1080 | 720) => {
    if (exporting || q === quality) return;
    setQuality(q);
    encoded.current.clear();
    setJobs((o) => {
      Object.values(o).forEach((j) => j.url && URL.revokeObjectURL(j.url));
      return {};
    });
    setFull((o) => {
      if (o.url) URL.revokeObjectURL(o.url);
      return idle;
    });
    setWatch(null);
  };

  const downloadFullNow = () => {
    if (full.status === 'done' && full.url) {
      const a = document.createElement('a');
      a.href = full.url;
      a.download = `Aqua-Slash-My-Journey-In-Swimming-Full-Documentary-${quality}p.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
    void generateFull(true);
  };

  const cur = SCENES[ps.id - 1];
  const doneCount = Object.values(jobs).filter((j) => j.status === 'done').length;

  return (
    <div className="min-h-screen bg-[#040a16] text-slate-100" style={{ fontFamily: '"Helvetica Neue","Segoe UI",Arial,sans-serif' }}>
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(30,120,220,0.18),transparent_60%)]" />
      <header className="relative mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 pt-8">
        <div className="flex items-center gap-4">
          <svg viewBox="-140 -90 280 160" className="h-12 w-16">
            <circle cx="112" cy="-52" r="15" fill="#fff" />
            <path d="M-130 30C-90 -40 0 -75 95 -38C20 -36 -50 -10 -130 30Z" fill="#1e90ff" />
            <path d="M-120 44C-60 -14 30 -28 130 -6C50 -2 -40 14 -120 44Z" fill="#4cc0ff" />
          </svg>
          <div>
            <p className="text-xs font-semibold tracking-[0.35em] text-sky-300">AQUA SLASH PRESENTS</p>
            <h1 className="text-xl font-extrabold tracking-wide sm:text-3xl">MY JOURNEY IN SWIMMING</h1>
            <p className="text-xs tracking-[0.3em] text-slate-400 sm:text-sm">FROM A STUDENT TO A FOUNDER</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          {['3D animated documentary', '8 scenes', `${fmt(TOTAL_DURATION)} runtime`, `${FPS} fps`, 'MP4 · H.264 + AAC'].map((t) => (
            <span key={t} className="rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-1 text-sky-200">
              {t}
            </span>
          ))}
        </div>
      </header>

      <nav className="relative mx-auto mt-6 flex max-w-7xl flex-wrap gap-2 px-6">
        <button
          onClick={() => setStory('journey')}
          className={`rounded-xl px-4 py-2.5 text-sm font-extrabold transition ${
            story === 'journey' ? 'bg-sky-500 text-white shadow-lg shadow-sky-900/40' : 'border border-white/15 bg-white/[0.04] text-slate-300 hover:bg-white/10'
          }`}
        >
          🏊 Story 1: My Journey in Swimming
        </button>
        <button
          onClick={() => {
            playerRef.current?.pause();
            setStory('hand');
          }}
          className={`rounded-xl px-4 py-2.5 text-sm font-extrabold transition ${
            story === 'hand' ? 'bg-sky-500 text-white shadow-lg shadow-sky-900/40' : 'border border-white/15 bg-white/[0.04] text-slate-300 hover:bg-white/10'
          }`}
        >
          🌊 Story 2: The Hand in the Water + Prompt Maker
        </button>
      </nav>

      {!supported && (
        <div className="relative mx-auto mt-6 max-w-7xl rounded-xl border border-amber-400/40 bg-amber-400/10 px-5 py-4 text-sm text-amber-100">
          Your browser doesn’t support the WebCodecs video encoder needed to create MP4 files. Live preview still works. For MP4 export please open this page in a recent
          version of Chrome, Edge or Safari on a computer.
        </div>
      )}
      {fatal && (
        <div className="relative mx-auto mt-6 max-w-7xl rounded-xl border border-rose-400/40 bg-rose-400/10 px-5 py-4 text-sm text-rose-100">
          The 3D studio could not start: {fatal}. Please make sure WebGL is enabled in your browser.
        </div>
      )}

      {/* ---------------- player ---------------- */}
      <main className="relative mx-auto max-w-7xl px-6 pb-24 pt-6">
        {story === 'hand' && <HandStoryPlayer />}
        <div className={story === 'journey' ? '' : 'hidden'}>
        <section className="overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl shadow-sky-900/30">
          <div className="relative aspect-video w-full bg-black">
            <canvas ref={canvasRef} className="h-full w-full" />
            {booting && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#040a16]/95">
                <div className="h-10 w-10 animate-spin rounded-full border-4 border-sky-400/30 border-t-sky-400" />
                <p className="text-sm tracking-widest text-sky-200">BUILDING THE 3D STUDIO · {thumbs.length}/{SCENES.length} SCENES</p>
              </div>
            )}
            {ps.loading && !booting && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                <div className="h-10 w-10 animate-spin rounded-full border-4 border-sky-400/30 border-t-sky-400" />
              </div>
            )}
            {exporting && (
              <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-rose-600/90 px-3 py-1 text-xs font-bold tracking-widest">
                <span className="h-2 w-2 animate-pulse rounded-full bg-white" /> RENDERING {quality === 1080 ? '1080p' : '720p'}
              </div>
            )}
            {!ps.playing && !ps.loading && !booting && !exporting && (
              <button onClick={togglePlay} className="absolute inset-0 flex items-center justify-center bg-black/10 transition hover:bg-black/25" aria-label="Play">
                <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white/90 text-black shadow-xl">
                  <svg viewBox="0 0 24 24" className="ml-1 h-9 w-9 fill-current">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </span>
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 border-t border-white/10 bg-[#07101f] px-4 py-3">
            <button onClick={togglePlay} disabled={booting || exporting} className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-bold text-white transition hover:bg-sky-400 disabled:opacity-40">
              {ps.playing || ps.loading ? 'Pause' : 'Play'}
            </button>
            <button onClick={() => playScene(1, true)} disabled={booting || exporting} className="rounded-lg border border-white/15 px-4 py-2 text-sm font-semibold hover:bg-white/10 disabled:opacity-40">
              ▶ Play full film
            </button>
            <div className="min-w-[160px] flex-1">
              <input
                type="range"
                min={0}
                max={cur.duration}
                step={0.05}
                value={Math.min(ps.t, cur.duration)}
                disabled={booting || exporting}
                onChange={(e) => playerRef.current?.seek(parseFloat(e.target.value))}
                className="w-full accent-sky-400"
              />
            </div>
            <span className="w-24 text-right font-mono text-xs text-slate-300">
              {fmt(ps.t)} / {fmt(cur.duration)}
            </span>
            <button
              onClick={downloadFullNow}
              disabled={booting || exporting || !supported}
              className="rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-black transition hover:bg-emerald-400 disabled:opacity-40"
              aria-label="Download MP4"
            >
              {exporting && full.status === 'working' ? `Rendering ${Math.round(full.progress * 100)}%…` : '⬇ Download MP4'}
            </button>
            <button
              onClick={toggleVoiceover}
              disabled={booting || exporting}
              className={`rounded-lg border px-3 py-2 text-xs font-bold transition disabled:opacity-40 ${
                voiceover ? 'border-sky-400/50 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30' : 'border-white/15 text-slate-400 hover:bg-white/10'
              }`}
              aria-label="Toggle voiceover"
            >
              {voiceover ? '🎙 Voiceover On' : '🎙 Voiceover Off'}
            </button>
            <button
              onClick={() => {
                setMuted(!muted);
                playerRef.current?.setMuted(!muted);
              }}
              className="rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/10"
              aria-label="Toggle sound"
            >
              {muted ? '🔇' : '🔊'}
            </button>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-3 border-t border-white/5 bg-[#060d1b] px-5 py-3 text-sm">
            <span className="font-bold tracking-widest text-sky-300">{cur.chapter}</span>
            <span className="font-semibold">{cur.title}</span>
            <span className="text-slate-400">{cur.date}</span>
          </div>
        </section>

        {/* ---------------- full documentary ---------------- */}
        <section className="mt-8 overflow-hidden rounded-2xl border border-sky-400/25 bg-gradient-to-br from-[#0a1a33] to-[#07101f] p-6">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="text-2xl font-extrabold">Full Documentary</h2>
              <p className="mt-1 text-sm text-slate-300">
                All 8 scenes joined into one continuous film, {fmt(TOTAL_DURATION)} long, with the original music score and documentary voiceover. Any scene you already generated is reused, so nothing is rendered twice.
              </p>
              <div className="mt-4 flex items-center gap-2 text-xs">
                <span className="text-slate-400">Quality</span>
                {([1080, 720] as const).map((q) => (
                  <button
                    key={q}
                    onClick={() => changeQuality(q)}
                    disabled={exporting}
                    className={`rounded-md px-3 py-1 font-bold transition ${quality === q ? 'bg-sky-500 text-white' : 'border border-white/15 text-slate-300 hover:bg-white/10'} disabled:opacity-50`}
                  >
                    {q === 1080 ? 'Full HD 1080p' : 'Draft 720p'}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex min-w-[260px] flex-col gap-3">
              <button
                onClick={() => void generateFull(false)}
                disabled={booting || exporting || !supported}
                className="rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-6 py-3 text-sm font-extrabold tracking-wide shadow-lg shadow-sky-900/50 transition hover:brightness-110 disabled:opacity-40"
              >
                {full.status === 'done' ? '↻ Re-generate Full Documentary' : 'Generate Full Documentary'}
              </button>
              <button
                onClick={generateAll}
                disabled={booting || exporting || !supported}
                className="rounded-xl border border-white/15 px-6 py-2.5 text-sm font-semibold hover:bg-white/10 disabled:opacity-40"
              >
                Generate all scenes separately ({doneCount}/8 ready)
              </button>
              {exporting && (
                <button onClick={() => (cancel.current = true)} className="rounded-xl border border-rose-400/50 px-6 py-2 text-sm font-semibold text-rose-200 hover:bg-rose-500/10">
                  Cancel
                </button>
              )}
            </div>
          </div>
          {full.status === 'working' && <ProgressBar value={full.progress} label={full.label} />}
          {full.status === 'error' && <p className="mt-4 text-sm text-rose-300">Export failed: {full.error}</p>}
          {full.status === 'done' && full.url && (
            <div className="mt-6 grid gap-5 md:grid-cols-[1.4fr_1fr]">
              <video src={full.url} controls className="aspect-video w-full rounded-xl bg-black" />
              <div className="flex flex-col justify-center gap-3">
                <p className="text-sm text-slate-300">
                  <span className="font-bold text-emerald-300">Your film is ready.</span> {quality === 1080 ? '1920×1080' : '1280×720'} · {FPS} fps · MP4 · {mb(full.size ?? 0)}
                </p>
                <a
                  href={full.url}
                  download={`Aqua-Slash-My-Journey-In-Swimming-Full-Documentary-${quality}p.mp4`}
                  className="rounded-xl bg-emerald-500 px-6 py-3 text-center text-sm font-extrabold text-black transition hover:bg-emerald-400"
                >
                  ⬇ Download Full Documentary (MP4)
                </a>
              </div>
            </div>
          )}
        </section>

        {/* ---------------- scenes ---------------- */}
        <h2 className="mb-1 mt-12 text-2xl font-extrabold">The Scenes</h2>
        <p className="mb-6 text-sm text-slate-400">Each scene is generated as its own MP4 so it can be edited separately. Preview it live, generate it, then download.</p>
        <div className="grid gap-6 md:grid-cols-2">
          {SCENES.map((s) => {
            const j = jobs[s.id] ?? idle;
            return (
              <article key={s.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#07101f] transition hover:border-sky-400/40">
                <div className="relative aspect-video bg-black">
                  {j.status === 'done' && j.url && watch === s.id ? (
                    <video src={j.url} controls className="h-full w-full" />
                  ) : (
                    <>
                      {thumbs[s.id - 1] ? <img src={thumbs[s.id - 1]} alt={s.title} className="h-full w-full object-cover" /> : <div className="h-full w-full animate-pulse bg-slate-800" />}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                      <button
                        onClick={() => (j.status === 'done' && j.url ? setWatch(s.id) : playScene(s.id))}
                        disabled={booting || exporting}
                        className="absolute inset-0 flex items-center justify-center opacity-0 transition hover:opacity-100 disabled:hidden"
                        aria-label="Preview scene"
                      >
                        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/90 text-black">
                          <svg viewBox="0 0 24 24" className="ml-0.5 h-6 w-6 fill-current">
                            <path d="M8 5v14l11-7z" />
                          </svg>
                        </span>
                      </button>
                      <span className="absolute left-3 top-3 rounded bg-sky-500 px-2 py-0.5 text-[10px] font-extrabold tracking-widest">{s.chapter}</span>
                      <span className="absolute right-3 top-3 rounded bg-black/60 px-2 py-0.5 font-mono text-xs">{fmt(s.duration)}</span>
                      {j.status === 'done' && <span className="absolute bottom-3 left-3 rounded bg-emerald-500 px-2 py-0.5 text-[10px] font-extrabold text-black">MP4 READY</span>}
                    </>
                  )}
                </div>
                <div className="p-5">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-lg font-extrabold">{s.title}</h3>
                    <span className="shrink-0 text-xs font-semibold text-sky-300">{s.date}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-400">{s.summary}</p>
                  {j.status === 'working' && <ProgressBar value={j.progress} label={j.label} />}
                  {j.status === 'error' && <p className="mt-3 text-sm text-rose-300">Export failed: {j.error}</p>}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button onClick={() => playScene(s.id)} disabled={booting || exporting} className="rounded-lg border border-white/15 px-4 py-2 text-sm font-semibold hover:bg-white/10 disabled:opacity-40">
                      ▶ Live preview
                    </button>
                    <button
                      onClick={() => generate(s.id)}
                      disabled={booting || exporting || !supported}
                      className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-bold hover:bg-sky-400 disabled:opacity-40"
                    >
                      {j.status === 'done' ? '↻ Re-generate' : 'Generate MP4'}
                    </button>
                    {j.status === 'done' && j.url && (
                      <>
                        <button onClick={() => setWatch(s.id)} className="rounded-lg border border-white/15 px-4 py-2 text-sm font-semibold hover:bg-white/10">
                          Watch
                        </button>
                        <a
                          href={j.url}
                          download={`Aqua-Slash-Scene-${s.id}-${slug(s.title)}-${quality}p.mp4`}
                          className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-extrabold text-black hover:bg-emerald-400"
                        >
                          ⬇ Download MP4 · {mb(j.size ?? 0)}
                        </a>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <footer className="mt-16 border-t border-white/10 pt-8 text-center">
          <p className="font-serif text-2xl italic text-slate-200">Every journey begins with one step. Mine began in the water.</p>
          <p className="mt-4 text-lg font-extrabold tracking-wide">
            AQUA <span className="text-sky-400">SLASH</span>
          </p>
          <p className="font-serif text-sm italic text-slate-400">Cut Through Fear of Water – One Drop at a Time.</p>
          <p className="mx-auto mt-6 max-w-2xl text-xs text-slate-500">
            Videos are rendered in your browser at {FPS} fps and saved as standard MP4 files (H.264 video, AAC audio) that play in any video player and import into any editor. Keep this tab open
            while a scene is rendering.
          </p>
        </footer>
        </div>
      </main>
    </div>
  );
}

function ProgressBar({ value, label }: { value: number; label: string }) {
  return (
    <div className="mt-4">
      <div className="h-2 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-blue-500 transition-all" style={{ width: `${Math.round(value * 100)}%` }} />
      </div>
      <p className="mt-1 flex justify-between text-xs text-slate-400">
        <span>{label}</span>
        <span className="font-mono">{Math.round(value * 100)}%</span>
      </p>
    </div>
  );
}
