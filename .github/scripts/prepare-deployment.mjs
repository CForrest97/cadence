import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const required = {
  CADENCE_D1_DATABASE_ID: /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i,
  ACCESS_TEAM_DOMAIN: /^[a-z0-9-]+\.cloudflareaccess\.com$/,
  ACCESS_AUD: /^[a-f0-9]{64}$/i,
  ACCESS_EMAIL: /^[^\s@]+@[^\s@]+$/,
};

const settings = {};
const errors = [];
for (const [name, format] of Object.entries(required)) {
  const value = process.env[name]?.trim();
  if (!value || !format.test(value)) {
    errors.push('Missing or invalid GitHub Actions production setting: ' + name);
  } else {
    settings[name] = value;
  }
}

const { CADENCE_D1_DATABASE_ID: databaseId, ...accessSecrets } = settings;
const config = JSON.parse(await readFile('wrangler.jsonc', 'utf8'));
if (databaseId === config.d1_databases[0].database_id) {
  errors.push('Set CADENCE_D1_DATABASE_ID to the production D1 database ID.');
}
if (errors.length) {
  const prefix = process.env.GITHUB_ACTIONS === 'true' ? '::error::' : '';
  for (const message of errors) console.error(prefix + message);
  process.exit(1);
}

config.d1_databases[0].database_id = databaseId;

await writeFile('wrangler.production.jsonc', JSON.stringify(config, null, 2) + '\n', { mode: 0o600 });
await writeFile(
  join(process.env.RUNNER_TEMP, 'cadence-worker-secrets.json'),
  JSON.stringify(accessSecrets) + '\n',
  { mode: 0o600 },
);
