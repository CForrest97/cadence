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
2. Authenticate Wrangler with your Cloudflare account and run `npx wrangler d1 create cadence`. Copy `wrangler.jsonc` to `wrangler.production.jsonc` and replace the placeholder `database_id` with the ID of the new D1 database.
3. Add this top-level property to `wrangler.production.jsonc` to attach the hostname in your Cloudflare zone.

   ```json
   "routes": [{ "pattern": "cadence.craigforrest.co.uk", "custom_domain": true }]
   ```

4. Add the following as top-level `vars` in the private configuration file, or as Worker variables in Cloudflare.

   | Variable | Value |
   | --- | --- |
   | `ACCESS_TEAM_DOMAIN` | The Zero Trust team's `<team>.cloudflareaccess.com` domain, without a scheme or slash |
   | `ACCESS_AUD` | The Access application's Application Audience (AUD) tag |
   | `ACCESS_EMAIL` | The exact email allowed in the Access policy |

   Apply the schema and deploy from the repo root.

   ```sh
   npx wrangler d1 migrations apply DB --remote --config wrangler.production.jsonc
   npx wrangler deploy --config wrangler.production.jsonc
   ```

5. Visit the hostname while signed out and confirm that Access requires authentication for both the home page and `/api/dashboard`. Sign in as the allowed user and check that creating and completing a task works. Keep the Worker’s `workers_dev` and preview URLs disabled and leave `CADENCE_LOCAL_DEV` unset in production.

The Worker verifies the Access JWT and owner email before serving the app, assets or API. It denies requests when Access settings are missing. Task data and completions are stored in the bound D1 database. The production Wrangler file and local D1 data are Git-ignored.
