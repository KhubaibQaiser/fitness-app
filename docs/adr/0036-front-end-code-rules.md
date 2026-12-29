# ADR-0036: Front-end code rules, enforced by lint folder by folder

- **Status**: Accepted (Khubaib, 2026-12-29)
- **Date**: 2026-12-25
- **Relates to**: [ADR-0028](0028-static-route-shells-and-suspense-queries.md) (the structure of a data screen). The work order is in [`docs/quality/plan.md`](../quality/plan.md).

## Context

The front end has grown faster than its rules. On `main` at `0a0dea125`, the front-end source (tests not counted) holds:

| Finding                                            | Count                            |
| -------------------------------------------------- | -------------------------------- |
| Forced casts (`as unknown as`, `as never`)         | 134                              |
| Lint rules switched off by a comment               | 16                               |
| `!important` in styles                             | 77                               |
| Effects (`useEffect` and its variants)             | 409 in 230 files, not yet judged |
| Source files loose in the shared Glass Deck folder | 173                              |

`eslint.config.mjs` has no React rules, and nothing in CI stops a new cast or a new switched-off rule.

## Decision

1. **Folders.** A component with more than one file is a folder. The main component sits at the folder's root, in a file named after it, never `index.tsx` unless a framework needs that name. The parts it uses go in `components/`, and a part with several files gets its own folder there. No barrel files.
2. **Components draw, hooks decide.** One component per file. Logic, effects and data reads live in `use-*.ts`.
3. **An effect needs an outside system**: the DOM, a browser API, the network, a timer or an animation. React's docs: "If there is no external system involved [...] you shouldn't need an Effect" ([You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect)). Anything else is computed while rendering or done in the event handler.
4. **No way around the type checker or the linter.** No `as any`, `as unknown as`, `as never`, `@ts-ignore`, `@ts-expect-error`, lint disables, `unstable_` names or private imports, in source and in tests. Where no clean way exists, the owner decides.
5. **No `!important`**, unless the owner approves that case. Approved so far: the reduced-motion rule in the [guide pages](../quality/guides-deck.md).
6. **Data screens** use the Suspense structure of ADR-0028.
7. **Lint enforces the rules, folder by folder.** The pull request that cleans a folder adds it to the strict block's `files` in `eslint.config.mjs`. There is no list of accepted old violations.
8. **The rules come from Outerkit's lint plugin and shared config** (`eslint-config-outerkit`, installed here since 2026-12-28). GymOS keeps only rules about its own code.

## Alternatives

| Alternative                                        | Why not                                                                                                      |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Strict everywhere, with ESLint's suppressions file | It protects new code at once, but open pull requests can go red, and old violations sit in an accepted list. |
| Fix everything, then switch the rules on           | CI would stop nothing new until the end.                                                                     |
| Public lint plugins now, Outerkit's later          | It would start sooner. The owner chose one source of rules for every project.                                |

## Consequences

- A cleaned folder can't slip back, because CI fails.
- A folder not cleaned yet has no protection in CI until its turn.
- Moves change import paths, so folders held by open pull requests wait.
