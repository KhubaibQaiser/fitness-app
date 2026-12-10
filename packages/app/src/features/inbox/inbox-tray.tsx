'use client';

import { View, type ViewStyle } from 'react-native';
import { GdFarPlate } from '@gymos/ui';
import { inboxListLabel } from './inbox-copy';
import { InboxGroupLabel } from './inbox-group-label';
import { InboxLens } from './inbox-lens';
import { InboxRow } from './inbox-row';
import { InboxWaitingRow } from './inbox-waiting-row';
import type { InboxScreenModel } from './use-inbox-screen';

/**
 * The tray (design.md 5.4, shared 9.16 and 9.28): far glass, radius 28, 8 px in on every side, 12 below the
 * plate; the lens first, then the day groups' labels and the notice rows. Loading: one waiting label and the
 * waiting rows. As its last rows leave it fades over 160 ms (`ease-out`) before the note comes.
 */
export const InboxTray = ({ m }: { m: InboxScreenModel }) => {
  const layout = m.layout.list;
  const plate = {
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 8,
  } as const;
  if (m.loading)
    return (
      <GdFarPlate look={m.look} radius={28} style={plate}>
        <InboxWaitingRow layout={layout} mode={m.theme} reduced={m.reduced} label />
        {Array.from({ length: m.layout.waitingRows }, (_, i) => (
          <InboxWaitingRow key={i} layout={layout} mode={m.theme} reduced={m.reduced} />
        ))}
      </GdFarPlate>
    );
  if (m.drawn.length === 0) return null;
  return (
    <View
      ref={m.motion.tray as never}
      style={
        {
          marginTop: 12,
          opacity: m.fading ? 0 : 1,
          transition: 'opacity 160ms ease-out',
        } as unknown as ViewStyle
      }
    >
      {/* The plate fills the wrapper, so the wrapper's height move (the re-flow) moves the glass. */}
      <GdFarPlate look={m.look} radius={28} style={{ ...plate, marginTop: 0, height: '100%' }}>
        <View
          ref={m.motion.list as never}
          role="list"
          aria-label={inboxListLabel(m.rowCount)}
          style={{ position: 'relative' }}
        >
          {m.desktop ? null : <InboxLens box={m.lensBox} theme={m.theme} reduced={m.reduced} />}
          {m.drawn.map((e) =>
            e.type === 'label' ? (
              <InboxGroupLabel
                key={e.key}
                boxRef={m.motion.register(e.key)}
                text={e.text}
                theme={m.theme}
              />
            ) : (
              <InboxRow
                key={e.key}
                m={m}
                n={e.notice}
                index={e.index}
                boxRef={m.motion.register(e.key)}
              />
            ),
          )}
        </View>
      </GdFarPlate>
    </View>
  );
};
