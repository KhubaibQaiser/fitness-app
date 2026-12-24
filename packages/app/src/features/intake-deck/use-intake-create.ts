'use client';

import { useEffect, useRef, useState } from 'react';
import type { UnitPrefs } from '@gymos/core/units';
import { toast, type GdGoPhase, type SignatureStroke } from '@gymos/ui';
import {
  createFailure,
  intakeProblems,
  intakeToCreate,
  refusedFields,
  summarise,
  type IntakeCreateFailure,
  type IntakeSummary,
} from './intake-create';
import { intakeToDraft } from './intake-draft-data';
import type { IntakeCreated, IntakeCreateOutcome } from './intake-save-options';
import type { IntakeErrors } from './intake-validate';
import {
  INTAKE_WARNING_MS,
  intakeCalled,
  intakeMayBeAdded,
  type IntakeValues,
} from './intake-values';
import type { useIntakeSave } from './use-intake-save';

const CHECK_MS = 520;
export const SIGN_AGAIN = 'The answers changed. Please sign again.';

type Signed = { png: string; strokes: SignatureStroke[]; answers: string };

const NOT_CREATED_AWAY = "The client wasn't created. Open New client to try again.";

export const useIntakeCreate = ({
  saving,
  values,
  prefs,
  defaultCountry,
  today,
  refusal,
  onStart,
  onProblems,
  onUnsigned,
  onFailed,
  openClient,
}: {
  saving: ReturnType<typeof useIntakeSave>;
  values: IntakeValues;
  prefs: UnitPrefs;
  defaultCountry: string;
  today: Date | null;
  refusal: string | null;
  onStart: () => void;
  onProblems: (errors: IntakeErrors, summary: IntakeSummary) => void;
  onUnsigned: (sentence: string) => void;
  onFailed: (failure: IntakeCreateFailure) => void;
  openClient: (clientId: string) => void;
}) => {
  const arrival = useRef<((isStill: boolean) => void) | null>(null);
  const missed = useRef<IntakeErrors | null>(null);
  const [signed, setSigned] = useState<Signed | null>(null);
  const answers = JSON.stringify(intakeToDraft(values, prefs));
  const isStale = signed !== null && signed.answers !== answers;
  const signature = signed === null || isStale ? null : signed;
  const [phase, setPhase] = useState<GdGoPhase>('idle');
  const [failure, setFailure] = useState<IntakeCreateFailure | null>(null);
  const [summary, setSummary] = useState<IntakeSummary | null>(null);

  const showProblems = (errors: IntakeErrors) => {
    const found = summarise(errors);
    if (found === null) return false;
    setSummary(found);
    onProblems(errors, found);
    return true;
  };

  const land = (
    result: IntakeCreated | Error,
    { isOnScreen, unsure, isUnanswered }: IntakeCreateOutcome,
    pressed: { name: string; refusal: string | null },
  ) => {
    if (!(result instanceof Error)) {
      setPhase('success');
      const said = `${intakeCalled(pressed.name)} added`;
      if (!isOnScreen) {
        toast.success(said);
        return;
      }
      const timer = setTimeout(() => arrival.current?.(true), CHECK_MS);
      arrival.current = (isStill) => {
        clearTimeout(timer);
        arrival.current = null;
        toast.success(said);
        if (isStill) openClient(result.clientId);
      };
      return;
    }
    setPhase('idle');
    const refused = refusedFields(result, pressed.refusal);
    if (refused !== null && !isOnScreen) {
      missed.current = refused;
      toast.error(NOT_CREATED_AWAY);
      return;
    }
    if (refused !== null && showProblems(refused)) return;
    const failed = createFailure(result, unsure);
    setFailure(failed);
    if (isOnScreen) onFailed(failed);
    else if (isUnanswered && unsure !== null)
      toast.warning(intakeMayBeAdded(unsure.name), undefined, INTAKE_WARNING_MS);
    else toast.error(NOT_CREATED_AWAY);
  };

  const latest = useRef(land);
  useEffect(() => {
    latest.current = land;
  });
  useEffect(() => {
    const refused = missed.current;
    missed.current = null;
    if (refused !== null) showProblems(refused);
    return () => arrival.current?.(false);
  }, []);

  return {
    signedStrokes: () => signature?.strokes ?? [],
    isSigned: signature !== null,
    isStale,
    sign: (png: string | null, strokes: SignatureStroke[]) =>
      setSigned(png === null ? null : { png, strokes, answers }),
    phase,
    failure,
    summary,
    forget: () => {
      setFailure(null);
      setSummary(null);
    },
    create: () => {
      setFailure(null);
      setSummary(null);
      if (showProblems(intakeProblems(values, prefs, defaultCountry, today))) return;
      if (signature === null) {
        onUnsigned(isStale ? SIGN_AGAIN : "The client's signature is needed");
        return;
      }
      const pressed = { name: values.name, refusal };
      const isStarted = saving.create({
        answers: { step: 5, data: intakeToDraft(values, prefs) },
        inputFor: (draftId, signedAt) =>
          intakeToCreate(
            values,
            prefs,
            defaultCountry,
            { signaturePngBase64: signature.png, signedAt },
            draftId,
          ),
        done: (result, outcome) => latest.current(result, outcome, pressed),
      });
      if (!isStarted) return;
      setPhase('waiting');
      onStart();
    },
  };
};

export type IntakeCreate = ReturnType<typeof useIntakeCreate>;
