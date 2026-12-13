// Persisted values predate the rank order. Keep them stable across clients.
export const Priority = { Normal: 0, Low: 1, High: 2, Urgent: 3 } as const;
export type Priority = typeof Priority[keyof typeof Priority];
export const priorityLabels = ["Normale", "Faible", "Importante", "Urgente"];
export const priorityOrder = [Priority.Low, Priority.Normal, Priority.High, Priority.Urgent];
export const comparePriority = (a: Priority, b: Priority) => priorityOrder.indexOf(b) - priorityOrder.indexOf(a);
export const isUrgent = (item: { priorityColor: Priority }) => item.priorityColor === Priority.Urgent;

export const voucherReminderDays = 10;
export function voucherWindow(today: string) {
  const end = new Date(Date.parse(today) + voucherReminderDays * 86400000).toISOString().slice(0, 10);
  return { used: false, expiry: { $gte: today, $lte: end } };
}

export function daysLeft(expiry: string, today: string) {
  return (Date.parse(expiry) - Date.parse(today)) / 86400000;
}

export function voucherPriority(days: number, used: boolean) {
  return !used && days >= 0 && days <= voucherReminderDays ? Priority.Urgent : Priority.Normal;
}
