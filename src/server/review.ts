import { daysOverdue, londonToday } from './task-dates.ts';
import { listTasks } from './tasks.ts';

export async function loadReview(db: D1Database) {
  const today = londonToday();
  const tasks = await listTasks(db);
  const due = tasks.filter((task) => task.due_on <= today);
  const upcoming = tasks.filter((task) => task.due_on > today);

  // A stable sort keeps the query's due date, creation time and ID order for remaining ties.
  due.sort((left, right) => {
    const leftUrgency = daysOverdue(left.due_on, today) / left.interval_days;
    const rightUrgency = daysOverdue(right.due_on, today) / right.interval_days;
    return rightUrgency - leftUrgency || left.interval_days - right.interval_days;
  });

  const [suggestedTask, ...otherDueTasks] = due;
  return { today, dueCount: due.length, suggestedTask, otherDueTasks, upcoming };
}
