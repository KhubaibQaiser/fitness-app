import type { ReactNode } from 'react';

export type GuideExampleLine = { before: string; result: string; after: string };

export type GuideRow = { label: string; value?: string; small?: string };

export type GuideBlock =
  | { kind: 'text'; text: string; tone?: 'quiet' | 'small' }
  | { kind: 'heading'; text: string }
  | { kind: 'formula'; lines: readonly string[] }
  | { kind: 'rows'; rows: readonly GuideRow[] }
  | { kind: 'example'; line: GuideExampleLine; title?: string }
  | { kind: 'tags'; tags: readonly string[] }
  | { kind: 'slot'; node: ReactNode };

export type GuideSection = {
  id: string;
  title: string;
  step?: number;
  blocks: readonly GuideBlock[];
};

export type GuideInfo = {
  title: string;
  pane: string;
  who: string;
  lead: string;
  other: { href: string; title: string; line: string };
};
