import assert from "node:assert/strict";
import { test } from "node:test";
import { planSchema, managerId, allocation, readPlan } from "./chores.js";

const a = "a".repeat(24), b = "b".repeat(24), c = "c".repeat(24);
const plan = { start: "2027-03-27", days: 7, members: [a,b,c],
  chores: [3,3,2,2,1,1].map((weight,i) => ({ title: "Tâche " + i, weight })) };

test("six chores form three equal pairs, rotating together through every participant", () => {
  const first = allocation(plan, plan.start);
  assert.deepEqual(first.rows.map(row => [row.current.length, row.load]), [[2,4],[2,4],[2,4]]);
  assert.equal(first.nextStart, "2027-04-03");
  assert.deepEqual(allocation(plan, "2027-04-02"), first);
  const second = allocation(plan, first.nextStart);
  const third = allocation(plan, "2027-04-10");
  first.rows.forEach((row,i) => {
    assert.deepEqual(second.rows[i].current, row.next);
    assert.deepEqual(second.rows[(i + 1) % 3].current, row.current);
    assert.equal(new Set([...row.current,...row.next,...third.rows[i].current]).size, 6);
  });
  assert.deepEqual(allocation(plan, "2027-04-17").rows, first.rows);
});

test("uneven and sparse boards retain every chore once and keep counts within one", () => {
  for (let count = 0; count <= 30; count++) {
    const chores = Array.from({length: count}, (_,i) => ({ title: String(i), weight: i % 5 + 1 }));
    const { rows } = allocation({ ...plan, chores }, plan.start);
    const sizes = rows.map(row => row.current.length);
    assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1);
    assert.deepEqual(rows.flatMap(row => row.current).sort((a,b) => a-b), chores.map((_,i) => i));
  }
  assert.deepEqual(allocation({ ...plan, members: [] }, plan.start).rows, []);
  const future = allocation({ ...plan, days: 3 }, "2027-03-20");
  assert.equal(future.upcoming, true);
  assert.equal(future.nextStart, "2027-03-30");
});

test("a lighter pair offsets a heavy single chore", () => {
  const chores = [3,2,1].map(weight => ({ title: String(weight), weight }));
  assert.deepEqual(allocation({ ...plan, members: [a,b], chores }, plan.start).rows.map(r => r.load), [3,3]);
});

test("legacy rotations merge into one weekly list without changing stored data", () => {
  const old = [{title: "Table", start: plan.start, members: [a,b]}, {title: "Linge", members: [b,c]}];
  const result = readPlan({ chores: old }, "2027-05-15");
  assert.deepEqual(result, { members: [a,b,c], start: plan.start, days: 7,
    chores: [{title: "Table",weight:1},{title:"Linge",weight:1}] });
  assert.ok(!("weight" in old[0]));
});

test("invalid plans are rejected and a cleared board is supported", () => {
  assert.ok(planSchema.safeParse(plan).success);
  assert.ok(planSchema.safeParse({ ...plan, members: [], chores: [] }).success);
  for (const change of [{ members: [] }, { members: [a,a] }, { days: 0 }, { days: 1.5 },
    { days: 366 }, { start: "2027-02-29" }, { chores: [{title:" ",weight:1}] },
    { chores: [{title:"Table",weight:0}] }, { chores: [{title:"Table",weight:6}] }]) {
    assert.equal(planSchema.safeParse({ ...plan, ...change }).success, false);
  }
});

test("management stays pinned and never falls through to another admin", () => {
  assert.equal(managerId([a], undefined, undefined), a);
  assert.equal(managerId([a,b], undefined, undefined), null);
  assert.equal(managerId([a,b], a, undefined), a);
  assert.equal(managerId([b], a, undefined), null);
  assert.equal(managerId([a,b], a, b), b);
  assert.equal(managerId([a], a, b), null);
});
