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

### Bootstrap and credentials

Confirm in the infra repository that commit `9972f34` was applied and that `tofu-cadence-token` and the `tofu-cadence-state` R2 bucket exist before initialising the Cadence backend. The account owner should roll the account token when setting it up. The token needs account-scoped Workers Scripts Write, D1 Write, and Access: Apps and Policies Edit, Zone Read for `craigforrest.co.uk`, and read/write access scoped to the state bucket. Bucket access must allow deleting lockfile objects.

Set these in the Cadence GitHub **production** environment.

| Setting | Type | Value |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | Secret | Raw value of the rolled account token |
| `AWS_ACCESS_KEY_ID` | Secret | ID of the account token |
| `AWS_SECRET_ACCESS_KEY` | Secret | SHA-256 hex digest of the rolled token's raw value |
| `CLOUDFLARE_ACCOUNT_ID` | Secret | The Cloudflare account ID |
| `ACCESS_EMAIL` | Secret | The owner's exact login email |
| `CLOUDFLARE_ZONE_ID` | Variable | The zone ID for `craigforrest.co.uk` |
| `ACCESS_TEAM_DOMAIN` | Variable | The existing Zero Trust team's hostname, without a scheme or slash |

### Plan and apply

Use OpenTofu 1.12.x. For a local run, copy `infra/backend.hcl.example` to `infra/backend.hcl` and substitute the account ID. Set the Cloudflare and AWS token credentials in your shell environment. Supply the four OpenTofu inputs using private tfvars or `TF_VAR_cloudflare_account_id`, `TF_VAR_cloudflare_zone_id`, `TF_VAR_access_team_domain`, and `TF_VAR_owner_email`.

After the bootstrap is confirmed, run the following from the repository root.

```sh
tofu -chdir=infra init -backend-config=backend.hcl
tofu -chdir=infra fmt -check -recursive
tofu -chdir=infra validate
tofu -chdir=infra plan -out=initial.tfplan
tofu -chdir=infra show initial.tfplan
```

Review the saved plan and apply it with `tofu -chdir=infra apply initial.tfplan`. State lives in R2 at `tofu-cadence-state/terraform.tfstate` with S3 lockfile locking. Keep local state, backend configuration, and plan files private. If any Cadence resources already exist, import them into the matching OpenTofu resources before applying a plan that would create duplicates.

**Plan Cadence infrastructure** can also run manually on `main` after you confirm the bootstrap in its workflow inputs. It checks the active account token and R2 bucket, then runs a plan and publishes resource actions in the job summary. To apply, create and review a saved plan locally with the commands above.

## App deployment

After applying, run `tofu -chdir=infra output -json github_actions_variables`. Add `CADENCE_D1_DATABASE_ID` and `ACCESS_AUD` from the output as **production** variables and keep `ACCESS_TEAM_DOMAIN` set to the same value used in the plan. The deployment uses the existing Cloudflare secrets and `ACCESS_EMAIL` from that environment.

**Deploy Cadence** runs on pushes to `main` and can also be run manually on that branch. It applies D1 migrations and ships the Worker code and Access secrets to the provisioned Worker.

After deployment, check that the home page and `/api/dashboard` require sign-in when signed out. Sign in as the owner and check that creating and completing a task works. The Worker validates the Access token before serving app assets or data. It denies requests if the Access settings are missing, and the production Worker has both `workers.dev` and preview URLs disabled.
