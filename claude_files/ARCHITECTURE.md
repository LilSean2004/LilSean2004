# Architecture — Zimbabwe Marketplace

Status: Phase 0 (Discovery/Planning). No application code has been written yet.
This document describes the *target* architecture for Phase 1 onward, and will
be updated as real implementation decisions are made and verified.

## 1. System Overview

A modular monolith, not microservices, for the MVP. One deployable Next.js
application containing:

- Public storefront (SSR/ISR pages: search, product, store, category)
- Customer app (cart, checkout, orders, account)
- Seller dashboard (protected route group)
- Admin dashboard (protected route group)
- API layer (Next.js Route Handlers, organized by domain)
- Background jobs (queue worker, run as a separate process from the same
  codebase — not a separate service repo)

Rationale: a single Zimbabwean marketplace at launch does not have the load
or team size to justify microservices. Splitting later is a deployment
change, not a rewrite, *if* domain boundaries are respected internally now
(see §3, service layer).

```
┌─────────────────────────────────────────────────────────┐
│                    Next.js Application                   │
│  ┌───────────┐  ┌────────────┐  ┌──────────────────┐    │
│  │ Storefront│  │  Seller /  │  │   API Routes      │    │
│  │  (SSR/ISR)│  │  Admin UI  │  │  (route handlers) │    │
│  └─────┬─────┘  └─────┬──────┘  └────────┬──────────┘    │
│        └──────────────┴──────────────────┘               │
│                       │                                   │
│              ┌────────▼─────────┐                         │
│              │   Service Layer   │  (domain logic,        │
│              │  (catalog, cart,  │   framework-agnostic)  │
│              │  orders, payments,│                         │
│              │  inventory, ...)  │                         │
│              └────────┬─────────┘                         │
│                       │                                   │
│              ┌────────▼─────────┐                         │
│              │   Prisma ORM      │                         │
│              └────────┬─────────┘                         │
└───────────────────────┼───────────────────────────────────┘
                         │
        ┌────────────────┼────────────────┬───────────────┐
        ▼                ▼                ▼               ▼
   PostgreSQL         Redis          Object Storage    Job Queue
  (system of        (sessions,      (S3-compatible,    (BullMQ on
   record)           cache, rate     product images)    Redis)
                      limiting)
```

## 2. Frontend Architecture

- **Next.js (App Router) + TypeScript + Tailwind CSS.**
- Public catalog/search/product/store pages are server-rendered for SEO
  (§35 of the brief) and to work well on slow connections (§33).
- Cart/checkout/dashboards are client-rendered behind auth; server actions
  or route handlers do the actual writes — the client never computes prices,
  stock, or totals authoritatively (§19).
- Component layering: `ui/` (dumb, reusable) → `features/*` (composed,
  domain-aware) → `app/*` (routing/page composition only). Pages should stay
  thin.
- Images: Next/Image against object storage + CDN, lazy-loaded, responsive
  sizes, to keep mobile data usage low.
- PWA: deferred to Phase 7 (installable app shell, offline product browsing)
  — not required for MVP correctness.

## 3. Backend Architecture

- Route handlers are thin controllers: parse/validate input (Zod), call a
  service, map result to HTTP response. No business logic in route handlers.
- **Service layer** (`src/server/services/*`) owns business logic per
  domain: `catalog`, `inventory`, `cart`, `checkout`, `orders`, `payments`,
  `shipping`, `sellers`, `reviews`, `messaging`, `notifications`, `admin`.
  Each service only talks to its own tables directly; cross-domain
  operations go through other services' public functions, not raw queries.
  This is the seam that would let a domain be extracted into its own service
  later (§49) without a rewrite.
- All mutating operations that touch money, stock, or order state run inside
  a Prisma `$transaction`, with row-level locking (`SELECT ... FOR UPDATE`
  via raw SQL where Prisma's transaction isolation isn't sufficient) for the
  inventory-decrement path specifically (§10).
- Idempotency: every payment-provider webhook and every checkout submission
  carries/generates an idempotency key stored in a dedicated table, checked
  before any side effect is applied.

## 4. Database Architecture

- PostgreSQL, accessed via Prisma.
- Schema lives in `prisma/schema.prisma`; see the accompanying initial
  schema file for the core entities from §9 of the brief, normalized, with
  explicit indexes on foreign keys and search/filter columns.
- Money is stored as integer minor units (cents) in a `bigint`/`integer`
  column, never as `float`. Currency is a separate column
  (`currency: "USD" | "ZWG" | ...`) — see §49 on multi-currency.
- Soft deletion (`deletedAt: DateTime?`) on entities users can "remove" but
  that must be retained for audit/financial reasons (Product, Store, User).
  Hard deletion never used on financial or order-related rows.
- Every table has `createdAt`/`updatedAt`. Financial and status-changing
  tables (Order, Payment, Payout, InventoryTransaction) are append-only
  ledgers, not just current-state rows — see §21.

## 5. Authentication & Authorization

- Session-based auth via a mature library (Auth.js/NextAuth or Lucia),
  credentials (email/phone + password, hashed with argon2id) plus room for
  OTP-based phone login later, which matters for Zimbabwean users who may
  be more comfortable with phone numbers than email.
- Sessions stored server-side (DB or Redis), httpOnly + secure cookies,
  rotated on privilege change.
- RBAC: `Role` and `Permission` are DB-backed, not hard-coded enums only —
  Admin/SuperAdmin can be more granular than "Customer/Seller/Admin" per
  §11. A middleware/guard layer checks permissions per route handler, and
  every service function that mutates state re-checks authorization
  server-side even if the route already did (defense in depth, §36).

## 6. Payments

- `PaymentProvider` interface (see DECISIONS.md) — one implementation per
  provider. No provider is implemented until its real availability,
  merchant requirements, and API are verified for Zimbabwe (§20) —
  candidates to evaluate first: EcoCash (mobile money), Zimswitch/bank
  rails, and a card gateway. **None of these are integrated yet**; the MVP
  ships with the interface, a webhook-verification pipeline, and one
  provider stubbed clearly as "not yet certified" until real merchant
  credentials exist.
- Payment state machine matches §20 exactly; all transitions are logged to
  `PaymentTransaction`, and order state only advances from a verified
  webhook or a verified server-side status poll — never from the client.

## 7. Logistics

- `ShippingProvider` interface, same pattern as payments. MVP ships with a
  manual/seller-fulfilled implementation (seller marks shipped, enters a
  tracking reference) since third-party courier APIs in Zimbabwe need
  verification before integration. The interface is designed so a real
  courier API slots in without changing Order/Shipment schema.

## 8. Notifications

- A single `NotificationService` with channel adapters (email first,
  SMS/WhatsApp added once a provider is verified for Zimbabwe). Events are
  emitted by domain services (`order.paid`, `seller.approved`, etc.) onto an
  internal event list; the notification service listens and renders/sends.
  No page or route handler calls a mail/SMS API directly.

## 9. Search

- MVP: PostgreSQL full-text search (`tsvector` column + GIN index on
  Product) plus structured filters (category, price range, seller, stock,
  MOQ) as normal indexed `WHERE` clauses. Wrapped behind a `SearchService`
  interface so Meilisearch/OpenSearch can replace the implementation later
  without changing calling code (§15).

## 10. Storage

- Product images/video via S3-compatible object storage (e.g., Cloudflare
  R2 or AWS S3), never stored in the database or on local disk. Uploads go
  through a signed-URL flow; the server validates file type/size before
  issuing the signed URL (§security).

## 11. Caching

- Redis for: session store, rate limiting counters, hot read caches
  (category trees, homepage merchandising blocks), and as the backing
  store for the background job queue (BullMQ).

## 12. Background Jobs

- BullMQ workers (separate process, same repo) for: payment status
  polling/reconciliation, notification delivery, payout batch processing,
  search index sync (once a dedicated search engine exists), scheduled
  report generation.

## 13. Monitoring

- Structured JSON logging (server-side only — see SECURITY.md for what
  never gets logged), shipped to a log aggregator.
- Error monitoring via Sentry (or equivalent) for both server and client.
- Basic uptime/health-check endpoint (`/api/health`) checking DB and Redis
  connectivity, for use by the deploy platform and external uptime
  monitors.

## 14. Deployment

- Target: Vercel for the Next.js app, managed Postgres (e.g., Neon/RDS) and
  managed Redis, separate from the app host. Full procedure documented in
  DECISIONS.md and expanded in a future `DEPLOYMENT.md` once Phase 8 is
  reached — not fabricated ahead of an actual working deployment.

## 15. Multi-Country Readiness (not built now, just not precluded)

Every table that would vary by country carries a `countryCode` and/or
`currency` column from day one (Address, Store, Order, Payment, ShippingProvider
config), and provider/tax/shipping logic is selected by country at runtime
via the abstractions above — so adding Zambia/Botswana/South Africa later
means adding rows/config and new provider implementations, not schema
migrations across the whole system.
