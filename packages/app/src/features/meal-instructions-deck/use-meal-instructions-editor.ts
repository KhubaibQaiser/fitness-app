'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { EnrichedTextInputInstance, OnChangeStateEvent } from 'react-native-enriched-html';
import type { TamaguiElement } from 'tamagui';
import { editorHtml, hasWords } from './meal-instructions-copy';
import type { MealDraft } from './use-meal-instructions-visit';

export const TOOLS = [
  { id: 'bold', name: 'Bold' },
  { id: 'italic', name: 'Italic' },
  { id: 'heading', name: 'Heading' },
  { id: 'ul', name: 'Bulleted list' },
] as const;
export type ToolId = (typeof TOOLS)[number]['id'];

const NONE: Record<ToolId, boolean> = { bold: false, italic: false, heading: false, ul: false };

export const useMealInstructionsEditor = ({
  saved,
  draft,
  bad,
  onEdit,
}: {
  saved: string | null;
  draft: MealDraft | null;
  bad: (words: string) => boolean;
  onEdit: () => void;
}) => {
  const editor = useRef<EnrichedTextInputInstance>(null);
  const area = useRef<TamaguiElement>(null);
  const filling = useRef(false);
  const id = useId();
  const [html, setHtml] = useState(draft?.html ?? '');
  const [words, setWords] = useState('');
  const [base, setBase] = useState(draft?.saved ?? null);
  const [drawn, setDrawn] = useState(false);
  const [pressed, setPressed] = useState(NONE);
  const invalid = bad(words);

  const editable = () =>
    area.current instanceof HTMLElement
      ? area.current.querySelector<HTMLElement>('[contenteditable]')
      : null;
  const label = () => {
    const el = editable();
    if (el === null) return;
    el.setAttribute('role', 'textbox');
    el.setAttribute('aria-multiline', 'true');
    el.setAttribute('aria-labelledby', `${id}-l`);
    el.setAttribute('aria-describedby', `${id}-h ${id}-c ${id}-e`);
    if (invalid) el.setAttribute('aria-invalid', 'true');
    else el.removeAttribute('aria-invalid');
  };
  useEffect(label);

  return {
    id,
    editor,
    area,
    html,
    base,
    words,
    pressed,
    invalid,
    ready: drawn && base !== null,
    dirty: base !== null && html !== base,
    focus: () => editor.current?.focus(),
    focusQuietly: () => editable()?.focus({ preventScroll: true }),
    accept: (value: string) => setBase(value),
    fill: (next: string) => {
      const ed = editor.current;
      if (ed === null) return;
      filling.current = true;
      ed.setValue(next);
      filling.current = false;
      void ed.getHTML().then((value) => setBase(editorHtml(value)));
    },
    onChangeHtml: (e: { nativeEvent: { value: string } }) => {
      const next = editorHtml(e.nativeEvent.value);
      setHtml(next);
      setDrawn(true);
      if (base === null) {
        if (saved !== null && hasWords(next) === hasWords(saved)) setBase(next);
      } else if (!filling.current) onEdit();
    },
    onChangeText: (e: { nativeEvent: { value: string } }) => setWords(e.nativeEvent.value),
    onChangeState: (e: { nativeEvent: OnChangeStateEvent }) => {
      label();
      const s = e.nativeEvent;
      const heading = [s.h1, s.h2, s.h3, s.h4, s.h5, s.h6].some((h) => h.isActive);
      setPressed({
        bold: s.bold.isActive && !heading,
        italic: s.italic.isActive,
        heading,
        ul: s.unorderedList.isActive,
      });
    },
    onTool: (tool: ToolId) => {
      const ed = editor.current;
      if (ed === null) return;
      if (tool === 'bold') ed.toggleBold();
      else if (tool === 'italic') ed.toggleItalic();
      else if (tool === 'heading') ed.toggleH3();
      else ed.toggleUnorderedList();
    },
  };
};

export type MealInstructionsEditor = ReturnType<typeof useMealInstructionsEditor>;
