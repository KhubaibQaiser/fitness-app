import { useLayoutEffect } from 'react';

/** Lets a route test drive the most recently committed model without recording renders that never committed. */
export const useRouteTestModel = <Model>(model: Model, onCommit: (model: Model) => void) => {
  useLayoutEffect(
    function publishCommittedModel() {
      onCommit(model);
    },
    [model, onCommit],
  );
};
