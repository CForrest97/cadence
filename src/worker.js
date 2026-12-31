import { createRemoteJWKSet, jwtVerify } from 'jose';

const SITE = 'cadence.craigforrest.co.uk';
const categories = ['Home', 'Fitness', 'Vietnamese', 'Other'];
const dateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit',
});
const keySets = new Map();

async function isAuthorized(request, env, url) {
  if (env.CADENCE_LOCAL_DEV === '1' && url.hostname === '127.0.0.1') return true;
  const { ACCESS_TEAM_DOMAIN: team, ACCESS_AUD: audience, ACCESS_EMAIL: owner } = env;
  const assertion = request.headers.get('Cf-Access-Jwt-Assertion');
  if (url.hostname !== SITE || !assertion || !owner?.trim() || !audience ||
      !/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(team ?? '')) return false;

  const issuer = 'https://' + team;
  if (!keySets.has(issuer)) {
    keySets.set(issuer, createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer)));
  }
  try {
    const { payload } = await jwtVerify(assertion, keySets.get(issuer), {
      issuer, audience, algorithms: ['RS256'], requiredClaims: ['exp', 'iat', 'email'],
    });
    return typeof payload.email === 'string' &&
      payload.email.toLowerCase() === owner.trim().toLowerCase();
  } catch {
    return false;
  }
}

function json(data, status = 200) {
  return Response.json(data, { status });
}

function secure(response) {
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'private, no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('Content-Security-Policy',
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
  return new Response(response.body, { status: response.status, headers });
}

async function route(request, env, url) {
  const { pathname } = url;
  const method = request.method;
  if (!pathname.startsWith('/api/')) {
    return ['GET', 'HEAD'].includes(method)
      ? env.ASSETS.fetch(request)
      : json({ error: 'Method unavailable.' }, 405);
  }

  const now = new Date();
  const today = dateFormat.format(now);
  const stamp = now.toISOString();
  const db = env.DB;
  if (method === 'GET' && pathname === '/api/dashboard') {
    const [tasks, completions] = await db.batch([
      db.prepare('SELECT * FROM tasks ORDER BY due_on, created_at, id'),
      db.prepare('SELECT * FROM completions ORDER BY completed_at DESC, id DESC'),
    ]);
    return json({ today, tasks: tasks.results, completions: completions.results });
  }

  if (!['POST', 'PUT', 'DELETE'].includes(method)) return json({ error: 'Page unavailable.' }, 404);
  if (request.headers.get('Origin') !== url.origin) return json({ error: 'Request denied.' }, 403);
  const match = pathname.match(/^\/api\/tasks\/([0-9a-f-]{36})(\/complete)?$/);
  const create = method === 'POST' && pathname === '/api/tasks';
  const edit = method === 'PUT' && match && !match[2];
  const remove = method === 'DELETE' && match && !match[2];
  const complete = method === 'POST' && match?.[2];
  if (!create && !edit && !remove && !complete) return json({ error: 'Page unavailable.' }, 404);

  let data;
  try {
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) throw new Error();
    data = await request.json();
    if (!data || typeof data !== 'object') throw new Error();
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }
  if (!create && (!Number.isSafeInteger(data.version) || data.version < 1)) {
    return json({ error: 'Invalid task version.' }, 400);
  }

  let result;
  const id = match?.[1];
  if (create || edit) {
    const title = typeof data.title === 'string' ? data.title.trim() : '';
    const { category, interval_days: days } = data;
    if (!title || title.length > 120 || !categories.includes(category) ||
        !Number.isInteger(days) || days < 1 || days > 3650) {
      return json({ error: 'Enter a title, a category and an interval from 1 to 3650 days.' }, 400);
    }
    if (create) {
      await db.prepare('INSERT INTO tasks (id, title, category, interval_days, due_on, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(crypto.randomUUID(), title, category, days, today, stamp).run();
      return json({ ok: true }, 201);
    }
    result = await db.prepare('UPDATE tasks SET title = ?, category = ?, interval_days = ?, version = version + 1 WHERE id = ? AND version = ?')
      .bind(title, category, days, id, data.version).run();
  } else if (remove) {
    result = await db.prepare('DELETE FROM tasks WHERE id = ? AND version = ?')
      .bind(id, data.version).run();
  } else {
    [result] = await db.batch([
      db.prepare(`INSERT INTO completions (id, task_id, task_title, category, completed_at)
        SELECT ?, id, title, category, ? FROM tasks WHERE id = ? AND version = ? AND due_on <= ?`)
        .bind(crypto.randomUUID(), stamp, id, data.version, today),
      db.prepare(`UPDATE tasks SET due_on = date(?, '+' || interval_days || ' days'), version = version + 1
        WHERE id = ? AND version = ? AND due_on <= ?`)
        .bind(today, id, data.version, today),
    ]);
  }
  return result.meta.changes
    ? json({ ok: true })
    : json({ error: 'This task has changed. The list has been refreshed.' }, 409);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!(await isAuthorized(request, env, url))) {
      return secure(new Response('Access denied', { status: 403 }));
    }

    try {
      return secure(await route(request, env, url));
    } catch {
      return secure(json({ error: 'Cadence could not complete that request. Try again.' }, 500));
    }
  },
};
