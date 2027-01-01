export interface TaskFields {
  title: string;
  category: string;
  interval_days: number;
}

export interface Task extends TaskFields {
  id: string;
  due_on: string;
  version: number;
  created_at: string;
}

export interface Completion {
  id: string;
  task_id: string;
  task_title: string;
  category: string;
  completed_at: string;
}

export interface TaskVersion {
  version: number;
}
