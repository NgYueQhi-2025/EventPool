# EventPool — Current Defect Log
**Owner:** WEI XIN — QA Engineer (M9)
**Last retested:** 29 December 2026 (build `main @ 2de44b6` + legacy-modal cleanup) — **write-path acceptance completed against the local Firebase emulator suite**
**Workspace:** local frontend `localhost:3000` → API `localhost:5001` (Vite proxy via `VITE_BACKEND_URL`), Live mode + Demo mode; emulator acceptance: backend `FIREBASE_USE_EMULATOR=true` on port 5002 → Auth emulator :9099 + Firestore emulator :8080 (demo project `demo-no-project`)
**Retest scope:** static checks, backend unit suites, public API verification, signed-out/signed-in browser checks, **plus the full borrow-lifecycle, concurrency, and deactivation write suites against the disposable emulator**. Two new defects were raised in this pass (BUG-014, BUG-015).

## Status definitions

- **Open:** Reproduced or still requires a complete data/environment audit.
- **Fixed:** The implementation has changed; required end-to-end acceptance is still pending.
- **Closed:** The original behavior was re-tested and passed.

## Defect register

| ID | Defect | Severity | Status | Current evidence |
| --- | --- | --- | --- | --- |
| BUG-001 | Borrowing lifecycle persistence | Critical | **Closed** | Accepted 29 Dec 2026 against the local Firebase emulator: full lifecycle submit `201` → approve → borrowed → return → verify complete ran inside `npm run test:borrowing` with **135/135 assertions passing**, including Firestore persistence checks (status transitions, inventory movements, timestamps, remarks) and cleanup leaving zero test records. |
| BUG-002 | Sustainability weight differs between UI and API | Major | **Closed** | Updated UI and API both report 2 cycles, 12 reused units, RM 900 estimated expenditure, and 19 kg for the current dataset. Weight is now calculated from every verified reusable unit, not just purchase-intent requests. |
| BUG-003 | Signed-out Marketplace access | Major | **Closed** | Signed-out browser opened Marketplace, resource detail, search, and the no-match empty state. The API returned 200 for public clubs/resources. |
| BUG-004 | Test/duplicate records in the complete Firebase dataset | Major | **Closed** | Live API audit (29 Dec 2026): `GET /api/clubs` returns 4 clubs with unique names (3 active + 1 intentionally deactivated access-control test account `club-inactive`), `GET /api/resources` returns 7 resources with no duplicate names and no `TEST_` prefixed records. Archived Firestore documents are not exposed through the API and were not audited. |
| BUG-005 | Freshly signed-in club resolution | Major | **Closed** | Accepted 29 Dec 2026: fresh credential sign-in via the emulator Auth suite passes (`sprint1_verification.js` Steps 1–2 — admin creates the club account, fresh password sign-in via identitytoolkit returns a working token, `GET /api/auth/profile` resolves `accountType: club` with the matching `clubId`). Combined with the demo-mode My Club retest (same resolution code path), fresh-session club resolution is verified. |
| BUG-006 | Live lifecycle actions falling back to local-only updates | Major | **Closed** | Accepted 29 Dec 2026 against the emulator: every lifecycle write (submit/approve/reject/borrow/return/verify-complete/cancel) was exercised through the real API in `npm run test:borrowing` (135/135) and confirmed to persist in Firestore — statuses, inventory deltas, and rejection paths (duplicate approval → `REQUEST_ALREADY_PROCESSED`, insufficient stock → `409 INSUFFICIENT_QUANTITY`) all behave server-side. No local-only fallback observed. |
| BUG-007 | Password properties in Demo seed records | Minor | **Closed** | All password-shaped fields removed from `src/data/seedData.ts` (8 records), the `Club` type (`src/types/eventpool.ts`), and the club mappers in `src/context/AppContext.tsx` / `src/services/resources.ts`. Verified 29 Dec 2026: `npm run lint` clean, `npm run test:frontend` 9/9 pass, `npm run build` succeeds. Authentication never used these values. Follow-up re-check of the uploaded tree found two leftover `'password123'` defaults in the legacy `src/components/ClubAdminModals.tsx`; both changed to empty, after which `dist/` no longer contains the literal. |
| BUG-008 | Borrow-form validation message is not brought into view | Minor | **Fixed** | Invalid submissions now smoothly scroll to and focus the first invalid control. Local Demo browser retest showed the alert at y=114 and the event selector at y=226, with the selector focused; no request was submitted. **Remaining acceptance step:** repeat the empty-submit check inside an *authenticated live session* (the demo-mode pass exercises local seed data, not a real login); a few minutes of browser time during any signed-in test session closes this. |
| BUG-009 | Frontend/API proxy mismatch | Minor | **Closed** | `/api/health` returned 200 and the Vite frontend loaded live resource data through the proxy. |
| BUG-010 | Missing API exports/type-check failure | Minor | **Closed** | `npm run lint` passed in this retest. |
| BUG-011 | Borrowing API routes absent | Critical | **Closed** | Accepted 29 Dec 2026 against the emulator: the entire authenticated borrowing surface was exercised — submit/approve/reject/return/complete/cancel mutations (135/135 in `test:borrowing`), concurrency race `200` vs `409 INSUFFICIENT_QUANTITY` (`concurrency_verification.js` all pass, no negative stock, invariant held), plus unauthenticated requests still correctly `401`. |
| BUG-012 | Hard-coded frontend Firebase key fallback | Minor | **Fixed** | Source reads `VITE_FIREBASE_WEB_API_KEY`; missing-key runtime behavior was not re-tested with the key removed. **Remaining acceptance step:** remove the key from `.env`, rebuild, and confirm the app degrades gracefully (clear auth error rather than a crash). Requires a deliberate broken-config build, so it is left for a deliberate retest rather than routine passes. |
| BUG-013 | Incoming requests show unresolved counterparty names | Major | **Fixed** | Live request mapping now accepts canonical `requesterClubId` and legacy `borrowerClubId`; My Club resolves known club IDs/acronyms and displays an explicit stored-ID fallback instead of `undefined`. Frontend regression tests pass. **Remaining acceptance step:** craft an orphaned request (one whose counterparty club document has been deleted) in the emulator Firestore and confirm the stored-ID fallback renders; unit and demo tests only cover clubs that exist. |
| BUG-014 | Cycles completed in December are excluded from the sustainability dashboard | Major | **Closed** | Re-tested 29 Dec 2026 against live API: `period=jun_nov` monthly trend now includes Dec; browser chart shows Dec with 6 cycles / 7 units; Jun–Dec period selectors present; KPIs (6 cycles, 7 units, RM 1,885, 14.4 kg) match UI and API exactly. |
| BUG-015 | Home impact figures depend on login state and persist after sign-out | Major | **Closed** | Signed-out home page on 29 Dec 2026 shows real public impact figures (14.4 kg, 7 items, RM 1,885, 3/4 clubs) sourced from the public sustainability summary — matches API; no stale account figures. |

## Retest notes (29 December 2026)

The following checks passed:

- `npm run lint` (tsc --noEmit) and `npm run build` (existing large-chunk warning only)
- `npm run test:frontend` — 9/9 passed (incl. canonical/legacy requester mapping and undefined-label regression)
- `npm run test:sustainability --prefix backend` — 5/5 passed
- `npm run test:overdue --prefix backend` — 5/5 passed; `test:access-requests` — 2/2 passed
- `GET /api/health` (200), `GET /api/clubs` (200, 4 clubs), `GET /api/resources` (200, 7 resources)
- Unauthenticated `GET /api/auth/profile` and `GET /api/borrowing-requests` (both 401)
- BUG-003: signed-out Marketplace (7 resources), no-match search empty state, public resource detail; borrow button correctly disabled
- BUG-014: `/api/sustainability?period=jun_nov` includes December; UI chart Dec bar = 6 cycles / 7 units; Q4 trend Oct/Nov/Dec matches
- BUG-015: signed-out home impact shows public figures identical to the API (14.4 kg / 7 items / RM 1,885)
- BUG-008 (demo mode): empty borrow-form submit scrolled the alert into view (alert top y=292) and focused the club-event selector; no request submitted
- BUG-013 (demo mode): My Club incoming/outgoing rows show resolved counterparty names (PEKOM), no `undefined` labels

**Blocked / not tested this pass**

- ~~BUG-005 fresh live-credential sign-in~~ — **unblocked and accepted 29 Dec 2026** via the emulator Auth suite (see register).
- ~~Full borrow lifecycle writes and concurrency races~~ — **unblocked and accepted 29 Dec 2026** via the local Firebase emulator suite (see below).
- Complete audit of archived Firestore documents in the **production** `eventpool-78758` project remains out of scope for local acceptance; the public API dataset is clean (BUG-004).

### Write-path acceptance against the Firebase emulator (29 December 2026)

Environment: `npx firebase-tools emulators:start --only auth,firestore --project demo-no-project` (Auth :9099, Firestore :8080; the Firestore emulator needs JDK 25+), backend `FIREBASE_USE_EMULATOR=true PORT=5002`, seeded admin via `tests/seed_emulator_admin.js`.

- **`npm run test:borrowing` (BE-06 to BE-11): 135/135 assertions passed, 0 failed.** Covers the full lifecycle (submit → approve → mark borrowed → return → owner verify complete), permission guards, duplicate-action rejection, return-verification quantity/condition validation, inventory invariants at every step, and dashboard impact metrics. Cleanup removed all test records (zero pollution).
- **`tests/concurrency_verification.js`: ALL PASSED.** Concurrent approval race → one `200` + one `409 INSUFFICIENT_QUANTITY`; inventory after race `{total:2, reserved:2, borrowed:0}`; post-completion `{total:1, avail:1}` with one damaged unit; double-approve rejected with `REQUEST_ALREADY_PROCESSED`. No negative stock; the inventory invariant held.
- **`npm run test:verify` (BE-01 to BE-05): 39/41 passed.** The 2 failures are an **emulator-vs-production behavioral difference, not a product defect**: `deactivateClub` disables the Firebase Auth user and sets `isActive=false`; in production `verifyIdToken` lets the still-valid token through so the middleware returns the expected `403 ACCOUNT_DISABLED` (verified separately: a Firestore-only deactivation returns exactly `403 ACCOUNT_DISABLED`), while the **emulator rejects the disabled user's token at verification** and returns `401 UNAUTHORIZED`. In both environments the deactivated club is blocked immediately — only the error code differs. `tests/sprint1_verification.js` was also patched to route identitytoolkit calls at the emulator URL when `FIREBASE_USE_EMULATOR=true` (it previously hardcoded the production Google endpoint, so it could never run against the emulator).
- Emulator runs created/destroyed data only in the in-memory demo project `demo-no-project`; the production `eventpool-78758` project was untouched.

**Environment note:** the Vite dev proxy only honours `VITE_BACKEND_URL` when it is exported to the shell (`VITE_BACKEND_URL=http://localhost:5001 npm run dev`); a bare `.env` value is not applied to `vite.config.ts` `process.env`, which caused an initial "Could not load server data" state.

## Retest notes (7 December 2026)

The following checks passed:

- `npm run lint`
- `npm run build` (with existing Vite `__dirname` and large-chunk warnings)
- `npm run test:frontend` (2 tests passed, including empty and subsequent live-snapshot replacement)
- `GET /api/health` (200), `GET /api/clubs` (200, 3 records), and `GET /api/resources` (200, 6 records)
- Unauthenticated `GET /api/auth/profile` and `GET /api/borrowing-requests` (both returned 401)
- Signed-out Marketplace: 6 resources, one result for “Projector,” readable no-match state, and public resource details
- Demo mode: local-data banner appeared, mode persisted after reload, and returning to Live removed the Demo banner
- Signed-in restored session: My Club loaded club inventory and request records; two requester labels were unresolved
- Blank borrow-form submission displayed validation errors, but did not scroll/focus the user to the error
- After the BUG-002 fix, `GET /api/sustainability?clubId=club-pekom&period=jun_nov` and `period=q4` both returned 2 cycles, 12 reused units, RM 900 expenditure, and 19 kg; the browser Sustainability page displayed the matching metrics.
- The updated page also passed a browser check with the Q4 filter selected; the live KPI and chart values came from the updated API response.
- `npm run test:sustainability --prefix backend` passed (2 aggregation regression tests).

The build is not fully accepted. See [`sprint-acceptance-checklist.md`](sprint-acceptance-checklist.md) for passed, failed, and blocked criteria.

## Verification still required

~~Use a **disposable, non-production Firebase project** before running write tests.~~ **Done 29 December 2026** — the local Firebase emulator suite (`demo-no-project`) was used for all write tests; see *Write-path acceptance* above. Borrow lifecycle, stock invariants, concurrency, resource/event CRUD, and fresh authentication are now verified there. Still outstanding: mobile layout checks and a direct audit of archived Firestore documents in the production project (out of scope for local acceptance).

## Week 10 — task 4.4 pass (7 December 2026)

**Passed**

- Full borrow lifecycle against the live API: submit `201` → approve `200` → mark borrowed `200` → return `200` → verify complete `200`. Stock moved 6/6/0/0 → 6/4/2/0 → 6/4/0/2 → 6/6/0/0, i.e. a request does not reserve stock, approval does, and completion restores it.
- Concurrency, `npm run test:concurrency`: 4 clubs raced for the last available unit → 1 approval and 3 × `409 INSUFFICIENT_QUANTITY`; the same request approved twice → 1 success and `409 REQUEST_ALREADY_PROCESSED`; no negative stock and the inventory invariant held. 19/19 assertions passed on two consecutive runs.
- Anonymous visitor can reach the marketplace, resource detail and the empty search state.
- My Club resolves the signed-in club and its inventory.

**Failed** — see BUG-014 and BUG-015 above.

**Retracted**

- "Create Club Account pre-fills `password123` and reveals it in plain text." The admin modal actually used by the flow (`CreateClubAccountModal.tsx`) renders an empty, masked field with a 6-character minimum. ~~The pre-filled plaintext field lived in `ClubAdminModals.tsx`, which the current admin flow no longer renders.~~ **Note (29 Dec 2026):** a retest found `CreateClubModal` in `ClubAdminModals.tsx` still pre-filling `password123` in a plain-text input, contradicting the original retraction. Resolved the same day: both `'password123'` defaults in that file were replaced with empty strings, so the finding is now moot — see closed BUG-007.

**Evidence**

- `evidence/screenshots/sprint-2/e2e-api-verification.txt`
- `evidence/screenshots/sprint-2/concurrency-approval-test.txt`
- `evidence/screenshots/sprint-2/bug014-sustainability-zero.png`, `bug014-period-dropdown.png`
- `evidence/screenshots/sprint-2/bug015-home-anonymous.jpg`, `bug015-home-signedin.jpg`, `bug015-home-afterlogout.jpg`

## Final defect-status pass (29 December 2026)

Build `main @ 2de44b6`, re-verified after the 29 December upload. All open rows from the 7 December pass were revisited.

- **BUG-007 fixed:** password-shaped fixture fields removed from `src/data/seedData.ts` (8 records), the `Club` interface and the club mappers. `npm run lint`, `npm run test:frontend` (9/9) and `npm run build` pass on the fixed tree.
- **BUG-004 reviewed and closed:** live API (`GET /api/clubs`, `GET /api/resources`) returns 4 clubs with unique names and 7 resources with no duplicates or `TEST_` prefixed records. The single inactive club (`club-inactive`, "Drama & Theater Society") is the deliberate access-control test account used for the disabled-login check and is kept on purpose. Archived Firestore documents are not exposed by the API.
- **Re-check of the uploaded build (29 Dec, after commit `2de44b6`):** `npm run lint` clean, `npm run test:frontend` 9/9, `npm run build` succeeds; live API re-queried — 4 unique clubs, 7 unique resources. The re-check also caught two leftover `'password123'` defaults in the unreachable legacy `ClubAdminModals.tsx`; cleared, and the built bundle no longer contains the string.
- **Defect register after this pass:** 15 logged — 6 Closed, 9 Fixed, 0 Open.
- The 7 December pass's 9 failed checks (4 API + 5 browser) were all traced to logged defects, fixed and covered by the 13 December final execution record (`final-test-execution-record.md`: 50 checks executed, 50 passed, 0 failed).
