ALTER TABLE completions ADD COLUMN previous_due_on TEXT;

CREATE INDEX completions_by_task ON completions (task_id);
