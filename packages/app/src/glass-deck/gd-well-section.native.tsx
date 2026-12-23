import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { GdIcon, type GdIconName } from '@gymos/ui';
import { useGdWellSection } from './use-gd-well-section.native';

/** The heading's 14 px icon: one of the shared set, or a screen's own (`glyph`) for one the set does not have (intake 5.20). */
type GdWellIcon = { icon: GdIconName; glyph?: undefined } | { icon?: undefined; glyph: ReactNode };

/**
 * Native: a well in a pane (shared 4, 9.27): the well's fill and three shadow layers, 12/16 padding (the phone's,
 * which native keeps at every width, O409), and the heading, the 14 px icon and the 12/16 words in `ink-2`, which
 * VoiceOver reads as a header. `className` is web's: the lines inside are the screen's own native views. Words
 * given as `status` or `action` are drawn in a `Text` in the heading's style, since native has no bare text in a
 * view. Limits (no caller meets them today): a status reaches the row's end only when it sets `marginStart: 'auto'`
 * itself and there is no `action` (with an action the heading shrinks to its content), and a long title is not
 * shrunk, so it can push a status off a narrow row. Web: `gd-well-section.tsx`.
 */
export const GdWellSection = ({
  icon,
  glyph,
  title,
  status,
  required = false,
  action,
  children,
}: {
  title: string;
  className?: string | undefined;
  /** Words at the heading's right (Account's Units status word, 5.10). */
  status?: ReactNode;
  /** A required answer: shared 9.11's red asterisk 3 px after the heading's word (check-in 5.5). */
  required?: boolean;
  /** A text button at the heading row's end ("Edit inputs", check-in 5.19); the row then spaces the two apart. */
  action?: ReactNode | undefined;
  children: ReactNode;
} & GdWellIcon) => {
  const s = useGdWellSection(action !== undefined);
  const heading = (
    <View testID="gd-well-heading" style={s.heading}>
      {glyph ??
        (icon === undefined ? null : <GdIcon name={icon} use="wellHeading" color={s.ink2} />)}
      <Text role="heading" style={s.title}>
        {title}
      </Text>
      {/* A flex item beside the word, as web's: a nested text would drop its margin. */}
      {required ? (
        <Text accessibilityElementsHidden importantForAccessibility="no" style={s.req}>
          *
        </Text>
      ) : null}
      {typeof status === 'string' || typeof status === 'number' ? (
        <Text style={s.title}>{status}</Text>
      ) : (
        status
      )}
    </View>
  );
  return (
    <View testID="gd-well" style={s.well}>
      {action === undefined ? (
        heading
      ) : (
        <View testID="gd-well-hrow" style={s.row}>
          {heading}
          {typeof action === 'string' || typeof action === 'number' ? (
            <Text style={s.title}>{action}</Text>
          ) : (
            action
          )}
        </View>
      )}
      {children}
    </View>
  );
};
