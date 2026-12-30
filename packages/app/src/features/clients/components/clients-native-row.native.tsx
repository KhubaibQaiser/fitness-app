import { memo } from 'react';
import { Text, View } from 'react-native';
import type { RosterRow } from '@gymos/contracts';
import {
  GD_LIST,
  GdListRow,
  gdRowHeight,
  GdWaitingRow,
  type GdListLayout,
  type GlassLook,
} from '@gymos/ui';
import { GdPressable } from '../../../glass-deck/gd-pressable/gd-pressable';
import { CLIENTS_WORDS } from '../clients-copy';
import { CLIENTS_NATIVE_ROW_INSET } from '../clients-native-list';
import { clientsText } from '../clients-type';
import { useClientsNativeRow } from '../use-clients-native-row.native';

type Props = {
  index: number;
  row: RosterRow | null;
  /** Its page failed and this place carries "Couldn't load more." (design.md 6, "Not drawn"). */
  message: boolean;
  /** Its page failed: it does not breathe. */
  still: boolean;
  list: GdListLayout;
  look: GlassLook;
  onLens: boolean;
  today: string;
  /** Stable for the screen's life, so a render of the screen alone draws no row again. */
  onRow: (index: number) => void;
  onRetry: (index: number) => void;
};

/**
 * One place in the native roster (design.md 5.4), the web's `ClientsRow` on its own inputs: every one is a
 * primitive, a client from the query's data (kept by identity) or a stable callback, so `memo` skips a row whose
 * inputs did not change (https://react.dev/reference/react/memo). The waiting row, the failed page's message
 * and the client's row, inside the tray's side padding.
 */
export const ClientsNativeRow = memo(function ClientsNativeRow(p: Props) {
  const { c, view } = useClientsNativeRow(p.row, p.today);
  return (
    <View style={{ marginHorizontal: CLIENTS_NATIVE_ROW_INSET }}>
      {view !== null ? (
        <GdListRow
          name={view.name}
          statusKind={view.kind}
          statusText={view.statusText}
          {...(view.figure === undefined ? {} : { figure: view.figure })}
          layout={p.list}
          onLens={p.onLens}
          look={p.look}
          accessibilityLabel={view.label}
          onPress={() => p.onRow(p.index)}
        />
      ) : !p.message ? (
        <GdWaitingRow layout={p.list} still={p.still} />
      ) : (
        <View
          style={{
            height: gdRowHeight(p.list),
            paddingHorizontal: GD_LIST.row.padEnd,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <Text role="status" style={[clientsText(13, 400), { color: c.ink2 }]}>
            {CLIENTS_WORDS.moreFailed}
          </Text>
          <GdPressable
            role="button"
            onPress={() => p.onRetry(p.index)}
            hitSlopY={12}
            contentStyle={{ borderRadius: 8 }}
          >
            <Text style={[clientsText(13, 500), { color: c.inkSky }]}>{CLIENTS_WORDS.retry}</Text>
          </GdPressable>
        </View>
      )}
    </View>
  );
});
