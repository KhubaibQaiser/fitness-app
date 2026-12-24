export type ToastFeedbackKind = 'info' | 'success' | 'warning' | 'error';

const BUZZ = [12, 60, 12];
const TONE_HZ: Record<ToastFeedbackKind, number> = {
  info: 660,
  success: 660,
  warning: 330,
  error: 196,
};
const SERIOUS: readonly ToastFeedbackKind[] = ['error', 'warning', 'success', 'info'];
const SILENT = 0.0001;
const PEAK = 0.05;
const PEAK_AT = 0.012;
const SILENT_AT = 0.11;
const STOP_AT = 0.12;

export const mostSerious = (kinds: readonly ToastFeedbackKind[]) =>
  SERIOUS.find((kind) => kinds.includes(kind));

export const canVibrate = () =>
  'vibrate' in navigator && window.matchMedia('(pointer: coarse)').matches;

export const vibrateToast = () => {
  try {
    if (canVibrate()) navigator.vibrate(BUZZ);
  } catch (cause) {
    console.error('Toast vibration failed', { cause });
  }
};

let audio: AudioContext | undefined;

export const canPlayTone = () => 'AudioContext' in window;

export const wakeToastTone = async () => {
  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') await audio.resume();
  } catch (cause) {
    console.error('Toast sound: the audio engine did not start', { cause });
  }
};

export const restToastTone = async () => {
  try {
    await audio?.suspend();
  } catch (cause) {
    console.error('Toast sound: the audio engine did not stop', { cause });
  }
};

export const playToastTone = (kind: ToastFeedbackKind) => {
  if (audio?.state !== 'running') return;
  try {
    const now = audio.currentTime;
    const tone = audio.createOscillator();
    const level = audio.createGain();
    tone.type = 'sine';
    tone.frequency.value = TONE_HZ[kind];
    level.gain.setValueAtTime(SILENT, now);
    level.gain.exponentialRampToValueAtTime(PEAK, now + PEAK_AT);
    level.gain.exponentialRampToValueAtTime(SILENT, now + SILENT_AT);
    tone.connect(level).connect(audio.destination);
    tone.start(now);
    tone.stop(now + STOP_AT);
  } catch (cause) {
    console.error('Toast sound failed', { kind, cause });
  }
};
