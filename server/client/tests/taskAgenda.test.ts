import assert from "node:assert/strict";
import { test } from "node:test";
import { dashboardTasks, taskAgenda } from "../src/utils/taskAgenda.ts";

test("today includes overdue tasks, the next seven days start tomorrow and cross DST", () => {
  const task = (dueDate: string, priorityColor = 0) => ({ dueDate, priorityColor, status: "todo" as const });
  const tasks = [
    task("2027-03-28T00:00:00.000Z"), task("2027-03-27"), task("2027-03-26"),
    task("2027-04-03"), task("2027-04-04"), task("2027-03-28", 3),
    task(""), task("2027-02-31"), { ...task("2027-03-29"), status: "done" as const },
  ];
  const agenda = taskAgenda(tasks, new Date(2027, 2, 27));
  assert.deepEqual(agenda.today, [tasks[2], tasks[1]]);
  assert.deepEqual(agenda.upcoming, [tasks[5], tasks[0], tasks[3]]);
  assert.equal(agenda.overdue, 1);
});

test("urgent tasks appear once regardless of date, except completed tasks", () => {
  const all = ["", "2030-01-01", "2027-01-01", "", "2027-01-01"].map((dueDate, i) => ({
    dueDate, status: i === 3 ? "done" as const : "todo" as const, priorityColor: i === 4 ? 0 : 3,
  }));
  const agenda = taskAgenda(all, new Date(2027, 0, 1));
  assert.deepEqual(dashboardTasks(all, agenda.today), [all[0], all[1], all[2], all[4]]);
});
