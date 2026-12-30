import type { FailedSave } from '../../api/failed-save';

type Words = FailedSave['words'];

const PLAN_NAME: Words = {
  failed: "The plan name wasn't saved.",
  unsure: 'The plan name may not be saved.',
  saved: 'Plan name saved.',
};
const DRAFT: Words = {
  failed: "The draft wasn't made.",
  unsure: 'The draft may not be ready.',
  saved: 'The draft is ready to review.',
};
const CHANGES: Words = {
  failed: "The change to the plan wasn't saved.",
  unsure: 'The change to the plan may not be saved.',
  saved: 'Saved.',
};
const DISCARD: Words = {
  failed: "The draft wasn't discarded.",
  unsure: 'The draft may not be discarded.',
  saved: 'Draft discarded.',
};
const PUBLISH: Words = {
  failed: "The plan wasn't published.",
  unsure: 'The plan may not be published.',
  saved: 'The plan is published.',
};
const PLAN_PDF: Words = {
  failed: "Couldn't prepare the PDF.",
  saved: 'The plan PDF is ready.',
};

const ADD_SNACK: Words = {
  failed: "The snack wasn't added.",
  unsure: 'The snack may not be added.',
  saved: 'Snack added.',
};
const REMOVE_SNACK: Words = {
  failed: "The snack wasn't removed.",
  unsure: 'The snack may not be removed.',
  saved: 'Snack removed.',
};

const placeOf = (clientId: string) => ({
  name: 'plan' as const,
  href: `/clients/${clientId}/plan`,
});

export const planFailedSaves = (clientId: string) => {
  const place = placeOf(clientId);
  return {
    draft: { words: DRAFT, place, isRepeatSafe: true },
    newMeals: { words: DRAFT, place, isRepeatSafe: false },
    planName: { words: PLAN_NAME, place, isRepeatSafe: true },
    changes: { words: CHANGES, place, isRepeatSafe: false },
    addSnack: { words: ADD_SNACK, place, isRepeatSafe: false },
    removeSnack: { words: REMOVE_SNACK, place, isRepeatSafe: false },
    discard: { words: DISCARD, place, isRepeatSafe: true },
    publish: { words: PUBLISH, place, isRepeatSafe: false },
    pdf: { words: PLAN_PDF, place, isRepeatSafe: true },
  } satisfies Record<string, FailedSave>;
};
