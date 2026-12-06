import { designDoc } from './doc-tables';

/** Test helper: the text of one section of the shared design doc, from its heading line to the next heading. */
export const docSection = (heading: string): string => {
  const doc = designDoc();
  const start = doc.indexOf(`\n${heading}`);
  if (start < 0) throw new Error(`doc section "${heading}" not found`);
  const end = doc.slice(start + 1).search(/\n#{2,3} /);
  return end < 0 ? doc.slice(start) : doc.slice(start, start + 1 + end);
};

/** The cells of the rows of the first table in `text` whose first cell starts with `first`, per row. */
export const docTableRows = (text: string, first: string): string[][] =>
  text
    .split('\n')
    .filter((line) => line.startsWith(`| ${first}`))
    .map((line) =>
      line
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim()),
    );
