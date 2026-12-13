import type { ReminderPost } from "../types/index.ts";

export type TaskPosition = { status: ReminderPost["status"]; before: string | null };

// Insert relative to a stable ID, never a filtered array index. Keep hidden tasks in order.
export function moveTask(posts: ReminderPost[], id: string, target: TaskPosition) {
  const active = posts.find(post => post._id === id);
  if (!active || target.before === id) return posts;
  const rest = posts.filter(post => post._id !== id);
  const column = rest.filter(post => post.status === target.status);
  const index = target.before === null ? column.length : column.findIndex(post => post._id === target.before);
  if (index < 0) return posts;
  if (active.status === target.status && posts.filter(post => post.status === active.status).indexOf(active) === index) return posts;
  column.splice(index, 0, { ...active, status: target.status });
  return ["todo", "doing", "done"].flatMap(status =>
    status === target.status ? column : rest.filter(post => post.status === status)
  ).map((post, sortOrder) => ({ ...post, sortOrder }));
}
