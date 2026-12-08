# Suit UP Ghana

Storefront, service bookings, admin and shop POS for Suit UP Ghana. Specs: [docs/README.md](docs/README.md). Deploys: [docs/runbooks/deploy.md](docs/runbooks/deploy.md).

**Prerequisites:** Node 24–26, pnpm (version pinned in `package.json`). Postgres comes with the repo (`embedded-postgres`), so no Docker is needed. On Windows, keep the repo outside OneDrive.

```sh
pnpm install
cp .env.example .env.local                 # also copy it into apps/web and apps/admin
pnpm db:start && pnpm db:migrate           # local Postgres on 127.0.0.1:5433
pnpm test                                  # unit + real-Postgres tests
pnpm dev                                   # web http://localhost:3000, admin http://localhost:3001
pnpm exec playwright install chromium && pnpm test:e2e
```
