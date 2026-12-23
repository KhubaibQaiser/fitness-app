import { HTTPException } from 'hono/http-exception';
import { type AppContext } from './http';
import { validationProblem } from './problems';

type Visit = { parent: Visit | null; key: string; value: unknown };

const MAX_PATH_LENGTH = 200;

const pathOf = (visit: Visit): string[] => {
  const path: string[] = [];
  for (let at = visit; at.parent !== null; at = at.parent) path.push(at.key);
  path.reverse();
  let length = 0;
  const end = path.findIndex((key) => (length += key.length + 1) > MAX_PATH_LENGTH);
  return end === -1 ? path : path.slice(0, end);
};

const pathToNullCharacter = (root: unknown): string[] | null => {
  const left: Visit[] = [{ parent: null, key: '', value: root }];
  for (let visit = left.pop(); visit !== undefined; visit = left.pop()) {
    const { key, value } = visit;
    if (key.includes('\0') || (typeof value === 'string' && value.includes('\0'))) {
      return pathOf(visit);
    }
    if (typeof value !== 'object' || value === null) continue;
    for (const [innerKey, inner] of Object.entries(value)) {
      left.push({ parent: visit, key: innerKey, value: inner });
    }
  }
  return null;
};

const parseBody = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch (cause) {
    throw new HTTPException(400, { message: 'Malformed JSON in request body', cause });
  }
};

const refuseAt = (path: string[]): never => {
  throw validationProblem([{ path, message: 'Must not contain a null character' }]);
};

export const refuseNullCharacters = async (c: AppContext, next: () => Promise<void>) => {
  for (const [key, values] of Object.entries(c.req.queries())) {
    if (values.some((value) => value.includes('\0'))) refuseAt([key]);
  }
  const text = c.req.raw.body === null ? '' : await c.req.raw.clone().text();
  if (text.includes(String.raw`\u0000`)) {
    const path = pathToNullCharacter(parseBody(text));
    if (path !== null) refuseAt(path);
  }
  await next();
};
