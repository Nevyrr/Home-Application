import type { ReminderPost } from "../types/index.ts";
import { startOfDay, withinNext30Days } from "./dateUtils.ts";
import { parseTaskDate } from "./taskAgenda.ts";

export type CareDate = { id: string; parsedDate: Date; time?: string; label: string; owner: string; icon: string };
type Task = Pick<ReminderPost, "_id" | "title" | "status" | "dueDate" | "dueTime" | "assigneeName">;

function chronological(a: { date: Date; time: string }, b: { date: Date; time: string }) {
  return a.date.getTime() - b.date.getTime() || (a.time || "24:00").localeCompare(b.time || "24:00");
}

export function homeDeadlines(tasks: Task[], care: (CareDate & { path: string })[], today: Date) {
  const reminders = tasks.flatMap(task => {
    const date = parseTaskDate(task.dueDate);
    if (!date || task.status === "done" || !withinNext30Days(date, today)) return [];
    return [{
      id: task._id, date, time: task.dueTime || "", title: task.title,
      owner: task.assigneeName, icon: undefined, path: "/reminders",
    }];
  });
  const appointments = care.filter(item => withinNext30Days(item.parsedDate, today)).map(item => ({
    id: item.id, date: item.parsedDate, time: item.time || "", title: item.label,
    owner: item.owner, icon: item.icon, path: item.path,
  }));
  return [...reminders, ...appointments].sort(chronological);
}

export function displayAgenda(tasks: Task[], care: CareDate[], now: Date) {
  const today = startOfDay(now);
  const items = tasks.flatMap(task => {
    const date = parseTaskDate(task.dueDate);
    return date && task.status !== "done"
      ? [{ id: task._id, date, time: task.dueTime || "", title: task.title, icon: "fa-calendar-check" }]
      : [];
  });
  for (const item of care) {
    items.push({ id: item.id, date: item.parsedDate, time: item.time || "", title: item.owner + " · " + item.label, icon: item.icon });
  }
  items.sort(chronological);
  return { overdue: items.filter(item => item.date < today), next: items.filter(item => item.date >= today) };
}
