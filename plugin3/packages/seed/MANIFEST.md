# Seed manifest

> GENERATED — do not edit by hand. Regenerate with `pnpm --filter @keystone/seed manifest`.
> Source of truth: the `SCENARIOS` registry in [`src/index.ts`](src/index.ts).

Each scenario is a known fixture you can boot into: `KS_SEED=<name> pnpm dev` (default
`demo`), or import it in a test and run it against `bootTestBackend`'s services. **Holistic**
scenarios populate a whole caseload; **stage** scenarios park ONE student (Quinn Rivera) at a
single point in the IEP lifecycle — cumulative, so a stage includes every step before it — to
develop or test that point as the role whose turn it is.

## Holistic scenarios

| `KS_SEED` | Description |
| --- | --- |
| `demo` | The dev caseload across personas (6 students, one IEP each). |
| `complex` | Rich workflows to surface every render path (in-flight + off-path terminals). |
| `veteran` | A student ~3 years into special ed — initial eval, three annual ARDs, a triennial re-eval in flight. |

## IEP lifecycle stages

| `KS_SEED` | Stage | Whose turn | Surfaces |
| --- | --- | --- | --- |
| `stage:referral` | Referral received | Case manager | The new student dashboard — a case exists, nothing has started yet. |
| `stage:consent_pending` | Consent requested | Family | The evaluation-consent request, awaiting the parent's signature. |
| `stage:consent_granted` | Consent granted | Case manager | Consent is in hand; the evaluation can begin. |
| `stage:evaluation` | Evaluation in progress | Case manager | Assessments underway — the evaluation tracker. |
| `stage:eligibility_meeting` | Eligibility meeting | Case manager | The eligibility determination — the team is meeting on the report. |
| `stage:eligible` | Found eligible | Case manager | Eligibility is decided; the IEP can be drafted. |
| `stage:iep_drafting` | IEP drafting | Case manager | The IEP draft + the opening conversation (the Change tab). |
| `stage:ard_signatures` | ARD — collecting signatures | Family | The signing window — parent signed; case manager + LEA pending (the merge box). |
| `stage:active` | IEP active | Case manager | The signed, in-force IEP + the compliance timeline (annual-review clock). |
| `stage:amendment` | Amendment under review | Case manager | A mid-year amendment opened on the active IEP. |
| `stage:amendment_routed` | Amendment routed to a meeting | Case manager | The amendment meeting cycle — the in-force IEP is editable again; the redline marks every prior signature stale (the merge box reads 'cover an earlier version'). |
| `stage:amendment_signing` | Amendment — re-signing | Family | The re-sign window: every signature covers the pre-amendment version — stale rows + the re-sign affordance; completing it supersedes the first cycle live. |
