import { createTask, deleteTask, updateTask } from './task-api.js';

export function bindTaskDialog(runMutation) {
  const dialog = document.querySelector('#task-dialog');
  const form = dialog.querySelector('#task-form');
  const heading = dialog.querySelector('#dialog-title');
  const formError = dialog.querySelector('#form-error');
  const saveButton = dialog.querySelector('#save-task');
  const deleteButton = dialog.querySelector('#delete-task');
  let editing;

  function open(task) {
    editing = task;
    form.reset();
    showError('');
    heading.textContent = task ? 'Edit task' : 'New task';
    deleteButton.hidden = !task;
    if (task) {
      form.elements.namedItem('title').value = task.title;
      form.elements.namedItem('category').value = task.category;
      form.elements.namedItem('interval_days').value = task.interval;
    }
    dialog.showModal();
    form.elements.namedItem('title').focus();
  }

  function showError(message) {
    formError.textContent = message;
    formError.hidden = !message;
  }

  function setPending(pending) {
    saveButton.disabled = pending;
    deleteButton.disabled = pending;
  }

  dialog.querySelector('#close-dialog').addEventListener('click', () => {
    if (!saveButton.disabled) dialog.close();
  });
  dialog.addEventListener('cancel', (event) => {
    if (saveButton.disabled) event.preventDefault();
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(form));
    fields.interval_days = Number(fields.interval_days);
    const task = editing;
    if (task) {
      fields.version = task.version;
      void runMutation(() => updateTask(task.id, fields), 'Task updated.', saveButton);
    } else {
      void runMutation(() => createTask(fields), 'Task added.', saveButton);
    }
  });

  deleteButton.addEventListener('click', () => {
    const task = editing;
    if (!task || !window.confirm('Delete this task? Its past completions will remain in History.'))
      return;
    void runMutation(() => deleteTask(task.id, task.version), 'Task deleted.', deleteButton);
  });

  return {
    open,
    close: () => dialog.close(),
    isOpen: () => dialog.open,
    showError,
    setPending,
  };
}
