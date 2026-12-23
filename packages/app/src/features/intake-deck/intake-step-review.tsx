'use client';

import { Fragment } from 'react';
import type { GdIconName } from '@gymos/ui';
import { GdWellSection } from '../../glass-deck/gd-well-section';
import { IntakeBanners } from './intake-banners';
import { IntakeChart } from './intake-chart-view';
import { buildReview } from './intake-review';
import { IntakeSignature } from './intake-signature';
import type { IntakeStep } from './intake-values';
import type { IntakeModel } from './use-intake-screen';

const ICONS: Record<IntakeStep, GdIconName> = {
  1: 'user',
  2: 'scale',
  3: 'target',
  4: 'food',
  5: 'edit',
};

/**
 * Step 5, Review and sign (design 4, 5.12): the four summary wells, each with Edit, and the safety banners between
 * Goal and Diet, the path chart in the Goal well, and the signature last.
 */
export const IntakeStepReview = ({ m }: { m: IntakeModel }) => (
  <>
    {m.today === null
      ? null
      : buildReview(m.values, m.calc, m.prefs, m.today).map((w) => (
          <Fragment key={w.step}>
            <GdWellSection
              icon={ICONS[w.step]}
              title={w.title}
              action={
                <button
                  type="button"
                  className="tb"
                  data-press=""
                  aria-label={`Edit ${w.title.toLowerCase()}`}
                  onClick={() => m.editStep(w.step)}
                >
                  Edit
                </button>
              }
            >
              <ul className="kv">
                {w.rows.map((r) => (
                  <li key={r.name}>
                    <span>{r.name}</span>
                    <b>{r.value}</b>
                  </li>
                ))}
              </ul>
              {w.step === 3 ? <IntakeChart m={m} /> : null}
            </GdWellSection>
            {/* The safety banners between Goal and Diet (design 4, 5.10). */}
            {w.step === 3 ? <IntakeBanners items={m.safety} /> : null}
          </Fragment>
        ))}
    <IntakeSignature m={m} />
  </>
);
