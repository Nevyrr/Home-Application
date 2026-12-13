import type { ReminderPost } from "../types/index.ts";
import { startOfDay } from "./dateUtils.ts";
import { parseTaskDate } from "./taskAgenda.ts";

export type CareDate = { id: string; parsedDate: Date; time?: string; label: string; owner: string; icon: string };
type Task = Pick<ReminderPost, "_id" | "title" | "status" | "dueDate" | "dueTime">;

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
  items.sort((a, b) => a.date.getTime() - b.date.getTime() || (a.time || "24:00").localeCompare(b.time || "24:00"));
  return { overdue: items.filter(item => item.date < today), next: items.filter(item => item.date >= today) };
}
