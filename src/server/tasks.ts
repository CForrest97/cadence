import type { Completion, Task, TaskFields, TaskVersion } from '../task-types.ts';
import { londonToday } from './task-dates.ts';

const tasksInDueDateOrder = 'SELECT * FROM tasks ORDER BY due_on, created_at, id';
const completionsByMostRecent = `SELECT id, task_id, task_title, category, completed_at
  FROM completions ORDER BY completed_at DESC, id DESC`;

export async function listTasks(db: D1Database) {
  const { results } = await db.prepare(tasksInDueDateOrder).all<Task>();
  return results;
}

export async function loadHistory(db: D1Database) {
  const today = londonToday();
  const [due, completions] = await db.batch([
    db.prepare('SELECT COUNT(*) AS count FROM tasks WHERE due_on <= ?').bind(today),
    db.prepare(completionsByMostRecent),
  ]);
  return {
    today,
    dueCount: (due.results[0] as { count: number }).count,
    completions: completions.results as Completion[],
  };
}

export async function loadDashboard(db: D1Database) {
  const today = londonToday();
  const [tasks, completions] = await db.batch([
    db.prepare(tasksInDueDateOrder),
    db.prepare(completionsByMostRecent),
  ]);
  return {
    today,
    tasks: tasks.results as Task[],
    completions: completions.results as Completion[],
  };
}

export async function createTask(
  db: D1Database,
  { title, category, interval_days }: TaskFields,
  now = new Date(),
) {
  await db
    .prepare(
      'INSERT INTO tasks (id, title, category, interval_days, due_on, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .bind(crypto.randomUUID(), title, category, interval_days, londonToday(now), now.toISOString())
    .run();
}

export async function updateTask(
  db: D1Database,
  id: string,
  { title, category, interval_days, version }: TaskFields & TaskVersion,
) {
  const result = await db
    .prepare(
      'UPDATE tasks SET title = ?, category = ?, interval_days = ?, version = version + 1 WHERE id = ? AND version = ?',
    )
    .bind(title, category, interval_days, id, version)
    .run();
  return result.meta.changes > 0;
}

export async function deleteTask(db: D1Database, id: string, version: number) {
  const result = await db
    .prepare('DELETE FROM tasks WHERE id = ? AND version = ?')
    .bind(id, version)
    .run();
  return result.meta.changes > 0;
}

export async function deleteCompletion(db: D1Database, id: string, now = new Date()) {
  // Completions recorded before the due date was saved can only be made due again.
  // Use insertion order to find the last schedule change even if timestamps tie.
  await db.batch([
    db
      .prepare(
        `UPDATE tasks SET due_on = COALESCE(completion.previous_due_on, min(tasks.due_on, ?)),
        version = tasks.version + 1
      FROM completions AS completion
      WHERE completion.id = ? AND tasks.id = completion.task_id AND NOT EXISTS (
        SELECT 1 FROM completions AS newer
        WHERE newer.task_id = completion.task_id AND newer.rowid > completion.rowid
      )`,
      )
      .bind(londonToday(now), id),
    db.prepare('DELETE FROM completions WHERE id = ?').bind(id),
  ]);
}

export async function completeTask(db: D1Database, id: string, version: number, now = new Date()) {
  const today = londonToday(now);
  const [recorded] = await db.batch([
    db
      .prepare(
        `INSERT INTO completions (id, task_id, task_title, category, completed_at, previous_due_on)
      SELECT ?, id, title, category, ?, due_on FROM tasks WHERE id = ? AND version = ?`,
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
