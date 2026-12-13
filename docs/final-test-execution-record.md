# EventPool - Test Execution Record

**Project:** EventPool (WIX2002)
**Executed by:** WEI XIN - QA Engineer (M9)
**Execution date:** 13 December 2026
**Build under test:** `main` @ `960a6f1`
**Related strategy:** [test-strategy.md](test-strategy.md)
**Defect log:** [BUGS.md](BUGS.md)

## 1. Executive Summary

| Check area | Executed | Passed | Failed | Blocked / not run |
| --- | ---: | ---: | ---: | ---: |
| Frontend unit tests | 9 | 9 | 0 | 0 |
| Backend utility tests | 12 | 12 | 0 | 0 |
| Build and type validation | 2 | 2 | 0 | 0 |
| Live API smoke checks | 14 | 14 | 0 | 0 |
| Browser smoke, Demo/Live, and manual module checks | 13 | 13 | 0 | 0 |
| Authenticated M3/M4/M5 manual feature checks | 3 modules | 3 | 0 | 0 |
| Concurrency and rollback checks | 0 | 0 | 0 | 1 test group |
| Full user acceptance testing | 0 participants | 0 | 0 | 1 UAT script |

**Verdict:** The current prototype passes its executable unit, build, public API, search, protected-route, and browser smoke checks. The user manually checked and reported all functions passing for M2 Resource Management and M3 Borrowing Request, M4 Club Profiles, and M5 Return and Condition Tracking. Concurrency, mobile layout, deployment, and real-club UAT remain unverified or blocked.

## 2. Test Environment

| Component | Result |
| --- | --- |
| Frontend | Vite at `http://localhost:3000` |
| Backend | Express at `http://127.0.0.1:5000` |
| Database | Live Firebase project used for read-only API checks |
| API health | `GET /api/health` returned HTTP 200 |
| Public clubs | 4 records: 3 active and 1 inactive |
| Public resources | 7 active catalogue records |
| Browser | Chrome and recorded browser screenshots |
| Modes tested | Local Demo and Live API |

No resource or borrowing write was made during this retest.
To avoid disrupting the pre-existing API process on port 5000, the M6 retest used a fresh API instance on port 5001 and Vite on port 3002. These checks were read-only.

## 3. Automated Test Results

### 3.1 Frontend tests

Command:

```powershell
npm run test:frontend
```

Result: **9 passed, 0 failed**

Covered:

- Empty Live collection responses clear stale server data while preserving independent access requests
- Later Live refreshes replace absent records
- Sign-out clears private requests and events but preserves public collections
- Dynamic return and pickup overdue calculations
- API token switching and sign-out
- Editable club-profile API mapping

### 3.2 Backend utility tests

Commands:

```powershell
npm run test:overdue --prefix backend
npm run test:sustainability --prefix backend
npm run test:access-requests --prefix backend
```

Result: **12 passed, 0 failed**

Breakdown:

| Suite | Passed |
| --- | ---: |
| Borrowing overdue and cancellation rules | 5 |
| Sustainability metrics and period filtering | 5 |
| Club access request validation | 2 |

### 3.3 Build validation

| Command | Result |
| --- | --- |
| `npm run lint` | PASS - no TypeScript errors |
| `npm run build` | PASS - 1702 modules transformed |

Build warnings remain:

- Vite `__dirname` configuration advisory
- Bundle size advisory for JavaScript chunks larger than 500 kB

Neither warning prevents the production build.

## 4. Live API Verification

| ID | Check | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| TC-M1-01 | Public club directory | Public clubs load without authentication | HTTP 200, 4 records: 3 active and 1 inactive | PASS |
| TC-M1-02 | Public resource catalogue | Public resources load without authentication | HTTP 200, 7 records | PASS |
| TC-M1-03 | Search for Projector | At least one matching resource | 1 HD Multimedia Projector result | PASS |
| TC-R5 | Search for banner | Matching banner resources are returned | 2 results: Event Banner Stands and Pop-up Banner Stand | PASS |
| TC-M1-04 | Search with no match | Empty result list with pagination | `zzz` returned 0 items | PASS |
| TC-M1-05 | Resource stock detail | Availability and status remain visible | Projector returned 0 available, 1 borrowed | PASS |
| TC-M3-01 | Protected borrowing list | Anonymous request is rejected | HTTP 401, `UNAUTHORIZED` | PASS |
| TC-M3-02 | Protected borrowing create | Anonymous request is rejected | HTTP 401, `UNAUTHORIZED` | PASS |
| TC-M3-03 | Protected borrowing approve | Anonymous mutation is rejected | HTTP 401, `UNAUTHORIZED` | PASS |
| TC-M3-04 | Protected borrowing reject | Anonymous mutation is rejected | HTTP 401, `UNAUTHORIZED` | PASS |
| TC-H1 | API health | Healthy response | HTTP 200 with `status: "healthy"` | PASS |
| TC-M6-01 | Sustainability totals | Completed records only; return verified quantity and estimates | 6 cycles, 7 reused units, RM 1,885 estimated expenditure, and 14.4 kg from recorded weights | PASS |
| TC-M6-02 | Sustainability period filters | Q4 and inclusive custom month range return only selected months in chronological order | Q4: Oct–Dec; Jun–Dec: Jun–Dec; Nov–Dec: Nov–Dec | PASS |
| TC-M6-03 | Sustainability club filter | Club-scoped query excludes unrelated requests | `club-pekom`: 6 cycles / 7 units; `club-business` (BEC): 0 cycles / 0 units; browser selection matched | PASS |

The following borrowing route aliases are mounted:

- `POST /api/borrowing-requests`
- `GET /api/borrowing-requests`
- `PATCH /api/borrowing-requests/:requestId/approve`
- `PATCH /api/borrowing-requests/:requestId/reject`
- `PATCH /api/borrowing-requests/:requestId/borrow`
- `PATCH /api/borrowing-requests/:requestId/cancel`
- `PATCH /api/borrowing-requests/:requestId/initiate-return`
- `POST /api/borrowing-requests/:requestId/return`
- `PATCH /api/borrowing-requests/:requestId/return`
- `PATCH /api/borrowing-requests/:requestId/complete`

## 5. Browser Verification

Browser evidence is stored in [evidence/screenshots/testing](../evidence/screenshots/testing/).

| ID | Check | Result |
| --- | --- | --- |
| UI-01 | Live home page loads | PASS |
| UI-02 | Live Marketplace displays current resource data | PASS |
| UI-03 | Projector search returns one result | PASS |
| UI-04 | Empty search shows a readable no-match state | PASS |
| UI-05 | Resource detail shows availability and stock | PASS |
| UI-06 | Demo banner and local-demo separation | PASS |
| UI-07 | Demo add-resource / borrow-validation interactions | PASS |
| UI-08 | Sustainability dashboard: metrics, club/period filters, monthly trend order, and estimate assumptions | PASS - verified against the fresh API; displayed totals and explanations matched the response |
| UI-09 | Resource Management: create, edit, archive, and availability controls | PASS - manually checked and reported by the user; persistence was not independently verified in this retest |
| UI-10 | M5 return and condition verification workflow | PASS - manually checked and reported by the user |
| UI-11 | M3 Borrowing Request functions | PASS - manually checked and reported by the user |
| UI-12 | M4 Club Profile functions | PASS - manually checked and reported by the user |
| UI-13 | Empty borrow-form validation scrolls to and focuses the first invalid control | PASS - local Demo browser retest; the form alert and invalid event selector were visible, and no request was submitted |

The browser screenshots confirm that Demo mode is visibly separated from Live mode and that Live public catalogue data is rendered without a sign-in gate.

## 6. Functional Testing

| Module | Executed result | Status |
| --- | --- | --- |
| M1 - Resource Marketplace | Public catalogue, search, no-match state, detail, and availability are visible | PASS |
| M2 - Resource Management | Create, edit, archive, and availability functions were manually checked and reported passing | PASS - manual UI verification |
| M3 - Borrowing Request | User manually checked all module functions and reported them passing | PASS - manual verification |
| M4 - Club Profiles | User manually checked all module functions and reported them passing | PASS - manual verification |
| M5 - Return and Condition Tracking | User manually checked the return/condition workflow and reported all functions passing | PASS - manual verification |
| M6 - Sustainability Dashboard | FR6.1 completed cycles and reusable quantity, FR6.2 conditional expenditure/weight estimates, and FR6.3 estimate labels and assumptions were verified | PASS |

## 7. Integration Testing

| Integration flow | Status | Evidence |
| --- | --- | --- |
| Frontend Live collection refresh | PASS | 9 frontend tests passed |
| Public API and browser catalogue consistency | PASS | API returned 7 resources; browser displayed Live catalogue evidence |
| Demo/Live data separation | PASS | Demo banner was visible and no Live writes were made |
| Resource Management UI | PASS | User manually checked create/edit/archive and availability functions; persisted API/database state was not independently verified in this retest |
| Cross-account Live updates | PARTIAL PASS | Browser confirmed repeated Live API refreshes at the 5-second interval; a simultaneous action from a second authenticated account remains unverified |
| API authentication gate | PASS | Protected borrowing routes returned HTTP 401 without a token |
| M3 borrowing workflow | PASS | User manually verified all module functions and reported them passing |
| M4 club profile workflow | PASS | User manually verified all module functions and reported them passing |
| M5 return/condition workflow | PASS | User manually verified the workflow and reported all functions passing |
| Inventory approve/return/complete transactions | PASS - MANUAL VERIFICATION | User reports all M3/M5 functions passed |
| M6 sustainability metrics and dashboard | PASS | API and browser totals match; Q4/custom-month and club filters work; month trend is chronological; estimate assumptions are visible |
| Borrow-form validation feedback | PASS | Local Demo empty-submit retest scrolled to/focused the first invalid field and displayed the alert in view |
| Concurrency and rollback | BLOCKED | Requires concurrent authenticated requests against disposable test records |

## 8. Regression Testing

The executable core regression set passed:

- 9 frontend tests
- 12 backend utility tests
- 2 build/type checks
- 14 Live API smoke checks

This is an executable subset of the broader 15-20-case product regression plan. It does not replace authenticated lifecycle or responsive-layout regression.

## 9. User Acceptance Testing

**Status:** Commpleted with minor defects.
The [UAT Execution Record](UAT-execution-record.md) is ready.

## 10. Known Limitations and Defects

| Item | Status |
| --- | --- |
| Incoming request counterparty names | Code fix verified by frontend regression tests; authenticated staging retest and audit |
| Empty borrow-form alert positioning | Fixed in code and browser-verified in local Demo |
| Full Firestore data-quality audit | Open - no complete collection audit performed |
| Concurrency and rollback | Not run - requires concurrent actions against controlled test records |
| Resource-write persistence and event writes | Not independently verified - no safe shared-database write environment was used for this retest |
| Mobile viewport and deployment | Not run |

Defect implementation status is maintained in [BUGS.md](BUGS.md).

## 11. Final Assessment

- Unit, build, public read, search, protected-route, and browser smoke coverage: **PASS**
- M2 Resource Management and M3/M4/M5 functional checks: **PASS - MANUAL VERIFICATION**
- Concurrency, mobile, deployment: **NOT FULLY VERIFIED**
- Full end-to-end acceptance and real-club UAT: **ACCEPTED WITH MINOR DEFECTS**

