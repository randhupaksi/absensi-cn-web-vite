# Frontend repository instructions

- This repository contains the React/Vite SPA only. The Go API is a separate
  sibling Git repository; do not assume workspace-root files ship with this
  repository.
- Read `README.md` and the relevant `docs/` page before changing architecture,
  API integration, deployment, or security behavior.
- Follow existing TypeScript, React, service, feature, and design-token patterns.
  Keep API calls in `src/services/`; use TanStack Query for remote state.
- The API is authoritative for identity, permissions, attendance, review state,
  and persisted totals. UI route guards are not authorization.
- Clear private query data at logout/session/account boundaries. Never put
  secrets or private credentials in `VITE_*` variables.
- Preserve unrelated work and inspect `git status` before editing or staging.
  Do not commit or push unless the user explicitly requests it.
- For focused changes, run relevant checks. Before a frontend release use
  `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`; run
  `npm run test:e2e` for affected critical browser flows. Report checks actually
  run. The repository CI workflow runs the quality checks and browser E2E suite
  on pull requests and pushes to `main`.
- Never add real student data, tokens, credentials, photos, or production dumps
  to source, tests, logs, or documentation.

## Modal form action footers

- Use one consistent footer pattern for form modals across all roles: a subtle
  separator, neutral cancel action, and a semantic primary/destructive action
  with the same 48px height, radius, spacing, and responsive alignment.
- When using Admin's shared modal form actions, reuse `ModalActions` from
  `src/features/admin/management/shared/section-ui.tsx`; do not rebuild its
  button row with default-size `Button` components. Extend it with optional
  labels, icons, variants, or pending text when wording or behavior differs.
- Keep custom footers for interfaces that are not form actions, such as a
  preview dialog with only a close button.
