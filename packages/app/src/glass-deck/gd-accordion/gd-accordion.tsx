'use client';

import type { ReactNode, Ref } from 'react';
import { Text, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { GD_ACCORDION_STYLE_HREF, gdAccordionWebCss } from './gd-accordion-web-css';
import { useGdAccordion } from './use-gd-accordion';

/** `body` is a paragraph of words, or the screen's own parts (the check-in's fields, 5.9). */
export type GdAccordionItem = {
  key: string;
  title: string;
  small: string;
  body: string | ReactNode;
};

/**
 * Web: the accordion (shared design.md 9.40): headers that each open their body below; one open at a time, none
 * allowed. The header is a button inside a level-4 heading; its body a region named by it. `openRef` takes the
 * open header, so a panel can put focus on it.
 */
export const GdAccordion = ({
  items,
  open,
  onToggle,
  openRef,
}: {
  items: readonly GdAccordionItem[];
  open: string | null;
  /** A header was pressed: the screen opens it, or closes it when it is the open one. */
  onToggle: (key: string) => void;
  openRef?: Ref<HTMLButtonElement>;
}) => {
  const a = useGdAccordion(items.length);
  return (
    <View className={a.reduced ? 'gd-acc rm' : 'gd-acc'}>
      <style href={GD_ACCORDION_STYLE_HREF} precedence="default">
        {gdAccordionWebCss()}
      </style>
      {items.map((item, i) => {
        const on = item.key === open;
        return (
          <View key={item.key} className={on ? 'ai on' : 'ai'}>
            <Text render="h4" className="ahw">
              <button
                type="button"
                id={a.headerId(i)}
                ref={(el) => {
                  a.bind(i)(el);
                  if (on && openRef !== undefined && openRef !== null) {
                    if (typeof openRef === 'function') openRef(el);
                    else (openRef as { current: HTMLButtonElement | null }).current = el;
                  }
                }}
                className="ah"
                aria-expanded={on}
                aria-controls={a.bodyId(i)}
                onClick={() => onToggle(item.key)}
                onKeyDown={a.onKeyDown(i)}
              >
                <span className="tx">
                  <b>{item.title}</b>
                  <small>{item.small}</small>
                </span>
                <span className="turn">
                  <GdIcon name="down" color="currentColor" />
                </span>
              </button>
            </Text>
            <View id={a.bodyId(i)} role="region" aria-labelledby={a.headerId(i)} className="ab">
              <View>
                {typeof item.body === 'string' ? <Text render="p">{item.body}</Text> : item.body}
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
};
