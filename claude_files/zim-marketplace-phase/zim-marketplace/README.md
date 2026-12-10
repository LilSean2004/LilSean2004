# Zimbabwe Marketplace

Phase 1 (Foundation): Next.js + Prisma + Supabase Postgres, auth, RBAC.
Planning docs: ARCHITECTURE.md, DECISIONS.md, ROADMAP.md, SECURITY.md (put them in `docs/`).

## First run

1. `npm install` (runs `prisma generate`)
2. `cp .env.example .env`, then fill in `DATABASE_URL` and `DIRECT_URL` from
   Supabase: Project Settings -> Database -> Connection string. Never commit `.env`.
3. `npx prisma validate`
4. `npx prisma migrate dev --name init`  (uses `DIRECT_URL`)
5. **Lock down the Data API** (see below), then `npm run db:seed`
6. `npm run dev`, open http://localhost:3000, check `/api/health`

## Supabase: enable RLS on every table (do this before real data)

Supabase exposes the `public` schema through its REST API using the anon key.
This app talks to Postgres directly, so block that path by turning on RLS with no
policies. Run once in the Supabase SQL editor, and again after each migration
that adds tables:

    DO $$ DECLARE t text; BEGIN
      FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename NOT LIKE '\_prisma%' LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      END LOOP;
    END $$;

The Prisma connection uses the `postgres` role, which bypasses RLS, so the app is unaffected.

## Tests

- `npm test`: unit tests (hashing, tokens, RBAC, validation, rate limiter)
- `npm run test:integration`: real-DB auth/RBAC tests; needs `TEST_DATABASE_URL`
  pointing at a **disposable**, migrated and seeded database (not your real project).

## Verification status (Phase 1)

Checked in a sandbox with a local Postgres 16: `tsc` clean, `next build` passes,
22/22 tests pass (including the 5 real-database auth/RBAC tests), and an HTTP smoke
test covered register/login/logout, Origin (CSRF) rejection, mass-assignment
rejection, and role gating on /account and /admin.

NOT yet verified (the sandbox could not download Prisma's migration engine):
`prisma migrate dev` itself, and anything against your Supabase project. Run the
"First run" steps on your machine; that is what closes Phase 1's Definition of Done.

Notes: TypeScript is pinned to 5.x (Next 15 cannot load TypeScript 7). If you move to
Prisma 7 later, the datasource `url` moves into `prisma.config.ts` and a driver
adapter becomes mandatory.
