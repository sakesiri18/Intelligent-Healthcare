# MediAdmin AI Security Specification

## 1. Data Invariants
1. **Verified Identity**: All reads/writes on protected clinical administration data require `request.auth != null` and `request.auth.token.email_verified == true`.
2. **RBAC Enforcement**: `isAdmin()` checks the trusted bootstrapped email (`sakesiri18@gmail.com` with `email_verified == true`) or existence of `/admins/{uid}`. `isStaff()` checks `/users/{uid}.data.role == 'staff'`. Users can NEVER self-assign `'staff'` or `'admin'` on profile creation or update.
3. **PII Isolation**: Patient records, insurance policies, billing invoices, and user email profiles are strictly readable only by the owning user (`ownerUid == request.auth.uid`), verified staff (`isStaff()`), or admins (`isAdmin()`). No blanket `isSignedIn()` reads on PII collections.
4. **Immutable Ownership & Timestamps**: `ownerUid` and `createdAt` cannot change on update. `createdAt == request.time` on create and `updatedAt == request.time` on update.
5. **Strict Schema & Bounds**: Every write validates required/allowed keys (`hasAll` + `hasOnly`), field types, string `.size()`, numeric ranges, and valid ID regex `^[a-zA-Z0-9_\-]+$`.
6. **Terminal State Locking**: Once an appointment is `'completed'` or `'cancelled'`, only an admin can mutate it.
7. **Server-Side AI Key**: `GEMINI_API_KEY` stays strictly in `server.ts` (`process.env.GEMINI_API_KEY`), never exposed to the browser bundle.

## 2. Adversarial Test Matrix ("Dirty Dozen")
1. Unauthenticated read on `/patients/{id}` -> DENIED
2. Unverified admin email spoof (`email: 'sakesiri18@gmail.com', email_verified: false`) -> DENIED
3. Self-assigned admin role on `/users/{uid}` create (`role: 'admin'`) -> DENIED
4. Privilege escalation updating own `/users/{uid}` role from `'patient'` to `'staff'` -> DENIED
5. Cross-user PII read on `/patients/{otherPatientId}` by standard user -> DENIED
6. Cross-user list query on `/patients` without `ownerUid == auth.uid` by standard user -> DENIED
7. Shadow field injection (`extraAdminFlag: true`) on `/appointments/{id}` create -> DENIED
8. Spoofed `ownerUid` on `/insuranceRecords/{id}` create -> DENIED
9. Oversized string (`> 300 chars`) in `/patients/{id}.address` -> DENIED
10. Client-forged `createdAt` timestamp (not `request.time`) -> DENIED
11. Non-admin modifying `/doctors/{id}` or `/departments/{id}` -> DENIED
12. Non-admin updating a `'completed'` appointment back to `'scheduled'` -> DENIED
