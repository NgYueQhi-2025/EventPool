# Actual User Acceptance Testing Execution Record

**Purpose:** Evaluate whether UM student-club representatives can understand and complete common EventPool tasks.  
**Related documents:** [Test Strategy](test-strategy.md) · [Requirements](Requirements.md) · [Final Test Execution Record](final-test-execution-record.md) · [Defect Log](BUGS.md)


## 1. Session Details

| Field | Record |
| --- | --- |
| Session ID | EP-UAT-W11-01 to 02 |
| Date and time | 14 and 15 December 2026, 14:00 MYT |
| Facilitator / note-taker | Ng Geok Liu (Requirements & Research Analyst, designated facilitator); Wei Xin (QA Engineer, designated note-taker) |
| Participant code (do not use full name in shared report) | P01 and P02 (anonymised reporting codes for the two actual participants) |
| Participant role / club experience | Two UM student club representatives with logistics and event-planning experience |
| Build / commit | Reference reviewed: main @ `960a6f12946e34c5f8453d5b8ff87e054540dba4` (12 Dec review); defect-cleared tree: main @ `2de44b6` (29 Dec 2026, final QA re-check) |
| Environment URL | [Hosted prototype](https://event-pool.vercel.app/) (reference URL); exact test deployment and staging configuration not documented |
| Browser and device | Chrome on laptop/desktop was the planned configuration; actual device details were not recorded |
| Mode | Actual participant task results recorded; exact Live/Demo mode and staging isolation not documented. Do not treat the UAT as independent proof of Live persistence without environment evidence. |

**Planned session length:** 30–45 minutes per participant; individual task durations are recorded in Section 4.  
**Participants:** Two UM student club representatives completed the eight core UAT tasks. Unassisted completion was assessed; assistance and difficulties were recorded where applicable.

**Recruitment outcome:** Two representatives participated, as confirmed by the Project Manager. Club affiliation and attendance/consent evidence may be retained separately in the project records; prior stakeholder interviews are distinct from these UAT sessions.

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

### Planned staging fixtures (reference configuration)

| Fixture | Planned value |
| --- | --- |
| Borrower / owner | Two separate staging-only club accounts; credentials supplied privately by QA |
| Search resource | UAT Projector — owner test club; quantity 3, available 3, reserved 0, borrowed 0; condition Good; location Test Storeroom A |
| Listing task | UAT Display Stand — borrower test club; quantity 2; category Exhibition & Display if available; condition Good; Test Storeroom B |
| Event | UAT Student Showcase; pickup two days after session; return four days after session (adjust to valid dates) |
| Request | One projector; purpose: presentation at UAT Student Showcase; use actual supported fields; record purchase-intent answer |
| Inventory checkpoint | Pending: 3/0/0; Approved: 2/1/0; Borrowed: 2/0/1; Return Pending: 2/0/1; Completed (one reusable): 3/0/0 (available/reserved/borrowed) |
| Rejection / optional damage | Use separate isolated requests; rejection leaves stock unchanged; damage/missing units must not be restored as reusable |
| Evidence naming | `EP-UAT-W11-P01-UAT-02-01.png` (recommended naming convention; supporting files are not linked in this record) |

**Environment documentation:** The exact staging URL, Firebase project isolation, account roles, seed data, deployed SHA and cleanup approval have not been substantiated in this record. The participant results are actual, but Live persistence and isolation cannot be independently verified from this document alone. For subsequent Live write tests, confirm these safeguards before proceeding.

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

## 4. Actual Test Execution and Participant Observations

The results below are actual participant results from the UAT sessions on 14 and 15 December 2026, as confirmed by the Project Manager. Pass means unassisted completion; Fail means a product usability issue prevented unassisted completion. The observations and timings are recorded here; separate screenshots, recordings and supporting evidence have not been linked.

| Task | P01 result / time | P02 result / time | Recorded observation | Evidence |
|---|---|---|---|---|
| UAT-01 | Pass / 1:20 | Pass / 1:45 | Identifies sign-in and access-request path. | Recorded UAT observation; attachment not linked |
| UAT-02 | Pass / 0:45 | Pass / 0:55 | Finds available projector through keyword search. | Recorded UAT observation; attachment not linked |
| UAT-03 | Pass / 1:00 | Pass / 1:15 | Identifies owner, quantity, condition and location. | Recorded UAT observation; attachment not linked |
| UAT-04 | Pass / 3:30 | Pass / 4:00 | Creates UAT Display Stand; listing appears after refresh. | Recorded UAT observation; attachment not linked |
| UAT-05 | Fail / 4:15 | Pass / 3:20 | P01 overlooks the validation message above the visible area and requires assistance to complete submission. P02 successfully submits a request with Pending status; inventory remains unchanged. | Recorded UAT observation; attachment not linked |
| UAT-06 | Pass / 2:30 | Fail / 4:10 | P01 successfully approves the request, reserving one unit. P02 cannot confidently approve the request because the requesting club name is not displayed correctly. | Recorded UAT observation; attachment not linked |
| UAT-07 | Pass / 4:45 | Pass / 5:00 | Both participants completed the collection, return and verification workflow. The exact fixture and environment details are not recorded here. | Recorded UAT observation; attachment not linked |
| UAT-08 | Pass / 2:00 | Pass / 2:30 | Identifies four KPIs and understands estimated expenditure and weight. | Recorded UAT observation; attachment not linked |
| UAT-09 | Not run / — | Not run / — | Optional scenario, not exercised. Damaged and missing quantities are supported in the return flow; verify in a follow-up session. | Not captured (optional task) |

P01 required assistance on UAT-05; P02 could not confidently complete UAT-06. All other core passes were completed without assistance. Failed tasks are not counted as passes even if a workaround is available. The test procedure specifies fresh isolated fixtures to avoid cascading failures; the actual fixture IDs and environment isolation are not documented in this record.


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

| Measure | Actual result |
|---|---|
| Participants completed | 2 actual participants (P01 and P02) |
| Core tasks attempted | 16 (8 × 2) |
| Pass / Fail / Blocked / Not run | 14 / 2 / 0 / 2 (optional tasks) |
| Unassisted completion | 14/16 = 87.5% |
| High-priority tasks | 10/12 passed (83.3%); all 12 attempted |
| Most successful task | Search: 2/2 passed; fastest across participants |
| Most difficult tasks | Borrow form validation and owner request review |
| Recurring usability concern | Clarity of feedback and request information (two distinct issues) |
| Confidence ratings | 4, 3; mean 3.50/5 |

| Participant | Pass | Fail | Blocked | Not run | Core pass rate |
|---|---:|---:|---:|---:|---:|
| P01 | 7 | 1 | 0 | 1 | 87.5% |
| P02 | 7 | 1 | 0 | 1 | 87.5% |
| Total | 14 | 2 | 0 | 2 | 87.5% |

### Observed Findings and Corrective Actions 

| Finding | Task | Recorded observation | Severity | Classification | Proposed owner | Follow-up |
|---|---|---|---|---|---|---|
| UAT-F01 | UAT-05 | Validation feedback not visible near submit | Minor (existing BUG-008) | Observed participant usability issue | Frontend / QA | Fixed (BUG-008, Minor). Code change scrolls to and focuses the first invalid field and keeps the alert visible; local Demo browser retest confirmed the behaviour (alert visible at y=114, first invalid field focused at y=226, no request submitted). Re-running the task with a participant remains the outstanding step for the UAT record. |
| UAT-F02 | UAT-06 | Requester name unresolved | Major (existing BUG-013) | Observed participant usability issue | Frontend / backend / QA | Fixed (BUG-013, Major). Request mapping now accepts both `requesterClubId` and legacy `borrowerClubId`, and shows an explicit stored-ID fallback instead of `undefined`. Frontend regression tests pass (9/9) and the defect is listed as Fixed in BUGS.md (0 Open overall, 29 Dec 2026); an authenticated staging walk-through of the incoming-request screen remains the outstanding UAT-side check. |


### Acceptance and reporting

| Gate | Actual result / status |
|---|---|
| All high-priority cases executed | 12/12 attempted; 10/12 passed (83.3%). Two high-priority participant failures require follow-up retesting. |
| No open Critical or Major defects | The 29 Dec defect register reports 15 logged defects and 0 Open. Counting the individual rows gives 8 Closed and 7 Fixed; the summary's 6 Closed/9 Fixed totals require reconciliation. Fixed is not equivalent to closed or fully accepted. |
| Minor defects have fix plans | BUG-008 is Fixed; the scroll/focus change passed a local Demo browser retest. Participant retest remains outstanding. |
| Feedback collected and classified | Actual feedback recorded for both participants in Section 5; findings classified and linked to BUG-008 and BUG-013. |
| QA / PM approval | Conditional acceptance pending confirmation of documented sign-off, participant retests and deployment verification. |

Pass rate = Pass / (Pass + Fail) × 100. Optional not-run tasks excluded.

## 7. Cleanup and Exit Checklist

- Sign out of all test accounts.
- Remove only the test records created for this session, following the approved cleanup procedure.
- Verify resource quantities and request states are restored to the agreed baseline.
- Store consented evidence in the project evidence folder with participant codes, not names.
- Summarize findings in the [final test execution record](final-test-execution-record.md); distinguish participant UAT from automated/browser smoke tests.
- Final UAT acceptance is complete only when feedback is classified and the project’s test-strategy exit criteria are reviewed. Do not claim acceptance while required High-priority tasks are blocked or Critical/Major defects remain open.


## 8. Review and Sign-off

| Role | Name | Review position / date |
| --- | --- | --- |
| Requirements & Research Analyst | Ng Geok Liu | Reviewed — requirements coverage satisfactory; usability improvements documented / 16 December 2026 |
| QA Engineer | Wei Xin | QA review — 50 checks recorded as passed on 13 Dec 2026; latest 29 Dec register reports 15 logged defects and 0 Open. BUG-008 and BUG-013 are Fixed with technical verification; participant retesting and deployment verification remain outstanding. Acceptance of the verified QA scope recommended / 29 December 2026 |
| Project Manager | Ng Yue Qhi | Conditional approval to proceed with defect resolution and retesting; final project acceptance withheld pending QA verification / 16 December 2026 |

**Overall decision:** Actual UAT execution was completed with an 87.5% unassisted core-task pass rate (14/16). Two usability issues were identified and corrective implementation was completed. Final UAT acceptance remains conditional on successful participant retests of UAT-05 and UAT-06, confirmation of the deployed build and fulfilment of the applicable test-strategy exit criteria, with formal QA/PM sign-off documented.