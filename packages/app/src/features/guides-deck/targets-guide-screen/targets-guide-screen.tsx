'use client';

import { View } from 'tamagui';
import { GdRoll } from '@gymos/ui';
import { GdSegmented } from '../../../glass-deck/gd-segmented/gd-segmented';
import { GOAL_PRESET_OPTIONS } from '../../../lib/goal-options';
import { GuideScreen } from '../components/guide-screen/guide-screen';
import { useGuidePage } from '../use-guide-page';
import { TargetsPacesSection } from './components/targets-paces-section';
import { TARGETS_GUIDE, targetsGuideSections } from './targets-guide-content';
import {
  TARGETS_EXAMPLE_LABEL,
  targetsExampleFigures,
  targetsExampleKcal,
  targetsExampleLines,
} from './targets-guide-example';
import { useTargetsGuide } from './use-targets-guide';

const IDS = targetsGuideSections(targetsExampleLines('LOSE'), null).map((s) => s.id);
const GOALS = GOAL_PRESET_OPTIONS.map(({ value, label }) => ({ id: value, label }));

export const TargetsGuideScreen = () => {
  const page = useGuidePage(IDS);
  const guide = useTargetsGuide();
  return (
    <GuideScreen
      page={page}
      info={TARGETS_GUIDE}
      sections={targetsGuideSections(targetsExampleLines(guide.goal), <TargetsPacesSection />)}
      figures={targetsExampleFigures(guide.goal)}
      hero={
        <>
          <span className="hl">{TARGETS_EXAMPLE_LABEL}</span>
          <span className="hn">
            <GdRoll value={targetsExampleKcal(guide.goal)} /> <small>kcal a day</small>
          </span>
        </>
      }
      chooser={
        <>
          <View className="ch">
            <GdSegmented
              variant="section"
              label="The example’s goal"
              equal
              buttonPadX={4}
              buttonMinHeight={36}
              labelSize={13}
              items={GOALS}
              value={guide.goal}
              onChange={guide.pick}
            />
          </View>
          <p className="ex">Light activity, at the app’s standard pace.</p>
        </>
      }
    />
  );
};
