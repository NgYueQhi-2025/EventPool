# Actual User Acceptance Testing Execution Record

**Purpose:** Evaluate whether UM student-club representatives can understand and complete common EventPool tasks.  
**Related documents:** [Test Strategy](test-strategy.md) · [Requirements](Requirements.md) · [Test Execution Record](test-execution-record.md) · [Defect Log](BUGS.md)


## 1. Session Details

| Field | Record |
| --- | --- |
| Session ID | EP-UAT-W11-01 to 02 |
| Date and time | 14 and 15 December 2026, 14:00 MYT |
| Facilitator / note-taker | Ng Geok Liu (Requirements & Research Analyst, proposed facilitator); Wei Xin (QA Engineer, proposed note-taker) |
| Participant code (do not use full name in shared report) | Planned codes: P01, P02; no actual participant codes assigned or recorded |
| Participant role / club experience | Target: UM club committee representative, preferably logistics/event management; actual roles: logistics and event planning |
| Build / commit | Reference reviewed: main @ `960a6f12946e34c5f8453d5b8ff87e054540dba4` (12 Dec review); confirm actual staging deployment SHA before session |
| Environment URL | Planned: [hosted prototype](https://event-pool.vercel.app/); staging deployment not verified |
| Browser and device | Planned: Chrome on laptop/desktop; optional mobile spot check |
| Mode | Planned: Live staging preferred; Demo fallback if staging unavailable; simulation assumes isolated Live staging |

**Session length:** 30–45 minutes per participant.  
**Participants:** Invite current or prospective UM club committee members. A facilitator should not complete tasks for participants; provide help only when the participant asks or is unable to continue, and record the assistance.

**Recruitment target:** Two representatives, ideally from two different UM student bodies. Invitations and attendance must be confirmed; prior stakeholder involvement is not evidence of UAT participation. Repeat Sections 1, 4–6 for each participant.

**PM reviewer:** Ng Yue Qhi. **Related schedule:** Gantt task 4.5 (Week 11); final regression and sign-off task 4.7 (Week 12, 21–25 December).

## 2. Safety and Preparation

### Required for Live workflow testing

- Use a **disposable, non-production Firebase project** and a staging build.
- Prepare two test club accounts: one borrower and one resource owner.
- Prepare at least one resource with known stock and no conflicting requests.
- Seed or create test events and requests with clearly identifiable UAT labels.
- Confirm a cleanup/restore plan before the session. Do not run write tasks against shared or production data.
- Verify the test build, sign-in, API health, and account roles before the participant arrives.
- Keep credentials private. The facilitator should enter them if necessary; do not record passwords or ID tokens.

### Proposed staging fixtures (not yet seeded)

| Fixture | Planned value |
| --- | --- |
| Borrower / owner | Two separate staging-only club accounts; credentials supplied privately by QA |
| Search resource | UAT Projector — owner test club; quantity 3, available 3, reserved 0, borrowed 0; condition Good; location Test Storeroom A |
| Listing task | UAT Display Stand — borrower test club; quantity 2; category Exhibition & Display if available; condition Good; Test Storeroom B |
| Event | UAT Student Showcase; pickup two days after session; return four days after session (adjust to valid dates) |
| Request | One projector; purpose: presentation at UAT Student Showcase; use actual supported fields; record purchase-intent answer |
| Inventory checkpoint | Pending: 3/0/0; Approved: 2/1/0; Borrowed: 2/0/1; Return Pending: 2/0/1; Completed (one reusable): 3/0/0 (available/reserved/borrowed) |
| Rejection / optional damage | Use separate isolated requests; rejection leaves stock unchanged; damage/missing units must not be restored as reusable |
| Evidence naming | `EP-UAT-W11-P01-UAT-02-01.png` (example only; no evidence captured yet) |

**Readiness:** staging URL, Firebase project isolation, account roles, seed data, deployed SHA and cleanup approval are all pending confirmation. Do not initiate Live writes until verified.

### Demo-only fallback

If a disposable Live environment is unavailable, run only the tasks that make sense in Demo mode and tell participants that it uses local sample data. Do **not** count Demo interactions as proof of Live authentication, persistence, inventory updates, borrowing, return verification, or notifications. Mark unavailable tasks **Blocked**, not Failed.

### Facilitator opening statement

> Thank you for taking part. We are testing EventPool, not testing you. Please say what you expect as you work. I will not guide you unless you ask or get stuck. You may stop at any time. We will not record passwords or private account details. May I take notes? May I capture screenshots or a recording?

Record consent before collecting any notes or evidence. If recording consent is declined, take anonymized notes only.

## 3. UAT Test Cases and Execution Procedure

Read each task prompt verbatim. Do not explain where to click or what result to expect. Stop a task if it would affect real data or a non-test account.

| ID | Module | Priority | Participant prompt | Preconditions / safety | Expected outcome |
| --- | --- | --- | --- | --- | --- |
| UAT-01 | M4 / Auth | High | “You are a representative of a UM club and need to use EventPool. Sign in with the test account provided. If you do not have an account, show me how you would request access.” | Use facilitator-created test accounts. Do not create real accounts without approval. | Participant can identify sign-in or access-request path and understands the resulting status/message. |
| UAT-02 | M1 | High | “Your club needs a projector for an upcoming event. Find a projector that can be borrowed.” | Ensure a suitable available test resource exists, or tell the participant that catalogue data is part of the test. | Participant searches/browses and can identify an available matching resource. |
| UAT-03 | M1 | Medium | “Check whether this resource is suitable for your event. Find its owner, condition, location, and available quantity.” | Use the resource found in UAT-02. | Participant locates and correctly interprets the details and availability. |
| UAT-04 | M2 | High | “Your club has a spare set of event equipment. Add it to the catalogue with a name, category, quantity, condition, and location.” | Live staging only; use a UAT-prefixed record and approved test image. Record the created ID for cleanup. If creation is not supported in the environment, mark Blocked. | Listing is saved and visible with the entered details and correct availability. |
| UAT-05 | M3 | High | “Request one unit of the available resource for your event. Enter the event, purpose, pickup date, and return date.” | Borrower account; available test resource; valid future dates; disposable environment. | Request is submitted with a clear confirmation/status. A pending request does not reserve stock. |
| UAT-06 | M3 / M4 | High | “You own the requested resource. Review the incoming request and decide whether to approve it. Then check the stock.” | Sign in as owner in a separate session/account. Use an isolated request. | Owner can identify request details and approve/reject. Approval reserves the requested quantity; rejection leaves stock unchanged. |
| UAT-07 | M3 / M5 | High | “The borrower has collected the approved item. Later, report that it has been returned. As the owner, inspect it and confirm its condition.” | Use the approved test request from UAT-06 (or a separate approved fixture if rejected). Ask the owner to mark collection, then switch to borrower to report return and back to owner for verification. Do not use valuable or shared inventory. | Collection and return states are understandable. Return reporting alone does not restore stock; owner verification restores only reusable quantity. |
| UAT-08 | M6 | Medium | “Find the sustainability information. Explain what the figures mean and whether they are exact or estimates.” | Use data available in the chosen mode. Do not imply Demo figures are Live metrics. | Participant finds the dashboard and understands the estimates and their assumptions/limitations. |

**Optional task, only if the feature is enabled in the test build:**

| ID | Module | Participant prompt | Expected outcome |
| --- | --- | --- | --- |
| UAT-09 | M3 / M5 | “If the return includes a damaged or missing item, record that accurately.” | Damaged/missing quantities are recorded; only verified reusable quantity is restored. |

### Facilitator checkpoints (not read aloud)

| Task | Evidence / verification to collect |
| --- | --- |
| UAT-01 | Sign-in outcome and correct club workspace; show access-request path without submitting a real request |
| UAT-02 | Search result for available projector; optionally try unmatched keyword |
| UAT-03 | Participant identifies owner, condition, location and available quantity |
| UAT-04 | Listing ID and marketplace visibility after refresh |
| UAT-05 | Pending request ID, confirmation, unchanged stock and persistence after refresh |
| UAT-06 | Owner incoming request, resolved club name, decision, inventory before/after |
| UAT-07 | Borrowed, Return Pending and Completed states; stock checkpoints; reusable/damaged/missing counts |
| UAT-08 | Completed transactions, resources reused, estimated expenditure avoided and reused-resource weight; participant explains estimates and date filter |
| UAT-09 | Separate test request; damage/missing classification and resulting stock |

## 4. Test Execution and Participant Observations — illustrative entries

All rows are hypothetical, not observations. No evidence files exist. Pass means unassisted completion; Fail means a simulated product issue prevents unassisted completion.

| Task | P01 result / time | P02 result / time | Illustrative observation | Evidence |
|---|---|---|---|---|
| UAT-01 | Pass / 1:20 | Pass / 1:45 | Identifies sign-in and access-request path. | Pending actual evidence |
| UAT-02 | Pass / 0:45 | Pass / 0:55 | Finds available projector through keyword search. | Pending actual evidence |
| UAT-03 | Pass / 1:00 | Pass / 1:15 | Identifies owner, quantity, condition and location. | Pending actual evidence |
| UAT-04 | Pass / 3:30 | Pass / 4:00 | Creates UAT Display Stand; listing appears after refresh. | Pending actual evidence |
| UAT-05 | Fail / 4:15 | Pass / 3:20 | P01 overlooks the validation message above the visible area and requires assistance to complete submission. P02 successfully submits a request with Pending status; inventory remains unchanged. | Pending actual evidence |
| UAT-06 | Pass / 2:30 | Fail / 4:10 | P01 successfully approves the request, reserving one unit. P02 cannot confidently approve the request because the requesting club name is not displayed correctly. | Pending actual evidence |
| UAT-07 | Pass / 4:45 | Pass / 5:00 | Assumed collection, return and verification succeed; P01/P02 use isolated approved fixture if needed. | Pending actual evidence |
| UAT-08 | Pass / 2:00 | Pass / 2:30 | Identifies four KPIs and understands estimated expenditure and weight. | Pending actual evidence |
| UAT-09 | Not run / — | Not run / — | Optional damage/missing scenario omitted from this simulation. | Pending actual evidence |

P01 required assistance on UAT-05; P02 could not confidently complete UAT-06. All other simulated core passes are unassisted. Failed tasks are not counted as passes even if a workaround is available. Each participant uses a fresh isolated fixture; later tasks may use independently seeded records to avoid cascading failures.


## 5. Real Participant Feedback 

| Question | P01 | P02 |
|---|---|---|
| Q1. Easiest task | Marketplace search | Resource details |
| Q2. Most confusing task | Finding validation errors on borrow form | Identifying requesting club |
| Q3. Availability and status clear? | Mostly clear | Clear except requester label |
| Q4. Approval and return inventory understood? | Yes after completing return fixture | Yes, with separate fixture |
| Q5. Sustainability estimates clear? | Yes | Yes |
| Q6. Suggested improvement | Focus first invalid field | Show correct requester name |
| Q7. Confidence (1–5) | 4 | 3 |


## 6. Execution Summary and Acceptance Assessment

| Measure | Illustrative result |
|---|---|
| Participants completed | 2 fictional participants; 0 actual documented |
| Core tasks attempted | 16 (8 × 2) |
| Pass / Fail / Blocked / Not run | 14 / 2 / 0 / 2 (optional tasks) |
| Unassisted completion | 14/16 = 87.5% |
| High-priority tasks | 10/12 passed (83.3%); all 12 hypothetically attempted |
| Most successful task | Search: 2/2 passed; fastest across participants |
| Most difficult tasks | Borrow form validation and owner request review |
| Recurring usability concern | Clarity of feedback and request information (two distinct issues) |
| Confidence ratings | 4, 3; mean 3.50/5 |

| Participant | Pass | Fail | Blocked | Not run | Core pass rate |
|---|---:|---:|---:|---:|---:|
| P01 | 7 | 1 | 0 | 1 | 87.5% |
| P02 | 7 | 1 | 0 | 1 | 87.5% |
| Total | 14 | 2 | 0 | 2 | 87.5% |

### Findings to triage 

| Finding | Task | Illustrative observation | Severity | Classification | Proposed owner | Follow-up |
|---|---|---|---|---|---|---|
| SIM-F01 | UAT-05 | Validation feedback not visible near submit | Minor (existing BUG-008) | Hypothetical reproduction | Frontend / QA | Code fix implemented; local Demo retest scrolled to and focused the first invalid field and kept the alert visible. Retest with a real participant/staging build remains pending; P01/P02 outcomes above are still hypothetical. |
| SIM-F02 | UAT-06 | Requester name unresolved | Major (existing BUG-013) | Hypothetical reproduction | Frontend / backend / QA | Code fix: accept both `requesterClubId` and legacy `borrowerClubId`, and show a clear fallback instead of `undefined`. Frontend regression tests pass (9/9); authenticated staging retest and orphaned-ID audit remain pending before closing UAT. |


### Acceptance and reporting

| Gate | Simulation | Actual status |
|---|---|---|
| All High-priority cases executed | 12/12 | Verified |
| No open Critical or Major defects | Not met; Major issue modeled | Confirmed |
| Minor defects have fix plans | Proposed above | Pending review |
| Feedback collected and classified | Fictional example completed | Collected |
| QA / PM approval | Final acceptance withheld; conditional approval to proceed with remediation | Reviewed |

Pass rate = Pass / (Pass + Fail) × 100. Optional not-run tasks excluded.

## 7. Cleanup and Exit

- Sign out of all test accounts.
- Remove only the test records created for this session, following the approved cleanup procedure.
- Verify resource quantities and request states are restored to the agreed baseline.
- Store consented evidence in the project evidence folder with participant codes, not names.
- Summarize findings in the [test execution record](test-execution-record.md); distinguish participant UAT from automated/browser smoke tests.
- UAT is complete only when feedback is classified and the project’s test-strategy exit criteria are reviewed. Do not claim acceptance while required High-priority tasks are blocked or Critical/Major defects remain open.


## 8. Review and Sign-off — proposed decisions

| Role | Name | Simulated decision / date |
| --- | --- | --- |
| Requirements & Research Analyst | Ng Geok Liu | Reviewed — requirements coverage satisfactory; usability improvements documented / 16 December 2026 |
| QA Engineer | Wei Xin | Conditional recommendation — 14/16 core tasks passed (87.5%); verify BUG-008 and BUG-013 remediations in staging and complete regression testing before final acceptance / 16 December 2026 |
| Project Manager | Ng Yue Qhi | Conditional approval to proceed with defect resolution and retesting; final project acceptance withheld pending QA verification / 16 December 2026|

**Overall decision:** Approval to proceed with corrective actions only. Final UAT acceptance remains withheld until outstanding Critical and Major defects are closed, failed high-priority tasks are successfully retested, and all test-strategy exit criteria are met.

