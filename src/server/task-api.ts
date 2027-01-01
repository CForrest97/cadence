import { categoryIcons } from '../task-categories.ts';
import {
  completeTask,
  createTask,
  deleteCompletion,
  deleteTask,
  loadDashboard,
  updateTask,
} from './tasks.ts';

type Mutation = { action: 'create' } | { action: 'edit' | 'delete' | 'complete'; id: string };

const taskPath = /^\/api\/tasks\/([0-9a-f-]{36})(\/complete)?$/;
const completionPath =
  /^\/api\/completions\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

function error(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

const invalidTask = () =>
  error('Enter a title, a category and an interval from 1 to 3650 days.', 400);

const pageUnavailable = () => error('Page unavailable.', 404);

function mutationFor(method: string, pathname: string): Mutation | undefined {
  if (method === 'POST' && pathname === '/api/tasks') return { action: 'create' };

  const match = pathname.match(taskPath);
  if (!match) return;
  const [, id, completion] = match;
  if (completion) return method === 'POST' ? { action: 'complete', id } : undefined;
  if (method === 'PUT') return { action: 'edit', id };
  if (method === 'DELETE') return { action: 'delete', id };
}

async function readJson(request: Request) {
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return;
  const body: unknown = await request.json().catch(() => null);
  return body && typeof body === 'object' ? (body as Record<string, unknown>) : undefined;
}

function validateTask(data: Record<string, unknown>) {
  const title = typeof data.title === 'string' ? data.title.trim() : '';
  const { category, interval_days: days } = data;
  if (
    title &&
    title.length <= 120 &&
    typeof category === 'string' &&
    categoryIcons.has(category) &&
    typeof days === 'number' &&
    Number.isInteger(days) &&
    days >= 1 &&
    days <= 3650
  ) {
    return { title, category, interval_days: days };
  }
}

export async function handleTaskApi(request: Request, db: D1Database, { pathname, origin }: URL) {
  const { method } = request;
  if (method === 'GET' && pathname === '/api/dashboard') {
    return Response.json(await loadDashboard(db));
  }

  if (!['POST', 'PUT', 'DELETE'].includes(method)) return pageUnavailable();
  if (request.headers.get('Origin') !== origin) return error('Request denied.', 403);

  const completion = method === 'DELETE' && pathname.match(completionPath);
  if (completion) {
    await deleteCompletion(db, completion[1]);
    return Response.json({ ok: true });
  }

  const mutation = mutationFor(method, pathname);
  if (!mutation) return pageUnavailable();

  const data = await readJson(request);
  if (!data) return error('Invalid request.', 400);
  if (mutation.action === 'create') {
    const task = validateTask(data);
    if (!task) return invalidTask();
    await createTask(db, task);
    return Response.json({ ok: true }, { status: 201 });
  }

  const { action, id } = mutation;
  const { version } = data;
  if (typeof version !== 'number' || !Number.isSafeInteger(version) || version < 1) {
    return error('Invalid task version.', 400);
  }

  let changed;
  if (action === 'edit') {
    const task = validateTask(data);
    if (!task) return invalidTask();
    changed = await updateTask(db, id, { ...task, version });
  } else if (action === 'delete') {
    changed = await deleteTask(db, id, version);
  } else {
    changed = await completeTask(db, id, version);
  }

  return changed
    ? Response.json({ ok: true })
    : error('This task has changed. The list has been refreshed.', 409);
}
