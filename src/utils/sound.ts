const SOUND_PREF_KEY = 'graphe_sound_enabled';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  const val = window.localStorage.getItem(SOUND_PREF_KEY);
  return val === null ? true : val === 'true';
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(SOUND_PREF_KEY, String(enabled));
}

function playTone(freq: number, duration: number, delay = 0, type: OscillatorType = 'sine', volume = 0.08) {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function playTapSound() {
  playTone(520, 0.06, 0, 'triangle', 0.04);
}

export function playCorrectSound() {
  playTone(523.25, 0.14, 0, 'sine', 0.08);
  playTone(659.25, 0.22, 0.09, 'sine', 0.09);
}

export function playIncorrectSound() {
  playTone(260, 0.16, 0, 'triangle', 0.06);
  playTone(220, 0.2, 0.1, 'triangle', 0.05);
}

export function playCelebrationSound() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone(n, 0.28, idx * 0.08, 'sine', 0.08);
  });
}

export function unlockAudioContext(): void {
  getAudioContext();
}

export function playAlarmChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const sequence = [
    { freq: 659.25, delay: 0, dur: 0.24 },
    { freq: 880, delay: 0.16, dur: 0.26 },
    { freq: 1046.5, delay: 0.34, dur: 0.45 },
    { freq: 880, delay: 0.64, dur: 0.22 },
    { freq: 1046.5, delay: 0.82, dur: 0.55 },
  ];

  sequence.forEach(({ freq, delay, dur }) => {
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(0.14, start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.03);
  });
}

let alarmIntervalId: number | null = null;

export function startAlarmRing(): void {
  if (typeof window === 'undefined') return;
  stopAlarmRing();
  playAlarmChime();
  alarmIntervalId = window.setInterval(() => {
    playAlarmChime();
  }, 2200);
}

export function stopAlarmRing(): void {
  if (typeof window === 'undefined') return;
  if (alarmIntervalId !== null) {
    window.clearInterval(alarmIntervalId);
    alarmIntervalId = null;
  }
}
