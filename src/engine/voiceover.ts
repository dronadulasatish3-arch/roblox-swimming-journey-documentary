import s1_1 from '../assets/vo/s1_1.mp3';
import s1_2 from '../assets/vo/s1_2.mp3';
import s1_3 from '../assets/vo/s1_3.mp3';
import s2_1 from '../assets/vo/s2_1.mp3';
import s2_2 from '../assets/vo/s2_2.mp3';
import s3_1 from '../assets/vo/s3_1.mp3';
import s3_2 from '../assets/vo/s3_2.mp3';
import s4_1 from '../assets/vo/s4_1.mp3';
import s4_2 from '../assets/vo/s4_2.mp3';
import s5_1 from '../assets/vo/s5_1.mp3';
import s5_2 from '../assets/vo/s5_2.mp3';
import s6_1 from '../assets/vo/s6_1.mp3';
import s6_2 from '../assets/vo/s6_2.mp3';
import s7_1 from '../assets/vo/s7_1.mp3';
import s7_2 from '../assets/vo/s7_2.mp3';
import s8_1 from '../assets/vo/s8_1.mp3';
import s8_2 from '../assets/vo/s8_2.mp3';

import c1_coach from '../assets/vo/c1_coach.mp3';
import c1_hero from '../assets/vo/c1_hero.mp3';
import c2_hero from '../assets/vo/c2_hero.mp3';
import c2_kid from '../assets/vo/c2_kid.mp3';
import c3_hero from '../assets/vo/c3_hero.mp3';
import c3_coach from '../assets/vo/c3_coach.mp3';
import c4_hero from '../assets/vo/c4_hero.mp3';
import c5_coach from '../assets/vo/c5_coach.mp3';
import c5_hero from '../assets/vo/c5_hero.mp3';
import c6_hero from '../assets/vo/c6_hero.mp3';
import c7_mentor from '../assets/vo/c7_mentor.mp3';
import c7_hero from '../assets/vo/c7_hero.mp3';
import c8_hero from '../assets/vo/c8_hero.mp3';

export type SpeakerRole = 'Narrator' | 'Coach' | 'Hero' | 'Swimmer' | 'Mentor';

export interface VoiceCue {
  at: number;
  dur: number;
  url: string;
  speaker: SpeakerRole;
  text: string;
}

export const VOICEOVER_CUES: Record<number, VoiceCue[]> = {
  1: [
    { at: 1.2, dur: 4.0, url: s1_1, speaker: 'Narrator', text: 'My journey in swimming. From a student, to a founder.' },
    { at: 7.0, dur: 4.8, url: s1_2, speaker: 'Narrator', text: 'It started in twelfth grade, stepping to the edge of a pool for the very first time.' },
    { at: 12.2, dur: 4.8, url: c1_coach, speaker: 'Coach', text: "Don't worry about the deep end. Just keep kicking and breathe!" },
    { at: 17.5, dur: 5.8, url: s1_3, speaker: 'Narrator', text: 'Learning the basics stroke by stroke, and discovering a passion that would change my life.' },
    { at: 23.8, dur: 3.6, url: c1_hero, speaker: 'Hero', text: "Okay, I've got this. One stroke at a time." },
  ],
  2: [
    { at: 1.2, dur: 6.2, url: s2_1, speaker: 'Narrator', text: 'In college, while studying B.Com Computers, the pool became my second classroom.' },
    { at: 8.5, dur: 8.4, url: s2_2, speaker: 'Narrator', text: 'I started by assisting swimmers, learning coaching techniques, and working as a lifeguard, building real discipline from the deck.' },
    { at: 17.4, dur: 3.4, url: c2_hero, speaker: 'Hero', text: "Eyes up, steady kick! You're doing great!" },
    { at: 21.2, dur: 3.6, url: c2_kid, speaker: 'Swimmer', text: 'Look Coach, I swam the whole lane!' },
  ],
  3: [
    { at: 1.2, dur: 6.2, url: s3_1, speaker: 'Narrator', text: 'Soon, assisting turned into leading. I began training students with growing confidence.' },
    { at: 8.2, dur: 3.8, url: c3_hero, speaker: 'Hero', text: "Longer strokes, keep your head down. Let's go again!" },
    { at: 12.5, dur: 5.0, url: c3_coach, speaker: 'Coach', text: "You're ready for NSNIS. Go earn that certification." },
    { at: 17.8, dur: 7.6, url: s3_2, speaker: 'Narrator', text: 'And by completing my professional coaching qualification through NSNIS, I turned passion into expertise.' },
  ],
  4: [
    { at: 1.2, dur: 7.6, url: s4_1, speaker: 'Narrator', text: 'In twenty twenty-four, standing beside the pool, a bigger vision took shape: an organisation of my own.' },
    { at: 10.2, dur: 4.0, url: c4_hero, speaker: 'Hero', text: 'What if we build an academy where no one fears the water?' },
    { at: 19.8, dur: 5.2, url: s4_2, speaker: 'Narrator', text: 'Aqua Slash was born. Cut through fear of water, one drop at a time.' },
  ],
  5: [
    { at: 1.2, dur: 5.4, url: s5_1, speaker: 'Narrator', text: 'From twenty twenty-four to twenty twenty-six, we built Aqua Slash from the ground up.' },
    { at: 11.4, dur: 7.2, url: s5_2, speaker: 'Narrator', text: 'Responsibility. Teamwork. Growth. Bringing coaches and community swimming programs together.' },
    { at: 19.2, dur: 3.6, url: c5_coach, speaker: 'Coach', text: 'Lane two is warmed up and ready, founder!' },
    { at: 23.2, dur: 4.0, url: c5_hero, speaker: 'Hero', text: "Awesome! Let's make every swimmer feel confident today." },
  ],
  6: [
    { at: 1.2, dur: 4.0, url: s6_1, speaker: 'Narrator', text: 'Even as a founder, the student mindset never stops.' },
    { at: 6.0, dur: 4.2, url: c6_hero, speaker: 'Hero', text: 'Look at how they structure their drills. I need to study this.' },
    { at: 12.5, dur: 7.0, url: s6_2, speaker: 'Narrator', text: 'Researching established academies, studying their coaching systems, and always seeking to learn more.' },
  ],
  7: [
    { at: 1.2, dur: 5.6, url: s7_1, speaker: 'Narrator', text: 'In July twenty twenty-six, I made a deliberate decision: joining Game Theory.' },
    { at: 7.4, dur: 5.2, url: c7_mentor, speaker: 'Mentor', text: 'Welcome to Game Theory. Ready to see how we run at scale?' },
    { at: 13.8, dur: 6.5, url: s7_2, speaker: 'Narrator', text: 'To gain professional exposure, and understand firsthand how an established academy operates at scale.' },
    { at: 20.8, dur: 3.6, url: c7_hero, speaker: 'Hero', text: "Thank you. I'm here to learn everything I can." },
  ],
  8: [
    { at: 2.0, dur: 6.0, url: s8_1, speaker: 'Narrator', text: 'Looking ahead, every experience, from student to coach to founder, comes together.' },
    { at: 10.0, dur: 3.4, url: c8_hero, speaker: 'Hero', text: "This is just the beginning. Let's dive in." },
    { at: 21.0, dur: 6.0, url: s8_2, speaker: 'Narrator', text: 'Every journey begins with one step. Mine began in the water. Aqua Slash.' },
  ],
};

/** Returns the active character dialogue cue (excluding Narrator) at time `t`, if any. */
export function getDialogueAt(sceneId: number, t: number): VoiceCue | null {
  const cues = VOICEOVER_CUES[sceneId];
  if (!cues) return null;
  for (const c of cues) {
    if (c.speaker !== 'Narrator' && t >= c.at && t <= c.at + c.dur) return c;
  }
  return null;
}

const decodedCache = new Map<string, Promise<AudioBuffer>>();

function decodeCue(url: string, sr: number): Promise<AudioBuffer> {
  let p = decodedCache.get(url);
  if (!p) {
    p = (async () => {
      const res = await fetch(url);
      const ab = await res.arrayBuffer();
      const tmp = new OfflineAudioContext(1, 1, sr);
      return await tmp.decodeAudioData(ab);
    })();
    decodedCache.set(url, p);
  }
  return p;
}

/** Mixes timed documentary voiceover and character dialogue over the music buffer with smooth ducking. */
export async function mixVoiceover(musicBuf: AudioBuffer, sceneId: number, sr = 48000): Promise<AudioBuffer> {
  const cues = VOICEOVER_CUES[sceneId];
  if (!cues || cues.length === 0) return musicBuf;

  const decoded = await Promise.all(cues.map(async (c) => ({ at: c.at, buf: await decodeCue(c.url, sr) })));
  const dur = musicBuf.duration;
  const ctx = new OfflineAudioContext(2, musicBuf.length, sr);

  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -10;
  master.ratio.value = 2.5;
  master.connect(ctx.destination);

  // Music bed with automatic ducking around each voiceover / dialogue cue
  const musicSrc = ctx.createBufferSource();
  musicSrc.buffer = musicBuf;
  const musicGain = ctx.createGain();
  musicGain.gain.setValueAtTime(1.0, 0);

  let lastEnd = 0;
  for (const { at, buf } of decoded) {
    const start = Math.max(lastEnd, at);
    const end = Math.min(dur, start + buf.duration);
    if (end <= start) continue;
    const fadeInStart = Math.max(lastEnd, start - 0.2);
    const fadeOutEnd = Math.min(dur, end + 0.3);
    musicGain.gain.setValueAtTime(1.0, fadeInStart);
    musicGain.gain.linearRampToValueAtTime(0.36, start);
    musicGain.gain.setValueAtTime(0.36, end);
    musicGain.gain.linearRampToValueAtTime(1.0, fadeOutEnd);
    lastEnd = fadeOutEnd;
  }

  musicSrc.connect(musicGain);
  musicGain.connect(master);
  musicSrc.start(0);

  const voGain = ctx.createGain();
  voGain.gain.value = 1.28;
  voGain.connect(master);

  for (const { at, buf } of decoded) {
    if (at >= dur) continue;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(voGain);
    src.start(at, 0, Math.min(buf.duration, dur - at));
  }

  return await ctx.startRendering();
}
