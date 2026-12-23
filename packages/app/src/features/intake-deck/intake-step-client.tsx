'use client';

import { useId } from 'react';
import { DateField } from '@gymos/ui';
import { GdSegmented } from '../../glass-deck/gd-segmented';
import { GdWellSection } from '../../glass-deck/gd-well-section';
import { useDobBounds } from '../client-onboarding/use-dob-bounds';
import { IntakeBanners } from './intake-banners';
import { IntakeField } from './intake-field';
import { IntakeFieldError } from './intake-field-error';
import { IntakeIcon } from './intake-icon';
import { choiceTarget, pickOption } from './intake-pick';
import { UNDER_16 } from './intake-safety';
import type { IntakeModel } from './use-intake-screen';

const SEXES = [
  { id: 'F', label: 'Female' },
  { id: 'M', label: 'Male' },
] as const;

/** Step 1, Client (design 4): name, sex and date of birth, all required (O432); then the WhatsApp number and email. */
export const IntakeStepClient = ({ m }: { m: IntakeModel }) => {
  const v = m.values;
  const bounds = useDobBounds();
  const sexLine = useId();
  return (
    <>
      <GdWellSection icon="user" title="Client">
        <span className="x">
          <IntakeField
            m={m}
            id="intake-name"
            error="name"
            label="Full name"
            required
            value={v.name}
            onChange={(name) => m.edit({ name }, ['name'])}
            input={{ autoCapitalize: 'words', autoComplete: 'off', returnKeyType: 'next' }}
          />
          <span className={m.errors.sex === undefined ? 'f' : 'f bad'}>
            <span className="sub sx">
              Sex
              <i className="req" aria-hidden>
                *
              </i>
            </span>
            <span
              ref={choiceTarget(m.target('sex'))}
              className={m.errors.sex === undefined ? 'chw' : 'chw bad'}
            >
              <GdSegmented
                variant="section"
                label="Sex"
                equal
                buttonPadX={6}
                labelSize={13}
                items={SEXES}
                value={v.sex}
                onChange={(id) => {
                  const sex = pickOption(SEXES, id);
                  if (sex !== undefined)
                    m.choose(sex === 'M' ? { sex, pregnant: false } : { sex }, ['sex']);
                }}
              />
            </span>
            <IntakeFieldError id={sexLine} error={m.errors.sex} />
          </span>
          <span
            ref={(el) =>
              m.target('dob')(
                el === null ? null : { focus: () => el.querySelector('button')?.focus() },
              )
            }
          >
            <DateField
              label="Date of birth"
              required
              value={v.dob}
              onChange={(dob) => m.choose({ dob }, ['dob'])}
              error={m.errors.dob ?? null}
              {...(bounds === null
                ? {}
                : { maxDate: bounds.max, minDate: bounds.min, opensOn: bounds.opensOn })}
            />
          </span>
        </span>
      </GdWellSection>
      <IntakeBanners items={m.safety.filter((s) => s.key === UNDER_16.key)} />
      <GdWellSection glyph={<IntakeIcon name="chat" size={14} stroke={2.2} />} title="Contact">
        <span className="x">
          <IntakeField
            m={m}
            id="intake-phone"
            error="phone"
            label="WhatsApp number"
            required
            placeholder="e.g. 0300 1234567"
            value={v.phone}
            onChange={(phone) => m.edit({ phone }, ['phone'])}
            input={{ inputMode: 'tel', autoComplete: 'off', returnKeyType: 'next' }}
          />
          <IntakeField
            m={m}
            id="intake-email"
            error="email"
            label="Email"
            value={v.email}
            onChange={(email) => m.edit({ email }, ['email'])}
            input={{
              inputMode: 'email',
              autoComplete: 'off',
              autoCapitalize: 'none',
              returnKeyType: 'next',
            }}
          />
        </span>
      </GdWellSection>
    </>
  );
};
