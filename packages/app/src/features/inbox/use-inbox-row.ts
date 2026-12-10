'use client';

import { useGdRow } from '@gymos/ui';
import type { InboxNotice } from './inbox-copy';
import type { InboxScreenModel } from './use-inbox-screen';
import { useInboxSwipe } from './use-inbox-swipe';

/** One notice row's behaviour: the shared row press and hover (9.16), its swipe (9.28), its mark-all wait. */
export const useInboxRow = (m: InboxScreenModel, n: InboxNotice) => {
  const press = useGdRow(m.layout.list, false, false);
  const swipe = useInboxSwipe({
    enabled: n.unread && !m.offline && !m.loading,
    reduced: m.reduced,
    onMark: () => m.onSwipeMark(n),
    onStart: m.onSwiped,
  });
  return { press, swipe, delay: m.delays.get(n.id) ?? 0 };
};
