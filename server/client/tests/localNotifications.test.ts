import assert from "node:assert/strict";
import { test } from "node:test";
import { registerPlugin } from "@capacitor/core";
import { toStoredDate } from "../src/utils/dateUtils.ts";

let pendingIds: number[] = [];
let scheduledIds: number[] = [];

// Register a fake device implementation before loading the notification utilities.
registerPlugin("LocalNotifications", {
  web: {
    getPending: async () => ({ notifications: pendingIds.map((id) => ({ id })) }),
    cancel: async ({ notifications }: { notifications: { id: number }[] }) => {
      const cancelled = new Set(notifications.map(({ id }) => id));
      pendingIds = pendingIds.filter((id) => !cancelled.has(id));
    },
    checkPermissions: async () => ({ display: "granted" }),
    schedule: async ({ notifications }: { notifications: { id: number }[] }) => {
      scheduledIds = notifications.map(({ id }) => id);
    },
  },
});

const {
  buildTacoReminders, buildNonoReminders, buildReminderPostReminders,
  cancelRetiredReminders, cancelAllManagedReminders, rescheduleReminders, isTacoManagedId,
} = await import("../src/utils/localNotifications.ts");

test("retired notifications are cancelled without touching active reminders or unrelated IDs", async () => {
  pendingIds = [42, 101, 201, 10_000, 599_999, 600_000, 1_099_999, 1_100_000];
  await cancelRetiredReminders();
  assert.deepEqual(pendingIds, [42, 101, 201, 10_000, 599_999, 1_100_000]);
});

test("disabling notifications also removes reminders left by older app versions", async () => {
  pendingIds = [42, 101, 204, 10_000, 600_000, 1_100_000];
  await cancelAllManagedReminders();
  assert.deepEqual(pendingIds, [42, 1_100_000]);
});

test("care and task reminders remain available after removing the calendar", async () => {
  const day = new Date(2090, 8, 17);
  const date = toStoredDate(day);
  const taco = buildTacoReminders({ vermifugeReminder: date, antiPuceReminder: date, annualVaccineReminder: date });
  const nono = buildNonoReminders({ vaccineReminder: date });
  assert.deepEqual(taco.map(({ id }) => id), [101, 102, 103]);
  assert.deepEqual(nono.map(({ id }) => id), [202]);
  const tasks = buildReminderPostReminders([{
    _id: "invoice", user: "user", username: "Test", title: "Facture", body: "",
    priorityColor: 0, status: "todo", amount: 20, dueDate: day,
  }]);
  assert.equal(tasks.length, 1);
  assert.ok(tasks[0].id >= 10_000 && tasks[0].id < 510_000);
  pendingIds = [101, 102, 201, tasks[0].id];
  await rescheduleReminders(taco, isTacoManagedId);
  assert.deepEqual(pendingIds, [201, tasks[0].id]);
  assert.deepEqual(scheduledIds, [101, 102, 103]);
});

test("ordinary tasks without an amount also schedule notifications", () => {
  const reminders = buildReminderPostReminders([{
    _id: "chores", user: "user", username: "Test", title: "Poubelles", body: "",
    priorityColor: 0, status: "todo", amount: null, dueDate: "2090-09-17", sortOrder: 0,
  }]);
  assert.equal(reminders.length, 1);
  assert.match(reminders[0].title, /Poubelles/);
  assert.equal(toStoredDate(reminders[0].at), "17/09/2090");
});

test("les boutons de tâche conservent la version et respectent les permissions", () => {
  const post = { _id: "abc", user: "a", username: "Marie", title: "Linge", body: "",
    priorityColor: 0, status: "todo" as const, dueDate: "2090-09-17", sortOrder: 0, updatedAt: "2026-12-24T11:00:00.000Z" };
  assert.deepEqual(buildReminderPostReminders([post], () => true)[0].task, { _id: "abc", updatedAt: post.updatedAt });
  assert.equal(buildReminderPostReminders([post], () => false)[0].task, undefined);
});

test("completed and past tasks never schedule a notification", () => {
  const base = { _id: "task", user: "user", username: "Test", title: "Filtre", body: "", priorityColor: 0, sortOrder: 0 };
  assert.deepEqual(buildReminderPostReminders([
    { ...base, status: "done", dueDate: "2090-09-17" },
    { ...base, status: "todo", dueDate: "2000-01-01" },
  ]), []);
});
