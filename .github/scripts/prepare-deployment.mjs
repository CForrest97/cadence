import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const hostname = 'cadence.craigforrest.co.uk';
const teamHostname = /^[a-z0-9-]+\.cloudflareaccess\.com$/;

async function configure() {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const email = process.env.ACCESS_EMAIL?.trim();
  const teamOverride = process.env.ACCESS_TEAM_DOMAIN?.trim();
  if (!/^[a-f0-9]{32}$/i.test(account ?? ''))
    throw new Error('Set the repository CLOUDFLARE_ACCOUNT_ID secret.');
  if (!token) throw new Error('Set the repository CLOUDFLARE_API_TOKEN secret.');
  if (!/^[^\s@]+@[^\s@]+$/.test(email ?? ''))
    throw new Error('Set the repository ACCESS_EMAIL secret.');
  if (teamOverride && !teamHostname.test(teamOverride)) {
    throw new Error('Set ACCESS_TEAM_DOMAIN to the Zero Trust hostname without a scheme or slash.');
  }

  const config = JSON.parse(await readFile('wrangler.jsonc', 'utf8'));
  const [database] = config.d1_databases;
  const api = new URL('https://api.cloudflare.com/client/v4/accounts/' + account + '/');
  async function get(path, label, forbiddenHint) {
    let response;
    try {
      response = await fetch(new URL(path, api), {
        headers: { Authorization: 'Bearer ' + token },
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      throw new Error('Could not reach Cloudflare to look up ' + label + '.');
    }
    if (response.status === 403 && forbiddenHint) throw new Error(forbiddenHint);
    if (!response.ok)
      throw new Error('Cloudflare could not look up ' + label + ' (HTTP ' + response.status + ').');
    const body = await response.json();
    if (!body.success) throw new Error('Cloudflare could not look up ' + label + '.');
    return body.result;
  }

  const [databases, applications] = await Promise.all([
    get(
      'd1/database?name=' + encodeURIComponent(database.database_name),
      'the Cadence D1 database',
    ),
    get(
      'access/apps?domain=' + encodeURIComponent(hostname) + '&exact=true',
      'the Cadence Access application',
    ),
  ]);

  const matchingDatabases = databases.filter((item) => item.name === database.database_name);
  const matchingApps = applications.filter(
    (item) => item.domain === hostname && item.type === 'self_hosted',
  );
  const databaseId = matchingDatabases[0]?.uuid;
  const audience = matchingApps[0]?.aud;
  if (
    matchingDatabases.length !== 1 ||
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(databaseId ?? '') ||
    databaseId === database.database_id
  ) {
    throw new Error('Expected exactly one Cadence D1 database. Apply the OpenTofu plan first.');
  }
  if (matchingApps.length !== 1 || !/^[a-f0-9]{64}$/i.test(audience ?? '')) {
    throw new Error(
      'Expected exactly one self-hosted Cadence Access application. Apply the OpenTofu plan first.',
    );
  }

  const team =
    teamOverride ||
    (
      await get(
        'access/organizations',
        'the Zero Trust team',
        'Set the repository ACCESS_TEAM_DOMAIN variable or give the token Access: Organizations, Identity Providers, and Groups Read.',
      )
    ).auth_domain;
  if (!teamHostname.test(team ?? ''))
    throw new Error('Cloudflare returned an invalid Zero Trust team hostname.');

  database.database_id = databaseId;
  await writeFile('wrangler.production.jsonc', JSON.stringify(config, null, 2) + '\n', {
    mode: 0o600,
  });
  await writeFile(
    join(process.env.RUNNER_TEMP, 'cadence-worker-secrets.json'),
    JSON.stringify({ ACCESS_AUD: audience, ACCESS_TEAM_DOMAIN: team, ACCESS_EMAIL: email }) + '\n',
    { mode: 0o600 },
  );
}

try {
  await configure();
} catch (error) {
  const prefix = process.env.GITHUB_ACTIONS === 'true' ? '::error::' : '';
  console.error(prefix + error.message);
  process.exitCode = 1;
}
