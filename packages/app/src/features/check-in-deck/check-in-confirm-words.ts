import { formatBodyWeight } from '../../lib/format/units';
import { parseReading, UNUSUAL_WEIGHT_SHARE, vitalToMetric } from '../../lib/vital-reading';
import { sinceWords, type WeightBefore } from './check-in-context';
import {
  CHECK_IN_FIELDS,
  checkInShownValue,
  checkInWeightLine,
  type CheckInUnits,
} from './check-in-fields';

type Sentence = { before: string; bold: string; after: string };

export const checkInConfirmWords = ({
  weight,
  ref,
  saved,
  units,
  first,
}: {
  weight: string;
  ref: WeightBefore | null;
  saved: number | null | undefined;
  units: CheckInUnits;
  first: string;
}): {
  title: string;
  lead: Sentence | null;
  tail: string;
  note: Sentence | null;
  primary: string;
} => {
  const typed = parseReading(weight);
  const shown =
    Number(typed.toFixed(1)) === typed
      ? formatBodyWeight(vitalToMetric(typed, CHECK_IN_FIELDS.weight, units), units.weight)
      : `${typed}\u00a0${units.weight}`;
  const isSame = saved != null && typed === Number(checkInShownValue(saved, 'weight', units));
  const was = saved == null ? null : isSame ? shown : formatBodyWeight(saved, units.weight);
  const line = checkInWeightLine(weight, ref, units);
  const isOdd = line.kind === 'odd' && !isSame;
  const since = `${sinceWords(ref)}.`;
  const change: Sentence | null =
    ref === null
      ? null
      : { before: '', bold: line.kind === 'same' ? 'No change' : line.figure, after: since };
  const kept: Sentence | null =
    was === null
      ? null
      : { before: isSame ? 'The weight stays ' : 'It was ', bold: was, after: '.' };
  return {
    title: isSame ? `Save and re-run for ${first}?` : `Save ${shown} for ${first}?`,
    lead: saved === undefined ? (isOdd ? null : change) : kept,
    tail:
      saved === undefined
        ? 'The verdict and the next plan use this weight.'
        : "Re-running replaces this verdict. The plan isn't changed unless you apply again.",
    note:
      isOdd && change !== null
        ? {
            ...change,
            after: `${since} That is more than ${UNUSUAL_WEIGHT_SHARE * 100}% away from the last weight.`,
          }
        : null,
    primary: saved === undefined ? 'Get verdict' : 'Save and re-run',
  };
};
