import assert from "node:assert/strict";
import { test } from "node:test";
import { completionUpdate, nextTaskDate, householdDay } from "./taskRecurrence.js";
import { reminderPostSchema, reminderActionSchema } from "./validation.js";

test("monthly routines clamp month ends and skip missed occurrences", () => {
  assert.equal(nextTaskDate(new Date("2028-01-31"), "monthly", new Date("2028-01-31")).toISOString(), "2028-02-29T00:00:00.000Z");
  assert.equal(nextTaskDate(new Date("2027-01-31"), "monthly", new Date("2027-03-01")).toISOString(), "2027-03-31T00:00:00.000Z");
  assert.equal(nextTaskDate(new Date("2027-12-31"), "monthly", new Date("2027-12-31")).toISOString(), "2028-01-31T00:00:00.000Z");
  assert.equal(nextTaskDate(new Date("2027-02-28"), "monthly", new Date("2027-02-28"), 31).toISOString(), "2027-03-31T00:00:00.000Z");
});

test("the household day is independent of the hosting server timezone", () => {
  const now = new Date("2026-12-13T23:30:00Z");
  assert.equal(householdDay(now, "Europe/Budapest").toISOString().slice(0, 10), "2026-12-14");
  const update = completionUpdate({ status: "todo", recurrence: "daily", dueDate: new Date("2026-12-13") }, now, "Europe/Budapest");
  assert.equal(update.$set?.dueDate?.toISOString().slice(0, 10), "2026-12-15");
});

test("daily and weekly routines advance beyond today without creating a backlog", () => {
  assert.equal(nextTaskDate(new Date("2026-12-01"), "daily", new Date("2026-12-13")).toISOString().slice(0, 10), "2026-12-14");
  assert.equal(nextTaskDate(new Date("2026-12-01"), "weekly", new Date("2026-12-13")).toISOString().slice(0, 10), "2026-12-15");
});

test("completion records history and only reopens recurring tasks", () => {
  const now = new Date("2026-12-13T10:00:00Z");
  const regular = completionUpdate({ status: "todo", recurrence: "none" }, now);
  assert.equal(regular.$set?.status, "done");
  assert.equal(regular.$push?.completionHistory.$each[0].completedAt, now);
  assert.equal(regular.$push?.completionHistory.$slice, -100);
  const routine = completionUpdate({ status: "doing", dueDate: new Date("2026-12-13"), recurrence: "weekly" }, now);
  assert.equal(routine.$set?.status, "todo");
  assert.equal(routine.$set?.dueDate?.toISOString().slice(0, 10), "2026-12-20");
  assert.deepEqual(completionUpdate({ status: "done" }, now), {});
});

test("recurrence requires a real date; quick actions require the displayed version", () => {
  assert.equal(reminderPostSchema.safeParse({ title: "Filtre", recurrence: "monthly" }).success, false);
  assert.equal(reminderPostSchema.safeParse({ title: "Filtre", dueDate: "2026-02-30" }).success, false);
  assert.equal(reminderPostSchema.safeParse({ title: "Filtre", dueDate: "2026-12-13", recurrence: "monthly" }).success, true);
  assert.equal(reminderActionSchema.safeParse({ action: "complete" }).success, false);
});
