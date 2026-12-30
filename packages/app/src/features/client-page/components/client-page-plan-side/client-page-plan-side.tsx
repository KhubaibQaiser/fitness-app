'use client';

import { Text, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { GdWellSection } from '../../../../glass-deck/gd-well-section/gd-well-section';

/**
 * Plan's side wells (design 5.9): the Goal well (with a goal) and the Dietary profile well, each with its "Edit" (or
 * "Add") text button to the existing screen; the dietary groups as chips, the severe allergy group in `flag`.
 */
export const ClientPagePlanSide = ({
  goal,
  diet,
  goalHref,
  dietHref,
  onGo,
}: {
  goal: readonly { label: string; value: string }[] | null;
  diet: readonly { id: string; label: string; severe: boolean; tags: readonly string[] }[];
  goalHref: string;
  dietHref: string;
  onGo: (href: string) => void;
}) => {
  const link = (label: string, name: string, href: string) => (
    <button type="button" className="wact" aria-label={name} onClick={() => onGo(href)}>
      {label}
    </button>
  );
  return (
    <>
      {goal === null ? null : (
        <GdWellSection icon="target" title="Goal" action={link('Edit', 'Edit goal', goalHref)}>
          <dl className="kv">
            {goal.map((r) => (
              <View key={r.label}>
                <Text render="dt">{r.label}</Text>
                <Text render="dd">{r.value}</Text>
              </View>
            ))}
          </dl>
        </GdWellSection>
      )}
      <GdWellSection
        icon="food"
        title="Dietary profile"
        action={
          diet.length === 0
            ? link('Add', 'Add dietary profile', dietHref)
            : link('Edit', 'Edit dietary profile', dietHref)
        }
      >
        {diet.length === 0 ? (
          <Text render="p" className="none">
            No restrictions recorded.
          </Text>
        ) : null}
        {diet.map((g) => (
          <View key={g.id}>
            <View className={g.severe ? 'tg sev' : 'tg'}>
              {g.severe ? <GdIcon name="alert" use="wellHeading" color="currentColor" /> : null}
              <Text>{g.label}</Text>
            </View>
            <View className="tags">
              {g.tags.map((t) => (
                <i key={t} className="chip pl">
                  {t}
                </i>
              ))}
            </View>
          </View>
        ))}
      </GdWellSection>
    </>
  );
};
