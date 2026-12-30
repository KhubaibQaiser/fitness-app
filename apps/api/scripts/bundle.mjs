import { copyFileSync, cpSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { build } = createRequire(require.resolve('tsx/package.json'))('esbuild');

const copyPdfkitData = (dir) => {
  const pdfkit = require.resolve('pdfkit');
  const fontkit = createRequire(pdfkit).resolve('fontkit');
  const unicodeTrie = createRequire(fontkit).resolve('unicode-properties/data.trie');
  cpSync(path.join(path.dirname(pdfkit), 'standard-fonts'), path.join(dir, 'standard-fonts'), {
    recursive: true,
  });
  copyFileSync(unicodeTrie, path.join(dir, 'data.trie'));
};

const copyPdfFonts = (dir) => {
  const source = path.resolve(import.meta.dirname, '../../../packages/ui/src/fonts');
  mkdirSync(path.join(dir, 'fonts'), { recursive: true });
  copyFileSync(
    path.join(source, 'archivo-wdth112-700.ttf'),
    path.join(dir, 'fonts', 'archivo-wdth112-700.ttf'),
  );
};

const copySharp = (dir) => {
  const sharp = require.resolve('sharp');
  const sharpWithItsPackages = sharp.slice(0, sharp.lastIndexOf(`${path.sep}sharp${path.sep}`));
  cpSync(sharpWithItsPackages, path.join(dir, 'node_modules'), {
    recursive: true,
    dereference: true,
    filter: (source) => path.relative(sharpWithItsPackages, source) !== '@types',
  });
};

export const bundleForNode = async (entry, outfile) => {
  await build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    keepNames: true,
    external: ['sharp'],
    banner: {
      js: "import { createRequire as __cr } from 'node:module';const require = __cr(import.meta.url);",
    },
    logLevel: 'warning',
  });
  copyPdfkitData(path.dirname(outfile));
  copyPdfFonts(path.dirname(outfile));
  copySharp(path.dirname(outfile));
};
