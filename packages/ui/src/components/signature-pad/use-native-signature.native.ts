import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useSignatureColours } from './use-signature-colours.native';

/**
 * Phones: the pad's state over the app's surface. A theme switch redraws the surface's page empty, so the
 * pad also forgets "Signed" and reports no signature, never claiming one that is gone (non-blocking 6).
 */
export const useNativeSignature = (onChange: (pngBase64: string | null) => void) => {
  const [signed, setSigned] = useState(false);
  const [round, setRound] = useState(0);
  const { paper, ink } = useSignatureColours();
  const latestOnChange = useRef(onChange);
  useLayoutEffect(
    function syncSignatureChangeCallback() {
      latestOnChange.current = onChange;
    },
    [onChange],
  );
  const colours = `${paper} ${ink}`;
  const shown = useRef(colours);

  useEffect(
    function resetSignatureOnColourChange() {
      if (shown.current === colours) return;
      shown.current = colours;
      setSigned(false);
      latestOnChange.current(null);
    },
    [colours],
  );

  return {
    signed,
    paper,
    ink,
    surfaceKey: `${String(round)} ${colours}`,
    onSurfaceChange: (png: string | null) => {
      setSigned(png !== null);
      latestOnChange.current(png);
    },
    clear: () => {
      if (!signed) return;
      setRound((n) => n + 1);
      setSigned(false);
      latestOnChange.current(null);
    },
  };
};
