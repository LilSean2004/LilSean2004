# Architecture Decision Records — Zimbabwe Marketplace

## ADR-001: Modular monolith over microservices for MVP
**Decision:** One Next.js application with an internal service-layer
boundary per domain, not separate deployable services.
**Why:** Launch scale (single country, MVP feature set) doesn't need
independent scaling/deployment per domain. A service layer with clean
boundaries (ARCHITECTURE.md §3) preserves the option to extract a service
later without a rewrite. Splitting now would add operational overhead
(service discovery, distributed transactions for the checkout→inventory→
payment path) with no present benefit.
**Revisit when:** a specific domain (e.g., search, or notifications) has
load or team-ownership needs that genuinely require independent scaling.

## ADR-002: PostgreSQL as the single system of record
**Decision:** PostgreSQL via Prisma; no separate document store for MVP.
**Why:** Marketplace data (orders, inventory, payments) is fundamentally
relational and needs transactional integrity (§10, no overselling). Postgres
full-text search covers MVP search needs (§9) without adding a second data
store to keep in sync.
**Revisit when:** search relevance/scale genuinely outgrows Postgres FTS —
migrate behind the `SearchService` interface, not by rewriting callers.

## ADR-003: Money stored as integer minor units, never float
**Decision:** All monetary columns are integers (minor units, e.g. cents),
with an explicit currency column.
**Why:** Floating-point arithmetic on money produces rounding errors that
compound across commission/tax/refund calculations. This is non-negotiable
for a financial ledger (§21).

## ADR-004: Payment and shipping providers behind interfaces, none assumed
**Decision:** Define `PaymentProvider` and `ShippingProvider` interfaces
before selecting concrete providers; do not integrate a provider until its
Zimbabwe availability, API, merchant requirements, and fees are verified.
**Why:** The brief explicitly prohibits assuming a provider is available
just because it exists internationally (§20). Committing to an
unverified provider risks building against an API that doesn't apply to
Zimbabwean merchants, or that has different settlement/webhook behavior
than assumed.
**Status:** No provider is implemented yet. This is an open item requiring
real research/business input (which mobile money and gateway providers
currently support Zimbabwean merchant onboarding) before Phase 3 payment
work begins.

## ADR-005: RBAC is database-backed, not a hard-coded enum
**Decision:** `Role` and `Permission` are tables, not a fixed TypeScript
enum of 4 values.
**Why:** §11 asks for admin/super-admin distinctions and explicitly warns
against unrestricted-by-default admin access. A DB-backed model lets
granular permissions be assigned without a code deploy, and supports the
"not every admin has full access" requirement directly.

## ADR-006: Order and payment tables are append-only ledgers
**Decision:** `OrderStatusHistory`/`PaymentTransaction`/`InventoryTransaction`
style tables record every state change as a new row; current state is a
derived/denormalized field on the parent for fast reads, but the ledger is
the source of truth.
**Why:** §21 requires every financial transaction to be traceable, and
explicitly says not to rely solely on recalculating historical balances.
An append-only ledger also makes reconciliation and dispute investigation
possible after the fact.

## ADR-007: Server-side price/stock recalculation at every checkout
**Decision:** The checkout service ignores client-submitted prices/totals
entirely and recomputes from current DB state (price, stock, active
promotions, tax, shipping) at submission time.
**Why:** §19/§2 require this explicitly; it's also the only way to close
the "customer tampers with cart total in devtools" vulnerability class.

## ADR-008: Human-readable order IDs are a display layer, not the PK
**Decision:** Orders have a sequential internal `bigint` primary key and a
separate `orderNumber` (e.g., `ZIM-2026-000001`) generated at creation and
exposed externally.
**Why:** §26 requires order IDs that don't expose sequential database IDs.
Keeping both avoids awkward non-integer primary keys while satisfying the
external-facing requirement.

## Open decisions requiring business/product input (not made unilaterally)
- Which payment provider(s) to pursue first for Zimbabwe (mobile money vs.
  bank vs. card gateway) — needs real merchant-account research.
- Commission rate(s) at launch (structure exists; number is a business call).
- Whether seller verification requires a specific Zimbabwean business
  registration document type (needs legal/compliance input).
- Courier partner(s) for Phase 4+, if marketplace-arranged delivery is
  offered beyond seller-fulfilled shipping.
