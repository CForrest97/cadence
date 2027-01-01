import type { TaskFields, TaskVersion } from '../task-types.ts';

async function sendTaskMutation(
  path: string,
  method: 'POST' | 'PUT' | 'DELETE',
  data?: TaskFields | TaskVersion,
) {
  const response = await fetch('/api' + path, {
    method,
    redirect: 'manual',
    headers: data === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (response.status === 403 || response.type === 'opaqueredirect') {
    throw new Error('Your session may have ended. Reload to sign in again.');
  }
  if (!response.ok) {
    const result: { error?: string } | null = await response.json().catch(() => null);
    throw new TaskRequestError(
      result?.error ?? 'Cadence could not complete that request.',
      response.status,
    );
  }
}

export class TaskRequestError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function createTask(fields: TaskFields) {
  return sendTaskMutation('/tasks', 'POST', fields);
}

export function updateTask(id: string, fields: TaskFields & TaskVersion) {
  return sendTaskMutation(`/tasks/${id}`, 'PUT', fields);
}

export function deleteTask(id: string, version: number) {
  return sendTaskMutation(`/tasks/${id}`, 'DELETE', { version });
}

export function completeTask(id: string, version: number) {
  return sendTaskMutation(`/tasks/${id}/complete`, 'POST', { version });
}

export function deleteCompletion(id: string) {
  return sendTaskMutation(`/completions/${id}`, 'DELETE');
}
