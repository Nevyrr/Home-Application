import type { ReminderPost, ShoppingDay } from "../types/index.ts";
import { dashboardTasks, parseTaskDate, taskAgenda } from "./taskAgenda.ts";
import { urgentGroceries } from "./groceries.ts";
import { amount, expiryDate, voucherStatus, type VoucherList, type VoucherSummary } from "./vouchers.ts";
import { isUrgent } from "../../../shared/priority.ts";

export function dashboard(tasks: ReminderPost[], lists: ShoppingDay[], vouchers: VoucherList<VoucherSummary> | undefined, now: Date) {
  const agenda = taskAgenda(tasks, now);
  const daily = dashboardTasks(tasks, agenda.today).map(task => ({
    id: task._id, date: parseTaskDate(task.dueDate), time: task.dueTime || "",
    title: task.title, priorityColor: task.priorityColor, path: "/reminders",
    icon: isUrgent(task) ? "fa-flag" : "fa-calendar-check", detail: task.assigneeName || "",
  }));
  const expiring = vouchers?.items.map(item => {
    const status = voucherStatus(item, vouchers.today);
    return {
      id: item._id, date: parseTaskDate(item.expiry), time: "", icon: "fa-ticket",
      title: item.store + " · " + amount(item.cents), priorityColor: status.priorityColor,
      path: "/vouchers", detail: "Bon valable jusqu’au " + expiryDate(item.expiry),
    };
  }).filter(isUrgent) ?? [];
  const shopping = urgentGroceries(lists).map(item => ({
    id: item._id, date: null, time: "", icon: "fa-basket-shopping", path: "/shopping",
    title: item.title, priorityColor: item.priorityColor, detail: "À acheter · " + item.count + (item.unit === "u" ? "" : " " + (item.unit || "")),
  }));
  return {
    items: [...expiring, ...daily.filter(isUrgent), ...shopping, ...daily.filter(item => !isUrgent(item))],
    upcoming: agenda.upcoming.filter(task => !isUrgent(task)), overdue: agenda.overdue,
  };
}
