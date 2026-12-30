'use client';

import { useId } from 'react';
import { BodyFatEstimateRow } from '../../../components/body-fat-estimate/body-fat-estimate-row';
import { GdWellSection } from '../../../glass-deck/gd-well-section/gd-well-section';
import type { VitalsForm } from '../use-vitals-form';
import { VitalsField } from './vitals-field';
import { VitalsWeightLine } from './vitals-weight-line';

export const VitalsBodyWell = ({ m }: { m: VitalsForm }) => {
  const lineId = useId();
  const lined = m.fields.errors.weight === undefined && m.weightLine.kind !== 'none';
  return (
    <GdWellSection icon="scale" title="Body">
      <VitalsField m={m} id="weight" lineId={lined ? lineId : undefined} />
      {lined ? <VitalsWeightLine m={m} id={lineId} /> : null}
      <span className="gap">
        <VitalsField m={m} id="waist" />
      </span>
      <BodyFatEstimateRow words={m.bodyFat} reduced={m.form.reduced} />
    </GdWellSection>
  );
};
