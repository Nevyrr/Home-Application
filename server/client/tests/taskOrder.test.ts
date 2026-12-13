import test from "node:test";
import assert from "node:assert/strict";
import { moveTask } from "../src/utils/taskOrder.ts";
import type { ReminderPost } from "../src/types/index.ts";

test("insertion entre deux cartes et déplacement vers une autre colonne", () => {
  const tasks = ["a","b","c","d"].map((_id, sortOrder) => ({ _id, sortOrder, status: sortOrder < 2 ? "todo" : "doing" } as ReminderPost));
  const result = moveTask(tasks, "a", { status: "doing", before: "d" });
  assert.deepEqual(result.map(t => t._id), ["b","c","a","d"]);
  assert.equal(result[2].status, "doing");
  assert.deepEqual(moveTask(result, "d", { status: "doing", before: "c" }).map(t => t._id), ["b","d","c","a"]);
  assert.equal(moveTask(tasks, "a", {status:"todo", before:"b"}), tasks);
});
