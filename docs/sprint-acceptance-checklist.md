# Sprint Acceptance Checklist — Workspace Retest

**Retest date:** 2 December 2026
**Workspace:** Current local repository
**Frontend/API:** `http://localhost:3000` / `http://localhost:5000`
**Scope:** Build and frontend tests, read-only API requests, and browser checks. No Firestore writes were made.

## Result codes

| Result | Meaning |
| --- | --- |
| **Pass** | Re-run in this workspace and passed |
| **Fail** | Re-run and the expected behavior failed |
| **Partial** | Some behavior passed, but the full criterion was not verified |
| **Blocked** | Not run because a required safe test environment or account was not confirmed |
| **Not run** | Not executed in this retest |

## Overall verdict

> **Not accepted for full end-to-end UAT.** Frontend build, public read paths, Demo/Live separation, and the sustainability UI/API figures passed. Two incoming request labels remain unresolved, and the empty-form alert is not brought into view. Firestore-writing lifecycle, inventory, and concurrency checks were not run because a disposable Firebase project was not confirmed.

## 1. Build and service checks

| ID | Check | Result | Retest evidence |
| --- | --- | --- | --- |
| ENV-01 | TypeScript check (`npm run lint`) | **Pass** | Command exited successfully. |
| ENV-02 | Production build (`npm run build`) | **Pass** | Build completed. Existing Vite `__dirname` and large-chunk warnings remain. |
| ENV-03 | Frontend data tests (`npm run test:frontend`) | **Pass** | 2 tests passed: empty Live responses clear collections, and later refreshes replace previous records. |
| ENV-04 | Backend health | **Pass** | `GET /api/health` returned HTTP 200. |
| ENV-05 | Vite proxy to API | **Pass** | Frontend loaded the same six resources returned by `GET /api/resources`. |
| ENV-06 | Unauthenticated protected API access | **Pass** | `GET /api/auth/profile` and `GET /api/borrowing-requests` both returned HTTP 401. |

## 2. Public reads and data mode

| ID | Check | Result | Retest evidence |
| --- | --- | --- | --- |
| READ-01 | Signed-out visitor opens Marketplace | **Pass** | Marketplace displayed six resource cards without a sign-in gate. |
| READ-02 | Public club directory | **Pass** | Three clubs loaded; all three displayed names were unique (two active, one inactive). |
| READ-03 | Resource search and empty state | **Pass** | “Projector” returned one result; a non-matching query displayed “No matching resources found.” |
| READ-04 | Public resource detail | **Pass** | Projector detail loaded with owner, availability, condition, and location. A fully borrowed resource did not offer a borrow action. |
| READ-05 | Visible test/duplicate catalogue records | **Partial** | No `TEST_BORROWING`-named resources appeared in the six public results, and club names were unique. Hidden or archived Firestore documents were not audited. |
| MODE-01 | Demo uses local fixtures and clear labeling | **Pass** | Demo banner appeared with sample resources; no Live records were written. |
| MODE-02 | Demo selection persists across reload | **Pass** | Demo mode and its banner remained after reload in an isolated browser origin. |
| MODE-03 | Return from Demo to Live | **Pass** | Live mode returned to the home page and removed the Demo banner. |

## 3. Signed-in workspace and metrics

| ID | Check | Result | Retest evidence |
| --- | --- | --- | --- |
| CLUB-01 | My Club resolves the signed-in club | **Partial** | The existing restored `club-pekom` session opened My Club and showed the expected club inventory. A fresh credential sign-in was not performed. |
| CLUB-02 | Incoming request counterparties resolve | **Partial** | Code fix and frontend regression tests now cover canonical and legacy requester-ID fields; unknown references display their stored identifier instead of `undefined`. Authenticated staging UI retest and an audit of orphaned Firestore references remain pending. See BUG-013. |
| DATA-01 | Live sustainability metrics agree with the API | **Pass** | Regression retest: API and Sustainability page both showed 2 cycles, 12 reused units, RM 900 estimated expenditure, and 19 kg for the current data. Weight counts all verified reusable units. See BUG-002. |
| DATA-02 | Full Firestore data quality | **Partial** | Public endpoints returned 3 clubs and 6 resources without visible test-prefixed resources. A full collection/archived-document audit was not run. |

## 4. Borrow form and workflow

| ID | Check | Result | Retest evidence |
| --- | --- | --- | --- |
| FORM-01 | Empty borrow-form submission gives validation feedback | **Pass** | Local Demo retest: submission scrolled to and focused the first invalid control (Club event); the form-level alert was visible in the viewport. No request was submitted. See BUG-008. |
| FLOW-01 | Create a borrowing request and verify it persists after refresh | **Blocked** | This writes to Firestore; no disposable Firebase project was confirmed. |
| FLOW-02 | Approve/reject/cancel requests and check inventory changes | **Blocked** | Requires authenticated write tests against disposable data. |
| FLOW-03 | Mark borrowed, report return, verify reusable/damaged/missing counts | **Blocked** | Requires authenticated lifecycle writes and post-write Firestore checks. |
| FLOW-04 | Concurrent approvals, failure rollback, and stock invariant | **Blocked** | Requires controlled test records and concurrent Firestore transactions. |
| FLOW-05 | Resource CRUD and event creation | **Blocked** | These acceptance actions write to Firestore; not run in this retest. |

## 5. Authentication, responsive design, and deployment

| ID | Check | Result | Retest evidence |
| --- | --- | --- | --- |
| OTHER-01 | Fresh login, invalid password, and disabled-account flows | **Not run** | The retest used an existing restored session; no QA credentials were supplied. |
| OTHER-02 | Role-restricted authenticated API returns 403 | **Not run** | Only unauthenticated 401 behavior was rechecked. |
| OTHER-03 | Mobile viewport and layout | **Not run** | No mobile viewport review was performed. |
| OTHER-04 | Hosted frontend and deployed API end-to-end | **Not run** | This retest used the local workspace; no production write or deployment check was performed. |
| OTHER-05 | Missing Firebase Web API key runtime behavior | **Not run** | The configured key was not removed for this test. |

## Remaining acceptance gates

1. Retest incoming-request names with an authenticated staging account and audit/repair any stored club references that do not match a current club ID or acronym.
2. Confirm a disposable Firebase project, then run authenticated lifecycle, inventory, rollback, and concurrency tests.
3. Re-run fresh login/role checks and mobile layout review.
4. Run actual participant UAT on the updated build and record evidence/sign-off.

Defect details and implementation status are tracked in [`BUGS.md`](BUGS.md). These results supersede the November 2026 checklist results; older screenshots remain historical evidence only.
