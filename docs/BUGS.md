# EventPool — Current Defect Log
**Owner:** WEI XIN — QA Engineer (M9)
**Last retested:** 7 December 2026 (build `main @ 278aca2`)
**Workspace:** local frontend `localhost:3000` → API `localhost:5001`, Live mode
**Retest scope:** full borrow lifecycle writes, concurrency race tests, and browser checks. Two new defects were raised in this pass (BUG-014, BUG-015).

## Status definitions

- **Open:** Reproduced or still requires a complete data/environment audit.
- **Fixed:** The implementation has changed; required end-to-end acceptance is still pending.
- **Closed:** The original behavior was re-tested and passed.

## Defect register

| ID | Defect | Severity | Status | Current evidence |
| --- | --- | --- | --- | --- |
| BUG-001 | Borrowing lifecycle persistence | Critical | **Fixed** | Live handlers call borrowing APIs and refresh state; lifecycle writes were not run against a confirmed disposable Firebase project. |
| BUG-002 | Sustainability weight differs between UI and API | Major | **Closed** | Updated UI and API both report 2 cycles, 12 reused units, RM 900 estimated expenditure, and 19 kg for the current dataset. Weight is now calculated from every verified reusable unit, not just purchase-intent requests. |
| BUG-003 | Signed-out Marketplace access | Major | **Closed** | Signed-out browser opened Marketplace, resource detail, search, and the no-match empty state. The API returned 200 for public clubs/resources. |
| BUG-004 | Test/duplicate records in the complete Firebase dataset | Major | **Open** | Current public API showed 3 clubs with unique names and 6 resources with no visible `TEST_BORROWING` prefix. Archived/hidden Firestore documents were not audited. |
| BUG-005 | Freshly signed-in club resolution | Major | **Fixed** | A restored authenticated `club-pekom` session opened My Club and displayed the right profile and inventory. A fresh credential sign-in was not re-run. |
| BUG-006 | Live lifecycle actions falling back to local-only updates | Major | **Fixed** | Live submit/approve/reject/cancel/borrow/return/complete handlers call the API and refresh backend state. Write behavior still needs end-to-end testing. |
| BUG-007 | Password properties in Demo seed records | Minor | **Open** | `src/data/seedData.ts` still has password-shaped fixture properties. Firebase authentication does not use these values; remove the unused fields for clarity. |
| BUG-008 | Borrow-form validation message is not brought into view | Minor | **Fixed** | Invalid submissions now smoothly scroll to and focus the first invalid control. Local Demo browser retest showed the alert at y=114 and the event selector at y=226, with the selector focused; no request was submitted. |
| BUG-009 | Frontend/API proxy mismatch | Minor | **Closed** | `/api/health` returned 200 and the Vite frontend loaded live resource data through the proxy. |
| BUG-010 | Missing API exports/type-check failure | Minor | **Closed** | `npm run lint` passed in this retest. |
| BUG-011 | Borrowing API routes absent | Critical | **Fixed** | Unauthenticated `GET /api/borrowing-requests` returned 401 rather than 404, confirming the protected route is mounted. Authenticated mutations were not run. |
| BUG-012 | Hard-coded frontend Firebase key fallback | Minor | **Fixed** | Source reads `VITE_FIREBASE_WEB_API_KEY`; missing-key runtime behavior was not re-tested with the key removed. |
| BUG-013 | Incoming requests show unresolved counterparty names | Major | **Fixed** | Live request mapping now accepts canonical `requesterClubId` and legacy `borrowerClubId`; My Club resolves known club IDs/acronyms and displays an explicit stored-ID fallback instead of `undefined`. Frontend regression tests pass. Authenticated staging retest and audit of orphaned Firestore references remain pending. |
| BUG-014 | Cycles completed in December are excluded from the sustainability dashboard | Major | **Fixed** | Backend period windows now include month `12`, December is added to the monthly labels and chart, and the frontend period options cover Jun–Dec and Oct–Dec. The legacy `jun_nov` API key remains as a compatibility alias and now includes December. |
| BUG-015 | Home impact figures depend on login state and persist after sign-out | Minor | **Fixed** | Home impact now uses the public sustainability summary for live mode, including when signed out. Logout and session expiry clear cached account-scoped requests/events while preserving public clubs and resources; loading and API failure no longer display stale account figures. |

## Retest notes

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

Use a **disposable, non-production Firebase project** before running write tests. The backend integration suites and dataset sanitizer can create, update, or remove Firebase records/accounts. The full borrow lifecycle, stock invariants, concurrency, resource/event CRUD, fresh authentication, mobile layout, and complete Firestore cleanup audit remain unverified in this retest.

## Week 10 — task 4.4 pass (7 December 2026)

**Passed**

- Full borrow lifecycle against the live API: submit `201` → approve `200` → mark borrowed `200` → return `200` → verify complete `200`. Stock moved 6/6/0/0 → 6/4/2/0 → 6/4/0/2 → 6/6/0/0, i.e. a request does not reserve stock, approval does, and completion restores it.
- Concurrency, `npm run test:concurrency`: 4 clubs raced for the last available unit → 1 approval and 3 × `409 INSUFFICIENT_QUANTITY`; the same request approved twice → 1 success and `409 REQUEST_ALREADY_PROCESSED`; no negative stock and the inventory invariant held. 19/19 assertions passed on two consecutive runs.
- Anonymous visitor can reach the marketplace, resource detail and the empty search state.
- My Club resolves the signed-in club and its inventory.

**Failed** — see BUG-014 and BUG-015 above.

**Retracted**

- "Create Club Account pre-fills `password123` and reveals it in plain text." The admin modal actually used by the flow (`CreateClubAccountModal.tsx`) renders an empty, masked field with a 6-character minimum. The pre-filled plaintext field lived in `ClubAdminModals.tsx`, which the current admin flow no longer renders. Withdrawn; BUG-007 (password-shaped fields in the Demo seed) stays open on its own merits.

**Evidence**

- `evidence/screenshots/sprint-2/e2e-api-verification.txt`
- `evidence/screenshots/sprint-2/concurrency-approval-test.txt`
- `evidence/screenshots/sprint-2/bug014-sustainability-zero.png`, `bug014-period-dropdown.png`
- `evidence/screenshots/sprint-2/bug015-home-anonymous.jpg`, `bug015-home-signedin.jpg`, `bug015-home-afterlogout.jpg`
