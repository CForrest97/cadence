import { createTask, deleteTask, updateTask } from './task-api.ts';

import type { Task, TaskFields } from '../task-types.ts';

type EditableTask = Pick<Task, 'id' | 'title' | 'category' | 'version'> & { interval: string };

type RunMutation = (
  action: () => Promise<void>,
  message: string,
  button: HTMLButtonElement,
) => Promise<void>;

export function bindTaskDialog(runMutation: RunMutation) {
  const dialog = document.querySelector<HTMLDialogElement>('#task-dialog')!;
  const form = dialog.querySelector<HTMLFormElement>('#task-form')!;
  const heading = dialog.querySelector<HTMLElement>('#dialog-title')!;
  const formError = dialog.querySelector<HTMLElement>('#form-error')!;
  const saveButton = dialog.querySelector<HTMLButtonElement>('#save-task')!;
  const deleteButton = dialog.querySelector<HTMLButtonElement>('#delete-task')!;
  const title = form.querySelector<HTMLInputElement>('[name="title"]')!;
  const category = form.querySelector<HTMLSelectElement>('[name="category"]')!;
  const interval = form.querySelector<HTMLInputElement>('[name="interval_days"]')!;
  let editing: EditableTask | undefined;

  function open(task?: EditableTask) {
    editing = task;
    form.reset();
    showError('');
    heading.textContent = task ? 'Edit task' : 'New task';
    deleteButton.hidden = !task;
    if (task) {
      title.value = task.title;
      category.value = task.category;
      interval.value = task.interval;
    }
    dialog.showModal();
    title.focus();
  }

  function showError(message: string) {
    formError.textContent = message;
    formError.hidden = !message;
  }

  function setPending(pending: boolean) {
    saveButton.disabled = pending;
    deleteButton.disabled = pending;
  }

  dialog.querySelector('#close-dialog')!.addEventListener('click', () => {
    if (!saveButton.disabled) dialog.close();
  });
  dialog.addEventListener('cancel', (event) => {
    if (saveButton.disabled) event.preventDefault();
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const fields: TaskFields = {
      title: title.value,
      category: category.value,
      interval_days: Number(interval.value),
    };
    const task = editing;
    if (task) {
      void runMutation(
        () => updateTask(task.id, { ...fields, version: task.version }),
        'Task updated.',
        saveButton,
      );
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
