import assert from "node:assert/strict";
import { test } from "node:test";
import { displayAgenda, homeDeadlines } from "../src/utils/displayAgenda.ts";

const task = { _id: "a", title: "Dentiste", status: "todo" as const, dueDate: "2026-03-29T00:00:00Z", dueTime: "14:00" };
const care = { id: "c", label: "Vaccin", owner: "Coco", parsedDate: new Date(2026, 2, 30), icon: "fa-syringe" };

test("Accueil : tâches et soins triés ensemble jusqu’à J+30 inclus", () => {
  const entries = homeDeadlines([
    task, { ...task, _id: "last", dueDate: "2026-04-28" },
    { ...task, dueDate: "2026-04-29" }, { ...task, status: "done" }, { ...task, dueDate: null },
  ], [{ ...care, path: "/taco", parsedDate: new Date(2026, 2, 29), time: "09:00" }], new Date(2026, 2, 29));
  assert.deepEqual(entries.map(item => [item.id, item.path, item.icon]), [
    ["c", "/taco", "fa-syringe"], ["a", "/reminders", undefined], ["last", "/reminders", undefined],
  ]);
});

test("Salon mixes upcoming care and open tasks in chronological order, including beyond a week", () => {
  const { next, overdue } = displayAgenda([
    task, { ...task, _id: "b", dueTime: "09:00" },
    { ...task, _id: "later", dueDate: "2026-05-01" },
    { ...task, status: "done" }, { ...task, dueDate: null },
  ], [care], new Date(2026, 2, 29, 18));
  assert.deepEqual(next.map(item => item.id), ["b", "a", "c", "later"]);
  assert.equal(overdue.length, 0);
});

test("Salon separates overdue entries at local midnight without dropping today's care", () => {
  const { next, overdue } = displayAgenda([task], [care], new Date(2026, 2, 30));
  assert.deepEqual(next.map(item => item.title), ["Coco · Vaccin"]);
  assert.deepEqual(overdue.map(item => item.title), ["Dentiste"]);
});
