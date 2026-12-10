# Roadmap — Zimbabwe Marketplace

Each phase has a **Definition of Done (DoD)**. A phase is not complete until
its DoD is met and tested — not merely "coded." Phases are sequential;
later phases assume earlier ones actually work.

## Phase 0 — Discovery & Planning ✅ (this delivery)
- ARCHITECTURE.md, ROADMAP.md, SECURITY.md, DECISIONS.md
- Initial Prisma schema for core entities
- **DoD:** docs exist, reviewed, schema compiles against a real Postgres
  instance (not yet done — requires an environment with DB access).

## Phase 1 — Foundation
- Next.js + TypeScript + Tailwind project scaffold
- Prisma schema migrated against a real Postgres database
- Auth (register/login/logout, password hashing, sessions)
- RBAC middleware (Customer/Seller/Admin/SuperAdmin + Role/Permission tables)
- Base layout, design tokens, environment config (`.env.example`)
- **DoD:** a user can register, log in, log out; role-gated routes correctly
  block/allow access; covered by auth + RBAC tests; app builds and runs
  locally against a real database.

## Phase 2 — Marketplace Core
- Categories (tree), Products, Product Variants, Images
- Seller entity + Store entity (no onboarding workflow yet, just data model
  and a basic store page)
- Product listing page, product detail page, category browse page
- Postgres full-text search + filters (price, category, seller, stock)
- **DoD:** a seeded product is discoverable via search and filters, its
  detail page renders real variant/price/stock data from the DB (not mocked),
  covered by tests for search/filter correctness.

## Phase 3 — Commerce
- Cart (multi-seller, persisted server-side per user)
- Checkout: address, shipping option, payment method selection, order review
- Server-side recalculation of price/discount/shipping/tax at checkout
  (frontend cart total is never trusted)
- `PaymentProvider` interface + first real provider integration (only after
  provider verification per ARCHITECTURE.md §6)
- Inventory decrement with concurrency control (no overselling)
- Order state machine (§26 of the brief)
- **DoD:** the concurrent-checkout race test (two simultaneous buyers, one
  unit of stock) passes reliably; a real payment can move an order from
  `Pending payment` → `Paid` via a verified webhook, with idempotent webhook
  handling proven under duplicate delivery; full purchase flow tested
  end-to-end against a test/sandbox payment credential.

## Phase 4 — Seller System
- Seller onboarding: registration → business info → document upload →
  admin verification → approval → store creation
- Seller dashboard: orders, products, inventory, basic analytics
- Order fulfillment flow (seller marks packed/shipped, enters tracking ref)
- **DoD:** a seller can go from registration to receiving and fulfilling a
  real order without admin intervention outside the verification step;
  covered by tests for the state transitions and permission boundaries
  (a seller cannot see/edit another seller's data).

## Phase 5 — B2B / Wholesale
- Business buyer accounts, tiered/wholesale pricing, MOQ enforcement
- RFQ (request for quote) and seller quotation/negotiation flow
- Bulk checkout path (reuses Phase 3 checkout, does not fork it)
- **DoD:** a business buyer can request a quote, receive a seller
  quotation, and check out at quoted pricing with MOQ enforced server-side.

## Phase 6 — Marketplace Operations
- Admin dashboard: users, sellers, verification queue, products, orders,
  payments, refunds, returns, disputes, reviews, audit log viewer
- Commission engine (configurable by seller/category/product/order)
- Ledger + seller payout pipeline (pending → available → paid balance)
- Returns/refunds/disputes workflow with evidence and admin resolution
- Verified-purchase reviews
- **DoD:** the full §38 end-to-end scenario (register → approve seller →
  list product → purchase → pay → ship → deliver → review → payout) passes
  as an automated integration test.

## Phase 7 — Growth
- Promotions, coupons, wishlist, recommendations, seller advertising,
  richer notification channels (SMS/WhatsApp once verified)
- **DoD:** each feature ships independently behind its own tests without
  regressing the Phase 3/6 core flow tests.

## Phase 8 — Production Readiness
- Security audit against SECURITY.md checklist
- Performance audit (load testing key endpoints: search, product page,
  checkout)
- Accessibility review
- SEO review (sitemap, structured data, canonical URLs)
- Backup/restore drill (not just a documented plan — an actual restore
  tested against a backup)
- Monitoring/alerting verified (trigger a synthetic error, confirm it's
  captured)
- **DoD:** every item in §51 of the brief ("Definition of Production
  Ready") has a person (or test) that can attest it was actually checked,
  not assumed.

## Explicit non-goals for MVP (Phases 1–6)
- Microservices split
- Dedicated search engine (Meilisearch/OpenSearch) — interface only
- Multi-country support — abstraction only, no second country's data
- PWA/offline mode
- Every monetization stream in §50 — commissions only at first
