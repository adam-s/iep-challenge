---
id: stage-progress
title: StageProgress
sidebar_position: 6
---

# StageProgress

Salesforce-style horizontal workflow chevrons. Each stage has one of
three statuses: `complete` (✓), `active` (●), `upcoming` (○).

Used on `DetailWorkspace` to expose where a record sits in a multi-
step workflow. For the IEP cycle: Referral → Eval consent →
Evaluation → Eligibility → Drafting IEP → IEP meeting →
Implementation → Active IEP → Annual review.

Optional `cta` slot on the right for a "Mark stage complete" action.

```tsx
<StageProgress
  stages={[
    { id: "referral", label: "Referral", status: "complete" },
    { id: "consent", label: "Eval consent", status: "complete" },
    { id: "drafting", label: "Drafting IEP", status: "active" },
    { id: "meeting", label: "IEP meeting", status: "upcoming" },
  ]}
  cta={<Button variant="subtle" size="sm">Mark stage complete</Button>}
/>
```

Story: `Primitives/StageProgress` (FullIepCycle / FirstStage / Complete).
