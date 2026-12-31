CREATE TABLE tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  interval_days INTEGER NOT NULL CHECK (interval_days BETWEEN 1 AND 3650),
  due_on TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE INDEX tasks_due ON tasks (due_on);

CREATE TABLE completions (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  task_title TEXT NOT NULL,
  category TEXT NOT NULL,
  completed_at TEXT NOT NULL
);

CREATE INDEX completions_recent ON completions (completed_at DESC);
