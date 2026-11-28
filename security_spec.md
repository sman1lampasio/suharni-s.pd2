# Security Specification — Suha Project Firestore (`firestore.rules`)

## Data Invariants
1. Default-deny catch-all at `/databases/{database}/documents/{document=**}`.
2. Document IDs on single-document operations must match `^[a-zA-Z0-9_-]+$` and `<= 128` chars.
3. Teacher/Admin privileges are granted exclusively via verified bootstrap email (`hamdani.sma3@gmail.com` with `email_verified == true`) or `/admins/{request.auth.uid}` existence check—never from client claims.
4. PII (`users`, `results`) is strictly scoped to the owning authenticated user (`uid == request.auth.uid`) or verified teacher admin.
5. Curriculum writes (`subjects`, `classes`, `materials`, `quizzes`) are restricted to verified teacher admins, validate required/allowed keys (`hasAll` + `hasOnly`), enforce string lengths and enum bounds, and lock immutable fields (`id`, `ownerUid`, `createdAt`) on update.
6. `allow list` rules explicitly evaluate `resource.data` rather than relying on client-side query filters.

## Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read on `/users/{userId}` -> DENIED.
2. Unauthenticated list on `/results` -> DENIED.
3. Student attempting to create `/users/{uid}` with `role: "teacher"` -> DENIED.
4. Student attempting to update own `/users/{uid}` changing `role` or `uid` -> DENIED.
5. Unverified email (`email_verified: false`) attempting admin action with spoofed email -> DENIED.
6. Shadow field injection (`{ ..., isAdmin: true }`) on `/materials/{id}` create -> DENIED (`keys().hasOnly(...)`).
7. Oversized `title` (> 200 chars) or `htmlContent` (> 350,000 chars) on `/materials/{id}` -> DENIED.
8. Invalid `type` enum (`type: "exe"`) on `/materials/{id}` -> DENIED.
9. Path ID poisoning (`/materials/bad..id$`) -> DENIED (`isValidId`).
10. Non-admin modifying `/subjects/{id}` or `/classes/{id}` -> DENIED.
11. Student reading another student's `/results/{otherId}` -> DENIED.
12. Student attempting to tamper with `/results/{id}` score via `update` -> DENIED.
