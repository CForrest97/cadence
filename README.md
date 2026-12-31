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

## Private Cloudflare infrastructure

OpenTofu manages Cadence's Worker, D1 database, owner-only Access application and policy, and the Custom Domain `cadence.craigforrest.co.uk`. Use the existing Cloudflare account, DNS zone and Zero Trust team. The team needs at least one working login method, such as Cloudflare One-time PIN.

Use a separate Cloudflare API token for OpenTofu with **Workers Scripts Write**, **D1 Write**, **Access: Apps and Policies Write** at account scope and **Zone Read** for `craigforrest.co.uk`. Set it as `CLOUDFLARE_API_TOKEN` in the environment where you run OpenTofu. Supply `cloudflare_account_id`, `cloudflare_zone_id`, `access_team_domain`, and `owner_email` through a private tfvars file or `TF_VAR_*` environment variables.

```sh
tofu -chdir=infra init
tofu -chdir=infra plan
tofu -chdir=infra apply
tofu -chdir=infra output -json github_actions_variables
```

Keep OpenTofu state private because it contains the owner's email and infrastructure configuration. Use the same state for subsequent changes. If you already created a Cadence resource, import it into the matching OpenTofu resource before applying.

## App deployment

Add the three keys from `github_actions_variables` as GitHub Actions repository **variables**. Keep `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` as repository **secrets**, and set the `ACCESS_EMAIL` secret to the same address as `owner_email`. The deployment token needs **Workers Scripts Write** and **D1 Write** for the Cadence account.

**Deploy Cadence** runs on pushes to `main` and can also be run manually on that branch. It applies D1 migrations and ships the Worker code and Access secrets to the provisioned Worker.

After deployment, check that the home page and `/api/dashboard` require sign-in when signed out. Sign in as the owner and check that creating and completing a task works. The Worker validates the Access token before serving app assets or data. It denies requests if the Access settings are missing, and the production Worker has both `workers.dev` and preview URLs disabled.
