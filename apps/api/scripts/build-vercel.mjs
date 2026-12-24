import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundleForNode } from './bundle.mjs';
import { FUNCTION_NAME, functionConfig, outputConfig } from './vercel-output.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const out = path.join(root, '.vercel/output');
const fn = path.join(out, `functions/${FUNCTION_NAME}.func`);
rmSync(out, { recursive: true, force: true });
mkdirSync(fn, { recursive: true });

await bundleForNode(path.join(root, 'src/vercel-node.ts'), path.join(fn, 'index.mjs'));

const tenants = path.resolve(root, '../../infra/tenants');
mkdirSync(path.join(fn, 'tenants'), { recursive: true });
for (const f of readdirSync(tenants).filter((n) => n.endsWith('.json'))) {
  cpSync(path.join(tenants, f), path.join(fn, 'tenants', f));
}
writeFileSync(path.join(fn, '.vc-config.json'), JSON.stringify(functionConfig(), null, 2));
writeFileSync(path.join(out, 'config.json'), JSON.stringify(outputConfig(), null, 2));
console.log(`Vercel output written to ${out}`);
