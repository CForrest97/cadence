async function sendTaskMutation(path, method, data) {
  const response = await fetch('/api/tasks' + path, {
    method,
    redirect: 'manual',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (response.status === 403 || response.type === 'opaqueredirect') {
    throw new Error('Your session may have ended. Reload to sign in again.');
  }
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new TaskRequestError(result?.error ?? 'Cadence could not complete that request.', response.status);
  }
}

class TaskRequestError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export function createTask(fields) {
  return sendTaskMutation('', 'POST', fields);
}

export function updateTask(id, fields) {
  return sendTaskMutation(`/${id}`, 'PUT', fields);
}

export function deleteTask(id, version) {
  return sendTaskMutation(`/${id}`, 'DELETE', { version });
}

export function completeTask(id, version) {
  return sendTaskMutation(`/${id}/complete`, 'POST', { version });
}
