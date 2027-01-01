import { completeTask, deleteCompletion, TaskRequestError } from './task-api.ts';
import { bindTaskDialog } from './task-dialog.ts';

const legacyPaths = new Map([
  ['#review', '/'],
  ['#tasks', '/tasks'],
  ['#history', '/history'],
]);
const legacyPath = legacyPaths.get(location.hash);
if (location.pathname === '/' && legacyPath) {
  location.replace(legacyPath + location.search);
} else {
  bindWorkspace();
}

function bindWorkspace() {
  const notice = document.querySelector<HTMLElement>('#notice')!;
  const taskDialog = bindTaskDialog(runMutation);
  let pending = false;
  let openerTaskId: string | undefined;

  function showNotice(message: string) {
    notice.textContent = message;
    notice.hidden = !message;
  }

  document.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    if (!button || pending) return;

    if (button.hasAttribute('data-new')) {
      openerTaskId = undefined;
      taskDialog.open();
    }
    if (button.dataset.edit) {
      const { edit: id, title, category, interval, version } = button.dataset;
      if (id && title !== undefined && category !== undefined && interval !== undefined) {
        openerTaskId = id;
        taskDialog.open({ id, title, category, interval, version: Number(version) });
      }
    }
    if (button.dataset.complete) {
      const { complete: id, version } = button.dataset;
      const row = button.closest('.row-actionable');
      const neighbor = row?.nextElementSibling ?? row?.previousElementSibling;
      const nextId =
        neighbor?.querySelector<HTMLButtonElement>('[data-complete]')?.dataset.complete;

      void runMutation(
        () => completeTask(id, Number(version)),
        'Task completed. It’s scheduled for its next interval.',
        button,
        nextId,
      );
    }
    const { deleteCompletion: completionId } = button.dataset;
    if (completionId) {
      if (
        !window.confirm(
          'Delete this completion from History? Deleting the latest completion also restores the task’s due date.',
        )
      )
        return;

      const row = button.closest('.row');
      const neighbor = row?.nextElementSibling ?? row?.previousElementSibling;
      const nextId = neighbor?.querySelector<HTMLButtonElement>('[data-delete-completion]')?.dataset
        .deleteCompletion;

      void runMutation(() => deleteCompletion(completionId), 'Completion deleted.', button, nextId);
    }
  });

  async function runMutation(
    action: () => Promise<void>,
    message: string,
    button: HTMLButtonElement,
    nextId?: string,
  ) {
    if (pending) return;
    pending = true;
    button.disabled = true;
    taskDialog.setPending(true);
    taskDialog.showError('');
    showNotice('');
    const dialogWasOpen = taskDialog.isOpen();

    try {
      let noticeText = message;
      try {
        await action();
      } catch (error) {
        if (!(error instanceof TaskRequestError) || error.status !== 409) throw error;
        noticeText = error.message;
      }

      taskDialog.close();
      await refreshPage();
      showNotice(noticeText);
      if (dialogWasOpen) focusEditedTask(openerTaskId);
      else
        focusNextAction(
          button.dataset.deleteCompletion ? 'data-delete-completion' : 'data-complete',
          nextId,
        );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Cadence could not complete that request.';
      if (taskDialog.isOpen()) taskDialog.showError(message);
      else showNotice(message);
    } finally {
      button.disabled = false;
      taskDialog.setPending(false);
      pending = false;
    }
  }
}

async function refreshPage() {
  const response = await fetch(location.href, { redirect: 'manual' }).catch(() => null);
  if (response?.status === 403 || response?.type === 'opaqueredirect') {
    throw new Error('Your session may have ended. Reload to sign in again.');
  }
  if (!response?.ok)
    throw new Error('Your workspace could not be refreshed. Reload to see the latest tasks.');

  const page = new DOMParser().parseFromString(await response.text(), 'text/html');
  const regions = ['content', 'today', 'nav-count'];
  const replacements = regions.map((id) => {
    const current = document.getElementById(id);
    const next = page.getElementById(id);
    if (!current || !next) {
      throw new Error('Your workspace could not be refreshed. Reload to see the latest tasks.');
    }
    return { current, next };
  });
  replacements.forEach(({ current, next }) => current.replaceWith(next));
}

function focusNextAction(attribute: string, id?: string) {
  const next = id && document.querySelector<HTMLElement>(`[${attribute}="${CSS.escape(id)}"]`);
  (
    next ||
    document.querySelector<HTMLElement>(`[${attribute}]`) ||
    document.querySelector<HTMLElement>('#new-task')
  )?.focus();
}

function focusEditedTask(id?: string) {
  const edited = id && document.querySelector<HTMLElement>(`[data-edit="${CSS.escape(id)}"]`);
  (edited || document.querySelector<HTMLElement>('#new-task'))?.focus();
}
