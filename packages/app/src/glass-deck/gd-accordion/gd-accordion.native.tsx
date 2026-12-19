import type { ReactNode, Ref } from 'react';
import { View } from 'react-native';
import { GdAccordionItem as Item } from './gd-accordion-item.native';
import { useGdAccordionLook } from './use-gd-accordion-look.native';

/** `body` is a paragraph of words, or the screen's own parts (the check-in's fields, 5.9). */
export type GdAccordionItem = {
  key: string;
  title: string;
  small: string;
  body: string | ReactNode;
};

/**
 * Native: the accordion (shared design.md 9.40): headers that each open their body below; one open at a time,
 * none allowed (the screen holds `open`). No keys and no hover on a phone. `openRef` is web's focus target: the
 * native sheet holds VoiceOver's focus itself and ignores its first-focus ref (`gd-sheet.native.tsx`), so nothing
 * reads it here. Web: `gd-accordion.tsx`.
 */
export const GdAccordion = ({
  items,
  open,
  onToggle,
}: {
  items: readonly GdAccordionItem[];
  open: string | null;
  /** A header was pressed: the screen opens it, or closes it when it is the open one. */
  onToggle: (key: string) => void;
  openRef?: Ref<HTMLButtonElement>;
}) => {
  const look = useGdAccordionLook();
  return (
    <View>
      {items.map((item, i) => (
        <Item
          key={item.key}
          item={item}
          on={item.key === open}
          first={i === 0}
          reduced={look.reduced}
          look={look}
          onToggle={onToggle}
        />
      ))}
    </View>
  );
};
