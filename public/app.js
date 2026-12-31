const content = document.querySelector('#content');
const notice = document.querySelector('#notice');
const dialog = document.querySelector('#task-dialog');
const form = document.querySelector('#task-form');
const formError = document.querySelector('#form-error');
const deleteButton = document.querySelector('#delete-task');
const saveButton = document.querySelector('#save-task');
const categoryIcons = { Home: 'home', Fitness: 'fitness', Vietnamese: 'language', Other: 'stack' };
const descriptions = {
  review: ['Daily review', 'Make time for the things that tend to slip.'],
  tasks: ['All tasks', 'Manage what repeats and when it comes back.'],
  history: ['History', 'Look back at the tasks you’ve completed.'],
};
let dashboard;
let editing;
let pending = false;

function icon(name) {
  return '<svg aria-hidden="true"><use href="#' + name + '"/></svg>';
}

function escapeHtml(value) {
  const chars = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value).replace(/[&<>"']/g, char => chars[char]);
}

function formatDate(value, options) {
  const dayOnly = value.length === 10;
  return new Intl.DateTimeFormat('en-GB', { ...options, timeZone: dayOnly ? 'UTC' : 'Europe/London' })
    .format(new Date(dayOnly ? value + 'T00:00:00Z' : value));
}

function interval(days) {
  if (days === 1) return 'Daily';
  if (days === 7) return 'Weekly';
  return 'Every ' + days + ' days';
}

function daysOverdue(date) {
  return (Date.parse(dashboard.today) - Date.parse(date)) / 86400000;
}

function dueLabel(date) {
  const delta = daysOverdue(date);
  if (delta === 0) return 'Due today';
  if (delta > 0) return delta + (delta === 1 ? ' day overdue' : ' days overdue');
  return 'Due ' + formatDate(date, { day: 'numeric', month: 'short' });
}

function row(item, { completed = false, canComplete = false } = {}) {
  const category = escapeHtml(item.category);
  const title = escapeHtml(completed ? item.task_title : item.title);
  const detail = completed ? category : category + ' · ' + interval(item.interval_days);
  const date = completed ? formatDate(item.completed_at, { day: 'numeric', month: 'short', year: 'numeric' }) : dueLabel(item.due_on);
  return `<div class="row${canComplete ? ' row-actionable' : ''}">
    <div class="row-main">
      <span class="row-icon ${category.toLowerCase()}">${icon(categoryIcons[item.category] ?? 'stack')}</span>
      <span class="row-text"><strong>${title}</strong><small>${detail}</small>${canComplete ? `<small>${date}</small>` : ''}</span>
    </div>
    <div class="row-end">${canComplete ?
      `<button class="button row-complete" data-complete="${item.id}" aria-label="Mark complete: ${title}">${icon('check')}Mark complete</button>` :
      `<small>${date}</small>`}${completed ? '' :
      `<button class="icon-button" data-edit="${item.id}" aria-label="Edit ${title}">${icon('edit')}</button>`}</div>
  </div>`;
}

function list(items, empty, options) {
  return items.length ? '<div class="rows">' + items.map(item => row(item, options)).join('') + '</div>'
    : '<p class="blank">' + empty + '</p>';
}

function render() {
  const requested = location.hash.slice(1);
  const view = Object.hasOwn(descriptions, requested) ? requested : 'review';
  for (const link of document.querySelectorAll('[data-view]')) {
    if (link.dataset.view === view) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.querySelector('#heading').textContent = descriptions[view][0];
  document.querySelector('#intro').textContent = descriptions[view][1];
  if (!dashboard) return;
  document.querySelector('#today').textContent = formatDate(dashboard.today, {
    weekday: 'long', day: 'numeric', month: 'long',
  });

  const due = dashboard.tasks.filter(task => task.due_on <= dashboard.today);
  const future = dashboard.tasks.filter(task => task.due_on > dashboard.today);
  const count = document.querySelector('#nav-count');
  count.textContent = due.length;
  count.hidden = !due.length;
  if (view === 'tasks') {
    content.innerHTML = list(dashboard.tasks, 'Add a task to start building your routine.');
  } else if (view === 'history') {
    content.innerHTML = list(dashboard.completions, 'Your completed tasks will appear here.', { completed: true });
  } else {
    // The stable sort preserves the API's due date, creation time and ID order for remaining ties.
    const ranked = due.map(task => ({ task, urgency: daysOverdue(task.due_on) / task.interval_days }))
      .sort((a, b) => b.urgency - a.urgency || a.task.interval_days - b.task.interval_days);
    const first = ranked[0]?.task;
    const orbit = document.querySelector('#orbit').innerHTML;
    const hero = first ? `
      <span class="tag">${icon(categoryIcons[first.category])}${escapeHtml(first.category)}</span>
      <h3>${escapeHtml(first.title)}</h3>
      <p>${interval(first.interval_days)} · ${dueLabel(first.due_on)}</p>
      <div class="hero-actions">
        <button class="button light" data-complete="${first.id}">${icon('check')}Mark complete</button>
        <button class="button ghost" data-edit="${first.id}">Edit task</button>
      </div>` : dashboard.tasks.length ? `
      <span class="tag">${icon('check')}All clear</span>
      <h3>You’re caught up.</h3>
      <p>Your next task is due ${formatDate(future[0].due_on, { day: 'numeric', month: 'long' })}.</p>` : `
      <span class="tag">${icon('stack')}Daily review</span>
      <h3>Start with one task.</h3>
      <p>Give it a repeat interval and it’ll find its way back here.</p>
      <div class="hero-actions"><button class="button light" data-new>${icon('plus')}Add your first task</button></div>`;
    const otherDue = ranked.slice(1).map(({ task }) => task);
    content.innerHTML = `
      <section aria-labelledby="next"><div class="section-title"><h2 id="next">Suggested next</h2>
        <span class="count">${due.length} due</span></div>
        <div class="hero">${orbit}${hero}</div>
      </section>
      ${otherDue.length ? `<section class="row-group" aria-labelledby="due-tasks"><div class="section-title">
        <h2 id="due-tasks">Due tasks</h2></div>
        ${list(otherDue, '', { canComplete: true })}</section>` : ''}
      <section class="row-group" aria-labelledby="upcoming"><div class="section-title">
        <h2 id="upcoming">Coming up</h2>
        <a class="text-button" href="#tasks">All tasks ${icon('arrow')}</a></div>
        ${list(future.slice(0, 5), 'Scheduled tasks will appear here after you complete them.')}</section>`;
  }
}

async function request(path, method = 'GET', body) {
  const response = await fetch('/api/' + path, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 403 || response.redirected) throw new Error('Your session may have ended. Reload to sign in again.');
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error);
    error.status = response.status;
    throw error;
  }
  return data;
}

async function refresh() {
  dashboard = await request('dashboard');
  content.setAttribute('aria-busy', 'false');
  render();
}

function showNotice(message) {
  notice.textContent = message;
  notice.hidden = !message;
}

function openTask(task) {
  if (pending) return;
  editing = task;
  form.reset();
  formError.hidden = true;
  deleteButton.hidden = !task;
  document.querySelector('#dialog-title').textContent = task ? 'Edit task' : 'New task';
  if (task) {
    form.elements.title.value = task.title;
    form.elements.category.value = task.category;
    form.elements.interval_days.value = task.interval_days;
  }
  dialog.showModal();
  form.elements.title.focus();
}

async function mutate(action, message, button) {
  if (pending) return;
  const row = button.closest('.row-actionable');
  const nearby = row?.nextElementSibling ?? row?.previousElementSibling;
  const nextTaskId = nearby?.querySelector('[data-complete]')?.dataset.complete;
  pending = true;
  button.disabled = true;
  saveButton.disabled = true;
  deleteButton.disabled = true;
  formError.hidden = true;
  showNotice('');
  try {
    await action();
    if (dialog.open) dialog.close();
    showNotice(message);
    await refresh();
    if (button.dataset.complete) {
      const next = content.querySelector(`[data-complete="${nextTaskId}"]`) ??
        content.querySelector('[data-complete]') ?? document.querySelector('#new-task');
      next.focus();
    }
  } catch (error) {
    if (error.status === 409) {
      if (dialog.open) dialog.close();
      await refresh().catch(() => {});
    }
    if (dialog.open) {
      formError.textContent = error.message;
      formError.hidden = false;
    } else {
      showNotice(error.message);
    }
  } finally {
    button.disabled = false;
    saveButton.disabled = false;
    deleteButton.disabled = false;
    pending = false;
  }
}

document.querySelector('#new-task').addEventListener('click', () => openTask());
document.querySelector('#close-dialog').addEventListener('click', () => {
  if (!pending) dialog.close();
});
dialog.addEventListener('cancel', event => {
  if (pending) event.preventDefault();
});
window.addEventListener('hashchange', render);

content.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || pending) return;
  if (button.hasAttribute('data-new')) openTask();
  const id = button.dataset.edit ?? button.dataset.complete;
  const task = dashboard?.tasks.find(item => item.id === id);
  if (!task) return;
  if (button.dataset.edit) openTask(task);
  else mutate(() => request('tasks/' + task.id + '/complete', 'POST', { version: task.version }),
    'Task completed. It’s scheduled for its next interval.', button);
});

form.addEventListener('submit', event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  data.interval_days = Number(data.interval_days);
  const task = editing;
  if (task) data.version = task.version;
  mutate(() => request(task ? 'tasks/' + task.id : 'tasks', task ? 'PUT' : 'POST', data),
    task ? 'Task updated.' : 'Task added.', saveButton);
});

deleteButton.addEventListener('click', () => {
  const task = editing;
  if (!task || !window.confirm('Delete this task? Its past completions will remain in History.')) return;
  mutate(() => request('tasks/' + task.id, 'DELETE', { version: task.version }),
    'Task deleted.', deleteButton);
});

render();
refresh().catch(error => {
  content.setAttribute('aria-busy', 'false');
  content.innerHTML = '<p class="blank">Your workspace could not be loaded. Reload to try again.</p>';
  showNotice(error.message);
});
