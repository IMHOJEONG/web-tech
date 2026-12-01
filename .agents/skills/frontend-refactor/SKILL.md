---
name: frontend-refactor
description: Refactor or review existing React and TypeScript components, hooks, state, and UI package boundaries in web-tech without changing user-visible behavior. Use for component splits, duplicate logic, prop API cleanup, and moving code between app and shared layers.
---

# Frontend Refactor

## Before Editing

- Read the root and applicable app instructions, existing consumers, and the closest tests. For Next.js, use the installed Next documentation for server/client boundaries and routing.
- State the behavior to keep and the responsibility that should move. Run the smallest relevant baseline check when practical. Do not bundle feature changes, dependency upgrades, or repo-wide formatting into the refactor.
- Use [Vercel Composition Patterns](../vercel-composition-patterns/SKILL.md) for component API design, not as a migration checklist. Repository instructions and existing consumer contracts take precedence.

## Choose A Boundary

- Split by responsibility, not line count. Keep view composition near its consumer, move only stateful behavior into a hook, and extract pure calculations as plain functions. A file used twice is not automatically a public abstraction.
- In docs, follow the [FSD guide](../../../docs/architecture/docs-app-fsd.md): keep feature behavior in its slice and page composition in its widget. Follow the existing app structure in vuln-radar instead of copying the docs layout.
- Keep domain behavior out of `@web-tech/ui`. Use its existing Base UI primitives and tokens; preserve exports, variants, refs, focus behavior, and consumer compatibility. No blanket provider, barrel, or React API migration.
- Separate mutually exclusive modes with explicit variants or a discriminated union when it prevents invalid combinations. Preserve meaningful independent flags such as `disabled`. At external data boundaries, keep validation and narrowing; do not hide diagnostics with `any`, broad casts, or relaxed TS settings.
- Compute derived values during render and handle user actions in handlers. Keep Effects for external synchronization. Do not add speculative memoization or widen `'use client'` to make extraction easier.

## Check The Result

- Verify the affected contract: URL/history, keyboard/focus, labels, loading/empty/error, and/or shared-consumer behavior as applicable. For streamed screens, wait for the route's real ready state and still check the final unique landmark; do not use `.first()` or longer timeouts to mask ambiguity.
- Run the changed workspace's lint, typecheck and targeted regression suite as appropriate. Use synthetic content for browser tests; see the [test inventory](../../../docs/runbooks/repository-test-inventory.md). Report what passed, what was already failing, and what was not run.
- For a review-only task, report the smallest justified change or that none is warranted. See the [search example and maintenance procedure](../../../docs/runbooks/frontend-refactor-skills.md).
