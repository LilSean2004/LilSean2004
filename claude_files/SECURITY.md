# Security — Zimbabwe Marketplace

This document states security *requirements and decisions*. It is not a
certification — no security review has been performed yet because no code
exists yet. Each item below must be re-verified against actual code at the
end of every phase (§46 of the brief) and formally audited in Phase 8.

## Threat model summary
Untrusted actors: anonymous web visitors, registered customers, registered
sellers (who may act in bad faith toward the platform or other sellers),
and third parties (payment/webhook senders spoofing callbacks). Assume all
of these are hostile by default; authorization checks are never optional
based on "the UI wouldn't let them do that."

## Authentication
- Passwords hashed with argon2id (or bcrypt with cost ≥ 12 if argon2 is
  unavailable in the chosen runtime); never reversible, never logged.
- Session tokens are random, high-entropy, stored server-side (DB/Redis),
  httpOnly + `Secure` + `SameSite=Lax` cookies.
- Password reset uses single-use, time-limited, random tokens sent to a
  verified channel (email/phone); never a predictable token; old sessions
  invalidated on password change.
- Rate limiting on login, registration, and password-reset endpoints (per
  IP and per account) to slow credential stuffing.
- Account lockout/backoff after repeated failed logins, with a path to
  unlock that doesn't create a new abuse vector (e.g., not an unauthenticated
  "unlock" endpoint).

## Authorization
- RBAC enforced server-side on every route handler and re-checked inside
  the service layer (defense in depth) — a route being reachable is not
  proof the caller may act.
- Object-level checks everywhere an ID is accepted from the client (IDOR):
  e.g. "does this order belong to this customer/seller" is checked on every
  order-detail, order-update, and order-cancel call, not just on the list
  endpoint.
- Admin/SuperAdmin distinction: SuperAdmin-only actions (e.g., role grants,
  commission-rule changes, refund overrides above a threshold) require the
  higher role explicitly; regular Admin is scoped by default (§11).

## Input validation
- All request bodies validated with a schema library (Zod) at the route
  boundary; reject unknown/extra fields by default.
- File uploads: validate MIME type and size server-side (not just by file
  extension), strip EXIF/GPS metadata from images, store outside the web
  root / in object storage with randomized keys, serve through a CDN — never
  execute uploaded content.

## Injection / XSS / CSRF
- All DB access through Prisma parameterized queries; raw SQL (used only
  for row-locking, see ARCHITECTURE.md) uses parameter binding, never string
  interpolation.
- React's default escaping relied on for XSS; any `dangerouslySetInnerHTML`
  usage (e.g., rich product descriptions) goes through a sanitizer
  allowlist, not a blocklist.
- CSRF: same-site cookies plus explicit CSRF tokens on state-changing
  form submissions that aren't behind fetch+custom-header patterns.

## Payments
- Webhook signature verification required before processing any payment
  callback; requests with invalid/missing signatures are rejected and
  logged, not silently ignored (so tampering attempts are visible).
- Idempotency keys on both checkout submission and webhook processing —
  a duplicate webhook delivery must not double-credit an order or seller
  balance.
- No payment provider secret ever reaches the client bundle; provider
  calls happen server-side only.
- Order state never transitions to `Paid` based on a client-supplied flag.

## Secrets & configuration
- All secrets via environment variables, never committed; `.env.example`
  lists required variable *names* only, no real values.
- Separate credentials per environment (dev/staging/production); production
  secrets never used locally.

## Data protection
- PII (addresses, phone numbers, ID documents for seller verification)
  encrypted at rest where the storage layer supports it, and access-logged.
- Seller verification documents stored in access-controlled object storage,
  never publicly readable by URL guessing (signed URLs with short expiry
  for admin review only).
- Audit log (`AuditLog` table) records who did what to sensitive records
  (role changes, refund approvals, payout releases, verification decisions)
  — append-only.

## Error handling
- Client-facing errors are generic and safe ("Something went wrong, please
  try again"); stack traces, SQL errors, and internal identifiers never
  reach the response body in production.
- Full error detail goes to server-side structured logs only.

## Rate limiting & abuse
- Rate limits on: auth endpoints, checkout submission, review submission,
  messaging, RFQ/quote requests — tuned per endpoint, not a single global
  limit.
- Review abuse: verified-purchase requirement, one review per order-item,
  reported reviews queued for admin action.
- Coupon/promo abuse: server-side single-use and eligibility checks tied to
  account, not device/cookie.

## Dependencies & supply chain
- Dependency versions pinned; automated vulnerability scanning (e.g.
  `npm audit` / Dependabot) as part of CI once CI exists.

## What "secure" will mean at Phase 8
A checklist derived from this document, each item verified by an actual
test or manual review with a named outcome (pass/fail/fixed) — not asserted
without evidence, per §53 of the brief.
