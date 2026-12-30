'use client';

import { useId, useState } from 'react';
import { GdAccordion } from '../../../../glass-deck/gd-accordion/gd-accordion';
import { GdHeightField } from '../../../../glass-deck/gd-height-field/gd-height-field';
import { GdWellSection } from '../../../../glass-deck/gd-well-section/gd-well-section';
import { NUMBER_REFUSED, rowLine } from '../../intake-create';
import { checkedIntakeHeight } from '../../intake-numbers';
import { INTAKE_MEASURES } from '../../intake-values';
import type { IntakeModel } from '../../use-intake-screen';
import { IntakeActivity } from '../intake-activity';
import { IntakeField } from '../intake-field';
import { IntakeFieldError } from '../intake-field-error';

const SIZES = [
  ['height', 'Height'],
  ['weight', 'Weight'],
] as const;

export const IntakeStepBody = ({ m }: { m: IntakeModel }) => {
  const v = m.values;
  const heightLine = useId();
  const sizeLine = useId();
  const measureLine = useId();
  const isRefused = (id: 'height' | 'weight') => m.errors[id] === NUMBER_REFUSED;
  const refusedSize = rowLine(
    m.errors,
    SIZES.filter(([id]) => isRefused(id)),
  );
  const inchesWrong = checkedIntakeHeight(v, m.prefs).bad[0] === 'inches';
  const heightGroup = {
    invalid: m.errors.height !== undefined,
    lineId: isRefused('height') ? sizeLine : heightLine,
  };
  const measured = INTAKE_MEASURES.some(([k]) => v[k] !== '' || m.errors[k] !== undefined);
  const [open, setOpen] = useState<string | null>(measured ? 'meas' : null);
  const [seenRefusals, setSeenRefusals] = useState(m.refusals);
  if (seenRefusals !== m.refusals) {
    setSeenRefusals(m.refusals);
    if (INTAKE_MEASURES.some(([k]) => m.errors[k] !== undefined)) setOpen('meas');
  }
  const length = m.prefs.length;
  return (
    <>
      <GdWellSection icon="scale" title="Height and weight">
        <span className="fg">
          {m.prefs.height === 'cm' ? (
            <IntakeField
              m={m}
              id="intake-height"
              error="height"
              label="Height"
              required
              unit="cm"
              value={v.heightCm}
              {...(isRefused('height') ? { group: heightGroup } : {})}
              onChange={(heightCm) => m.edit({ heightCm }, ['height'])}
              input={{ inputMode: 'decimal', returnKeyType: 'next' }}
            />
          ) : (
            <span className="f hp">
              <GdHeightField
                id="intake-height"
                feet={v.heightFt}
                inches={v.heightIn}
                onFeet={(heightFt) => m.edit({ heightFt }, ['height'])}
                onInches={(heightIn) => m.edit({ heightIn }, ['height'])}
                required
                group={heightGroup}
                feetRef={inchesWrong ? undefined : m.target('height')}
                inchesRef={inchesWrong ? m.target('height') : undefined}
                input={{ returnKeyType: 'next', onSubmitEditing: m.next }}
              />
              <IntakeFieldError
                id={heightLine}
                error={isRefused('height') ? undefined : m.errors.height}
              />
            </span>
          )}
          <IntakeField
            m={m}
            id="intake-weight"
            error="weight"
            label="Weight"
            required
            unit={m.prefs.weight}
            value={v.weight}
            {...(isRefused('weight') ? { group: { invalid: true, lineId: sizeLine } } : {})}
            onChange={(weight) => m.edit({ weight }, ['weight'])}
            input={{ inputMode: 'decimal', returnKeyType: 'next' }}
          />
        </span>
        <IntakeFieldError id={sizeLine} error={refusedSize} />
        <span className="acc">
          <GdAccordion
            open={open}
            onToggle={(key) => setOpen((o) => (o === key ? null : key))}
            items={[
              {
                key: 'meas',
                title: 'Add measurements',
                small: 'Waist, chest, hip, arms, thighs',
                body: (
                  <span className="pad">
                    <span className="fg">
                      {INTAKE_MEASURES.map(([key, label]) => (
                        <IntakeField
                          key={key}
                          m={m}
                          id={`intake-${key}`}
                          error={key}
                          label={label}
                          unit={length}
                          value={v[key]}
                          group={{ invalid: m.errors[key] !== undefined, lineId: measureLine }}
                          onChange={(text) => m.edit({ [key]: text }, [key])}
                          input={{ inputMode: 'decimal' }}
                        />
                      ))}
                    </span>
                    <IntakeFieldError id={measureLine} error={rowLine(m.errors, INTAKE_MEASURES)} />
                  </span>
                ),
              },
            ]}
          />
        </span>
      </GdWellSection>
      <IntakeActivity m={m} />
    </>
  );
};
