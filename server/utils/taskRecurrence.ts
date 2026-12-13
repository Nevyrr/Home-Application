export type TaskRecurrence = "none" | "daily" | "weekly" | "monthly";

export const householdDay = (now: Date, timeZone: string): Date => {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type: string) => Number(parts.find((value) => value.type === type)?.value);
  return new Date(Date.UTC(part("year"), part("month") - 1, part("day")));
};

/** Calendar dates are stored at UTC midnight; months clamp to their last day. */
export const nextTaskDate = (dueDate: Date, recurrence: Exclude<TaskRecurrence, "none">, now = new Date(), monthDay = dueDate.getUTCDate()): Date => {
  const anchor = new Date(dueDate);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  if (!Number.isFinite(anchor.getTime())) throw new Error("Échéance invalide");
  if (recurrence !== "monthly") {
    const step = (recurrence === "weekly" ? 7 : 1) * 86_400_000;
    return new Date(anchor.getTime() + Math.max(1, Math.floor((today - anchor.getTime()) / step) + 1) * step);
  }
  let months = Math.max(1, (now.getUTCFullYear() - anchor.getUTCFullYear()) * 12 + now.getUTCMonth() - anchor.getUTCMonth());
  while (true) {
    const lastDay = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + months + 1, 0)).getUTCDate();
    const candidate = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + months, Math.min(monthDay, lastDay)));
    if (candidate.getTime() > today) return candidate;
    months++;
  }
};

export const completionUpdate = (
  post: { status: string; dueDate?: Date | null; recurrence?: TaskRecurrence; recurrenceDay?: number | null },
  now = new Date(),
  timeZone = "UTC"
) => {
  if (post.status === "done") return {};
  const recurring = post.recurrence && post.recurrence !== "none" && post.dueDate;
  return {
    $set: recurring
      ? { status: "todo", dueDate: nextTaskDate(post.dueDate!, post.recurrence as Exclude<TaskRecurrence, "none">, householdDay(now, timeZone), post.recurrenceDay ?? post.dueDate!.getUTCDate()), dueDateNotifiedAt: null }
      : { status: "done" },
    $push: { completionHistory: { $each: [{ completedAt: now, dueDate: post.dueDate ?? null }], $slice: -100 } },
  };
};
