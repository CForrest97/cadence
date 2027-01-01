import { createRemoteJWKSet, jwtVerify } from 'jose';

const SITE = 'cadence.craigforrest.co.uk';
const keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

export async function isAuthorized(request: Request, env: Cloudflare.Env, url: URL) {
  if (env.CADENCE_LOCAL_DEV === '1' && url.hostname === '127.0.0.1') return true;
  const { ACCESS_TEAM_DOMAIN: team, ACCESS_AUD: audience, ACCESS_EMAIL: owner } = env;
  const assertion = request.headers.get('Cf-Access-Jwt-Assertion');
  if (
    url.hostname !== SITE ||
    !assertion ||
    !owner?.trim() ||
    !audience ||
    !/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(team ?? '')
  )
    return false;

  const issuer = 'https://' + team;
  let keySet = keySets.get(issuer);
  if (!keySet) {
    keySet = createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer));
    keySets.set(issuer, keySet);
  }
  try {
    const { payload } = await jwtVerify(assertion, keySet, {
      issuer,
      audience,
      algorithms: ['RS256'],
      requiredClaims: ['exp', 'iat', 'email'],
    });
    return (
      typeof payload.email === 'string' &&
      payload.email.toLowerCase() === owner.trim().toLowerCase()
    );
  } catch {
    return false;
  }
}
