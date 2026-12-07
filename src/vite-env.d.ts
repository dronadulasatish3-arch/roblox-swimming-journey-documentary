/// <reference types="vite/client" />

declare module '*.mp3' {
  const src: string;
  export default src;
}

declare module '*.mjs' {
  export function makeChars(palette?: Record<string, string>): Record<string, unknown>;
  export function renderFrame(
    ctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    fmt: 'h' | 'v',
    scene: { visual: string; dur: number; title?: string },
    t: number,
    E: { chars: Record<string, unknown>; fmt?: string },
    cues: { start: number; end: number; text: string }[],
    burnSubs: boolean,
  ): { burn: () => void };
}
