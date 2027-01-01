import { londonToday } from './task-dates.js';

const tasksInDueDateOrder = 'SELECT * FROM tasks ORDER BY due_on, created_at, id';
const completionsByMostRecent = 'SELECT * FROM completions ORDER BY completed_at DESC, id DESC';

export async function listTasks(db) {
  const { results } = await db.prepare(tasksInDueDateOrder).all();
  return results;
}

export async function loadHistory(db) {
  const today = londonToday();
  const [due, completions] = await db.batch([
    db.prepare('SELECT COUNT(*) AS count FROM tasks WHERE due_on <= ?').bind(today),
    db.prepare(completionsByMostRecent),
  ]);
  return { today, dueCount: due.results[0].count, completions: completions.results };
}

export async function loadDashboard(db) {
  const today = londonToday();
  const [tasks, completions] = await db.batch([
    db.prepare(tasksInDueDateOrder),
    db.prepare(completionsByMostRecent),
  ]);
  return { today, tasks: tasks.results, completions: completions.results };
}

export async function createTask(db, { title, category, interval_days }, now = new Date()) {
  await db
    .prepare(
      'INSERT INTO tasks (id, title, category, interval_days, due_on, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .bind(crypto.randomUUID(), title, category, interval_days, londonToday(now), now.toISOString())
    .run();
}

export async function updateTask(db, id, { title, category, interval_days, version }) {
  const result = await db
    .prepare(
      'UPDATE tasks SET title = ?, category = ?, interval_days = ?, version = version + 1 WHERE id = ? AND version = ?',
    )
    .bind(title, category, interval_days, id, version)
    .run();
  return result.meta.changes > 0;
}

export async function deleteTask(db, id, version) {
  const result = await db
    .prepare('DELETE FROM tasks WHERE id = ? AND version = ?')
    .bind(id, version)
    .run();
  return result.meta.changes > 0;
}

export async function deleteCompletion(db, id) {
  await db.prepare('DELETE FROM completions WHERE id = ?').bind(id).run();
}

export async function completeTask(db, id, version, now = new Date()) {
  const today = londonToday(now);
  const [recorded] = await db.batch([
    db
      .prepare(
        `INSERT INTO completions (id, task_id, task_title, category, completed_at)
      SELECT ?, id, title, category, ? FROM tasks WHERE id = ? AND version = ?`,
      )
      .bind(crypto.randomUUID(), now.toISOString(), id, version),
    db
      .prepare(
        `UPDATE tasks SET due_on = date(?, '+' || interval_days || ' days'), version = version + 1
      WHERE id = ? AND version = ?`,
      )
      .bind(today, id, version),
  ]);
  return recorded.meta.changes > 0;
}
