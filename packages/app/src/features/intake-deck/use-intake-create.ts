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
import type { IntakeCreated } from './intake-save-options';
import type { IntakeErrors } from './intake-validate';
import { INTAKE_WARNING_MS, intakeCalled, type IntakeValues } from './intake-values';
import type { useIntakeSave } from './use-intake-save';

const CHECK_MS = 520;
const NOT_CREATED_AWAY = "The client wasn't created. Open New client to try again.";
const notAnswered = (name: string) =>
  `The server did not answer, so ${intakeCalled(name)} may already be added. If they are not in Clients, open New client to try again.`;

export const useIntakeCreate = ({
  saving,
  values,
  prefs,
  defaultCountry,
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
  refusal: string | null;
  onStart: () => void;
  onProblems: (errors: IntakeErrors, summary: IntakeSummary) => void;
  onUnsigned: (sentence: string) => void;
  onFailed: (failure: IntakeCreateFailure) => void;
  openClient: (clientId: string) => void;
}) => {
  const arrival = useRef<((isStill: boolean) => void) | null>(null);
  const missed = useRef<IntakeErrors | null>(null);
  const strokes = useRef<SignatureStroke[]>([]);
  const [signature, setSignature] = useState<string | null>(null);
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
    isOnScreen: boolean,
    isUnanswered: boolean,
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
    const failed = createFailure(result);
    setFailure(failed);
    if (isOnScreen) onFailed(failed);
    else if (isUnanswered) toast.warning(notAnswered(pressed.name), undefined, INTAKE_WARNING_MS);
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
    strokes,
    isSigned: signature !== null,
    sign: setSignature,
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
      if (showProblems(intakeProblems(values, prefs, defaultCountry))) return;
      if (signature === null) {
        onUnsigned("The client's signature is needed");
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
            { signaturePngBase64: signature, signedAt },
            draftId,
          ),
        done: (result, isOnScreen, isUnanswered) =>
          latest.current(result, isOnScreen, isUnanswered, pressed),
      });
      if (!isStarted) return;
      setPhase('waiting');
      onStart();
    },
  };
};

export type IntakeCreate = ReturnType<typeof useIntakeCreate>;
