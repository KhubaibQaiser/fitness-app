import {
  canPlayTone,
  canVibrate,
  playToastTone,
  setToastSounds,
  setToastVibration,
  useToastSounds,
  useToastVibration,
  vibrateToast,
  wakeToastTone,
} from '@gymos/platform';

const word = (on: boolean) => (on ? 'on' : 'off');

export const useAccountToastRows = (announce: (words: string) => void) => {
  const vibration = useToastVibration();
  const sounds = useToastSounds();
  return {
    vibration: canVibrate() ? word(vibration) : null,
    setVibration: (id: string) => {
      const on = id === 'on';
      if (on === vibration) return;
      setToastVibration(on);
      if (on) vibrateToast();
      announce(`Vibration ${word(on)}.`);
    },
    sounds: canPlayTone() ? word(sounds) : null,
    setSounds: (id: string) => {
      const on = id === 'on';
      if (on === sounds) return;
      setToastSounds(on);
      if (on) void wakeToastTone().then(() => playToastTone('success'));
      announce(`Sounds ${word(on)}.`);
    },
  };
};
