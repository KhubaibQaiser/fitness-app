'use client';

import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { TOOLS, type MealInstructionsEditor } from '../use-meal-instructions-editor';
import { useMealInstructionsTools } from '../use-meal-instructions-tools';

const FACE = {
  bold: <b>B</b>,
  italic: <em>I</em>,
  heading: 'H',
  ul: <GdIcon name="ul" color="currentColor" />,
} as const;

export const MealInstructionsTools = ({ field }: { field: MealInstructionsEditor }) => {
  const t = useMealInstructionsTools();
  return (
    <View
      className="rtb"
      role="toolbar"
      aria-label="Formatting"
      aria-controls={`${field.id}-a`}
      onMouseDown={(e) => e.preventDefault()}
      onKeyDown={t.onKeyDown}
    >
      {TOOLS.map((tool, i) => (
        <button
          key={tool.id}
          type="button"
          className={tool.id === 'heading' ? 'rtt hx' : 'rtt'}
          aria-label={tool.name}
          aria-pressed={field.pressed[tool.id]}
          tabIndex={i === t.stop ? 0 : -1}
          onFocus={() => t.onFocus(i)}
          onClick={() => field.onTool(tool.id)}
        >
          {FACE[tool.id]}
        </button>
      ))}
    </View>
  );
};
