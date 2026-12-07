import type { Compositor } from './compositor';
import { SCENES, getShots } from './scenes';
import { getMusic } from './exporter';

export interface PlayerState {
  id: number;
  t: number;
  playing: boolean;
  loading: boolean;
  film: boolean;
}

/** Live preview: renders the scene in real time and plays the synthesized score in sync. */
export class Player {
  state: PlayerState = { id: 1, t: 0, playing: false, loading: false, film: false };
  private actx: AudioContext | null = null;
  private src: AudioBufferSourceNode | null = null;
  private startCtx = 0;
  private startT = 0;
  private raf = 0;
  private token = 0;
  muted = false;
  voiceover = true;
  private gain: GainNode | null = null;

  constructor(
    private comp: Compositor,
    private onChange: (s: PlayerState) => void,
  ) {}

  private emit() {
    this.onChange({ ...this.state });
  }

  private stopAudio() {
    try {
      this.src?.stop();
    } catch {
      /* already stopped */
    }
    this.src?.disconnect();
    this.src = null;
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.gain) this.gain.gain.value = m ? 0 : 1;
  }

  setVoiceover(v: boolean) {
    if (this.voiceover === v) return;
    this.voiceover = v;
    const { id, playing, film, t } = this.state;
    if (playing) this.play(id, film, t);
  }

  show(id: number, t: number) {
    this.state = { ...this.state, id, t };
    this.comp.renderFrame(id, t);
    this.emit();
  }

  async play(id: number, film: boolean, from = 0) {
    const my = ++this.token;
    cancelAnimationFrame(this.raf);
    this.stopAudio();
    this.state = { id, t: from, playing: false, loading: true, film };
    this.emit();
    await new Promise((r) => setTimeout(r, 30));
    let buf: AudioBuffer;
    try {
      getShots(id);
      buf = await getMusic(id, this.voiceover);
    } catch (e) {
      console.error(e);
      this.state.loading = false;
      this.emit();
      return;
    }
    if (my !== this.token) return;
    if (!this.actx) {
      this.actx = new AudioContext();
      this.gain = this.actx.createGain();
      this.gain.gain.value = this.muted ? 0 : 1;
      this.gain.connect(this.actx.destination);
    }
    await this.actx.resume();
    const src = this.actx.createBufferSource();
    src.buffer = buf;
    src.connect(this.gain!);
    src.start(0, from);
    this.src = src;
    this.startCtx = this.actx.currentTime;
    this.startT = from;
    this.state = { id, t: from, playing: true, loading: false, film };
    this.emit();
    // warm up the next scene while this one plays
    if (id < SCENES.length) {
      setTimeout(() => {
        try {
          getShots(id + 1);
          getMusic(id + 1, this.voiceover);
        } catch {
          /* ignore */
        }
      }, 2500);
    }
    const tick = () => {
      if (my !== this.token) return;
      const dur = SCENES[id - 1].duration;
      const t = this.startT + (this.actx!.currentTime - this.startCtx);
      if (t >= dur) {
        if (film && id < SCENES.length) {
          this.play(id + 1, true, 0);
          return;
        }
        this.comp.renderFrame(id, dur - 0.05);
        this.stopAudio();
        this.state = { id, t: dur, playing: false, loading: false, film: false };
        this.emit();
        return;
      }
      this.comp.renderFrame(id, t);
      this.state.t = t;
      this.emit();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  pause() {
    this.token++;
    cancelAnimationFrame(this.raf);
    this.stopAudio();
    this.state = { ...this.state, playing: false, loading: false };
    this.emit();
  }

  seek(t: number) {
    const { id, playing, film } = this.state;
    if (playing) this.play(id, film, t);
    else this.show(id, t);
  }
}
