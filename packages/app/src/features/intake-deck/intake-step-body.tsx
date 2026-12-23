'use client';

import { useId, useState } from 'react';
import { GdAccordion } from '../../glass-deck/gd-accordion/gd-accordion';
import { GdSegmented } from '../../glass-deck/gd-segmented';
import { GdWellSection } from '../../glass-deck/gd-well-section';
import { IntakeActivity } from './intake-activity';
import { NUMBER_REFUSED, rowLine } from './intake-create';
import { IntakeField } from './intake-field';
import { IntakeFieldError } from './intake-field-error';
import { switchHeightUnit } from './intake-height-unit';
import { pickOption } from './intake-pick';
import { INTAKE_MEASURES } from './intake-values';
import type { IntakeModel } from './use-intake-screen';

const UNITS = [
  { id: 'cm', label: 'cm' },
  { id: 'ft_in', label: 'ft, in' },
] as const;

const SIZES = [
  ['height', 'Height'],
  ['weight', 'Weight'],
] as const;

/**
 * Step 2, Body and activity (design 4): the height in the client's own unit (switch in the heading row), the
 * weight in the coach's unit, the measurements in an accordion, then Activity.
 */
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
  const heightGroup = {
    invalid: m.errors.height !== undefined,
    lineId: isRefused('height') ? sizeLine : heightLine,
  };
  const measured = INTAKE_MEASURES.some(([k]) => v[k] !== '' || m.errors[k] !== undefined);
  const [open, setOpen] = useState<string | null>(measured ? 'meas' : null);
  const length = m.prefs.length;
  return (
    <>
      <GdWellSection
        icon="scale"
        title="Height and weight"
        action={
          <span className="chw hu">
            <GdSegmented
              variant="section"
              label="Height unit"
              equal
              buttonPadX={6}
              labelSize={13}
              items={UNITS}
              value={v.heightUnit}
              onChange={(id) => {
                const unit = pickOption(UNITS, id);
                if (unit !== undefined) m.choose(switchHeightUnit(v, unit), ['height']);
              }}
            />
          </span>
        }
      >
        <span className="fg">
          {v.heightUnit === 'cm' ? (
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
              <span className="fg" role="group" aria-label="Height">
                <IntakeField
                  m={m}
                  id="intake-height-ft"
                  error="height"
                  label="Height"
                  required
                  unit="ft"
                  value={v.heightFt}
                  onChange={(heightFt) => m.edit({ heightFt }, ['height'])}
                  group={heightGroup}
                  input={{ inputMode: 'decimal', returnKeyType: 'next' }}
                />
                <IntakeField
                  m={m}
                  id="intake-height-in"
                  error={null}
                  label="Inches"
                  unit="in"
                  value={v.heightIn}
                  onChange={(heightIn) => m.edit({ heightIn }, ['height'])}
                  group={heightGroup}
                  input={{ inputMode: 'decimal', returnKeyType: 'next' }}
                />
              </span>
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
