import test from "node:test";
import assert from "node:assert/strict";
import { dashboard } from "../src/utils/dashboard.ts";
import { voucherStatus } from "../src/utils/vouchers.ts";
import { isUrgent } from "../../shared/priority.ts";
import type { ReminderPost, ShoppingDay } from "../src/types/index.ts";

test("the urgent list spans the DST boundary and excludes used, expired and distant vouchers", () => {
  const today = "2027-03-20";
  const items = ["2027-03-19", today, "2027-03-30", "2027-03-31"].map(expiry =>
    ({ _id: expiry, store: "Boutique", cents: 5000, expiry }));
  assert.equal(isUrgent(voucherStatus({ ...items[1], used: true }, today)), false);
  const tasks = [0, 1, 3, 2].map(priorityColor => ({ _id: String(priorityColor), dueDate: today, priorityColor })) as ReminderPost[];
  const lists = [{ shoppingList: [{ _id: "milk", title: "Lait", priorityColor: 3, count: 1 }] }] as ShoppingDay[];
  const result = dashboard(tasks, lists, { today, items }, new Date(2027, 2, 20));
  assert.deepEqual(result.items.map(item => item.id), [today, "2027-03-30", "3", "milk", "2", "0", "1"]);
});
