import type { ShoppingDay, ShoppingPost } from "../types/index.ts";

export const priorities = ["Normale", "Faible", "À prévoir", "Urgent"];
const rank = [1, 0, 2, 3];
export function compareGroceries(a: ShoppingPost, b: ShoppingPost) {
  return Number(!!a.checked) - Number(!!b.checked) || (rank[b.priorityColor] ?? 1) - (rank[a.priorityColor] ?? 1);
}

export function urgentGroceries(lists: ShoppingDay[]) {
  return lists.flatMap(list => list.shoppingList).filter(item => !item.checked && item.priorityColor === 3);
}
