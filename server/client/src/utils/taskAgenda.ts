import type { ReminderPost } from "../types/index.ts";
import { startOfDay } from "./dateUtils.ts";

// The API encodes a calendar day as midnight UTC. Keep its day on every device.
export const parseTaskDate = (value: ReminderPost["dueDate"]): Date | null => {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : startOfDay(value);
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/.exec(value);
  if (!match || Number.isNaN(Date.parse(value))) return null;
  const [, year, month, day] = match.map(Number);
  const date = new Date(year, month - 1, day);
  return date.getMonth() === month - 1 && date.getDate() === day ? date : null;
};

export function activeRoutines(tasks: ReminderPost[]) {
  return tasks.filter(task => task.recurrence && task.recurrence !== "none" && task.status !== "done");
}

export function taskAgenda<T extends Pick<ReminderPost, "dueDate" | "priorityColor" | "status">>(
  tasks: T[], now: Date
) {
  const today = startOfDay(now);
  const end = new Date(today);
  end.setDate(end.getDate() + 7);
  const entries = tasks.flatMap(task => {
    const date = parseTaskDate(task.dueDate);
    return task.status !== "done" && date && date <= end ? [{ task, date }] : [];
  }).sort((a, b) => a.date.getTime() - b.date.getTime() || b.task.priorityColor - a.task.priorityColor);

  return {
    today: entries.filter(entry => entry.date <= today).map(entry => entry.task),
    upcoming: entries.filter(entry => entry.date > today).map(entry => entry.task),
    overdue: entries.filter(entry => entry.date < today).length,
  };
}

export const taskPriorities = ["Normale", "Faible", "Importante", "Urgente"];

export function dashboardTasks<T extends Pick<ReminderPost, "priorityColor" | "status">>(all: T[], today: T[]) {
  return [
    ...all.filter(task => task.priorityColor === 3 && task.status !== "done"),
    ...today.filter(task => task.priorityColor !== 3),
  ];
}
