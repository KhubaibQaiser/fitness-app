import { HumanCheckError } from './human-check-error';

export type HumanAction = 'signup' | 'forgot' | 'signin';
export type HumanCheckSize = 'flexible' | 'compact';
export type TurnstileOptions = {
  sitekey: string;
  action: HumanAction;
  theme: 'light' | 'dark';
  size: HumanCheckSize;
  appearance: 'interaction-only';
  retry: 'never';
  'response-field': false;
  callback: (token: string) => void;
  'error-callback': (code: string) => boolean;
  'timeout-callback': () => void;
  'unsupported-callback': () => void;
  'before-interactive-callback': () => void;
  'after-interactive-callback': () => void;
};
type Turnstile = {
  render: (host: HTMLElement, options: TurnstileOptions) => string | null | undefined;
  remove: (widget: string) => void;
};
declare global {
  var turnstile: Turnstile | undefined;
}

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const QUIET_WAIT_MS = 20_000;
const FLEXIBLE_MIN_WIDTH = 300;

let script: Promise<Turnstile> | null = null;
let dropScript: (() => void) | null = null;
const loadTurnstile = (): Promise<Turnstile> => {
  script ??= new Promise<Turnstile>((resolve, reject) => {
    const tag = document.createElement('script');
    const fail = (reason: string) => {
      script = null;
      dropScript = null;
      tag.remove();
      reject(new HumanCheckError(reason));
    };
    dropScript = () => fail('the script did not answer');
    tag.src = SCRIPT_URL;
    tag.onload = () => {
      if (globalThis.turnstile === undefined) fail('the script gave no widget');
      else {
        dropScript = null;
        resolve(globalThis.turnstile);
      }
    };
    tag.onerror = () => fail('the script did not load');
    document.head.append(tag);
  });
  return script;
};

export const askTurnstile = async ({
  host,
  siteKey,
  action,
  onShown,
  signal,
}: {
  host: HTMLElement;
  siteKey: string;
  action: HumanAction;
  onShown: (size: HumanCheckSize | null, heldFocus: boolean) => void;
  signal: AbortSignal;
}): Promise<string> => {
  let done = false;
  let quiet: ReturnType<typeof setTimeout> | undefined;
  let removeWidget: (() => void) | undefined;
  try {
    return await new Promise<string>((resolve, reject) => {
      const fail = (reason: string) => reject(new HumanCheckError(reason));
      const waitQuietly = () => {
        clearTimeout(quiet);
        quiet = setTimeout(() => {
          fail('no answer in time');
          dropScript?.();
        }, QUIET_WAIT_MS);
      };
      signal.addEventListener('abort', () => fail('the form was left'), { once: true });
      waitQuietly();
      loadTurnstile()
        .then((turnstile) => {
          if (done) return;
          const size =
            host.getBoundingClientRect().width < FLEXIBLE_MIN_WIDTH ? 'compact' : 'flexible';
          const widget = turnstile.render(host, {
            sitekey: siteKey,
            action,
            theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
            size,
            appearance: 'interaction-only',
            retry: 'never',
            'response-field': false,
            callback: resolve,
            'error-callback': (code) => {
              fail(`error ${code}`);
              return true;
            },
            'timeout-callback': () => fail('the box was not answered'),
            'unsupported-callback': () => fail('this browser is not supported'),
            'before-interactive-callback': () => {
              clearTimeout(quiet);
              onShown(size, false);
            },
            'after-interactive-callback': waitQuietly,
          });
          if (typeof widget === 'string') removeWidget = () => turnstile.remove(widget);
          else fail('the widget was not drawn');
        })
        .catch(reject);
    });
  } finally {
    done = true;
    clearTimeout(quiet);
    const heldFocus = host.contains(document.activeElement);
    removeWidget?.();
    onShown(null, heldFocus);
  }
};
