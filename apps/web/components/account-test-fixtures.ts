import type { AuthTokens, Me } from '@gymos/contracts';

export const ACCOUNT_TEST_COACH: Me = {
  userId: 'coach-1',
  name: 'Demo Coach',
  email: 'coach@demo.example',
  orgName: 'Demo Gym',
  locale: 'en',
  unitPref: 'metric',
  unitPrefs: { weight: 'kg', height: 'cm', length: 'cm' },
  defaultCountry: 'PK',
  currencyPref: 'PKR',
  roles: ['coach'],
};

export const ACCOUNT_PASSWORD_CHANGED: AuthTokens = { me: ACCOUNT_TEST_COACH, expiresIn: 1 };

const noop = () => undefined;

// jsdom has no Web Animations player. Account tests cover what happens after a transition finishes.
class FinishedAnimation extends EventTarget implements Animation {
  currentTime = null;
  effect = null;
  readonly finished: Promise<Animation> = Promise.resolve(this);
  id = '';
  oncancel = null;
  onfinish = null;
  onremove = null;
  pending = false;
  readonly playState = 'finished';
  playbackRate = 1;
  ready = this.finished;
  readonly replaceState = 'active';
  startTime = null;
  timeline = null;
  cancel = noop;
  commitStyles = noop;
  finish = noop;
  pause = noop;
  persist = noop;
  play = noop;
  reverse = noop;
  updatePlaybackRate = (rate: number) => {
    this.playbackRate = rate;
  };
}

export const stubFinishedAccountAnimations = () => {
  const original = Object.getOwnPropertyDescriptor(Element.prototype, 'animate');
  const animate: Element['animate'] = () => new FinishedAnimation();
  Object.defineProperty(Element.prototype, 'animate', {
    configurable: true,
    writable: true,
    value: animate,
  });
  return () => {
    if (original === undefined) Reflect.deleteProperty(Element.prototype, 'animate');
    else Object.defineProperty(Element.prototype, 'animate', original);
  };
};
