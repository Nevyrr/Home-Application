import { comparePriority, isUrgent } from "../../../shared/priority.ts";
import type { ShoppingDay, ShoppingPost } from "../types/index.ts";

export function compareGroceries(a: ShoppingPost, b: ShoppingPost) {
  return Number(!!a.checked) - Number(!!b.checked) || comparePriority(a.priorityColor, b.priorityColor);
}

export function urgentGroceries(lists: ShoppingDay[]) {
  return lists.flatMap(list => list.shoppingList).filter(item => !item.checked && isUrgent(item));
}
