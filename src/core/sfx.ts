/**
 * Tiny WebAudio synth for game feel. No audio files, no licences:
 * every sound is generated from oscillators at runtime.
 *
 * Safe everywhere: if WebAudio is missing (tests, old browsers) every call is a no-op.
 * Browsers only allow audio after a user gesture; the context is created lazily
 * on the first sound, which always follows a key press.
 */

type Wave = OscillatorType;

interface Tone {
  freq: number;
  to?: number;
  dur: number;
  type?: Wave;
  vol?: number;
  delay?: number;
}

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;

function audio(): AudioContext | null {
  if (muted) return null;
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) {
    try {
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  return ctx;
}

function play(tones: Tone[]): void {
  const ac = audio();
  if (!ac || !master) return;
  const now = ac.currentTime;
  for (const t of tones) {
    const start = now + (t.delay ?? 0);
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = t.type ?? 'square';
    osc.frequency.setValueAtTime(t.freq, start);
    if (t.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, t.to), start + t.dur);
    gain.gain.setValueAtTime(t.vol ?? 0.5, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + t.dur);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + t.dur + 0.02);
  }
}

function noise(dur: number, vol = 0.4): void {
  const ac = audio();
  if (!ac || !master) return;
  const length = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, length, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const src = ac.createBufferSource();
  const gain = ac.createGain();
  gain.gain.value = vol;
  src.buffer = buffer;
  src.connect(gain).connect(master);
  src.start();
}

export const sfx = {
  jump: () => play([{ freq: 320, to: 640, dur: 0.12, type: 'square', vol: 0.25 }]),
  dash: () => {
    play([{ freq: 900, to: 180, dur: 0.16, type: 'sawtooth', vol: 0.22 }]);
    noise(0.12, 0.12);
  },
  coin: () =>
    play([
      { freq: 988, dur: 0.07, type: 'square', vol: 0.22 },
      { freq: 1319, dur: 0.14, type: 'square', vol: 0.22, delay: 0.06 },
    ]),
  stomp: () => {
    play([{ freq: 220, to: 60, dur: 0.14, type: 'triangle', vol: 0.6 }]);
    noise(0.08, 0.25);
  },
  hurt: () => play([{ freq: 300, to: 90, dur: 0.25, type: 'sawtooth', vol: 0.3 }]),
  death: () => {
    play([
      { freq: 440, to: 220, dur: 0.18, type: 'square', vol: 0.3 },
      { freq: 220, to: 55, dur: 0.4, type: 'square', vol: 0.3, delay: 0.16 },
    ]);
    noise(0.3, 0.2);
  },
  spring: () => play([{ freq: 180, to: 900, dur: 0.22, type: 'triangle', vol: 0.45 }]),
  key: () =>
    play([
      { freq: 659, dur: 0.08, vol: 0.22 },
      { freq: 880, dur: 0.08, vol: 0.22, delay: 0.07 },
      { freq: 1175, dur: 0.18, vol: 0.22, delay: 0.14 },
    ]),
  gate: () => {
    play([{ freq: 120, to: 40, dur: 0.5, type: 'sawtooth', vol: 0.3 }]);
    noise(0.35, 0.2);
  },
  checkpoint: () =>
    play([
      { freq: 523, dur: 0.1, type: 'triangle', vol: 0.4 },
      { freq: 784, dur: 0.1, type: 'triangle', vol: 0.4, delay: 0.09 },
      { freq: 1047, dur: 0.25, type: 'triangle', vol: 0.4, delay: 0.18 },
    ]),
  glitch: () => play([{ freq: 70, to: 140, dur: 0.06, type: 'square', vol: 0.12 }]),
  talk: () => play([{ freq: 520 + Math.random() * 200, dur: 0.05, type: 'square', vol: 0.12 }]),
  win: () =>
    play([
      { freq: 523, dur: 0.12, vol: 0.25 },
      { freq: 659, dur: 0.12, vol: 0.25, delay: 0.12 },
      { freq: 784, dur: 0.12, vol: 0.25, delay: 0.24 },
      { freq: 1047, dur: 0.4, vol: 0.25, delay: 0.36 },
    ]),
  toggleMute: (): boolean => {
    muted = !muted;
    return muted;
  },
  get muted(): boolean {
    return muted;
  },
};
