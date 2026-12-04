# Security Specification (마음온 배움터)

## 1. Data Invariants
- Application operates **without user login** per explicit educational classroom requirement (`로그인 기능 없음`), supporting cross-device sync between student tablets and teacher PCs.
- Because authentication is intentionally absent, security focuses on strict **schema integrity, field allowlists, volumetric bounds, path-ID hardening, immutable core fields, and action-scoped updates**:
  1. Every `/submissions/{submissionId}` document must have an ID matching `^[a-zA-Z0-9_\-]+$` (1–128 chars) and `incoming().id == submissionId`.
  2. Document creation requires exact key allowlisting (`hasAll` + `hasOnly`), valid enums (`role`, `initialChoiceCategory`, `finalChoiceCategory`, `autoRubric` levels), numeric bounds (`0..100` for `messageScore`, `heartTempBefore`, `heartTempAfter`), bounded array sizes (`choiceHistory <= 20`, `feltEmotions <= 10`, `selectedValues <= 10`), and bounded string lengths matching `firebase-blueprint.json`.
  3. On creation, `evaluatedByTeacher` must be `false`.
  4. On update (teacher evaluation), immutable student fields (`id`, `student`, `scenarioId`, `createdAt`, `initialChoiceCategory`, `finalChoiceCategory`, `reflectionText`, `rewrittenKindText`, `autoRubric`) cannot be altered; only `['teacherRubric', 'teacherFeedback', 'evaluatedByTeacher']` may change via `affectedKeys().hasOnly(...)`, and `isValidSubmissionUpdate()` must pass.
  5. No shadow/ghost fields are allowed on create or update.
  6. Every `/roster/{rosterId}` document must have an ID matching `^[a-zA-Z0-9_\-]+$` (1–128 chars), `incoming().id == rosterId`, exact keys `['id', 'grade', 'classRoom', 'studentNumber', 'name', 'createdAt']`, immutable `id` and `createdAt` on update, and `affectedKeys().hasOnly(['grade', 'classRoom', 'studentNumber', 'name'])`.
  7. Collection `list` queries on `/submissions` and `/roster` must enforce a strict query limit (`request.query.limit != null && request.query.limit <= 500`) to prevent unbounded full-collection reads while ensuring static Firestore rule compatibility.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Path ID Poisoning**: Creating `/submissions/invalid..slash$id` or >128 chars -> denied by `isValidId(submissionId)`.
2. **Mismatched Document ID**: Creating `/submissions/sub-1` with `id: "sub-2"` -> denied by `incoming().id == submissionId`.
3. **Shadow/Ghost Field Injection**: Adding `isAdmin: true` or `hacked: 1` on create -> denied by `keys().hasOnly(...)`.
4. **Missing Required Field**: Omitting `reflectionText` or `student` -> denied by `keys().hasAll(...)`.
5. **Pre-evaluated Spoofing on Create**: Creating with `evaluatedByTeacher: true` -> denied by `incoming().evaluatedByTeacher == false`.
6. **Denial-of-Wallet String Bomb**: Sending a 50KB string in `reflectionText` or `student.name` -> denied by `.size() <= maxLength`.
7. **Unbounded Array Bomb**: Sending 500 items in `choiceHistory` or `feltEmotions` -> denied by `.size() <= 20` / `<= 10`.
8. **Invalid Enum Injection**: Setting `role: "admin"` or `autoRubric.moralAction: "SSS"` -> denied by `in [...]` enum checks.
9. **Score Manipulation Out of Range**: Setting `messageScore: 9999` or `heartTempAfter: -50` -> denied by `>= 0 && <= 100`.
10. **Student Record Tampering on Update**: Modifying `student.name`, `reflectionText`, or `createdAt` during an update -> denied by `affectedKeys().hasOnly(['teacherRubric', 'teacherFeedback', 'evaluatedByTeacher'])` and immutability checks.
11. **Shadow Update Injection**: Updating `teacherFeedback` together with an extra field `extraFlag: true` -> denied by `hasOnly` and `isValidSubmissionUpdate`.
12. **Teacher Feedback Type Poisoning**: Updating `teacherFeedback: 12345` or >1500 chars -> denied by `isValidSubmissionUpdate`.
13. **Roster Field Tampering**: Creating or updating `/roster/{rosterId}` with extra shadow keys, missing `name`/`classRoom`, or mutating `id`/`createdAt` -> denied by `isValidRosterStudent(incoming())` and `affectedKeys().hasOnly(...)`.
