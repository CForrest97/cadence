import astro from '@astrojs/cloudflare/entrypoints/server';
import { isAuthorized } from './server/access.ts';
import { secureResponse } from './server/secure-response.ts';
import { handleTaskApi } from './server/task-api.ts';

export default {
  async fetch(request, env, context) {
    const url = new URL(request.url);
    if (!(await isAuthorized(request, env, url))) {
      return secureResponse(new Response('Access denied', { status: 403 }));
    }

    try {
      if (url.pathname.startsWith('/api/')) {
        return secureResponse(await handleTaskApi(request, env.DB, url));
      }
      if (!['GET', 'HEAD'].includes(request.method)) {
        return secureResponse(Response.json({ error: 'Method unavailable.' }, { status: 405 }));
      }
      return secureResponse(await astro.fetch(request, env, context));
    } catch {
      return secureResponse(
        Response.json(
          { error: 'Cadence could not complete that request. Try again.' },
          { status: 500 },
        ),
      );
    }
  },
} satisfies ExportedHandler<Cloudflare.Env>;
