# Cadence

Cadence is a private review stack for recurring tasks. New tasks are due immediately. Review puts the earliest due date first, with older tasks first when dates tie. Completing a task records it in History and schedules its return the specified number of calendar days later in Europe/London. Editing an interval changes the schedule after the next completion. Deleting a task stops it recurring and preserves its past completions.

## Local development

Use Node.js 22 or newer and npm.

```sh
npm ci
npm run db:local
npm run dev
```

Open `http://127.0.0.1:3000`. Local development uses a local D1 database and loopback-only access without a Cloudflare login. `npm run build` bundles the Worker in dry-run mode.

## Private Cloudflare deployment

1. In Cloudflare Zero Trust, create a self-hosted Access application for the entire `cadence.craigforrest.co.uk` hostname. Add a single Allow policy including your exact email address. Use an identity provider you control or Cloudflare One-time PIN. Check that the application has no Bypass, Everyone or public allow policy.
2. Create a D1 database called `cadence` in that account. Use the Cloudflare dashboard or run `npx wrangler d1 create cadence` with an authenticated Wrangler.
3. Add these settings under **Settings → Secrets and variables → Actions** in the GitHub repository.

   | Setting | Type | Value |
   | --- | --- | --- |
   | `CLOUDFLARE_API_TOKEN` | Secret | Wrangler token with Workers Scripts Write, D1 Write and Zone Read |
   | `CLOUDFLARE_ACCOUNT_ID` | Secret | The Cloudflare account ID |
   | `ACCESS_EMAIL` | Secret | The exact email allowed by the Access policy |
   | `CADENCE_D1_DATABASE_ID` | Variable | The ID of the production D1 database |
   | `ACCESS_TEAM_DOMAIN` | Variable | The Zero Trust team's `<team>.cloudflareaccess.com` domain, without a scheme or slash |
   | `ACCESS_AUD` | Variable | The Access application's 64-character Application Audience (AUD) tag |

4. The **Deploy Cadence** workflow runs on pushes to `main` and can also be run manually from **Actions** on `main`. It builds the Worker, applies D1 migrations and deploys with the private Access settings as Worker secrets.

5. Visit the hostname while signed out and confirm that Access requires authentication for both the home page and `/api/dashboard`. Sign in as the allowed user and check that creating and completing a task works. Keep the Worker’s `workers_dev` and preview URLs disabled and leave `CADENCE_LOCAL_DEV` unset in production.

The Worker verifies the Access JWT and owner email before serving the app, assets or API. It denies requests when Access settings are missing. Task data and completions are stored in the bound D1 database. The production Wrangler file and local D1 data are Git-ignored.
