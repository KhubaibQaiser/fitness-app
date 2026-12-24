type Properties = Record<string, unknown>;

const PLAIN_NAME = /^[A-Za-z_$][\w$]{0,63}$/;
const SHORT_NAME = /^[A-Za-z0-9_]{1,64}$/;
const SHORT_NAME_KEYS = new Set(['error_code', 'table_name', 'constraint_name', 'routine']);
const BROWSER_CODE_PATH = '/_next/static/';
const FRAME_KEYS = [
  'platform',
  'function',
  'module',
  'lineno',
  'colno',
  'in_app',
  'chunk_id',
  'context_line',
  'pre_context',
  'post_context',
];
const MECHANISM_KEYS = ['type', 'handled', 'synthetic'];

const isRecord = (value: unknown): value is Properties =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const recordsIn = (value: unknown): Properties[] =>
  Array.isArray(value) ? value.filter(isRecord) : [];

const pick = (from: Properties, keys: readonly string[]): Properties =>
  Object.fromEntries(keys.filter((key) => Object.hasOwn(from, key)).map((key) => [key, from[key]]));

const pickShort = (from: Properties, keys: readonly string[]): Properties =>
  pick(
    from,
    keys.filter((key) => {
      const value = from[key];
      return !SHORT_NAME_KEYS.has(key) || (typeof value === 'string' && SHORT_NAME.test(value));
    }),
  );

const shownFileName = (name: string): string => {
  const path = URL.canParse(name) ? new URL(name).pathname : name;
  return path.startsWith(BROWSER_CODE_PATH) ? path : 'page';
};

const cleanFrame = (frame: Properties): Properties => ({
  ...pick(frame, FRAME_KEYS),
  ...(typeof frame.filename === 'string'
    ? {
        filename:
          frame.platform === 'node:javascript' ? frame.filename : shownFileName(frame.filename),
      }
    : {}),
});

const cleanEntry = ({ type, mechanism, stacktrace }: Properties): Properties => {
  const name = typeof type === 'string' && PLAIN_NAME.test(type) ? type : 'Error';
  return {
    type: name,
    value: name,
    ...(isRecord(mechanism) ? { mechanism: pick(mechanism, MECHANISM_KEYS) } : {}),
    ...(isRecord(stacktrace)
      ? { stacktrace: { type: 'raw', frames: recordsIn(stacktrace.frames).map(cleanFrame) } }
      : {}),
  };
};

export const cleanException = (properties: Properties, keep: readonly string[]): Properties => ({
  ...pickShort(properties, keep),
  $exception_list: recordsIn(properties.$exception_list).map(cleanEntry),
});
