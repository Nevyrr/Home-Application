import test from "node:test";
import assert from "node:assert/strict";
import { compareGroceries, urgentGroceries } from "../src/utils/groceries.ts";
import type { ShoppingDay } from "../src/types/index.ts";

test("urgent unpurchased items only on dashboard, checked items last", () => {
  const list = { shoppingList: [3, 0, 2, 1, 3].map((priorityColor, i) => ({ priorityColor, checked: i === 0 })) } as ShoppingDay;
  assert.deepEqual(urgentGroceries([list]), [list.shoppingList[4]]);
  assert.deepEqual(list.shoppingList.sort(compareGroceries).map(row => row.priorityColor), [3, 2, 0, 1, 3]);
});
