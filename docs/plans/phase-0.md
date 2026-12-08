# Phase 0: Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A pnpm/Turborepo monorepo with two placeholder Next.js apps (web on 3000, admin on 3001) that deploy to Vercel previews in `fra1`, with a real-Postgres test harness, a first migration applied to a Neon preview branch, security headers, Sentry and green CI.

**Architecture:** Two Next.js App Router apps and eight internal TypeScript packages, consumed as source (`transpilePackages`), with no build step for packages. One Postgres driver everywhere (`pg` + `drizzle-orm/node-postgres`) so the local Postgres, CI and Neon behave the same. Security headers, env validation and Sentry scrubbing are pure functions in `packages/config`, unit-tested, and wired thinly into each app's `proxy.ts` / instrumentation.

**Tech Stack:** Node 24 LTS (Vercel + CI), pnpm workspaces, Turborepo, TypeScript strict, Next.js (latest stable, exact pin), React 19, Tailwind v4, Drizzle ORM + drizzle-kit, `pg`, PostgreSQL 18, Vitest, Playwright, MSW, Sentry (`@sentry/nextjs`), GitHub Actions, Vercel + Neon (Marketplace).

**Spec:** `docs/06-implementation-plan.md` § Phase 0; `docs/02-technical-requirements.md` §§ 2, 3, 7.1, 11, 12, 13; `docs/05-backend-schema.md` §§ 1, 7, 8; `docs/04-design-brief.md` § 4.1; `CLAUDE.md`.

---

## Approval record (2026-12-08)

- Plan approved by the developer; D1–D9 accepted.
- Execution: **Native** (Claude implements every task in-session, then one fresh reviewer checks the whole branch).
- Q1: ~~Docker Desktop~~ (the download stalled, and it needs admin + WSL2 + 4–5 GB on a nearly full C:). **Changed to the `embedded-postgres` npm package** (real Postgres 18.7 binaries fetched by pnpm, no admin, no install), see D10. CI keeps the `postgres:18-alpine` service container.
- Q2: the developer moves the repo out of OneDrive (e.g. `C:\dev\Suit_UP`) before Task 1; execution resumes in a new session from the new path.
- Q3: open until Phase 4 (nonce CSP on both apps for now).
- Q4: branch `phase-0/foundation` **from `docs/specs`**; the developer merges `docs/specs` → `main` via a GitHub PR.

## Decisions this plan makes (please confirm)

| # | Decision | Why | Doc basis |
|---|---|---|---|
| D1 | **PostgreSQL 18** locally, in CI and on Neon | Native `uuidv7()` as DB default, so no hand-rolled function | Schema § 1 "16+", "default in DB as fallback" |
| D2 | **`pg` (node-postgres) driver everywhere**, with `attachDatabasePool` from `@vercel/functions` | Neon's WebSocket Pool can't reach a local Postgres without a proxy. One driver means one set of behaviours. Interactive transactions work | Tech req § 11.1 "WebSocket `Pool` (or `node-postgres`)" |
| D3 | **GitHub Actions** for CI, with a `postgres:18` service container | Easiest real-Postgres CI | Tech req § 3 "GitHub Actions (or Vercel CI)" |
| D4 | Internal packages are **source-only** (`exports` → `src/*.ts`), compiled by each app via `transpilePackages` | No package build step for a solo dev | none (call) |
| D5 | **Migrations run in the admin project's Vercel build only** (direct URL), never in web's build | Stops two builds migrating the same Neon branch at once. Revisit when the `migrator` role lands in Phase 1 (schema § 7 "CI only") | Tech req § 11.2 |
| D6 | Test isolation: **per-test transaction rollback** by default (`withTestTx`); concurrency tests (Phase 1) use real committed transactions on a truncated test DB | Rollback can't test races: they need several connections committing | Impl plan Phase 0 vs Tech req § 13 |
| D7 | Every deployment is **`noindex` unless `ALLOW_INDEXING=true`**, production included | The placeholder must not be indexed, and nothing goes live by accident | CLAUDE.md "placeholder… never go live" |
| D8 | Fonts (Bodoni Moda, Hanken Grotesk) are **not** loaded in Phase 0. Only the colour/radius/spacing tokens go in. Placeholder pages use the system stack | Design not signed off. Tokens are explicitly in Phase 0 scope | Impl plan Phase 0; design brief note |
| D10 | **Local Postgres = `embedded-postgres` npm package** (Postgres 18.7 binaries, `pnpm db:start`/`db:stop`, data in `.pg-data/`, port 5433). CI uses a `postgres:18-alpine` service container | No admin, WSL, reboot or 4–5 GB Docker install. Real Postgres with real concurrency, unlike PGlite (single connection, can't run race tests) | Tech req § 11.1 "Phase 0 can run on local Docker Postgres" (Docker was a means, not a requirement; developer approved the swap 2026-12-08) |
| D9 | Sentry uses a **tunnel route** (`/monitoring`) | Admin CSP stays `connect-src 'self'` with no third-party hosts | Tech req § 7.1 "admin… no third-party scripts" |

## Open questions (blocking where marked)

1. ~~(blocking, Task 5) Local Postgres~~ **Resolved:** `embedded-postgres` (D10).
2. **(blocking, Task 1)** The repo is under **OneDrive**. Syncing `node_modules`, `.next` and `.turbo` causes file locks and slow installs on Windows. Recommend moving it to e.g. `C:\dev\Suit_UP` first.
3. **(not blocking Phase 0, must be settled before Phase 4)** **Nonce CSP vs static pages.** Tech req § 7.1 requires per-request nonce CSP. § 4.1 requires statically rendered product pages. In Next.js a nonce forces dynamic rendering of every page. Options: (a) nonce CSP + dynamic storefront with CDN caching of data (`use cache`), (b) hash-based CSP via Next's SRI support for static pages, (c) nonce on admin and checkout only. Phase 0 ships nonce CSP on both apps (placeholder pages are tiny), and the decision comes back to you at Phase 4.
4. **Branching:** the specs live on `docs/specs`. Proposal: merge `docs/specs` → `main` first (PR), then branch `phase-0/foundation` from `main`.

## Developer actions (you, in your own accounts; never paste secrets into chat)

Needed by the task noted. Commands are run by you.

| When | Action |
|---|---|
| Before Task 1 | Move the repo out of OneDrive (Q2). `npm i -g vercel` or use `pnpm dlx vercel`. Optional: install GitHub CLI `gh`. |
| Before Task 10 | GitHub repo `Steven256-debug/Suit_UP`: Actions enabled; after first run, add branch protection on `main` requiring the `ci` job. |
| Task 11 | Vercel: create projects **suitup-web** (root `apps/web`) and **suitup-admin** (root `apps/admin`) from the GitHub repo; Node 24.x; Functions region `fra1`. Storage → Create Database → **Neon**, region **Frankfurt (aws-eu-central-1)**, Postgres 18, connect to **both** projects with **preview branching on**. In the Neon console: production branch **scale-to-zero off**. |
| Task 11 | Sentry: one org, projects `suitup-web` and `suitup-admin`; add `SENTRY_DSN`, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` per Vercel project. `vercel link` + `vercel env pull .env.local` in each app dir. |

## Global Constraints

- TypeScript `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true` everywhere.
- Node engines `>=24 <27`; Vercel and CI on Node 24.x; `.nvmrc` = `24`.
- Next.js: exact version pinned (no `^`/`~`) in both apps, the same version in both. **Before writing `proxy.ts`, CSP or instrumentation code, read the matching pages under `node_modules/next/dist/docs`** (proxy, content-security-policy guide, instrumentation). The installed version wins over memory.
- No Edge runtime anywhere (`export const runtime = 'edge'` forbidden; lint rule in Task 2).
- `packages/core` imports nothing from `next`, `next/*`, `react`, `react-dom`, `@vercel/*`, `apps/*` (lint-enforced).
- Package scope `@suitup/*`: `core`, `db`, `auth`, `ui`, `notifications`, `payments`, `validation`, `config`.
- Ports: web **3000**, admin **3001**, local Postgres **5433** (avoids clashing with a native install on 5432).
- Local DB names: `suitup` (dev), `suitup_test` (tests). Local-only credentials `suitup/suitup` may appear in `packages/db/scripts/local-pg.ts`, `.env.example` and the CI workflow. **No Neon/Vercel/Sentry value is ever committed, logged or printed.**
- Env var names: `DATABASE_URL` (pooled), `DATABASE_URL_UNPOOLED` (direct), `TEST_DATABASE_URL`, `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `ALLOW_INDEXING`.
- Headers (both apps): `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy` with `camera=()` except admin paths starting `/pos` → `camera=(self)`. Admin always `X-Robots-Tag: noindex, nofollow`.
- Line endings LF (`.gitattributes`); this is a Windows checkout.
- Commit after each task with Conventional Commits, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Branch `phase-0/foundation`.

## Review Focus

1. **A test run pointed at a non-test database** (e.g. `.env.local` pulled from Vercel holds a Neon URL). Expected: the harness refuses to run unless the DB name ends in `_test` and the host is `localhost`/`127.0.0.1` or `CI=true`. Owner: Task 6.
2. **A required env var missing on Vercel.** Expected: a clear error naming the *variable*, never echoing any value. Owner: Task 5.
3. **Nonce not applied to a Next-injected script**, so hydration silently fails under CSP. Expected: zero CSP violations in the browser console on both apps. Owner: Task 8.
4. **The placeholder production URL gets indexed.** Expected: `noindex` header and `robots.txt` disallow unless `ALLOW_INDEXING=true`. Owner: Tasks 4 and 7.
5. **Migrations re-run (redeploy) or run against an already-migrated branch.** Expected: a no-op, exit 0. Owner: Task 5.

---

## File Structure

```
.gitattributes · .editorconfig · .nvmrc · .npmrc · .prettierrc.json · .prettierignore
package.json · pnpm-workspace.yaml · turbo.json · vitest.config.ts · .env.example
.github/workflows/ci.yml
apps/web/    package.json · next.config.ts · proxy.ts · instrumentation.ts · instrumentation-client.ts
             app/layout.tsx · app/page.tsx · app/globals.css · app/robots.ts · app/api/health/route.ts
             vercel.json · playwright.config.ts · e2e/foundation.spec.ts · eslint.config.mjs · tsconfig.json
apps/admin/  (same shape; app/robots.ts disallows all; vercel.json buildCommand migrates first)
packages/config/  package.json · tsconfig/{base,nextjs,library}.json · eslint/{base,next,core}.mjs
                  tailwind/cut.css · src/env.ts · src/security-headers.ts · src/sentry.ts · src/testing/msw.ts
                  test/{env,security-headers,sentry,eslint-boundaries,msw}.test.ts · test/fixtures/
packages/db/      package.json · drizzle.config.ts · scripts/local-pg.ts · src/{client,id,health,migrate,seed,index}.ts
                  src/schema/index.ts · migrations/0000_foundation.sql (+ meta/)
                  src/testing/{guard,global-setup,with-test-tx}.ts · test/{foundation,guard,health}.test.ts
packages/{core,auth,ui,notifications,payments,validation}/  package.json · tsconfig.json · src/index.ts
docs/runbooks/deploy.md
```

---

### Task 1: Monorepo skeleton

**Files:**
- Create: root `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `.nvmrc`, `.npmrc`, `.gitattributes`, `.editorconfig`, `.prettierrc.json`, `.prettierignore`; `packages/config/{package.json,tsconfig/base.json,tsconfig/library.json,tsconfig/nextjs.json}`; stub packages `packages/{core,db,auth,ui,notifications,payments,validation}/{package.json,tsconfig.json,src/index.ts}`
- Modify: `.gitignore` (add `playwright-report/`, `test-results/`, `.env.local`, `*.tsbuildinfo`)

**Interfaces:**
- Produces: workspace packages `@suitup/*` with `"exports": { ".": "./src/index.ts" }`, `"type": "module"`, `"private": true`; root scripts `dev`, `build`, `lint`, `typecheck`, `test`, `test:e2e`, `format`, `db:generate`, `db:migrate`, `db:seed`, `db:check` (each `turbo run <task>` or `pnpm --filter @suitup/db <script>`).

- [ ] **Step 1:** Create branch `phase-0/foundation` (after Q4). Write root files. `packageManager` = the exact locally installed pnpm (`pnpm -v`); `engines.node` = `>=24 <27`. `turbo.json` tasks: `build` (`dependsOn: ["^build"]`, outputs `.next/**`, `!.next/cache/**`), `dev` (`cache: false`, `persistent: true`), `lint`, `typecheck`, `test` (`cache: false`), `test:e2e` (`cache: false`). `globalEnv`/`env`: the env var names from Global Constraints.
- [ ] **Step 2:** `tsconfig/base.json`: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `module: "ESNext"`, `moduleResolution: "Bundler"`, `target: "ES2023"`, `verbatimModuleSyntax`, `isolatedModules`, `skipLibCheck`, `noEmit`. `library.json` extends base. `nextjs.json` extends base, adds `jsx: "preserve"`, `lib: ["dom","dom.iterable","ES2023"]`, the Next plugin. Each stub package: `src/index.ts` = `export {};` and a `typecheck` script `tsc --noEmit`.
- [ ] **Step 3:** Run `pnpm install` then `pnpm typecheck`. Expected: all 8 packages pass, exit 0.
- [ ] **Step 4:** Commit `chore: scaffold pnpm + turborepo monorepo`.

### Task 2: ESLint, Prettier and the import boundary

**Files:**
- Create: `packages/config/eslint/{base.mjs,next.mjs,core.mjs}`, `packages/config/test/fixtures/core-imports-next.ts`, `packages/config/test/fixtures/floating-promise.ts`, `packages/config/test/fixtures/edge-runtime.ts`, `packages/config/test/eslint-boundaries.test.ts`; `eslint.config.mjs` in every package/app
- Test: `packages/config/test/eslint-boundaries.test.ts`

**Interfaces:**
- Produces: `base` (typescript-eslint `strictTypeChecked` with `projectService`, `@typescript-eslint/no-floating-promises: error`, `no-misused-promises: error`, `no-restricted-syntax` banning `export const runtime = 'edge'`); `next` = base + `@next/eslint-plugin-next` + react-hooks; `core` = base + `no-restricted-imports` with patterns `next`, `next/*`, `react`, `react-dom`, `react/*`, `@vercel/*`, `@suitup/web`, `@suitup/admin`, `**/apps/**`.

- [ ] **Step 1: Write the failing test.** Use the ESLint Node API (`new ESLint({ overrideConfigFile })`) to lint the fixtures:

```ts
it('core config rejects next imports', async () => {
  const [r] = await lintWith('core', 'fixtures/core-imports-next.ts'); // import { headers } from 'next/headers'
  expect(r.messages.map(m => m.ruleId)).toContain('no-restricted-imports');
});
it('base config rejects floating promises', async () => { /* fixtures/floating-promise.ts: fetch('x'); */
  expect(ruleIds).toContain('@typescript-eslint/no-floating-promises');
});
it('base config rejects edge runtime', async () => { /* export const runtime = 'edge' */
  expect(ruleIds).toContain('no-restricted-syntax');
});
```

- [ ] **Step 2:** Run `pnpm --filter @suitup/config test`. Expected: FAIL (configs missing).
- [ ] **Step 3:** Implement the three configs. Exclude `test/fixtures/**` from the package's own lint run.
- [ ] **Step 4:** Run the test (PASS), then `pnpm lint` and `pnpm format --check` across the repo (exit 0).
- [ ] **Step 5:** Commit `chore: shared eslint/prettier with core import boundary`.

### Task 3: Next.js apps, Tailwind v4 and Cut tokens

**Files:**
- Create: `apps/web/*` and `apps/admin/*` (package.json, next.config.ts, tsconfig.json, eslint.config.mjs, `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `postcss.config.mjs`); `packages/config/tailwind/cut.css`

**Interfaces:**
- Consumes: `@suitup/config` tsconfig/eslint.
- Produces: `cut.css`, a Tailwind v4 `@theme` block with exactly the design-brief § 4.1 tokens: `--color-paper: #F5F1EA; --color-surface: #FFFFFF; --color-raised: #ECE6DC; --color-line: #DDD5C8; --color-line-strong: #B3AA9C; --color-ink: #141414; --color-ink-muted: #5C574F; --color-signal: #6B1E28; --color-signal-ink: #F5F1EA; --color-success: #2F6B3F; --color-danger: #B3261E;` plus `--radius-store: 2px; --radius-admin: 6px;` and `--ease-cut: cubic-bezier(.2,.8,.2,1)`. Each app's `globals.css`: `@import "tailwindcss"; @import "@suitup/config/tailwind/cut.css"; @source "../../../packages/ui/src";`.

- [ ] **Step 1:** Install `next@<latest stable>` exact, `react`/`react-dom` 19 exact in both apps. Read `node_modules/next/dist/docs` sections on proxy, CSP and instrumentation now, and note any API that differs from this plan in the PR description.
- [ ] **Step 2:** `next.config.ts` (both): `transpilePackages: ['@suitup/core','@suitup/db','@suitup/ui','@suitup/config','@suitup/validation']`, `poweredByHeader: false`, `reactStrictMode: true`. Scripts: web `next dev -p 3000` / `next start -p 3000`; admin `-p 3001`.
- [ ] **Step 3:** Placeholder pages, no invented copy. Web `page.tsx`: `<h1>Suit UP Ghana</h1>` and `<p>New site in progress.</p>` on paper/ink. Admin: `<h1>Suit UP admin</h1>` and `<p>Sign-in arrives in Phase 2.</p>`. `<html lang="en-GH">`. System font stack.
- [ ] **Step 4:** Run `pnpm build` (both apps build, exit 0), then `pnpm dev`. Expected: `http://localhost:3000` and `:3001` both render. Ctrl-C.
- [ ] **Step 5:** Commit `feat: web and admin placeholder apps with Cut tokens`.

### Task 4: Security headers and nonce CSP

**Files:**
- Create: `packages/config/src/security-headers.ts`, `packages/config/test/security-headers.test.ts`, `apps/web/proxy.ts`, `apps/admin/proxy.ts`, `apps/web/app/robots.ts`, `apps/admin/app/robots.ts`
- Modify: both `app/layout.tsx` (read nonce from `headers()` and pass it where the Next docs say)

**Interfaces:**
- Produces:
  - `type AppName = 'web' | 'admin'`
  - `generateNonce(): string`: base64 of 16 bytes from `crypto.getRandomValues`
  - `buildCsp(o: { app: AppName; nonce: string; dev: boolean; allowPaystack?: boolean }): string`
  - `securityHeaders(o: { app: AppName; pathname: string; indexable: boolean }): Record<string, string>`: every non-CSP header in Global Constraints
- CSP directives: `default-src 'self'; script-src 'self' 'nonce-<n>' 'strict-dynamic'` (+ `'unsafe-eval'` only when `dev`); `style-src 'self' 'nonce-<n>'`; `img-src 'self' data: blob:`; `font-src 'self'`; `connect-src 'self'`; `frame-src 'none'`; `frame-ancestors 'none'`; `base-uri 'self'`; `form-action 'self'`; `object-src 'none'`; `upgrade-insecure-requests`. `allowPaystack` (web only, used from Phase 5 on checkout routes): adds `https://js.paystack.co` to script-src, `https://checkout.paystack.com` to frame-src, `https://api.paystack.co` to connect-src. `allowPaystack` with `app: 'admin'` throws.

- [ ] **Step 1: Write failing tests:**

```ts
it('puts the nonce in script-src and never unsafe-inline', () => {
  const csp = buildCsp({ app: 'web', nonce: 'abc', dev: false });
  expect(directive(csp, 'script-src')).toContain("'nonce-abc'");
  expect(csp).not.toContain("'unsafe-inline'");
  expect(csp).not.toContain("'unsafe-eval'");
});
it('keeps Paystack out unless asked', () => expect(buildCsp({ app:'web', nonce:'n', dev:false })).not.toContain('paystack'));
it('allows exactly the Paystack hosts when asked', () => { /* three hosts in three directives */ });
it('refuses Paystack on admin', () => expect(() => buildCsp({ app:'admin', nonce:'n', dev:false, allowPaystack:true })).toThrow());
it('admin CSP has no third-party host', () => expect(buildCsp({ app:'admin', nonce:'n', dev:false })).not.toMatch(/https?:\/\//));
it('frame-ancestors none on both apps', ...);
it('camera only on admin /pos', () => {
  expect(securityHeaders({ app:'admin', pathname:'/pos/sell', indexable:false })['Permissions-Policy']).toContain('camera=(self)');
  expect(securityHeaders({ app:'admin', pathname:'/products', indexable:false })['Permissions-Policy']).toContain('camera=()');
  expect(securityHeaders({ app:'web', pathname:'/pos', indexable:true })['Permissions-Policy']).toContain('camera=()');
});
it('noindex unless indexable; admin always noindex', ...); // X-Robots-Tag: 'noindex, nofollow'
it('HSTS value is exact', () => expect(h['Strict-Transport-Security']).toBe('max-age=63072000; includeSubDomains; preload'));
it('nonces are unique and 24 base64 chars', ...);
```

- [ ] **Step 2:** Run `pnpm --filter @suitup/config test`. Expected: FAIL.
- [ ] **Step 3:** Implement. In each app's `proxy.ts`: generate a nonce, set the `x-nonce` request header and the `Content-Security-Policy` + `securityHeaders()` response headers. `indexable` = `process.env.ALLOW_INDEXING === 'true' && app === 'web'`. Matcher excludes `_next/static`, `_next/image`, `favicon.ico`. `robots.ts`: web disallows all unless `ALLOW_INDEXING === 'true'`; admin always disallows all.
- [ ] **Step 4:** Run the tests (PASS). Then `pnpm build && pnpm --filter @suitup/web start` and `curl -sI localhost:3000`. Expected: all headers present and a CSP nonce that changes per request.
- [ ] **Step 5:** Commit `feat: nonce CSP and security headers for both apps`.

### Task 5: Local Postgres, env validation, DB package and the first migration

**Files:**
- Create: `packages/db/scripts/local-pg.ts`, `.env.example`, `packages/config/src/env.ts`, `packages/config/test/env.test.ts`, `packages/db/{drizzle.config.ts,src/client.ts,src/id.ts,src/migrate.ts,src/seed.ts,src/schema/index.ts,src/index.ts}`, `packages/db/migrations/0000_foundation.sql` (+ drizzle `meta/`)

**Interfaces:**
- Produces:
  - `serverEnv(source?: Record<string, string | undefined>): ServerEnv`, where `ServerEnv = { DATABASE_URL: string; DATABASE_URL_UNPOOLED: string | undefined; SENTRY_DSN: string | undefined; ALLOW_INDEXING: boolean }` (Zod, cached). On failure it throws `EnvError` whose message lists the **names** of missing or invalid vars only.
  - `createPool(url: string): pg.Pool` (max 10; `attachDatabasePool(pool)` when `process.env.VERCEL`)
  - `createDb(pool: pg.Pool): Db`, where `Db = NodePgDatabase<typeof schema>`
  - `getDb(): Db`: lazy singleton from `serverEnv().DATABASE_URL`
  - `newId(): string`: UUIDv7 via the `uuid` package `v7()`
  - `runMigrations(url: string): Promise<void>`: drizzle `migrate()` with `migrationsFolder` = `packages/db/migrations`
- Local Postgres (D10): `embedded-postgres` pinned **exactly** to `18.7.0-beta.19` (the `beta` is the npm wrapper's numbering; the binaries are Postgres 18.7) as a devDependency of `@suitup/db`. `scripts/local-pg.ts` takes one argument, `start | stop | status`:
  - `start`: on first run, `initdb` into repo-root `.pg-data/` (git-ignored) with `--encoding=UTF8 --locale=C --auth=scram-sha-256 -U suitup` (password `suitup` via a temp pwfile that is deleted afterwards). Then `pg_ctl start -w -D .pg-data -l .pg-data/server.log -o "-p 5433 -h 127.0.0.1"`, so the server runs detached and survives the terminal. Then create databases `suitup` and `suitup_test` if they're missing. Idempotent: if the server is already running, print `local postgres: running on 5433` and exit 0.
  - `stop`: `pg_ctl stop -m fast -D .pg-data`; exit 0 if not running.
  - `status`: prints `running` / `stopped`.
  - Use the binary paths the installed platform package exports (check `node_modules/@embedded-postgres/<platform>` before coding; don't hard-code `windows-x64`). Listen on `127.0.0.1` only.
  - Root scripts: `db:start`, `db:stop`, `db:status` → `pnpm --filter @suitup/db local-pg <arg>`.
  - Known cost: CI and Vercel installs also fetch the Linux binary package (~40 MB, cached in the pnpm store). Accepted. Revisit only if build times suffer.
- `0000_foundation.sql` (`drizzle-kit generate --custom --name foundation`): `CREATE EXTENSION IF NOT EXISTS citext; CREATE EXTENSION IF NOT EXISTS pg_trgm;` and `CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger` (sets `NEW.updated_at = now()`), used by Phase 1 tables.
- Scripts in `@suitup/db`: `db:generate` = `drizzle-kit generate`, `db:migrate` = `tsx src/migrate.ts` (uses `DATABASE_URL_UNPOOLED ?? DATABASE_URL`), `db:seed` = `tsx src/seed.ts` (Phase 0: logs `"seed: nothing to seed in phase 0"` and exits 0; real seed in Phase 1), `db:check` = `drizzle-kit check`.

- [ ] **Step 1: Write failing env tests:**

```ts
it('returns typed env', () => expect(serverEnv({ DATABASE_URL: 'postgres://u:p@h/db' }).ALLOW_INDEXING).toBe(false));
it('names the missing var and never echoes values', () => {
  const secret = 'postgres://user:SuperSecret@host/db';
  let msg = ''; try { serverEnv({ DATABASE_URL_UNPOOLED: secret }); } catch (e) { msg = String(e); }
  expect(msg).toContain('DATABASE_URL'); expect(msg).not.toContain('SuperSecret');
});
it('rejects a non-postgres URL', ...);
it('ALLOW_INDEXING is true only for the exact string "true"', ...);
```

- [ ] **Step 2:** Run (FAIL), implement `env.ts`, run (PASS).
- [ ] **Step 3:** Implement `local-pg.ts`. Run `pnpm db:start` twice (the second run reports already running), then `pnpm db:status` → `running`. **Check the extensions now:** `CREATE EXTENSION citext; CREATE EXTENSION pg_trgm;` on `suitup_test`, then drop both. If the bundled binaries lack the contrib extensions, stop and report to the developer (the fallback is EDB's portable PostgreSQL 18 zip, driven by the same script). Copy `.env.example` → `.env.local`. Implement the db package and the migration. Run `pnpm db:migrate` twice. Expected: both exit 0, the second applies nothing. Run `pnpm db:check`: exit 0.
- [ ] **Step 4:** Commit `feat: db package, env validation, local postgres, first migration`.

### Task 6: Test harness (Vitest projects, real Postgres, MSW)

**Files:**
- Create: root `vitest.config.ts`; `packages/db/src/testing/{guard.ts,global-setup.ts,with-test-tx.ts}`; `packages/db/test/{guard.test.ts,foundation.test.ts}`; `packages/config/src/testing/msw.ts`; `packages/config/test/msw.test.ts`; per-package `vitest.config.ts` where needed

**Interfaces:**
- Produces:
  - `assertTestDatabaseUrl(url: string, env?: { CI?: string }): void`. Throws unless the db name ends in `_test` **and** the host is `localhost`/`127.0.0.1` or `env.CI === 'true'`.
  - `globalSetup`: reads `TEST_DATABASE_URL` (default `postgres://suitup:suitup@localhost:5433/suitup_test`), asserts, drops and recreates schema `public`, then `runMigrations`.
  - `withTestTx<T>(fn: (tx: Db) => Promise<T>): Promise<T>`. Runs `fn` in a transaction that is always rolled back, returns `fn`'s result, and rethrows `fn`'s error.
  - `mswServer` (`setupServer()` with no handlers) started in a shared setup file with `onUnhandledRequest: 'error'`.
- Root `vitest.config.ts`: `test.projects` = `packages/*` and `apps/*` that have tests; coverage provider `v8` (thresholds come in Phase 1).

- [ ] **Step 1: Write failing tests:**

```ts
// guard.test.ts
it.each([
  ['postgres://u:p@localhost:5433/suitup', 'not a _test db'],
  ['postgres://u:p@ep-x.eu-central-1.aws.neon.tech/suitup_test', 'remote host outside CI'],
])('refuses %s', (url) => expect(() => assertTestDatabaseUrl(url, {})).toThrow());
it('accepts local _test', () => expect(() => assertTestDatabaseUrl('postgres://u:p@localhost:5433/suitup_test', {})).not.toThrow());

// foundation.test.ts (real Postgres)
it('has citext and pg_trgm', ...);                // SELECT extname FROM pg_extension
it('server is Postgres 18 with uuidv7()', ...);   // SELECT uuidv7() → version nibble '7'
it('newId() returns time-ordered v7 ids', ...);   // two calls, second > first, version 7
it('withTestTx rolls back', async () => {
  await withTestTx(tx => tx.execute(sql`CREATE TABLE t_probe(id int)`));
  const r = await db.execute(sql`SELECT to_regclass('t_probe') AS t`);
  expect(r.rows[0]?.t).toBeNull();
});
it('set_updated_at trigger function exists', ...);

// msw.test.ts
it('fails on an unmocked outbound request', async () => { await expect(fetch('https://api.paystack.co/x')).rejects.toThrow(); });
```

- [ ] **Step 2:** Run `pnpm test`. Expected: FAIL (modules missing).
- [ ] **Step 3:** Implement. Run `pnpm test`. Expected: all PASS.
- [ ] **Step 4:** Commit `test: real-postgres vitest harness, test-db guard, msw`.

### Task 7: Health endpoint

**Files:**
- Create: `packages/db/src/health.ts`, `packages/db/test/health.test.ts`, `apps/web/app/api/health/route.ts`, `apps/admin/app/api/health/route.ts`

**Interfaces:**
- Produces: `pingDatabase(db: Db, timeoutMs = 2000): Promise<{ ok: boolean; latencyMs: number }>`. Never throws, never returns error text.
- Route (both apps, thin): `GET` → `pingDatabase(getDb())` → `200 { status: 'ok', db: 'up' }` or `503 { status: 'degraded', db: 'down' }`, with `Cache-Control: no-store`. No version, host, env or error detail in the body. `export const dynamic = 'force-dynamic'`.

- [ ] **Step 1: Failing tests:** `pingDatabase` returns `ok: true` against the test DB. With a pool on an unreachable port (`localhost:1`) it returns `{ ok: false }` within `timeoutMs + 500` ms and does not throw.
- [ ] **Step 2:** Run (FAIL), implement, run (PASS).
- [ ] **Step 3:** `pnpm dev`; `curl localhost:3000/api/health` and `:3001/api/health` → `{"status":"ok","db":"up"}`. `pnpm db:stop` → 503 with `"db":"down"`. Then `pnpm db:start`.
- [ ] **Step 4:** Commit `feat: health endpoints`.

### Task 8: Playwright skeleton

**Files:**
- Create: `apps/web/playwright.config.ts`, `apps/web/e2e/foundation.spec.ts`, `apps/admin/playwright.config.ts`, `apps/admin/e2e/foundation.spec.ts`

**Interfaces:**
- Config: `webServer` = `pnpm build && pnpm start` on the app's port (reuse an existing server locally); `baseURL` from `E2E_BASE_URL` or localhost; projects `chromium` and a mobile profile (`Pixel 7`). When `VERCEL_AUTOMATION_BYPASS_SECRET` is set, send it as the `x-vercel-protection-bypass` header (for running against a protected preview).

- [ ] **Step 1: Write the specs (both apps):**

```ts
test('home renders with no CSP violations', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', m => { if (/Content Security Policy/i.test(m.text())) violations.push(m.text()); });
  const res = await page.goto('/');
  expect(res?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(violations).toEqual([]);
});
test('security headers present', async ({ request }) => {
  const h = (await request.get('/')).headers();
  expect(h['content-security-policy']).toMatch(/'nonce-[A-Za-z0-9+/=]{24}'/);
  expect(h['strict-transport-security']).toBe('max-age=63072000; includeSubDomains; preload');
  expect(h['x-robots-tag']).toBe('noindex, nofollow');   // ALLOW_INDEXING unset
});
test('every script tag carries the nonce', async ({ page }) => { /* all <script> have nonce attr */ });
test('health is ok', async ({ request }) => expect(await (await request.get('/api/health')).json()).toEqual({ status: 'ok', db: 'up' }));
test('robots disallows all', ...);
```

- [ ] **Step 2:** `pnpm exec playwright install --with-deps chromium`, then `pnpm test:e2e`. Expected: all PASS on both apps. A failure here means Task 4 wiring is wrong: fix it there.
- [ ] **Step 3:** Commit `test: playwright foundation e2e for both apps`.

### Task 9: Sentry with PII scrubbing

**Files:**
- Create: `packages/config/src/sentry.ts`, `packages/config/test/sentry.test.ts`, `apps/*/instrumentation.ts`, `apps/*/instrumentation-client.ts`
- Modify: both `next.config.ts` (wrap with `withSentryConfig`, `tunnelRoute: '/monitoring'`, source-map upload only when `SENTRY_AUTH_TOKEN` is set; `silent` unless CI)

**Interfaces:**
- Produces: `scrubEvent<E extends SentryLikeEvent>(event: E): E`. Deletes `request.cookies`, `request.data`, `user` (keeps `user.id` only), `request.headers.authorization`/`cookie`/`x-paystack-signature`/`x-vercel-protection-bypass`, and replaces the query string in `request.url` and `request.query_string` with `[scrubbed]`. Also `sentryBaseOptions(app: AppName)`: `{ sendDefaultPii: false, beforeSend: scrubEvent, beforeSendTransaction: scrubEvent, tracesSampleRate: 0.1, environment: VERCEL_ENV ?? 'development' }`. Sentry is disabled when no DSN is set (local dev, CI).

- [ ] **Step 1: Failing tests:** an event with cookie, authorization header, `?phone=0244…&code=123456` in the URL, `user.email` and `request.data` comes out with none of those values anywhere in `JSON.stringify(result)`. `user.id` survives. `sendDefaultPii` is `false`.
- [ ] **Step 2:** Run (FAIL), implement, run (PASS).
- [ ] **Step 3:** `pnpm build` passes with no `SENTRY_*` set. Re-run `pnpm test:e2e` (the tunnel route must not add CSP violations).
- [ ] **Step 4:** Commit `feat: sentry with pii scrubbing and tunnel`.

### Task 10: CI

**Files:**
- Create: `.github/workflows/ci.yml`

**Interfaces:**
- One job `ci` on `pull_request` and `push` to `main`, ubuntu-latest, Node 24, pnpm via `pnpm/action-setup`, a `postgres:18-alpine` service (`suitup`/`suitup`, db `suitup_test`, port 5433), env `CI=true`, `TEST_DATABASE_URL`, `DATABASE_URL` (same local service). Turbo cache via `actions/cache` on `.turbo`. `permissions: contents: read`. `concurrency` cancels superseded runs.
- Steps in order: `pnpm install --frozen-lockfile` → `pnpm format --check` → `pnpm typecheck` → `pnpm lint` → `pnpm db:check` → `pnpm db:migrate` (against the service DB) → `pnpm test` → `pnpm build` → `pnpm exec playwright install --with-deps chromium` → `pnpm test:e2e` → `pnpm audit --prod --audit-level high`. Upload `playwright-report` on failure.

- [ ] **Step 1:** Write the workflow. Push the branch and open a draft PR `Phase 0: foundation`.
- [ ] **Step 2:** Expected: the `ci` job is green. If `pnpm audit` flags something, record it in the PR with the reasoning. Don't bypass it silently.
- [ ] **Step 3:** Commit `ci: github actions pipeline` (with any fixes).

### Task 11: Vercel, Neon preview branch and the deploy runbook

**Files:**
- Create: `apps/web/vercel.json`, `apps/admin/vercel.json`, `docs/runbooks/deploy.md`

**Interfaces:**
- `apps/web/vercel.json`: `{ "$schema": "https://openapi.vercel.sh/vercel.json", "framework": "nextjs", "regions": ["fra1"], "installCommand": "pnpm install --frozen-lockfile", "ignoreCommand": "npx turbo-ignore" }`
- `apps/admin/vercel.json`: same, plus `"buildCommand": "pnpm --filter @suitup/db db:migrate && pnpm build"` (D5). `db:migrate` uses `DATABASE_URL_UNPOOLED`.
- `deploy.md`: the Developer-actions steps above, how env vars arrive (`vercel env pull`), "never paste connection strings", the D5 rule, how to read migration state in the Neon console, and the `ALLOW_INDEXING` switch (a launch-checklist item).

- [ ] **Step 1:** Write the files. **Pause:** ask the developer to do the Task 11 developer actions. Then push.
- [ ] **Step 2: Verify on the PR's previews:**
  - both preview URLs render the placeholder; `/api/health` → `{"status":"ok","db":"up"}` (using the bypass header if Deployment Protection is on)
  - the admin build log shows the migration applied; the Neon console shows a `preview/phase-0/foundation` branch with `citext`, `pg_trgm` and the drizzle migrations table holding one row
  - Function region is `fra1` (deployment → Functions tab)
  - run the Playwright suite against each preview: `E2E_BASE_URL=<preview> pnpm --filter @suitup/web test:e2e`; PASS
- [ ] **Step 3:** **securityheaders.com grade A.** Previews behind Deployment Protection can't be scanned, so scan the production `*.vercel.app` URL of each project once `main` deploys the placeholder (still `noindex`, D7). Or, if you'd rather nothing hits production yet, run the scan on a preview with protection briefly turned off. Record the grades in the PR.
- [ ] **Step 4:** Commit `chore: vercel config (fra1) and deploy runbook`.

### Task 12: Finalise commands and close the phase

**Files:**
- Modify: `CLAUDE.md` § Commands (drop "(finalised in Phase 0)", add `pnpm test:e2e`, `pnpm db:check`, `pnpm db:start` / `pnpm db:stop`), `README.md` (prerequisites + quick start, 15 lines max)

- [ ] **Step 1:** Edit both files. From a clean clone, run `pnpm install && pnpm db:start && pnpm db:migrate && pnpm test && pnpm dev`. Expected: every step works as documented.
- [ ] **Step 2:** Run `/code-review` on the branch and fix confirmed findings.
- [ ] **Step 3:** Commit `docs: finalise commands`. Mark the PR ready for review. **Stop** and report to the developer: what was built, how it was verified, anything left or risky (including the Q3 CSP decision for Phase 4).

---

## Done-when mapping (Implementation plan § Phase 0)

| Criterion | Proven by |
|---|---|
| Both apps deploy to preview with a placeholder page | Task 11 Step 2 |
| CI green | Task 10 |
| A migration runs on a Neon preview branch | Task 11 Step 2 (build log + Neon console) |
| securityheaders.com grade A | Task 11 Step 3 |
| Monorepo, configs, import boundaries, `no-floating-promises` | Tasks 1–2 |
| Drizzle, pooled + direct URLs, citext/pg_trgm, uuidv7 | Tasks 5–6 |
| Local Postgres (`embedded-postgres`, replaces Docker Compose per D10), `.env.example`, `pnpm dev` on 3000/3001 | Tasks 3, 5 |
| Vitest real-Postgres + rollback, Playwright, MSW | Tasks 6, 8 |
| Headers baseline, Sentry | Tasks 4, 9 |

**Out of scope for Phase 0** (later phases): all domain tables, DB roles/grants and audit triggers (Phase 1), auth (Phase 2), fonts/UI (Phase 4), Upstash, BotID, Workflow, Schedules, Blob.
