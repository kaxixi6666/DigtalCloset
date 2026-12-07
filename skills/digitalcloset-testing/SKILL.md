---
name: digitalcloset-testing
description: "Use for DigitalCloset testing work: reproducing bugs, designing focused regression tests, running targeted Vitest or pytest checks, validating React/Vite frontend behavior, FastAPI backend behavior, API contracts, auth, clothing item flows, wardrobe management, asset value and usage tracking, multilingual UI, protected routes, Android/Capacitor-impacting changes, and regression checks after fixes. Prefer this over generic coding guidance whenever the task is about test evidence, verification, or reducing false confidence in DigitalCloset."
---

# DigitalCloset Testing

## Metadata

- Project: DigitalCloset
- Stack: React + Vite frontend, FastAPI backend, PostgreSQL database, Android target through Capacitor
- Current known paths: `frontend/`, `backend/`, root `AGENTS.md`
- Primary frontend commands: run from `frontend/`
- Primary backend commands: run from `backend/` unless local config says otherwise

## When To Use

Use this skill when asked to:

- Reproduce or verify a bug in DigitalCloset.
- Add or update tests for login, signup, verification, protected routes, clothing item create/edit/delete, wardrobe flows, language switching, asset value, usage tracking, API contracts, market/outfit modules, or regressions.
- Validate a fix where false confidence is a risk.
- Choose the smallest useful test command for a DigitalCloset change.

Do not use this skill for broad refactors unless the task includes test design or verification.

## Required Workflow

Follow these phases in order. Keep each phase small and evidence-based.

### 1. Bug Reproduction

- State the exact user flow being tested.
- Identify the smallest reproduction path: UI interaction, API request, service call, or unit-level behavior.
- Run an existing focused test first if one maps to the flow.
- If no test exists, reproduce by reading the smallest relevant code path and, when feasible, adding a failing regression test.
- Do not claim the bug exists or is fixed unless reproduction evidence supports it.

Reproduction output must distinguish:

- "Observed failure": command or manual step shows the reported behavior.
- "Not reproduced": command or manual step did not show it.
- "Not runnable": environment, dependency, database, or auth setup blocked reproduction.

### 2. Root-Cause Inspection

- Inspect only the files needed to explain the reproduced behavior.
- Prefer `rg` and targeted file reads.
- List relevant files before editing.
- Check both frontend and backend when the flow crosses the API boundary.
- For auth, permissions, protected routes, and database writes, inspect validation, persistence, and failure states before changing code.

### 3. Test Design

- Start with the narrowest test that would fail before the fix and pass after it.
- Prefer behavior-level assertions over implementation details.
- Frontend tests should use existing React Testing Library/Vitest patterns and assert visible behavior or user outcomes.
- Backend tests should use existing pytest/FastAPI patterns and assert HTTP status, payload shape, persistence behavior, and error behavior where applicable.
- API contract tests should verify request/response fields used by both sides, not just mocked client behavior.
- Database-related tests should avoid shared mutable state, require explicit setup/teardown, and avoid destructive operations against non-test databases.
- Auth-related tests must include at least one negative or unauthorized case when permissions are part of the change.

### 4. Implementation

- Make the smallest code change needed for the tested behavior.
- Do not change unrelated files.
- Do not introduce a new test framework or dependency unless explicitly requested.
- Keep frontend/backend boundaries clear: frontend tests should not pretend a backend contract changed unless backend code or docs confirm it.
- Add or update tests next to existing tests when possible.

### 5. Execution

Prefer focused commands first.

Frontend examples from `frontend/`:

```bash
npm run test -- src/app/components/screens/LoginScreen.test.tsx
npm run test -- src/app/components/screens/AddItemScreen.test.tsx
npm run test -- src/app/app-data.test.tsx
npm run lint
```

Backend examples from `backend/`:

```bash
python -m pytest tests/test_smoke.py
python -m pytest tests/test_auth.py -k login
```

Command selection rules:

- Run a single matching test file before running a directory or suite.
- Use `-k` or equivalent filters when a file contains unrelated tests.
- Run broader tests only when focused tests pass and the change touches shared behavior.
- For frontend code changes, honor root `AGENTS.md`: run `npm run lint` and `npm run test` after modifying frontend code. Do focused tests first, then the required full frontend checks.
- For backend code changes, run the focused pytest target first, then expand to backend tests if the touched code is shared.
- For cross-boundary changes, run at least one frontend check and one backend/API check that cover the contract.
- For Capacitor/Android-sensitive changes, run `npm run build` before `npm run android:sync` or `npm run cap:sync`; do not open Android Studio unless the user asks.

### 6. Result Verification

After the fix:

- Re-run the original reproduction step or failing regression test.
- Re-run the narrow focused test that covers the changed behavior.
- Run any required broader checks from `AGENTS.md`.
- Verify failure modes, not only the happy path, when auth, permissions, validation, or database writes are involved.

Always distinguish:

- "Test passes": an automated test command passed.
- "Bug appears fixed": the original reproduction no longer fails.
- "User-facing behavior validated": visible UI behavior, API behavior, or manual/automated flow was checked end to end enough to match the user report.

Do not claim user-facing validation if only a mocked unit test passed.

### 7. Final Report

Keep the report concise and concrete. Include:

- User flow tested.
- Relevant files inspected or changed.
- Assumptions made.
- Commands run, including working directory.
- Evidence: failing output before fix, passing output after fix, or the exact blocker.
- Result classification: test passes, bug appears fixed, user-facing behavior validated, or not validated.
- Any remaining risk or skipped checks.

## Minimal-Context Rules

- Read root `AGENTS.md` first for repository rules.
- Read package/test config only when command selection is unclear.
- Use `rg --files` and targeted `rg` searches to find likely tests and implementation files.
- Avoid loading broad directories into context.
- Do not inspect unrelated modules just because they are nearby.
- Prefer existing helper utilities, fixtures, and test setup files.
- Stop expanding scope once the tested behavior is explained and verified.

## DigitalCloset Flow Map

Use these starting points, then confirm with `rg`:

- Auth: `frontend/src/app/auth.ts`, login/register screens, `backend/app/routers/auth.py`, `backend/app/services/auth_service.py`
- Clothing items: add/detail/closet screens, item components, `backend/app/routers/items.py`, `backend/app/services/item_service.py`
- Wardrobe/app state: `frontend/src/app/app-data.tsx`, `frontend/src/app/app-data.test.tsx`
- Language switching: `frontend/src/app/i18n.tsx`, settings/auth language selector tests
- Asset value and currency: `frontend/src/app/currency.ts`, item data/state tests, backend item service if persisted
- Protected routes: `frontend/src/app/routes.tsx`, auth state, backend router dependencies
- Market/outfit: marketplace/outfit screens, backend marketplace/outfit routers and services

## Helper Script

Optional helper: `scripts/suggest-focused-tests.sh`.

Use it to print likely focused commands for a changed file or feature keyword. It is advisory only; inspect the result before running commands.

Example:

```bash
./scripts/suggest-focused-tests.sh login
./scripts/suggest-focused-tests.sh frontend/src/app/components/screens/AddItemScreen.tsx
```

## Safety Rules

- Never claim success only because generated tests pass.
- Never skip reproduction when the user reported a bug unless reproduction is impossible; state why.
- Never run destructive database commands against a non-test database.
- Never broaden tests to the full project before a focused attempt unless there is no narrower meaningful target.
- Never hide failing commands; report them with the relevant error summary.
- Never edit generated Android files unless the task specifically involves Capacitor/Android output.
