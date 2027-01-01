import { completeTask, deleteCompletion } from './task-api.js';
import { bindTaskDialog } from './task-dialog.js';

const legacyPaths = { '#review': '/', '#tasks': '/tasks', '#history': '/history' };
if (location.pathname === '/' && Object.hasOwn(legacyPaths, location.hash)) {
  location.replace(legacyPaths[location.hash] + location.search);
} else {
  bindWorkspace();
}

function bindWorkspace() {
  const notice = document.querySelector('#notice');
  const taskDialog = bindTaskDialog(runMutation);
  let pending = false;
  let openerTaskId;

  function showNotice(message) {
    notice.textContent = message;
    notice.hidden = !message;
  }

  document.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button || pending) return;

    if (button.hasAttribute('data-new')) {
      openerTaskId = undefined;
      taskDialog.open();
    }
    if (button.dataset.edit) {
      const { edit: id, title, category, interval, version } = button.dataset;
      openerTaskId = id;
      taskDialog.open({ id, title, category, interval, version: Number(version) });
    }
    if (button.dataset.complete) {
      const { complete: id, version } = button.dataset;
      const row = button.closest('.row-actionable');
      const neighbor = row?.nextElementSibling ?? row?.previousElementSibling;
      const nextId = neighbor?.querySelector('[data-complete]')?.dataset.complete;

      void runMutation(
        () => completeTask(id, Number(version)),
        'Task completed. It’s scheduled for its next interval.',
        button,
        nextId,
      );
    }
    if (button.dataset.deleteCompletion) {
      if (
        !window.confirm(
          'Delete this completion from History? Deleting the latest completion also restores the task’s due date.',
        )
      )
        return;

      const row = button.closest('.row');
      const neighbor = row.nextElementSibling ?? row.previousElementSibling;
      const nextId = neighbor?.querySelector('[data-delete-completion]')?.dataset.deleteCompletion;

      void runMutation(
        () => deleteCompletion(button.dataset.deleteCompletion),
        'Completion deleted.',
        button,
        nextId,
      );
    }
  });

  async function runMutation(action, message, button, nextId) {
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
        if (error.status !== 409) throw error;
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
      if (taskDialog.isOpen()) taskDialog.showError(error.message);
      else showNotice(error.message);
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
  const replacements = regions.map((id) => page.getElementById(id));
  if (replacements.some((region) => !region)) {
    throw new Error('Your workspace could not be refreshed. Reload to see the latest tasks.');
  }
  regions.forEach((id, index) => document.getElementById(id).replaceWith(replacements[index]));
}

function focusNextAction(attribute, id) {
  const next = id && document.querySelector(`[${attribute}="${CSS.escape(id)}"]`);
  (next || document.querySelector(`[${attribute}]`) || document.querySelector('#new-task')).focus();
}

function focusEditedTask(id) {
  const edited = id && document.querySelector(`[data-edit="${CSS.escape(id)}"]`);
  (edited || document.querySelector('#new-task')).focus();
}
