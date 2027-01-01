const londonDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/London',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function londonToday(now = new Date()) {
  return londonDate.format(now);
}

export function daysOverdue(dueOn: string, today: string) {
  return (Date.parse(today) - Date.parse(dueOn)) / 86_400_000;
}

export function formatDate(value: string, options: Intl.DateTimeFormatOptions) {
  const isCalendarDate = value.length === 10;
  const timeZone = isCalendarDate ? 'UTC' : 'Europe/London';
  return new Intl.DateTimeFormat('en-GB', { ...options, timeZone }).format(new Date(value));
}

export function formatInterval(days: number) {
  if (days === 1) return 'Daily';
  if (days === 7) return 'Weekly';
  return `Every ${days} days`;
}

export function formatDueDate(dueOn: string, today: string) {
  const overdue = daysOverdue(dueOn, today);
  if (overdue === 0) return 'Due today';
  if (overdue === 1) return '1 day overdue';
  if (overdue > 1) return `${overdue} days overdue`;
  return 'Due ' + formatDate(dueOn, { day: 'numeric', month: 'short' });
}
