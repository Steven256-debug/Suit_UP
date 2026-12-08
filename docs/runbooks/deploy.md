# Deploy runbook

How Suit UP reaches Vercel and Neon. Written for the developer. Never paste a connection string, token or DSN into chat, an issue, a commit or a log.

## One-time setup (developer, in your own accounts)

1. **Vercel projects.** Import the GitHub repo twice:
   - `suitup-web`: root directory `apps/web`
   - `suitup-admin`: root directory `apps/admin`

   For both: Node.js 24.x, Functions region `fra1` (also pinned in each `vercel.json`).
2. **Neon.** In either project: Storage → Create Database → Neon, region **Frankfurt (aws-eu-central-1)**, Postgres 18. Connect it to **both** projects with **preview branching on**. In the Neon console, turn **scale-to-zero off** on the production branch.
3. **Sentry.** One org with projects `suitup-web` and `suitup-admin`. In each Vercel project, add `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` and `SENTRY_PROJECT`. Without a DSN, Sentry stays off. Without an auth token, source maps aren't uploaded.
4. **GitHub.** Actions enabled. After the first green run, protect `main` and require the `ci` job.

## Environment variables

- The Neon integration injects `DATABASE_URL` (pooled, used by the apps) and `DATABASE_URL_UNPOOLED` (direct, used only by migrations) for every environment, with a separate Neon branch per preview.
- To work locally against hosted values: `vercel link`, then `vercel env pull .env.local` inside `apps/web` and `apps/admin`. Both files are git-ignored.
- For the local database, copy `.env.example` to `.env.local` at the repo root **and** in `apps/web` and `apps/admin` (Next.js reads env from the app folder).
- Tests never read `DATABASE_URL`. They use `TEST_DATABASE_URL` and refuse any database whose name doesn't end in `_test`, or any non-local host outside CI.

## Migrations (plan D5)

- Migrations run **only in the admin project's build** (`apps/admin/vercel.json` → `pnpm --filter @suitup/db db:migrate && pnpm build`), against `DATABASE_URL_UNPOOLED`. The web build never migrates, so two builds can't migrate the same Neon branch at once.
- Re-running is a no-op: applied migrations are skipped (redeploys are safe).
- To check migration state: Neon console → branch → Tables → schema `drizzle`, table `__drizzle_migrations` (one row per applied migration). Preview deployments get their own branch named after the git branch, e.g. `preview/phase-0/foundation`.
- Revisit in Phase 1, when the `migrator` role arrives (schema § 7: migrator credentials in CI only).

## Indexing switch (launch checklist)

Every deployment sends `X-Robots-Tag: noindex, nofollow` and a disallow-all `robots.txt` unless `ALLOW_INDEXING=true` is set on **suitup-web Production**. Set it only at launch, once no setting or page is still marked `placeholder`. The admin is never indexable.

## Checking a deployment

- Placeholder page renders, and `GET /api/health` returns `{"status":"ok","db":"up"}`. With Deployment Protection on, send the `x-vercel-protection-bypass` header.
- Deployment → Functions tab shows region `fra1`.
- Run the e2e suite against it: `E2E_BASE_URL=<url> VERCEL_AUTOMATION_BYPASS_SECRET=<secret> pnpm --filter @suitup/web test:e2e` (and the same for admin).
- Security headers: scan the production `*.vercel.app` URL at securityheaders.com (previews behind protection can't be scanned).
