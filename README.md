# Cadence

Cadence is a private review list for recurring tasks. New tasks are due immediately. Review ranks due tasks by days overdue divided by their repeat interval, highest first. Ties go to the shortest repeat interval, then the earliest due date, then the oldest task. You can complete any due task directly from Review. Completing a task records it in History and schedules its return the specified number of calendar days later in Europe/London. Editing an interval can change how a task ranks immediately and applies to its schedule after the next completion. Deleting a task stops it recurring and preserves its past completions.

## Local development

Use Node.js 22.13+ on the 22.x release line, or Node.js 24 or newer, with npm.

```sh
npm ci
npm run db:local
npm run dev
```

Open `http://127.0.0.1:3000`. Local development uses a local D1 database and loopback-only access without a Cloudflare login. `npm run dev` builds Astro and serves the built Worker. Restart it after editing source files.

Run `npm run format` to apply Prettier formatting. Run `npm run typecheck` to generate Cloudflare binding types and check the TypeScript and Astro source. Pull requests run formatting, linting, type checking, and the production build, along with GitHub Actions linting and OpenTofu validation.

Review, All tasks, and History render on the server from `src/pages/`. UI components live in `src/components/`. The browser code in `src/client/` handles the task dialog and submits changes through the existing API. `src/server/` contains the D1 queries, Review ranking, and access checks. The Worker checks access before Astro handles pages and assets.

## Private Cloudflare infrastructure

OpenTofu manages Cadence's Worker, D1 database, owner-only Access application and policy, and the Custom Domain `cadence.craigforrest.co.uk`. Use the existing Cloudflare account, DNS zone and Zero Trust team. The team needs at least one working login method, such as Cloudflare One-time PIN.

### Bootstrap and credentials

Confirm in the infra repository that commit `9972f34` was applied and that `tofu-cadence-token` and the `tofu-cadence-state` R2 bucket exist before initialising the Cadence backend. The account owner should roll the account token when setting it up. The token needs account-scoped Workers Scripts Write, D1 Write, and Access: Apps and Policies Edit, Zone Read for `craigforrest.co.uk`, and read/write access scoped to the state bucket. Bucket access must allow deleting lockfile objects.

Set these in the Cadence GitHub repository under **Settings → Secrets and variables → Actions**. Use repository secrets and variables.

| Setting                 | Type              | Value                                                                                                              |
| ----------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------ |
| `CLOUDFLARE_API_TOKEN`  | Secret            | Raw value of the rolled account token                                                                              |
| `AWS_ACCESS_KEY_ID`     | Secret            | ID of the account token                                                                                            |
| `AWS_SECRET_ACCESS_KEY` | Secret            | SHA-256 hex digest of the rolled token's raw value                                                                 |
| `CLOUDFLARE_ACCOUNT_ID` | Secret            | The Cloudflare account ID                                                                                          |
| `ACCESS_EMAIL`          | Secret            | The owner's exact login email                                                                                      |
| `ACCESS_TEAM_DOMAIN`    | Optional variable | The Zero Trust team hostname. Omit it if the token has Access: Organizations, Identity Providers, and Groups Read. |

### Plan and apply

Use OpenTofu 1.12.x. For a local run, copy `infra/backend.hcl.example` to `infra/backend.hcl` and substitute the account ID. Set the Cloudflare and AWS token credentials in your shell environment. Supply the two OpenTofu inputs using private tfvars or `TF_VAR_cloudflare_account_id` and `TF_VAR_owner_email`. OpenTofu finds the zone by its name and account.

After the bootstrap is confirmed, run the following from the repository root.

```sh
tofu -chdir=infra init -backend-config=backend.hcl
tofu -chdir=infra fmt -check -recursive
tofu -chdir=infra validate
tofu -chdir=infra plan -out=initial.tfplan
tofu -chdir=infra show initial.tfplan
```

Review the saved plan and apply it with `tofu -chdir=infra apply initial.tfplan`. State lives in R2 at `tofu-cadence-state/terraform.tfstate` with S3 lockfile locking. Keep local state, backend configuration, and plan files private. If any Cadence resources already exist, import them into the matching OpenTofu resources before applying a plan that would create duplicates.

**Plan or apply Cadence infrastructure** runs manually on `main` after you confirm the bootstrap. Run it with the approval field blank, then review the resource actions in the job summary. To create the initial resources through GitHub, run it again with the reviewed plan actions SHA-256. The workflow compares the new saved plan’s actions to that value and applies only creates of the Cadence resources. Review other changes with a local saved plan.

## App deployment

After applying, the deployment looks up the D1 database by name and the Access audience by hostname using the existing Cloudflare token. For the Zero Trust team hostname, it uses `ACCESS_TEAM_DOMAIN` if set or queries the Zero Trust organization when the token has read access.

**Deploy Cadence** runs on pushes to `main` and can also be run manually on that branch. It applies D1 migrations and ships the Worker code and Access secrets to the provisioned Worker.

After deployment, check that the home page and `/api/dashboard` require sign-in when signed out. Sign in as the owner and check that creating and completing a task works. The Worker validates the Access token before serving app assets or data. It denies requests if the Access settings are missing, and the production Worker has both `workers.dev` and preview URLs disabled.
