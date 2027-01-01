import { createRemoteJWKSet, jwtVerify } from 'jose';

const SITE = 'cadence.craigforrest.co.uk';
const keySets = new Map();

export async function isAuthorized(request, env, url) {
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
  if (!keySets.has(issuer)) {
    keySets.set(issuer, createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer)));
  }
  try {
    const { payload } = await jwtVerify(assertion, keySets.get(issuer), {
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
